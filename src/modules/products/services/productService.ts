
import { supabase } from '../../../lib/supabase/client'

export type ProductStatus = 'active' | 'inactive' | 'archived'

export interface Product {
  id: string
  business_id: string
  name: string
  description: string | null
  sku: string | null
  status: ProductStatus
  created_at: string
  updated_at: string
}

export interface ProductInput {
  business_id: string
  name: string
  description: string | null
  sku: string | null
  status: ProductStatus
}

export async function getProducts(businessId: string): Promise<Product[]> {
  const { data, error } = await supabase
    .from('products')
    .select('*')
    .eq('business_id', businessId)
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Error al cargar productos:', error.message)
    throw new Error('No se pudieron cargar los productos.')
  }

  return (data ?? []) as Product[]
}

export async function createProduct(input: ProductInput): Promise<Product> {
  const { data, error } = await supabase
    .from('products')
    .insert(input)
    .select()
    .single()

  if (error) {
    console.error('Error al crear producto:', error.message)
    if (error.code === '23505') {
      throw new Error('Ya existe un producto con ese código SKU.')
    }
    throw new Error('No se pudo crear el producto.')
  }

  return data as Product
}

export async function updateProduct(
  productId: string,
  businessId: string,
  input: Omit<ProductInput, 'business_id'>
): Promise<Product> {
  const { data, error } = await supabase
    .from('products')
    .update(input)
    .eq('id', productId)
    .eq('business_id', businessId)
    .select()
    .single()

  if (error) {
    console.error('Error al actualizar producto:', error.message)
    if (error.code === '23505') {
      throw new Error('Ya existe un producto con ese código SKU.')
    }
    throw new Error('No se pudo actualizar el producto.')
  }

  return data as Product
}

export async function deleteProduct(
  productId: string,
  businessId: string
): Promise<void> {
  const { error } = await supabase
    .from('products')
    .delete()
    .eq('id', productId)
    .eq('business_id', businessId)

  if (error) {
    console.error('Error al eliminar producto:', error.message)
    throw new Error('No se pudo eliminar el producto. Verificá tus permisos.')
  }
}
