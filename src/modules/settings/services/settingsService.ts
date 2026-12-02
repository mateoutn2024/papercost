import { supabase } from '../../../lib/supabase/client'

export interface BusinessSettings {
  id: string
  name: string
  currency: string
  default_hourly_rate: number
  default_overhead_cost: number
  default_target_margin: number
}

export async function getBusinessSettings(businessId: string): Promise<BusinessSettings> {
  const { data, error } = await supabase
    .from('businesses')
    .select('id, name, currency, default_hourly_rate, default_overhead_cost, default_target_margin')
    .eq('id', businessId)
    .single()

  if (error) {
    console.error('Error al cargar configuración:', error.message)
    throw new Error('No se pudo cargar la configuración del emprendimiento.')
  }

  return {
    id: data.id,
    name: data.name,
    currency: data.currency,
    default_hourly_rate: Number(data.default_hourly_rate ?? 3500),
    default_overhead_cost: Number(data.default_overhead_cost ?? 0),
    default_target_margin: Number(data.default_target_margin ?? 40),
  }
}

export async function updateBusinessSettings(
  businessId: string,
  input: Omit<BusinessSettings, 'id'>,
): Promise<void> {
  const { error } = await supabase
    .from('businesses')
    .update({
      ...input,
      updated_at: new Date().toISOString(),
    })
    .eq('id', businessId)

  if (error) {
    console.error('Error al guardar configuración:', error.message)
    throw new Error('No se pudo guardar la configuración. Verificá que tengas rol owner o admin.')
  }
}
