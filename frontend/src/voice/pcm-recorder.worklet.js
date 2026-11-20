// OWNER: B
/** AudioWorkletProcessor that forwards copies of mono Float32 mic frames to the main thread. */
class PcmRecorderProcessor extends AudioWorkletProcessor {
  process(inputs) {
    const channel = inputs[0]?.[0]
    if (channel && channel.length > 0) {
      const copy = new Float32Array(channel)
      this.port.postMessage(copy, [copy.buffer])
    }
    return true
  }
}

registerProcessor('pcm-recorder', PcmRecorderProcessor)
