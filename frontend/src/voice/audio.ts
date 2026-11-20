// OWNER: B
/** Browser 16 kHz PCM16 microphone capture and 24 kHz PCM16 playback utilities for Gemini Live. */

const INPUT_SAMPLE_RATE = 16000
const OUTPUT_SAMPLE_RATE = 24000
const CHUNK_SAMPLES = 640 // ~40 ms at 16 kHz

/** Encode a byte array to a base64 string without exceeding call-stack limits. */
function bytesToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000
  let binary = ''
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize)
    binary += String.fromCharCode(...slice)
  }
  return btoa(binary)
}

/** Decode a base64 string into raw bytes. */
function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i)
  }
  return bytes
}

/** Convert Float32 [-1, 1] samples into little-endian Int16 PCM bytes and return its RMS level. */
function encodePcm16(samples: Float32Array): { b64: string; rms: number } {
  const buffer = new ArrayBuffer(samples.length * 2)
  const view = new DataView(buffer)
  let sumSq = 0
  for (let i = 0; i < samples.length; i += 1) {
    const s = Math.max(-1, Math.min(1, samples[i]))
    sumSq += s * s
    const int16 = s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff)
    view.setInt16(i * 2, int16, true)
  }
  return {
    b64: bytesToBase64(new Uint8Array(buffer)),
    rms: Math.sqrt(sumSq / samples.length),
  }
}

/**
 * Start capturing mono 16 kHz PCM16 audio from the microphone in ~40 ms (640-sample) chunks.
 * Returns a stop function that releases all audio tracks and closes the AudioContext.
 */
export async function startMic(
  onChunk: (b64: string) => void,
  onLevel: (rms: number) => void,
): Promise<() => void> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      channelCount: 1,
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
  })

  const ctx = new AudioContext({ sampleRate: INPUT_SAMPLE_RATE })
  let source: MediaStreamAudioSourceNode | null = null
  let worklet: AudioWorkletNode | null = null
  let silentGain: GainNode | null = null
  let stopped = false

  const stop = (): void => {
    if (stopped) return
    stopped = true
    if (worklet) {
      worklet.port.onmessage = null
      worklet.disconnect()
      worklet = null
    }
    if (source) {
      source.disconnect()
      source = null
    }
    if (silentGain) {
      silentGain.disconnect()
      silentGain = null
    }
    for (const track of stream.getTracks()) {
      track.stop()
    }
    void ctx.close().catch(() => {})
  }

  try {
    if (ctx.state === 'suspended') {
      await ctx.resume()
    }
    await ctx.audioWorklet.addModule(new URL('./pcm-recorder.worklet.js', import.meta.url))

    source = ctx.createMediaStreamSource(stream)
    worklet = new AudioWorkletNode(ctx, 'pcm-recorder')
    silentGain = ctx.createGain()
    silentGain.gain.value = 0

    let pending = new Float32Array(CHUNK_SAMPLES)
    let offset = 0

    worklet.port.onmessage = (event: MessageEvent<Float32Array>) => {
      if (stopped) return
      const frame = event.data
      let readPos = 0
      while (readPos < frame.length) {
        const needed = CHUNK_SAMPLES - offset
        const take = Math.min(needed, frame.length - readPos)
        pending.set(frame.subarray(readPos, readPos + take), offset)
        offset += take
        readPos += take
        if (offset === CHUNK_SAMPLES) {
          const { b64, rms } = encodePcm16(pending)
          onLevel(rms)
          onChunk(b64)
          pending = new Float32Array(CHUNK_SAMPLES)
          offset = 0
        }
      }
    }

    source.connect(worklet)
    worklet.connect(silentGain)
    silentGain.connect(ctx.destination)
    return stop
  } catch (err) {
    stop()
    throw err
  }
}

/** Gapless 24 kHz mono PCM16 audio playback queue with barge-in flush support. */
export class Player {
  private readonly ctx: AudioContext
  private readonly sources = new Set<AudioBufferSourceNode>()
  private nextStart = 0
  private closed = false

  constructor() {
    this.ctx = new AudioContext({ sampleRate: OUTPUT_SAMPLE_RATE })
  }

  /** Decode a base64-encoded 24 kHz little-endian PCM16 chunk and schedule gapless playback. */
  enqueue(b64: string): void {
    if (this.closed || !b64) return
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {})
    }
    const bytes = base64ToBytes(b64)
    const sampleCount = Math.floor(bytes.byteLength / 2)
    if (sampleCount === 0) return

    const view = new DataView(bytes.buffer, bytes.byteOffset, sampleCount * 2)
    const float32 = new Float32Array(sampleCount)
    for (let i = 0; i < sampleCount; i += 1) {
      float32[i] = view.getInt16(i * 2, true) / 0x8000
    }

    const audioBuffer = this.ctx.createBuffer(1, sampleCount, OUTPUT_SAMPLE_RATE)
    audioBuffer.copyToChannel(float32, 0)

    const source = this.ctx.createBufferSource()
    source.buffer = audioBuffer
    source.connect(this.ctx.destination)

    const startAt = Math.max(this.ctx.currentTime, this.nextStart)
    this.nextStart = startAt + audioBuffer.duration

    this.sources.add(source)
    source.onended = () => {
      this.sources.delete(source)
    }
    source.start(startAt)
  }

  /** Immediately stop all scheduled audio buffers (used on barge-in interruption). */
  flush(): void {
    for (const source of this.sources) {
      source.onended = null
      try {
        source.stop()
      } catch {
        // Source may have already finished.
      }
      source.disconnect()
    }
    this.sources.clear()
    this.nextStart = 0
  }

  /** Return true while any enqueued audio buffer is actively playing or scheduled. */
  isPlaying(): boolean {
    return !this.closed && this.sources.size > 0
  }

  /** Stop playback and close the underlying AudioContext. */
  close(): void {
    if (this.closed) return
    this.closed = true
    this.flush()
    void this.ctx.close().catch(() => {})
  }
}
