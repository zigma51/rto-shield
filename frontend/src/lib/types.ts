// OWNER: B
// Mirrors docs/02_CONTRACTS.md sections 1, 2 and 6. Do not rename fields.
export type PaymentMode = 'COD' | 'PREPAID' | 'PARTIAL_COD'
export type PaymentStatus = 'PENDING' | 'LINK_SENT' | 'PAID' | 'COD_APPROVED' | 'FAILED'
export type RiskBand = 'LOW' | 'MEDIUM' | 'HIGH' | 'VERY_HIGH'
export type IntentStatus = 'UNKNOWN' | 'CONFIRMED' | 'DECLINED'
export type AddressStatus = 'INCOMPLETE' | 'NEEDS_REVIEW' | 'VERIFIED' | 'CORRECTED'
export type OrderState =
  | 'RECEIVED' | 'SCORED' | 'AWAITING_CONFIRMATION' | 'AWAITING_CALL' | 'HELD_FOR_REVIEW'
  | 'READY_TO_SHIP' | 'CANCELLED' | 'SHIPPED' | 'OUT_FOR_DELIVERY' | 'NDR' | 'DELIVERED' | 'RTO_INITIATED'
export type Channel = 'SYSTEM' | 'WHATSAPP_SIM' | 'VOICE' | 'DASHBOARD' | 'COURIER' | 'PAYMENT'
export type Source = 'system_observed' | 'customer_reported' | 'courier_reported' | 'merchant_action' | 'model_inferred'
export type Workflow = 'PRE_DISPATCH' | 'NDR_RECOVERY'
export type NdrReason = 'CUSTOMER_UNAVAILABLE' | 'ADDRESS_NOT_FOUND' | 'CUSTOMER_REFUSED' | 'PHONE_UNREACHABLE' | 'COD_NOT_READY'
export type NdrCaseStatus = 'OPEN' | 'CUSTOMER_CONTACTED' | 'DISPUTE_FILED' | 'REATTEMPT_REQUESTED' | 'EARLY_RTO_REQUESTED' | 'CLOSED'

export interface Address {
  raw: string
  flat_house: string | null; building: string | null; street: string | null; landmark: string | null
  locality: string | null; city: string | null; state: string | null; pincode: string | null
  missing_fields: string[]; issues: string[]; completeness_score: number
  lat: number | null; lng: number | null
}
export interface Customer { customer_id: string; name: string; phone: string; preferred_language: string; prior_orders: number; prior_rto: number }
export interface LineItem { sku: string; name: string; qty: number; price_inr: number }
export interface Payment { mode: PaymentMode; status: PaymentStatus; amount_inr: number; link_id: string | null; link_url: string | null; offer_id: string | null; paid_at: string | null }
export interface RiskReason { code: string; label: string; weight: number }
export interface RiskAssessment { score: number; band: RiskBand; ml_score: number | null; rules_score: number; method: string; reasons: RiskReason[]; model_version: string | null; scored_at: string }
export interface RiskChange {
  at: string
  trigger: string
  trigger_label: string
  source: Source
  from_score: number | null
  from_band: RiskBand | null
  to_score: number
  to_band: RiskBand
  method: string
  ml_score: number | null
  rules_score: number
  reasons_added: RiskReason[]
  reasons_removed: RiskReason[]
}
export interface NdrAttempt { attempt_no: number; reason: NdrReason; courier_event_id: string; ts: string }
export interface NdrStatement { courier_visited: 'yes' | 'no' | 'unsure'; courier_called: 'yes' | 'no' | 'unsure'; next_slot?: string; notes?: string; source: 'customer_reported'; ts: string }
export interface NdrCase { case_id: string; order_id: string; status: NdrCaseStatus; attempts: NdrAttempt[]; customer_statement: NdrStatement | null; dispute_id: string | null; reattempt_requested_for: string | null; early_rto_requested: boolean }
export interface Order {
  order_id: string; merchant_id: string; merchant_order_id: string; created_at: string; state: OrderState
  customer: Customer; items: LineItem[]; order_value_inr: number; payment: Payment; address: Address
  address_status: AddressStatus; intent_status: IntentStatus; risk: RiskAssessment | null; risk_history: RiskChange[]; next_action: string | null
  ndr_case: NdrCase | null; courier_awb: string | null; attempt_count: number; is_demo_hero: boolean; simulated: boolean; updated_at: string
}
export interface TimelineEvent { event_id: string; order_id: string; ts: string; type: string; title: string; detail: Record<string, unknown>; channel: Channel; source: Source; actor: string; simulated: boolean }
export interface TranscriptLine { role: 'agent' | 'customer'; text: string; ts: string }
export interface Interaction { interaction_id: string; order_id: string; channel: Channel; workflow: Workflow; language: string; started_at: string; ended_at: string | null; transcript: TranscriptLine[]; summary: string | null; outcome: string | null }
export interface Offer { offer_id: string; label: string; type: 'PREPAID_DISCOUNT' | 'PARTIAL_COD'; value_inr: number; min_band: RiskBand }
export interface MerchantPolicy {
  merchant_id: string; merchant_name: string; thresholds: { medium: number; high: number; very_high: number }
  allow_cod_bands: RiskBand[]; offers: Offer[]; max_contact_attempts: number
  quiet_hours: { start: string; end: string; tz: string }; early_rto_enabled: boolean; early_rto_after_attempts: number
  require_address_readback: boolean; ai_call_disclosure: string
}
export interface ToolResult { ok: boolean; tool: string; message_for_agent: string; data: Record<string, unknown>; policy_blocked: boolean; block_reason: string | null; order_state: OrderState | null }

// API shapes
export interface OrdersResponse { orders: Order[] }
export interface OrderDetailResponse { order: Order; events: TimelineEvent[]; interactions: Interaction[] }
export type OrderAction = 'APPROVE_COD' | 'HOLD' | 'CANCEL' | 'DISPATCH' | 'FAST_FORWARD_NO_REPLY'
export interface MetricsOverview { cod_orders: number; band_mix: Partial<Record<RiskBand, number>>; awaiting: number; ready: number; prepaid_conversions: number; ndr_open: number; interventions: { whatsapp: number; voice: number } }
export type DemoTemplate = 'PRIYA_HERO' | 'RAHUL_NDR_HERO' | 'RANDOM'
export type CourierStatus = 'SHIPPED' | 'OUT_FOR_DELIVERY' | 'NDR' | 'DELIVERED' | 'RTO_INITIATED'
export interface VoiceSessionResponse { interaction_id: string; token: string; model: string; config: Record<string, unknown> }
export interface MessageResponse { reply_text: string; actions_taken: ToolResult[]; interaction_id: string }
export interface ImpactItem { id: string; title: string; value: number; unit: string; label: string }
export interface ImpactMetrics { label: string; currency?: string; items: ImpactItem[]; model?: Record<string, unknown> | undefined }
