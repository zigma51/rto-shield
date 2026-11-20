// OWNER: B
import type {
  Address, CourierStatus, DemoTemplate, ImpactMetrics, MerchantPolicy, MessageResponse, MetricsOverview, NdrReason,
  OrderAction, OrderDetailResponse, OrdersResponse, Order, ToolResult, TranscriptLine, VoiceSessionResponse, Workflow,
} from './types'

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...init })
  if (!res.ok) {
    let detail = res.statusText
    try { detail = (await res.json()).detail ?? detail } catch { /* body was not JSON */ }
    throw new ApiError(res.status, String(detail))
  }
  return res.json() as Promise<T>
}
const post = <T>(path: string, body?: unknown) => request<T>(path, { method: 'POST', body: JSON.stringify(body ?? {}) })

export const api = {
  listOrders: (p: { state?: string; band?: string; limit?: number } = {}) => {
    const q = new URLSearchParams(Object.entries(p).filter(([, v]) => v !== undefined && v !== '').map(([k, v]) => [k, String(v)]))
    return request<OrdersResponse>(`/api/orders${q.size ? `?${q}` : ''}`)
  },
  getOrder: (id: string) => request<OrderDetailResponse>(`/api/orders/${id}`),
  orderAction: (id: string, action: OrderAction, note?: string) => post<{ order: Order }>(`/api/orders/${id}/actions`, { action, note }),
  getPolicy: (m: string) => request<MerchantPolicy>(`/api/policy/${m}`),
  putPolicy: (p: MerchantPolicy) => request<MerchantPolicy>(`/api/policy/${p.merchant_id}`, { method: 'PUT', body: JSON.stringify(p) }),
  metricsOverview: () => request<MetricsOverview>('/api/metrics/overview'),
  metricsImpact: () => request<Record<string, unknown>>('/api/metrics/impact'),
  getImpact: () => request<ImpactMetrics>('/api/metrics/impact'),
  analyzeAddress: (raw: string, city?: string, pincode?: string) => post<Address>('/api/address/analyze', { raw, city, pincode }),
  resetDemo: () => post<{ count: number }>('/api/demo/reset'),
  newOrder: (template: DemoTemplate) => post<{ order_id: string }>('/api/demo/new-order', { template }),
  simCourier: (order_id: string, status: CourierStatus, ndr_reason?: NdrReason) => post<{ ok: boolean; state: string | null }>('/api/sim/courier', { order_id, status, ndr_reason }),
  voiceSession: (order_id: string, workflow: Workflow, language?: 'hi' | 'en' | 'mr') => post<VoiceSessionResponse>('/api/voice/session', { order_id, workflow, language }),
  voiceTranscript: (interaction_id: string, items: TranscriptLine[]) => post<{ ok: boolean }>(`/api/voice/${interaction_id}/transcript`, { items }),
  voiceEnd: (interaction_id: string, reason: string) => post<{ summary: string; outcome: string }>(`/api/voice/${interaction_id}/end`, { reason }),
  callTool: (tool: string, order_id: string, interaction_id: string | null, args: Record<string, unknown>) => post<ToolResult>(`/api/tools/${tool}`, { order_id, interaction_id, args }),
  sendMessage: (order_id: string, text: string) => post<MessageResponse>(`/api/orders/${order_id}/messages`, { text }),
}
export const MERCHANT_ID = 'kesar-demo'
