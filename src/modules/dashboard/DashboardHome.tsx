import { useEffect, useMemo, useState } from 'react'
import {
  Package,
  Boxes,
  Wallet,
  ChartNoAxesCombined,
  Plus,
  ArrowUpRight,
  ArrowDownRight,
  Clock3,
  Calculator,
  Tags,
  Layers3,
  Sparkles,
} from 'lucide-react'
import { useAuth } from '../../auth/AuthContext'
import { formatCurrency, formatShortDate } from '../../lib/format'
import { getProducts, type Product } from '../products/services/productService'
import {
  getBusinessMaterials,
  type BusinessMaterial,
} from '../materials/services/materialService'
import {
  getAllProductCostProfiles,
  type ProductCostProfile,
} from '../costing/services/costingService'
import { getAiInferenceLogs, type AiInferenceLog } from '../reports/services/reportsService'

interface DashboardHomeProps {
  onNavigate: (page: string) => void
}

const DOT_COLORS = ['mint', 'peach', 'lavender']

export function DashboardHome({ onNavigate }: DashboardHomeProps) {
  const { business } = useAuth()
  const businessId = business?.id ?? null
  const currency = business?.currency ?? 'ARS'

  const [products, setProducts] = useState<Product[]>([])
  const [materials, setMaterials] = useState<BusinessMaterial[]>([])
  const [profiles, setProfiles] = useState<ProductCostProfile[]>([])
  const [aiLogs, setAiLogs] = useState<AiInferenceLog[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!businessId) return
    let cancelled = false

    async function load() {
      setLoading(true)
      try {
        const [prodData, matData, profData, logData] = await Promise.all([
          getProducts(businessId!),
          getBusinessMaterials(businessId!),
          getAllProductCostProfiles(businessId!),
          getAiInferenceLogs(businessId!, 5).catch(() => []),
        ])
        if (cancelled) return
        setProducts(prodData)
        setMaterials(matData)
        setProfiles(profData)
        setAiLogs(logData)
      } catch (err) {
        console.error('Error al cargar resumen del dashboard:', err)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [businessId])

  const profileMap = useMemo(
    () => new Map(profiles.map((p) => [p.product_id, p])),
    [profiles],
  )

  const metrics = useMemo(() => {
    const activeProducts = products.filter((p) => p.status === 'active').length
    const costedProfiles = profiles.filter((p) => p.calculated_total_cost > 0)
    const avgCost =
      costedProfiles.length > 0
        ? costedProfiles.reduce((acc, p) => acc + p.calculated_total_cost, 0) /
          costedProfiles.length
        : 0

    const pricedProfiles = profiles.filter(
      (p) => (p.selling_price ?? 0) > 0 && p.calculated_total_cost >= 0,
    )
    const avgMargin =
      pricedProfiles.length > 0
        ? pricedProfiles.reduce((acc, p) => {
            const price = p.selling_price ?? 0
            return acc + ((price - p.calculated_total_cost) / price) * 100
          }, 0) / pricedProfiles.length
        : 0

    return { activeProducts, avgCost, avgMargin, costedCount: costedProfiles.length }
  }, [products, profiles])

  const recentActivity = useMemo(() => {
    const items: Array<{
      id: string
      title: string
      subtitle: string
      date: string
      tone: 'teal' | 'orange' | 'blue'
      kind: 'product' | 'material' | 'ai'
    }> = []

    for (const p of products.slice(0, 2)) {
      items.push({
        id: `p-${p.id}`,
        title: 'Producto registrado',
        subtitle: p.name,
        date: p.created_at,
        tone: 'teal',
        kind: 'product',
      })
    }
    for (const m of materials.slice(0, 2)) {
      items.push({
        id: `m-${m.id}`,
        title: 'Insumo actualizado',
        subtitle: m.custom_name || m.material?.name || 'Material',
        date: m.created_at,
        tone: 'orange',
        kind: 'material',
      })
    }
    for (const log of aiLogs.slice(0, 2)) {
      items.push({
        id: `ai-${log.id}`,
        title: 'Auditoría IA ejecutada',
        subtitle: `${log.model} · ${log.total_tokens} tokens`,
        date: log.created_at,
        tone: 'blue',
        kind: 'ai',
      })
    }

    return items
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .slice(0, 4)
  }, [products, materials, aiLogs])

  return (
    <>
      <section className="welcome-section">
        <div>
          <span className="eyebrow">PANEL DE CONTROL</span>
          <h2>¡Hola! Bienvenido a {business?.name ?? 'PaperCost'}</h2>
          <p>Resumen operativo en tiempo real conectado a tu base de datos en Supabase.</p>
        </div>

        <button className="primary-button" onClick={() => onNavigate('Productos')}>
          <Plus size={18} />
          Nuevo producto
        </button>
      </section>

      <section className="stats-grid">
        <article className="stat-card">
          <div className="stat-header">
            <span>Productos registrados</span>
            <div className="stat-icon teal">
              <Package size={20} />
            </div>
          </div>

          <strong className="stat-value">{loading ? '—' : products.length}</strong>

          <div className="stat-footer">
            <span className="positive">
              <ArrowUpRight size={15} /> {metrics.activeProducts} activos
            </span>
            <span>en catálogo del taller</span>
          </div>
        </article>

        <article className="stat-card">
          <div className="stat-header">
            <span>Materiales registrados</span>
            <div className="stat-icon blue">
              <Boxes size={20} />
            </div>
          </div>

          <strong className="stat-value">{loading ? '—' : materials.length}</strong>

          <div className="stat-footer">
            <span className="neutral">Inventario</span>
            <span>insumos con precio de compra</span>
          </div>
        </article>

        <article className="stat-card">
          <div className="stat-header">
            <span>Costo promedio</span>
            <div className="stat-icon orange">
              <Wallet size={20} />
            </div>
          </div>

          <strong className="stat-value">
            {loading ? '—' : formatCurrency(metrics.avgCost, currency)}
          </strong>

          <div className="stat-footer">
            <span className="neutral">Por unidad</span>
            <span>{metrics.costedCount} producto(s) costeado(s)</span>
          </div>
        </article>

        <article className="stat-card">
          <div className="stat-header">
            <span>Margen promedio</span>
            <div className="stat-icon purple">
              <ChartNoAxesCombined size={20} />
            </div>
          </div>

          <strong className="stat-value">
            {loading ? '—' : `${metrics.avgMargin.toFixed(1)}%`}
          </strong>

          <div className="stat-footer">
            <span className="positive">
              <ArrowUpRight size={15} /> Rentabilidad
            </span>
            <span>sobre precio de venta</span>
          </div>
        </article>
      </section>

      <section className="dashboard-grid">
        <article className="panel products-panel">
          <div className="panel-heading">
            <div>
              <h3>Productos recientes</h3>
              <p>Últimos productos registrados y su estructura de costos</p>
            </div>

            <button className="text-button" onClick={() => onNavigate('Productos')}>
              Ver todos <ArrowUpRight size={15} />
            </button>
          </div>

          {products.length === 0 ? (
            <p className="demo-note">
              Todavía no hay productos cargados. Creá el primero desde la sección Productos.
            </p>
          ) : (
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>PRODUCTO</th>
                    <th>COSTO UNITARIO</th>
                    <th>PRECIO DE VENTA</th>
                    <th>ESTADO</th>
                  </tr>
                </thead>
                <tbody>
                  {products.slice(0, 5).map((product, index) => {
                    const prof = profileMap.get(product.id)
                    return (
                      <tr key={product.id}>
                        <td>
                          <div className="product-name">
                            <span
                              className={`product-dot ${DOT_COLORS[index % DOT_COLORS.length]}`}
                            />
                            {product.name}
                          </div>
                        </td>
                        <td>
                          {prof
                            ? formatCurrency(prof.calculated_total_cost, currency)
                            : 'Sin costear'}
                        </td>
                        <td>
                          {prof?.selling_price != null
                            ? formatCurrency(prof.selling_price, currency)
                            : 'Sin definir'}
                        </td>
                        <td>
                          <span className="status-badge">
                            {product.status === 'active' ? 'Activo' : product.status}
                          </span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </article>

        <article className="panel activity-panel">
          <div className="panel-heading">
            <div>
              <h3>Actividad reciente</h3>
              <p>Movimientos reales de tu emprendimiento</p>
            </div>

            <Clock3 size={19} className="muted-icon" />
          </div>

          {recentActivity.length === 0 ? (
            <p className="demo-note">Sin movimientos recientes registrados.</p>
          ) : (
            recentActivity.map((item) => (
              <div className="activity-item" key={item.id}>
                <div className={`activity-icon ${item.tone}`}>
                  {item.kind === 'product' ? (
                    <Package size={17} />
                  ) : item.kind === 'material' ? (
                    <Layers3 size={17} />
                  ) : (
                    <Sparkles size={17} />
                  )}
                </div>

                <div>
                  <strong>{item.title}</strong>
                  <span>{item.subtitle}</span>
                  <small>{formatShortDate(item.date)}</small>
                </div>
              </div>
            ))
          )}
        </article>
      </section>

      <section className="bottom-grid">
        <article className="quick-card">
          <div className="quick-icon">
            <Calculator size={22} />
          </div>

          <div>
            <h3>Calculá tus costos</h3>
            <p>Armá la receta de insumos, desperdicio y mano de obra por producto.</p>
          </div>

          <button
            className="quick-action"
            aria-label="Ir a calculadora"
            onClick={() => onNavigate('Calculadora de costos')}
          >
            <ArrowUpRight size={20} />
          </button>
        </article>

        <article className="quick-card">
          <div className="quick-icon orange">
            <Tags size={22} />
          </div>

          <div>
            <h3>Definí tus precios con IA</h3>
            <p>Analizá márgenes y consultá al Asistente IA PaperCost.</p>
          </div>

          <button
            className="quick-action"
            aria-label="Ir a precios"
            onClick={() => onNavigate('Precios y rentabilidad')}
          >
            <ArrowDownRight size={20} />
          </button>
        </article>
      </section>

      <footer className="page-footer">
        <span>PaperCost · Gestión inteligente para emprendimientos papercraft</span>
        <span>Producción · 2026</span>
      </footer>
    </>
  )
}
