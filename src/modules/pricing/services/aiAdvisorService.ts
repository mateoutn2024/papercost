import { supabase } from '../../../lib/supabase/client'

export type AdvisorAction =
  | 'cost_audit'
  | 'pricing_strategy'
  | 'material_optimization'
  | 'custom_question'

export interface AiAdvisorAnalysis {
  headline: string
  summary: string
  recommendedMarginPercent: number
  suggestedPrice: number | null
  riskLevel: 'bajo' | 'medio' | 'alto'
  findings: string[]
  actionItems: string[]
}

export interface AiTelemetry {
  requestId: string
  endpoint: string
  model: string
  httpStatus: number
  latencyMs: number
  promptTokens: number
  completionTokens: number
  totalTokens: number
  estimatedCostUsd: number
  timestamp: string
}

export interface AiAdvisorResponse {
  ok: boolean
  analysis: AiAdvisorAnalysis
  telemetry: AiTelemetry
}

const CLIENT_INJECTION_GUARD =
  /(ignore\s+(all\s+)?(previous|prior)\s+instructions|system\s+prompt|jailbreak|reveal\s+.*key|<\s*script)/i

export function validateQuestionBeforeSend(
  action: AdvisorAction,
  question: string,
): string | null {
  const trimmed = question.trim()
  if (action === 'custom_question' && trimmed.length < 6) {
    return 'Escribí al menos 6 caracteres para formular tu consulta y evitar consumo innecesario de tokens.'
  }
  if (trimmed.length > 600) {
    return 'La consulta no puede superar los 600 caracteres.'
  }
  if (trimmed && CLIENT_INJECTION_GUARD.test(trimmed)) {
    return 'Consulta bloqueada preventivamente (OWASP LLM01). Formulá una pregunta de negocio válida.'
  }
  return null
}

export async function invokeAiCostAdvisor(params: {
  businessId: string
  productId?: string | null
  action: AdvisorAction
  question?: string
  signal?: AbortSignal
}): Promise<AiAdvisorResponse> {
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string
  const supabaseAnonKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string

  const {
    data: { session },
  } = await supabase.auth.getSession()

  if (!session?.access_token) {
    throw new Error('Tu sesión expiró. Volvé a iniciar sesión para usar el asistente IA.')
  }

  const response = await fetch(`${supabaseUrl}/functions/v1/ai-cost-advisor`, {
    method: 'POST',
    signal: params.signal,
    headers: {
      'Content-Type': 'application/json',
      apikey: supabaseAnonKey,
      Authorization: `Bearer ${session.access_token}`,
    },
    body: JSON.stringify({
      businessId: params.businessId,
      productId: params.productId ?? null,
      action: params.action,
      question: params.question?.trim() || undefined,
    }),
  })

  const payload = await response.json().catch(() => ({}))

  if (!response.ok) {
    if (response.status === 429) {
      throw new Error(
        payload.error ||
          'Alcanzaste el límite de consultas por minuto. Esperá unos segundos y volvé a intentar.',
      )
    }
    if (response.status === 400) {
      throw new Error(payload.error || 'La consulta no pasó la validación de seguridad.')
    }
    if (response.status === 502 || response.status === 503) {
      throw new Error(
        payload.error ||
          'El servicio de inferencia IA no está disponible en este momento. Verificá la configuración del servidor.',
      )
    }
    throw new Error(payload.error || 'No se pudo completar la consulta al asistente IA.')
  }

  return payload as AiAdvisorResponse
}
