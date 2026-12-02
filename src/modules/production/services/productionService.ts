import { supabase } from '../../../lib/supabase/client'

export type ProductionStatus = 'planned' | 'in_progress' | 'completed' | 'cancelled'

export interface ProductionOrder {
  id: string
  business_id: string
  product_id: string
  product_name: string
  product_sku: string | null
  quantity: number
  status: ProductionStatus
  scheduled_date: string
  completed_at: string | null
  estimated_total_cost: number
  notes: string | null
  created_at: string
}

export async function getProductionOrders(businessId: string): Promise<ProductionOrder[]> {
  const { data, error } = await supabase
    .from('production_orders')
    .select(`
      id,
      business_id,
      product_id,
      quantity,
      status,
      scheduled_date,
      completed_at,
      estimated_total_cost,
      notes,
      created_at,
      products ( name, sku )
    `)
    .eq('business_id', businessId)
    .order('scheduled_date', { ascending: false })
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Error al cargar órdenes de producción:', error.message)
    throw new Error('No se pudieron cargar las órdenes de producción.')
  }

  return (data ?? []).map((row) => {
    const product = Array.isArray(row.products) ? row.products[0] : row.products
    return {
      id: row.id,
      business_id: row.business_id,
      product_id: row.product_id,
      product_name: product?.name ?? 'Producto',
      product_sku: product?.sku ?? null,
      quantity: Number(row.quantity),
      status: row.status as ProductionStatus,
      scheduled_date: row.scheduled_date,
      completed_at: row.completed_at,
      estimated_total_cost: Number(row.estimated_total_cost),
      notes: row.notes,
      created_at: row.created_at,
    }
  })
}

export async function createProductionOrder(input: {
  business_id: string
  product_id: string
  quantity: number
  scheduled_date: string
  estimated_total_cost: number
  notes: string | null
}): Promise<void> {
  const { error } = await supabase.from('production_orders').insert(input)
  if (error) {
    console.error('Error al crear orden de producción:', error.message)
    throw new Error('No se pudo crear la orden de producción.')
  }
}

export async function updateProductionOrderStatus(
  id: string,
  businessId: string,
  status: ProductionStatus,
): Promise<void> {
  const { error } = await supabase
    .from('production_orders')
    .update({
      status,
      completed_at: status === 'completed' ? new Date().toISOString() : null,
      updated_at: new Date().toISOString(),
    })
    .eq('id', id)
    .eq('business_id', businessId)

  if (error) {
    console.error('Error al actualizar estado de producción:', error.message)
    throw new Error('No se pudo actualizar el estado del lote.')
  }
}

export async function deleteProductionOrder(id: string, businessId: string): Promise<void> {
  const { error } = await supabase
    .from('production_orders')
    .delete()
    .eq('id', id)
    .eq('business_id', businessId)

  if (error) {
    console.error('Error al eliminar orden de producción:', error.message)
    throw new Error('No se pudo eliminar el lote. Verificá tus permisos.')
  }
}
