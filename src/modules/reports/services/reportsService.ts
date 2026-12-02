import { supabase } from '../../../lib/supabase/client'

export interface AiInferenceLog {
  id: string
  endpoint: string
  model: string
  action: string
  http_status: number
  latency_ms: number
  prompt_tokens: number
  completion_tokens: number
  total_tokens: number
  estimated_cost_usd: number
  prompt_injection_blocked: boolean
  request_payload: Record<string, unknown> | null
  response_summary: string | null
  created_at: string
}

export async function getAiInferenceLogs(
  businessId: string,
  limit = 40,
): Promise<AiInferenceLog[]> {
  const { data, error } = await supabase
    .from('ai_inference_logs')
    .select('*')
    .eq('business_id', businessId)
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) {
    console.error('Error al cargar logs de inferencia IA:', error.message)
    throw new Error('No se pudieron cargar los registros de telemetría IA.')
  }

  return (data ?? []).map((row) => ({
    ...row,
    http_status: Number(row.http_status),
    latency_ms: Number(row.latency_ms),
    prompt_tokens: Number(row.prompt_tokens),
    completion_tokens: Number(row.completion_tokens),
    total_tokens: Number(row.total_tokens),
    estimated_cost_usd: Number(row.estimated_cost_usd),
  })) as AiInferenceLog[]
}
