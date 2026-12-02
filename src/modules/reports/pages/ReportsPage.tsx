import { useEffect, useMemo, useState } from 'react'
import {
  ChartNoAxesCombined,
  Cpu,
  ExternalLink,
  RefreshCw,
  ShieldAlert,
  Copy,
  Check,
} from 'lucide-react'
import { useAuth } from '../../../auth/AuthContext'
import { formatCurrency, formatShortDate } from '../../../lib/format'
import { getProducts, type Product } from '../../products/services/productService'
import {
  getAllProductCostProfiles,
  type ProductCostProfile,
} from '../../costing/services/costingService'
import {
  getProductionOrders,
  type ProductionOrder,
} from '../../production/services/productionService'
import { getAiInferenceLogs, type AiInferenceLog } from '../services/reportsService'
import './Reports.css'

export default function ReportsPage() {
  const { business } = useAuth()
  const businessId = business?.id ?? null
  const currency = business?.currency ?? 'ARS'

  const [products, setProducts] = useState<Product[]>([])
  const [profiles, setProfiles] = useState<ProductCostProfile[]>([])
  const [orders, setOrders] = useState<ProductionOrder[]>([])
  const [aiLogs, setAiLogs] = useState<AiInferenceLog[]>([])
  const [selectedLogId, setSelectedLogId] = useState<string | null>(null)
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const openApiUrl = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ai-cost-advisor?spec=openapi`

  async function loadReports() {
    if (!businessId) return
    setLoading(true)
    setError('')
    try {
      const [prodData, profData, orderData, logData] = await Promise.all([
        getProducts(businessId),
        getAllProductCostProfiles(businessId),
        getProductionOrders(businessId),
        getAiInferenceLogs(businessId),
      ])
      setProducts(prodData)
      setProfiles(profData)
      setOrders(orderData)
      setAiLogs(logData)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron cargar los reportes.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!businessId) return
    let cancelled = false

    async function fetchReports() {
      try {
        const [prodData, profData, orderData, logData] = await Promise.all([
          getProducts(businessId!),
          getAllProductCostProfiles(businessId!),
          getProductionOrders(businessId!),
          getAiInferenceLogs(businessId!),
        ])
        if (cancelled) return
        setProducts(prodData)
        setProfiles(profData)
        setOrders(orderData)
        setAiLogs(logData)
        setError('')
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'No se pudieron cargar los reportes.')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void fetchReports()
    return () => {
      cancelled = true
    }
  }, [businessId])

  const profitabilityRows = useMemo(() => {
    const profileMap = new Map(profiles.map((p) => [p.product_id, p]))
    return products
      .map((product) => {
        const prof = profileMap.get(product.id)
        const cost = prof?.calculated_total_cost ?? 0
        const price = prof?.selling_price ?? 0
        const margin = price > 0 ? ((price - cost) / price) * 100 : 0
        return {
          id: product.id,
          name: product.name,
          cost,
          price,
          profit: price - cost,
          margin,
        }
      })
      .sort((a, b) => b.profit - a.profit)
  }, [products, profiles])

  const siliconStats = useMemo(() => {
    const okLogs = aiLogs.filter((l) => l.http_status === 200)
    const avgLatency =
      okLogs.length > 0
        ? Math.round(okLogs.reduce((acc, l) => acc + l.latency_ms, 0) / okLogs.length)
        : 0
    const totalTokens = aiLogs.reduce((acc, l) => acc + l.total_tokens, 0)
    const totalUsd = aiLogs.reduce((acc, l) => acc + l.estimated_cost_usd, 0)
    const blockedCount = aiLogs.filter(
      (l) => l.prompt_injection_blocked || l.http_status === 429,
    ).length
    return {
      totalRequests: aiLogs.length,
      avgLatency,
      totalTokens,
      totalUsd,
      blockedCount,
    }
  }, [aiLogs])

  const completedCostTotal = orders
    .filter((o) => o.status === 'completed')
    .reduce((acc, o) => acc + o.estimated_total_cost, 0)

  const selectedLog = aiLogs.find((l) => l.id === selectedLogId) ?? aiLogs[0] ?? null

  async function handleCopyTrace(log: AiInferenceLog) {
    const trace = JSON.stringify(
      {
        timestamp: log.created_at,
        endpoint: `/functions/v1/${log.endpoint}`,
        httpStatus: log.http_status,
        model: log.model,
        action: log.action,
        latencyMs: log.latency_ms,
        tokens: {
          prompt: log.prompt_tokens,
          completion: log.completion_tokens,
          total: log.total_tokens,
        },
        estimatedCostUsd: log.estimated_cost_usd,
        promptInjectionBlocked: log.prompt_injection_blocked,
        payload: log.request_payload,
        responseSummary: log.response_summary,
      },
      null,
      2,
    )
    await navigator.clipboard.writeText(trace)
    setCopiedId(log.id)
    setTimeout(() => setCopiedId(null), 2000)
  }

  if (loading) {
    return <div className="reports-state">Cargando reportes y telemetría de silicio...</div>
  }

  return (
    <div className="reports-page">
      <div className="reports-heading">
        <div>
          <span className="eyebrow">ANALÍTICA Y AUDITORÍA DE SILICIO</span>
          <h2>Reportes y telemetría IA</h2>
          <p>
            Rentabilidad consolidada del catálogo y trazas reales de producción de la Edge
            Function.
          </p>
        </div>

        <div className="reports-actions">
          <a
            href="/swagger.html"
            target="_blank"
            rel="noreferrer"
            className="reports-link-btn"
          >
            <ExternalLink size={15} />
            Swagger UI
          </a>
          <a
            href={openApiUrl}
            target="_blank"
            rel="noreferrer"
            className="reports-refresh-btn"
            style={{ textDecoration: 'none' }}
          >
            <ExternalLink size={15} />
            OpenAPI JSON
          </a>
          <button
            type="button"
            className="reports-refresh-btn"
            onClick={() => void loadReports()}
          >
            <RefreshCw size={15} />
            Actualizar
          </button>
        </div>
      </div>

      {error && <div className="reports-error">{error}</div>}

      <div className="reports-kpis">
        <article className="reports-kpi">
          <span>Llamadas IA registradas</span>
          <strong>{siliconStats.totalRequests}</strong>
          <small>{siliconStats.blockedCount} bloqueadas por OWASP</small>
        </article>
        <article className="reports-kpi">
          <span>Latencia media (HTTP 200)</span>
          <strong>{siliconStats.avgLatency} ms</strong>
          <small>{aiLogs[0]?.model || 'LLM vía Edge Function'}</small>
        </article>
        <article className="reports-kpi">
          <span>Tokens acumulados</span>
          <strong>{siliconStats.totalTokens.toLocaleString('es-AR')}</strong>
          <small>Costo est. US$ {siliconStats.totalUsd.toFixed(5)}</small>
        </article>
        <article className="reports-kpi">
          <span>Producción completada</span>
          <strong>{formatCurrency(completedCostTotal, currency)}</strong>
          <small>{orders.filter((o) => o.status === 'completed').length} lotes cerrados</small>
        </article>
      </div>

      <section className="reports-card">
        <div className="reports-card-head">
          <div>
            <h3>Rentabilidad por producto</h3>
            <p>Ordenado por ganancia neta unitaria calculada.</p>
          </div>
          <ChartNoAxesCombined size={18} />
        </div>

        {profitabilityRows.length === 0 ? (
          <p className="reports-muted">Sin productos registrados.</p>
        ) : (
          <div className="reports-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>PRODUCTO</th>
                  <th>COSTO UNITARIO</th>
                  <th>PRECIO VENTA</th>
                  <th>GANANCIA</th>
                  <th>MARGEN</th>
                </tr>
              </thead>
              <tbody>
                {profitabilityRows.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <strong>{row.name}</strong>
                    </td>
                    <td>{formatCurrency(row.cost, currency)}</td>
                    <td>{formatCurrency(row.price, currency)}</td>
                    <td>{formatCurrency(row.profit, currency)}</td>
                    <td>
                      <span
                        className={`reports-margin ${
                          row.margin >= 30 ? 'good' : row.margin > 0 ? 'warn' : 'bad'
                        }`}
                      >
                        {row.margin.toFixed(1)}%
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="reports-card">
        <div className="reports-card-head">
          <div>
            <h3>Consola de Auditoría de Silicio (Logs de Producción IA)</h3>
            <p>Trazas reales con HTTP status, latencia en ms, tokens y payloads anonimizados.</p>
          </div>
          <Cpu size={18} />
        </div>

        {aiLogs.length === 0 ? (
          <p className="reports-muted">
            Todavía no hay llamadas IA registradas. Probá el Asistente IA en &ldquo;Precios y
            rentabilidad&rdquo; para generar trazas reales.
          </p>
        ) : (
          <>
            <div className="reports-table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>FECHA</th>
                    <th>ACCIÓN</th>
                    <th>MODELO</th>
                    <th>HTTP</th>
                    <th>LATENCIA</th>
                    <th>TOKENS (IN/OUT/TOTAL)</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {aiLogs.map((log) => (
                    <tr
                      key={log.id}
                      className={selectedLog?.id === log.id ? 'selected-row' : ''}
                      onClick={() => setSelectedLogId(log.id)}
                    >
                      <td>{formatShortDate(log.created_at)}</td>
                      <td>
                        {log.prompt_injection_blocked && (
                          <ShieldAlert size={13} className="inline-warn" />
                        )}{' '}
                        {log.action}
                      </td>
                      <td>{log.model}</td>
                      <td>
                        <span
                          className={`http-badge ${
                            log.http_status === 200 ? 'ok' : 'err'
                          }`}
                        >
                          {log.http_status}
                        </span>
                      </td>
                      <td>{log.latency_ms} ms</td>
                      <td>
                        {log.prompt_tokens} / {log.completion_tokens} /{' '}
                        <strong>{log.total_tokens}</strong>
                      </td>
                      <td>
                        <button
                          type="button"
                          className="reports-copy-btn"
                          onClick={(e) => {
                            e.stopPropagation()
                            void handleCopyTrace(log)
                          }}
                        >
                          {copiedId === log.id ? <Check size={13} /> : <Copy size={13} />}
                          {copiedId === log.id ? 'Copiado' : 'JSON'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {selectedLog && (
              <div className="reports-json-box">
                <div className="reports-json-title">
                  <span>Inspector de traza seleccionada</span>
                  <small>{selectedLog.id}</small>
                </div>
                <pre>
                  {JSON.stringify(
                    {
                      timestamp: selectedLog.created_at,
                      endpoint: `/functions/v1/${selectedLog.endpoint}`,
                      httpStatus: selectedLog.http_status,
                      model: selectedLog.model,
                      latencyMs: selectedLog.latency_ms,
                      tokens: {
                        prompt: selectedLog.prompt_tokens,
                        completion: selectedLog.completion_tokens,
                        total: selectedLog.total_tokens,
                      },
                      estimatedCostUsd: selectedLog.estimated_cost_usd,
                      promptInjectionBlocked: selectedLog.prompt_injection_blocked,
                      requestPayload: selectedLog.request_payload,
                      responseSummary: selectedLog.response_summary,
                    },
                    null,
                    2,
                  )}
                </pre>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  )
}
