import { supabase } from '../../../lib/supabase/client'

export interface ProductMaterialItem {
  id: string
  business_id: string
  product_id: string
  business_material_id: string
  quantity_used: number
  waste_percentage: number
  notes: string | null
  material_label: string
  purchase_price: number
  purchase_quantity: number
  purchase_unit: string
}

export interface ProductCostProfile {
  id: string
  business_id: string
  product_id: string
  labor_minutes: number
  hourly_rate: number
  overhead_cost: number
  packaging_cost: number
  target_margin_percent: number
  selling_price: number | null
  calculated_material_cost: number
  calculated_total_cost: number
  updated_at: string
}

export function computeMaterialLineCost(
  purchasePrice: number,
  purchaseQuantity: number,
  quantityUsed: number,
  wastePercentage: number,
): number {
  if (purchaseQuantity <= 0 || quantityUsed <= 0) return 0
  const unitCost = purchasePrice / purchaseQuantity
  const wasteFactor = 1 + Math.max(0, wastePercentage) / 100
  return Number((unitCost * quantityUsed * wasteFactor).toFixed(2))
}

export function computeLaborCost(laborMinutes: number, hourlyRate: number): number {
  if (laborMinutes <= 0 || hourlyRate <= 0) return 0
  return Number(((laborMinutes / 60) * hourlyRate).toFixed(2))
}

export function computeSuggestedPrice(totalCost: number, marginPercent: number): number {
  if (totalCost <= 0) return 0
  const safeMargin = Math.min(Math.max(marginPercent, 0), 95)
  return Number((totalCost / (1 - safeMargin / 100)).toFixed(2))
}

export async function getProductRecipe(
  businessId: string,
  productId: string,
): Promise<ProductMaterialItem[]> {
  const { data, error } = await supabase
    .from('product_materials')
    .select(`
      id,
      business_id,
      product_id,
      business_material_id,
      quantity_used,
      waste_percentage,
      notes,
      business_materials (
        custom_name,
        purchase_price,
        purchase_quantity,
        purchase_unit,
        materials ( name )
      )
    `)
    .eq('business_id', businessId)
    .eq('product_id', productId)
    .order('created_at', { ascending: true })

  if (error) {
    console.error('Error al cargar receta:', error.message)
    throw new Error('No se pudo cargar la receta de materiales del producto.')
  }

  return (data ?? []).map((row) => {
    const bm = Array.isArray(row.business_materials)
      ? row.business_materials[0]
      : row.business_materials
    const rawMat = bm?.materials
    const mat = rawMat ? (Array.isArray(rawMat) ? rawMat[0] : rawMat) : null
    return {
      id: row.id,
      business_id: row.business_id,
      product_id: row.product_id,
      business_material_id: row.business_material_id,
      quantity_used: Number(row.quantity_used),
      waste_percentage: Number(row.waste_percentage),
      notes: row.notes,
      material_label: bm?.custom_name || mat?.name || 'Insumo',
      purchase_price: Number(bm?.purchase_price ?? 0),
      purchase_quantity: Number(bm?.purchase_quantity ?? 1),
      purchase_unit: bm?.purchase_unit ?? 'unidad',
    }
  })
}

export async function addOrUpdateRecipeItem(input: {
  business_id: string
  product_id: string
  business_material_id: string
  quantity_used: number
  waste_percentage: number
  notes: string | null
}): Promise<void> {
  const { error } = await supabase
    .from('product_materials')
    .upsert(input, { onConflict: 'product_id,business_material_id' })

  if (error) {
    console.error('Error al guardar insumo en receta:', error.message)
    throw new Error('No se pudo guardar el insumo en la receta.')
  }
}

export async function removeRecipeItem(id: string, businessId: string): Promise<void> {
  const { error } = await supabase
    .from('product_materials')
    .delete()
    .eq('id', id)
    .eq('business_id', businessId)

  if (error) {
    console.error('Error al quitar insumo:', error.message)
    throw new Error('No se pudo quitar el insumo de la receta.')
  }
}

export async function getAllProductCostProfiles(
  businessId: string,
): Promise<ProductCostProfile[]> {
  const { data, error } = await supabase
    .from('product_cost_profiles')
    .select('*')
    .eq('business_id', businessId)

  if (error) {
    console.error('Error al cargar perfiles de costo:', error.message)
    throw new Error('No se pudieron cargar los perfiles de costo.')
  }

  return (data ?? []).map((row) => ({
    ...row,
    labor_minutes: Number(row.labor_minutes),
    hourly_rate: Number(row.hourly_rate),
    overhead_cost: Number(row.overhead_cost),
    packaging_cost: Number(row.packaging_cost),
    target_margin_percent: Number(row.target_margin_percent),
    selling_price: row.selling_price !== null ? Number(row.selling_price) : null,
    calculated_material_cost: Number(row.calculated_material_cost),
    calculated_total_cost: Number(row.calculated_total_cost),
  }))
}

export async function upsertProductCostProfile(input: {
  business_id: string
  product_id: string
  labor_minutes: number
  hourly_rate: number
  overhead_cost: number
  packaging_cost: number
  target_margin_percent: number
  selling_price: number | null
  calculated_material_cost: number
  calculated_total_cost: number
}): Promise<ProductCostProfile> {
  const { data, error } = await supabase
    .from('product_cost_profiles')
    .upsert(
      {
        ...input,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'product_id' },
    )
    .select()
    .single()

  if (error) {
    console.error('Error al guardar estructura de costos:', error.message)
    throw new Error('No se pudo guardar la estructura de costos.')
  }

  return data as ProductCostProfile
}
