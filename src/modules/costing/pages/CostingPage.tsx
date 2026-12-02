import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  Calculator,
  Plus,
  Trash2,
  Save,
  AlertCircle,
  CheckCircle2,
  Layers3,
} from 'lucide-react'
import { useAuth } from '../../../auth/AuthContext'
import { formatCurrency } from '../../../lib/format'
import { getProducts, type Product } from '../../products/services/productService'
import {
  getBusinessMaterials,
  type BusinessMaterial,
} from '../../materials/services/materialService'
import {
  addOrUpdateRecipeItem,
  computeLaborCost,
  computeMaterialLineCost,
  computeSuggestedPrice,
  getAllProductCostProfiles,
  getProductRecipe,
  removeRecipeItem,
  upsertProductCostProfile,
  type ProductCostProfile,
  type ProductMaterialItem,
} from '../services/costingService'
import './Costing.css'

export default function CostingPage() {
  const { business } = useAuth()
  const businessId = business?.id ?? null
  const currency = business?.currency ?? 'ARS'
  const canEdit = ['owner', 'admin', 'editor'].includes(business?.role ?? '')

  const [products, setProducts] = useState<Product[]>([])
  const [materials, setMaterials] = useState<BusinessMaterial[]>([])
  const [profiles, setProfiles] = useState<ProductCostProfile[]>([])
  const [selectedProductId, setSelectedProductId] = useState('')
  const [recipe, setRecipe] = useState<ProductMaterialItem[]>([])

  const [selectedMaterialId, setSelectedMaterialId] = useState('')
  const [quantityUsed, setQuantityUsed] = useState('1')
  const [wastePercent, setWastePercent] = useState('5')

  const [laborMinutes, setLaborMinutes] = useState('30')
  const [hourlyRate, setHourlyRate] = useState('3500')
  const [overheadCost, setOverheadCost] = useState('350')
  const [packagingCost, setPackagingCost] = useState('450')
  const [targetMargin, setTargetMargin] = useState('40')

  const [loading, setLoading] = useState(true)
  const [savingRecipe, setSavingRecipe] = useState(false)
  const [savingProfile, setSavingProfile] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    if (!businessId) return
    let cancelled = false

    async function loadBase() {
      setLoading(true)
      setError('')
      try {
        const [productsData, materialsData, profilesData] = await Promise.all([
          getProducts(businessId!),
          getBusinessMaterials(businessId!),
          getAllProductCostProfiles(businessId!),
        ])
        if (cancelled) return
        setProducts(productsData)
        setMaterials(materialsData)
        setProfiles(profilesData)
        if (productsData.length > 0) {
          setSelectedProductId((prev) => prev || productsData[0].id)
        }
        if (materialsData.length > 0) {
          setSelectedMaterialId((prev) => prev || materialsData[0].id)
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'No se pudieron cargar los datos de costeo.')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void loadBase()
    return () => {
      cancelled = true
    }
  }, [businessId])

  useEffect(() => {
    if (!businessId || !selectedProductId) return
    let cancelled = false

    async function loadProductDetails() {
      try {
        const recipeData = await getProductRecipe(businessId!, selectedProductId)
        if (cancelled) return
        setRecipe(recipeData)
        const existingProfile = profiles.find((p) => p.product_id === selectedProductId)
        if (existingProfile) {
          setLaborMinutes(String(existingProfile.labor_minutes))
          setHourlyRate(String(existingProfile.hourly_rate))
          setOverheadCost(String(existingProfile.overhead_cost))
          setPackagingCost(String(existingProfile.packaging_cost))
          setTargetMargin(String(existingProfile.target_margin_percent))
        } else {
          setLaborMinutes('30')
          setHourlyRate('3500')
          setOverheadCost('350')
          setPackagingCost('450')
          setTargetMargin('40')
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Error al cargar receta.')
        }
      }
    }

    void loadProductDetails()
    return () => {
      cancelled = true
    }
  }, [businessId, selectedProductId, profiles])

  const materialCostTotal = useMemo(() => {
    return recipe.reduce(
      (acc, item) =>
        acc +
        computeMaterialLineCost(
          item.purchase_price,
          item.purchase_quantity,
          item.quantity_used,
          item.waste_percentage,
        ),
      0,
    )
  }, [recipe])

  const laborCostTotal = computeLaborCost(Number(laborMinutes) || 0, Number(hourlyRate) || 0)
  const overheadNumeric = Math.max(0, Number(overheadCost) || 0)
  const packagingNumeric = Math.max(0, Number(packagingCost) || 0)
  const totalUnitCost = Number(
    (materialCostTotal + laborCostTotal + overheadNumeric + packagingNumeric).toFixed(2),
  )
  const suggestedPrice = computeSuggestedPrice(totalUnitCost, Number(targetMargin) || 0)

  async function handleAddMaterial(event: FormEvent) {
    event.preventDefault()
    if (!businessId || !selectedProductId || !selectedMaterialId) return

    const qty = Number(quantityUsed)
    const waste = Number(wastePercent)
    if (!Number.isFinite(qty) || qty <= 0) {
      setError('La cantidad utilizada en la receta debe ser mayor a cero.')
      return
    }
    if (!Number.isFinite(waste) || waste < 0 || waste > 100) {
      setError('El porcentaje de desperdicio debe estar entre 0 y 100.')
      return
    }

    setSavingRecipe(true)
    setError('')
    setNotice('')
    try {
      await addOrUpdateRecipeItem({
        business_id: businessId,
        product_id: selectedProductId,
        business_material_id: selectedMaterialId,
        quantity_used: qty,
        waste_percentage: waste,
        notes: null,
      })
      const updated = await getProductRecipe(businessId, selectedProductId)
      setRecipe(updated)
      setNotice('Insumo actualizado en la receta del producto.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo agregar el insumo.')
    } finally {
      setSavingRecipe(false)
    }
  }

  async function handleRemoveMaterial(id: string) {
    if (!businessId || !selectedProductId) return
    setError('')
    setNotice('')
    try {
      await removeRecipeItem(id, businessId)
      setRecipe((prev) => prev.filter((item) => item.id !== id))
      setNotice('Insumo eliminado de la receta.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo quitar el insumo.')
    }
  }

  async function handleSaveProfile(event: FormEvent) {
    event.preventDefault()
    if (!businessId || !selectedProductId) return

    const mins = Number(laborMinutes)
    const rate = Number(hourlyRate)
    const margin = Number(targetMargin)

    if (!Number.isFinite(mins) || mins < 0 || !Number.isFinite(rate) || rate < 0) {
      setError('Verificá los valores de mano de obra (deben ser mayores o iguales a cero).')
      return
    }
    if (!Number.isFinite(margin) || margin < 0 || margin >= 95) {
      setError('El margen objetivo debe estar entre 0% y 94%.')
      return
    }

    setSavingProfile(true)
    setError('')
    setNotice('')
    try {
      const existing = profiles.find((p) => p.product_id === selectedProductId)
      const saved = await upsertProductCostProfile({
        business_id: businessId,
        product_id: selectedProductId,
        labor_minutes: Math.round(mins),
        hourly_rate: rate,
        overhead_cost: overheadNumeric,
        packaging_cost: packagingNumeric,
        target_margin_percent: margin,
        selling_price: existing?.selling_price ?? suggestedPrice,
        calculated_material_cost: Number(materialCostTotal.toFixed(2)),
        calculated_total_cost: totalUnitCost,
      })

      setProfiles((prev) => {
        const withoutCurrent = prev.filter((p) => p.product_id !== selectedProductId)
        return [...withoutCurrent, saved]
      })
      setNotice('Estructura de costos guardada en Supabase.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el perfil de costos.')
    } finally {
      setSavingProfile(false)
    }
  }

  if (loading) {
    return <div className="costing-state">Cargando calculadora de costos...</div>
  }

  if (products.length === 0) {
    return (
      <div className="costing-page">
        <div className="costing-empty">
          <Calculator size={36} />
          <h3>Necesitás al menos un producto registrado</h3>
          <p>Creá un producto en la sección Productos para armar su receta de insumos y costos.</p>
        </div>
      </div>
    )
  }

  return (
    <div className="costing-page">
      <div className="costing-heading">
        <div>
          <span className="eyebrow">COSTEO UNITARIO REAL</span>
          <h2>Calculadora de costos</h2>
          <p>
            Calculá materiales con desperdicio, mano de obra, packaging e indirectos por producto.
          </p>
        </div>

        <div className="costing-product-picker">
          <label htmlFor="costing-product-select">Producto seleccionado</label>
          <select
            id="costing-product-select"
            value={selectedProductId}
            onChange={(e) => {
              setSelectedProductId(e.target.value)
              setNotice('')
              setError('')
            }}
          >
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} {p.sku ? `(${p.sku})` : ''}
              </option>
            ))}
          </select>
        </div>
      </div>

      {error && (
        <div className="costing-alert error" role="alert">
          <AlertCircle size={17} />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="costing-alert success" role="status">
          <CheckCircle2 size={17} />
          <span>{notice}</span>
        </div>
      )}

      <div className="costing-summary-grid">
        <article className="costing-kpi">
          <span>Costo de materiales</span>
          <strong>{formatCurrency(materialCostTotal, currency)}</strong>
          <small>{recipe.length} insumo(s) en receta</small>
        </article>
        <article className="costing-kpi">
          <span>Mano de obra</span>
          <strong>{formatCurrency(laborCostTotal, currency)}</strong>
          <small>{laborMinutes || 0} min · {formatCurrency(Number(hourlyRate) || 0, currency)}/h</small>
        </article>
        <article className="costing-kpi">
          <span>Indirectos + empaque</span>
          <strong>{formatCurrency(overheadNumeric + packagingNumeric, currency)}</strong>
          <small>Desgaste plotter, luz y caja</small>
        </article>
        <article className="costing-kpi highlight">
          <span>Costo unitario total</span>
          <strong>{formatCurrency(totalUnitCost, currency)}</strong>
          <small>Sugerido ({targetMargin}% margen): {formatCurrency(suggestedPrice, currency)}</small>
        </article>
      </div>

      <div className="costing-grid">
        <section className="costing-card">
          <div className="costing-card-header">
            <div>
              <h3>Receta de insumos (BOM)</h3>
              <p>Agregá los materiales consumidos por unidad fabricada.</p>
            </div>
            <Layers3 size={18} />
          </div>

          {materials.length === 0 ? (
            <p className="costing-muted">
              No tenés materiales cargados todavía. Cargalos en la sección Materiales.
            </p>
          ) : (
            canEdit && (
              <form className="costing-recipe-form" onSubmit={handleAddMaterial}>
                <select
                  value={selectedMaterialId}
                  onChange={(e) => setSelectedMaterialId(e.target.value)}
                  aria-label="Seleccionar material"
                >
                  {materials.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.custom_name || m.material?.name} (
                      {formatCurrency(m.purchase_price / Math.max(m.purchase_quantity, 1), currency)}/
                      {m.purchase_unit})
                    </option>
                  ))}
                </select>

                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={quantityUsed}
                  onChange={(e) => setQuantityUsed(e.target.value)}
                  placeholder="Cant."
                  title="Cantidad usada por unidad"
                />

                <input
                  type="number"
                  step="0.5"
                  min="0"
                  max="100"
                  value={wastePercent}
                  onChange={(e) => setWastePercent(e.target.value)}
                  placeholder="% Desp."
                  title="Porcentaje de desperdicio"
                />

                <button
                  type="submit"
                  className="costing-btn-primary"
                  disabled={savingRecipe}
                >
                  <Plus size={16} />
                  {savingRecipe ? 'Agregando...' : 'Agregar'}
                </button>
              </form>
            )
          )}

          {recipe.length === 0 ? (
            <div className="costing-empty-recipe">
              Este producto todavía no tiene insumos asociados.
            </div>
          ) : (
            <div className="costing-table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>INSUMO</th>
                    <th>CANTIDAD</th>
                    <th>DESPERDICIO</th>
                    <th>COSTO LINEA</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {recipe.map((item) => {
                    const lineCost = computeMaterialLineCost(
                      item.purchase_price,
                      item.purchase_quantity,
                      item.quantity_used,
                      item.waste_percentage,
                    )
                    return (
                      <tr key={item.id}>
                        <td>
                          <strong>{item.material_label}</strong>
                          <small>
                            Compra: {formatCurrency(item.purchase_price, currency)} x{' '}
                            {item.purchase_quantity} {item.purchase_unit}
                          </small>
                        </td>
                        <td>
                          {item.quantity_used} {item.purchase_unit}
                        </td>
                        <td>{item.waste_percentage}%</td>
                        <td>
                          <strong>{formatCurrency(lineCost, currency)}</strong>
                        </td>
                        <td>
                          {canEdit && (
                            <button
                              type="button"
                              className="costing-icon-del"
                              onClick={() => void handleRemoveMaterial(item.id)}
                              aria-label={`Quitar ${item.material_label}`}
                            >
                              <Trash2 size={15} />
                            </button>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section className="costing-card">
          <div className="costing-card-header">
            <div>
              <h3>Mano de obra e indirectos</h3>
              <p>Completá los costos operativos para consolidar el costo unitario.</p>
            </div>
            <Calculator size={18} />
          </div>

          <form className="costing-profile-form" onSubmit={handleSaveProfile}>
            <div className="costing-field">
              <label htmlFor="labor-minutes">Tiempo de armado y corte (minutos)</label>
              <input
                id="labor-minutes"
                type="number"
                min="0"
                value={laborMinutes}
                onChange={(e) => setLaborMinutes(e.target.value)}
                disabled={!canEdit}
              />
            </div>

            <div className="costing-field">
              <label htmlFor="hourly-rate">Valor hora de trabajo ({currency})</label>
              <input
                id="hourly-rate"
                type="number"
                min="0"
                step="50"
                value={hourlyRate}
                onChange={(e) => setHourlyRate(e.target.value)}
                disabled={!canEdit}
              />
            </div>

            <div className="costing-field">
              <label htmlFor="overhead-cost">Costos indirectos / energía / cuchillas ({currency})</label>
              <input
                id="overhead-cost"
                type="number"
                min="0"
                step="50"
                value={overheadCost}
                onChange={(e) => setOverheadCost(e.target.value)}
                disabled={!canEdit}
              />
            </div>

            <div className="costing-field">
              <label htmlFor="packaging-cost">Packaging y etiquetas ({currency})</label>
              <input
                id="packaging-cost"
                type="number"
                min="0"
                step="50"
                value={packagingCost}
                onChange={(e) => setPackagingCost(e.target.value)}
                disabled={!canEdit}
              />
            </div>

            <div className="costing-field">
              <label htmlFor="target-margin">Margen objetivo (%)</label>
              <input
                id="target-margin"
                type="number"
                min="0"
                max="94"
                step="1"
                value={targetMargin}
                onChange={(e) => setTargetMargin(e.target.value)}
                disabled={!canEdit}
              />
            </div>

            {canEdit && (
              <button
                type="submit"
                className="costing-btn-primary full"
                disabled={savingProfile}
              >
                <Save size={16} />
                {savingProfile ? 'Guardando estructura...' : 'Guardar estructura de costos'}
              </button>
            )}
          </form>
        </section>
      </div>
    </div>
  )
}
