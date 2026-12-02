import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Factory, Plus, Trash2, AlertCircle, CheckCircle2 } from 'lucide-react'
import { useAuth } from '../../../auth/AuthContext'
import { formatCurrency } from '../../../lib/format'
import { getProducts, type Product } from '../../products/services/productService'
import {
  getAllProductCostProfiles,
  type ProductCostProfile,
} from '../../costing/services/costingService'
import {
  createProductionOrder,
  deleteProductionOrder,
  getProductionOrders,
  updateProductionOrderStatus,
  type ProductionOrder,
  type ProductionStatus,
} from '../services/productionService'
import './Production.css'

const STATUS_LABELS: Record<ProductionStatus, string> = {
  planned: 'Planificada',
  in_progress: 'En proceso',
  completed: 'Completada',
  cancelled: 'Cancelada',
}

export default function ProductionPage() {
  const { business } = useAuth()
  const businessId = business?.id ?? null
  const currency = business?.currency ?? 'ARS'
  const canEdit = ['owner', 'admin', 'editor'].includes(business?.role ?? '')
  const canDelete = ['owner', 'admin'].includes(business?.role ?? '')

  const [orders, setOrders] = useState<ProductionOrder[]>([])
  const [products, setProducts] = useState<Product[]>([])
  const [profiles, setProfiles] = useState<ProductCostProfile[]>([])

  const [productId, setProductId] = useState('')
  const [quantity, setQuantity] = useState('10')
  const [scheduledDate, setScheduledDate] = useState(new Date().toISOString().slice(0, 10))
  const [notes, setNotes] = useState('')

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function refreshOrders(id: string) {
    const data = await getProductionOrders(id)
    setOrders(data)
  }

  useEffect(() => {
    if (!businessId) return
    let cancelled = false

    async function load() {
      setLoading(true)
      setError('')
      try {
        const [ordersData, productsData, profilesData] = await Promise.all([
          getProductionOrders(businessId!),
          getProducts(businessId!),
          getAllProductCostProfiles(businessId!),
        ])
        if (cancelled) return
        setOrders(ordersData)
        setProducts(productsData)
        setProfiles(profilesData)
        if (productsData.length > 0) {
          setProductId((prev) => prev || productsData[0].id)
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'No se pudo cargar producción.')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [businessId])

  const unitCostByProduct = useMemo(
    () => new Map(profiles.map((p) => [p.product_id, p.calculated_total_cost])),
    [profiles],
  )

  const estimatedBatchCost =
    (unitCostByProduct.get(productId) ?? 0) * Math.max(0, Number(quantity) || 0)

  async function handleCreateOrder(event: FormEvent) {
    event.preventDefault()
    if (!businessId || !productId) return

    const qty = Number(quantity)
    if (!Number.isInteger(qty) || qty <= 0) {
      setError('La cantidad del lote debe ser un número entero mayor a cero.')
      return
    }

    setSaving(true)
    setError('')
    setNotice('')
    try {
      await createProductionOrder({
        business_id: businessId,
        product_id: productId,
        quantity: qty,
        scheduled_date: scheduledDate,
        estimated_total_cost: Number(estimatedBatchCost.toFixed(2)),
        notes: notes.trim() || null,
      })
      await refreshOrders(businessId)
      setNotes('')
      setNotice('Lote de producción registrado.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo registrar el lote.')
    } finally {
      setSaving(false)
    }
  }

  async function handleStatusChange(orderId: string, nextStatus: ProductionStatus) {
    if (!businessId) return
    setError('')
    setNotice('')
    try {
      await updateProductionOrderStatus(orderId, businessId, nextStatus)
      await refreshOrders(businessId)
      setNotice(`Estado actualizado a "${STATUS_LABELS[nextStatus]}".`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cambiar el estado.')
    }
  }

  async function handleDelete(orderId: string) {
    if (!businessId) return
    setError('')
    setNotice('')
    try {
      await deleteProductionOrder(orderId, businessId)
      setOrders((prev) => prev.filter((o) => o.id !== orderId))
      setNotice('Lote eliminado.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo eliminar el lote.')
    }
  }

  if (loading) {
    return <div className="production-state">Cargando órdenes de producción...</div>
  }

  const activeUnits = orders
    .filter((o) => o.status === 'planned' || o.status === 'in_progress')
    .reduce((acc, o) => acc + o.quantity, 0)
  const completedUnits = orders
    .filter((o) => o.status === 'completed')
    .reduce((acc, o) => acc + o.quantity, 0)

  return (
    <div className="production-page">
      <div className="production-heading">
        <div>
          <span className="eyebrow">PLANIFICACIÓN DE TALLER</span>
          <h2>Producción</h2>
          <p>Programá lotes de fabricación, controlá avance y estimá costos de tanda.</p>
        </div>
      </div>

      {error && (
        <div className="production-alert error" role="alert">
          <AlertCircle size={17} />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="production-alert success" role="status">
          <CheckCircle2 size={17} />
          <span>{notice}</span>
        </div>
      )}

      <div className="production-kpis">
        <article className="production-kpi">
          <span>Lotes registrados</span>
          <strong>{orders.length}</strong>
        </article>
        <article className="production-kpi">
          <span>Unidades en cola / curso</span>
          <strong>{activeUnits}</strong>
        </article>
        <article className="production-kpi">
          <span>Unidades completadas</span>
          <strong>{completedUnits}</strong>
        </article>
      </div>

      {canEdit && products.length > 0 && (
        <form className="production-form-card" onSubmit={handleCreateOrder}>
          <div className="production-form-title">
            <Factory size={18} />
            <h3>Nuevo lote de producción</h3>
          </div>

          <div className="production-form-grid">
            <div>
              <label htmlFor="prod-order-product">Producto</label>
              <select
                id="prod-order-product"
                value={productId}
                onChange={(e) => setProductId(e.target.value)}
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="prod-order-qty">Unidades</label>
              <input
                id="prod-order-qty"
                type="number"
                min="1"
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="prod-order-date">Fecha programada</label>
              <input
                id="prod-order-date"
                type="date"
                value={scheduledDate}
                onChange={(e) => setScheduledDate(e.target.value)}
              />
            </div>

            <div>
              <label htmlFor="prod-order-notes">Notas</label>
              <input
                id="prod-order-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ej: Pedido feria / cliente"
              />
            </div>
          </div>

          <div className="production-form-footer">
            <span>
              Costo estimado del lote:{' '}
              <strong>{formatCurrency(estimatedBatchCost, currency)}</strong>
            </span>
            <button type="submit" className="production-btn" disabled={saving}>
              <Plus size={16} />
              {saving ? 'Creando lote...' : 'Programar lote'}
            </button>
          </div>
        </form>
      )}

      <section className="production-table-card">
        <h3>Historial de lotes</h3>
        {orders.length === 0 ? (
          <p className="production-muted">Todavía no registraste órdenes de producción.</p>
        ) : (
          <div className="production-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>PRODUCTO</th>
                  <th>CANTIDAD</th>
                  <th>FECHA</th>
                  <th>COSTO EST. LOTE</th>
                  <th>ESTADO</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr key={order.id}>
                    <td>
                      <strong>{order.product_name}</strong>
                      {order.notes && <small>{order.notes}</small>}
                    </td>
                    <td>{order.quantity} u.</td>
                    <td>{order.scheduled_date}</td>
                    <td>{formatCurrency(order.estimated_total_cost, currency)}</td>
                    <td>
                      <select
                        className={`production-status ${order.status}`}
                        value={order.status}
                        disabled={!canEdit}
                        onChange={(e) =>
                          void handleStatusChange(order.id, e.target.value as ProductionStatus)
                        }
                      >
                        <option value="planned">Planificada</option>
                        <option value="in_progress">En proceso</option>
                        <option value="completed">Completada</option>
                        <option value="cancelled">Cancelada</option>
                      </select>
                    </td>
                    <td>
                      {canDelete && (
                        <button
                          type="button"
                          className="production-del"
                          onClick={() => void handleDelete(order.id)}
                          aria-label="Eliminar lote"
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
