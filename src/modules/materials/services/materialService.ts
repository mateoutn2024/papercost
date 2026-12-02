import { supabase } from '../../../lib/supabase/client'

export interface Material {
  id: string
  name: string
  category: string
  brand: string | null
  grammage: number | null
  width_mm: number | null
  height_mm: number | null
  thickness_mm: number | null
  base_unit: string
  description: string | null
  created_at: string
}

export interface BusinessMaterial {
  id: string
  business_id: string
  material_id: string | null
  custom_name: string | null
  purchase_price: number
  purchase_quantity: number
  purchase_unit: string
  currency: string
  purchase_date: string
  notes: string | null
  created_at: string
  material: {
    name: string
    category: string
    base_unit: string
  } | null
}

export interface BusinessMaterialInput {
  business_id: string
  material_id: string | null
  custom_name: string | null
  purchase_price: number
  purchase_quantity: number
  purchase_unit: string
  currency: string
  purchase_date: string
  notes: string | null
}

export async function getMaterials(): Promise<Material[]> {
  const { data, error } = await supabase
    .from('materials')
    .select('*')
    .order('category')
    .order('name')

  if (error) throw new Error('No se pudo cargar el catálogo de materiales.')
  return data ?? []
}

export async function getBusinessMaterials(
  businessId: string,
): Promise<BusinessMaterial[]> {
  const { data, error } = await supabase
    .from('business_materials')
    .select(`
      id,
      business_id,
      material_id,
      custom_name,
      purchase_price,
      purchase_quantity,
      purchase_unit,
      currency,
      purchase_date,
      notes,
      created_at,
      materials (
        name,
        category,
        base_unit
      )
    `)
    .eq('business_id', businessId)
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Error al cargar insumos:', error.message)
    throw new Error('No se pudieron cargar los insumos del emprendimiento.')
  }

  return (data ?? []).map((item) => ({
    ...item,
    material: Array.isArray(item.materials)
      ? item.materials[0] ?? null
      : item.materials,
  })) as BusinessMaterial[]
}

export async function createBusinessMaterial(
  input: BusinessMaterialInput,
): Promise<void> {
  const { error } = await supabase
    .from('business_materials')
    .insert(input)

  if (error) {
    console.error('Error al crear insumo:', error.message)
    throw new Error('No se pudo guardar el insumo.')
  }
}

export async function updateBusinessMaterial(
  id: string,
  businessId: string,
  input: Omit<BusinessMaterialInput, 'business_id'>,
): Promise<void> {
  const { error } = await supabase
    .from('business_materials')
    .update(input)
    .eq('id', id)
    .eq('business_id', businessId)

  if (error) {
    console.error('Error al actualizar insumo:', error.message)
    throw new Error('No se pudo actualizar el insumo.')
  }
}

export async function deleteBusinessMaterial(
  id: string,
  businessId: string,
): Promise<void> {
  const { error } = await supabase
    .from('business_materials')
    .delete()
    .eq('id', id)
    .eq('business_id', businessId)

  if (error) {
    console.error('Error al eliminar insumo:', error.message)
    throw new Error('No se pudo eliminar el insumo. Verificá tus permisos.')
  }
}