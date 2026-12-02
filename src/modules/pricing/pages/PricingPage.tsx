import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Tags,
  Sparkles,
  AlertCircle,
  CheckCircle2,
  XCircle,
  Loader2,
  Cpu,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react'
import { useAuth } from '../../../auth/AuthContext'
import { formatCurrency } from '../../../lib/format'
import { getProducts, type Product } from '../../products/services/productService'
import {
  computeSuggestedPrice,
  getAllProductCostProfiles,
  upsertProductCostProfile,
  type ProductCostProfile,
} from '../../costing/services/costingService'
import {
  invokeAiCostAdvisor,
  validateQuestionBeforeSend,
  type AdvisorAction,
  type AiAdvisorResponse,
} from '../services/aiAdvisorService'
import './Pricing.css'

export default function PricingPage() {
  const { business } = useAuth()
  const businessId = business?.id ?? null
  const currency = business?.currency ?? 'ARS'
  const canEdit = ['owner', 'admin', 'editor'].includes(business?.role ?? '')

  const [products, setProducts] = useState<Product[]>([])
  const [profiles, setProfiles] = useState<ProductCostProfile[]>([])
  const [selectedProductId, setSelectedProductId] = useState<string>('')
  const [draftPrices, setDraftPrices] = useState<Record<string, string>>({})
  const [draftMargins, setDraftMargins] = useState<Record<string, string>>({})

  const [action, setAction] = useState<AdvisorAction>('pricing_strategy')
  const [question, setQuestion] = useState('')
  const [aiLoading, setAiLoading] = useState(false)
  const [aiResult, setAiResult] = useState<AiAdvisorResponse | null>(null)
  const [aiError, setAiError] = useState('')

  const [loading, setLoading] = useState(true)
  const [savingId, setSavingId] = useState<string | null>(null)
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')

  const abortControllerRef = useRef<AbortController | null>(null)

  useEffect(() => {
    if (!businessId) return
    let cancelled = false

    async function load() {
      setLoading(true)
      setError('')
      try {
        const [productsData, profilesData] = await Promise.all([
          getProducts(businessId!),
          getAllProductCostProfiles(businessId!),
        ])
        if (cancelled) return
        setProducts(productsData)
        setProfiles(profilesData)

        const priceMap: Record<string, string> = {}
        const marginMap: Record<string, string> = {}
        for (const p of productsData) {
          const prof = profilesData.find((item) => item.product_id === p.id)
          priceMap[p.id] = prof?.selling_price != null ? String(prof.selling_price) : ''
          marginMap[p.id] = prof ? String(prof.target_margin_percent) : '40'
        }
        setDraftPrices(priceMap)
        setDraftMargins(marginMap)
        if (productsData.length > 0) {
          setSelectedProductId((prev) => prev || productsData[0].id)
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'No se pudieron cargar precios.')
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void load()
    return () => {
      cancelled = true
      abortControllerRef.current?.abort()
    }
  }, [businessId])

  const profileMap = useMemo(
    () => new Map(profiles.map((prof) => [prof.product_id, prof])),
    [profiles],
  )

  async function handleSaveProductPrice(productId: string, overridePrice?: number) {
    if (!businessId) return
    const existing = profileMap.get(productId)
    const priceValue =
      overridePrice ?? Number(draftPrices[productId] ?? existing?.selling_price ?? 0)
    const marginValue = Number(draftMargins[productId] ?? existing?.target_margin_percent ?? 40)

    if (!Number.isFinite(priceValue) || priceValue < 0) {
      setError('El precio de venta debe ser mayor o igual a cero.')
      return
    }
    if (!Number.isFinite(marginValue) || marginValue < 0 || marginValue >= 95) {
      setError('El margen objetivo debe estar entre 0% y 94%.')
      return
    }

    setSavingId(productId)
    setError('')
    setNotice('')
    try {
      const saved = await upsertProductCostProfile({
        business_id: businessId,
        product_id: productId,
        labor_minutes: existing?.labor_minutes ?? 30,
        hourly_rate: existing?.hourly_rate ?? 3500,
        overhead_cost: existing?.overhead_cost ?? 0,
        packaging_cost: existing?.packaging_cost ?? 0,
        target_margin_percent: marginValue,
        selling_price: priceValue,
        calculated_material_cost: existing?.calculated_material_cost ?? 0,
        calculated_total_cost: existing?.calculated_total_cost ?? 0,
      })
      setProfiles((prev) => [...prev.filter((p) => p.product_id !== productId), saved])
      setDraftPrices((prev) => ({ ...prev, [productId]: String(priceValue) }))
      setNotice('Precio de venta y margen actualizados en Supabase.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo actualizar el precio.')
    } finally {
      setSavingId(null)
    }
  }

  async function handleRunAiAdvisor() {
    if (!businessId) return

    const validationError = validateQuestionBeforeSend(action, question)
    if (validationError) {
      setAiError(validationError)
      return
    }

    abortControllerRef.current?.abort()
    const controller = new AbortController()
    abortControllerRef.current = controller

    setAiLoading(true)
    setAiError('')

    try {
      const response = await invokeAiCostAdvisor({
        businessId,
        productId: selectedProductId || null,
        action,
        question,
        signal: controller.signal,
      })
      setAiResult(response)
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setAiError('Consulta cancelada por el usuario.')
      } else {
        setAiError(err instanceof Error ? err.message : 'Error al consultar la IA.')
      }
    } finally {
      setAiLoading(false)
      abortControllerRef.current = null
    }
  }

  function handleCancelAi() {
    abortControllerRef.current?.abort()
  }

  if (loading) {
    return <div className="pricing-state">Cargando análisis de precios y rentabilidad...</div>
  }

  return (
    <div className="pricing-page">
      <div className="pricing-heading">
        <div>
          <span className="eyebrow">ESTRATEGIA COMERCIAL E IA</span>
          <h2>Precios y rentabilidad</h2>
          <p>
            Definí precios de venta por margen real y auditá tu catálogo con el asistente IA.
          </p>
        </div>
      </div>

      {error && (
        <div className="pricing-alert error" role="alert">
          <AlertCircle size={17} />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="pricing-alert success" role="status">
          <CheckCircle2 size={17} />
          <span>{notice}</span>
        </div>
      )}

      <section className="pricing-card">
        <div className="pricing-card-head">
          <div>
            <h3>Matriz de precios por producto</h3>
            <p>Compará costo unitario, margen objetivo y ganancia neta por unidad.</p>
          </div>
          <Tags size={18} />
        </div>

        {products.length === 0 ? (
          <p className="pricing-muted">No hay productos registrados todavía.</p>
        ) : (
          <div className="pricing-table-wrap">
            <table>
              <thead>
                <tr>
                  <th>PRODUCTO</th>
                  <th>COSTO UNITARIO</th>
                  <th>MARGEN OBJ. (%)</th>
                  <th>SUGERIDO</th>
                  <th>PRECIO VENTA</th>
                  <th>MARGEN REAL</th>
                  <th>GANANCIA</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {products.map((product) => {
                  const prof = profileMap.get(product.id)
                  const totalCost = prof?.calculated_total_cost ?? 0
                  const targetMargin = Number(draftMargins[product.id] ?? 40)
                  const suggested = computeSuggestedPrice(totalCost, targetMargin)
                  const currentPrice = Number(draftPrices[product.id] ?? 0)
                  const realMargin =
                    currentPrice > 0 ? ((currentPrice - totalCost) / currentPrice) * 100 : 0
                  const profit = currentPrice - totalCost

                  return (
                    <tr key={product.id}>
                      <td>
                        <strong>{product.name}</strong>
                        <small>{product.sku || 'Sin SKU'}</small>
                      </td>
                      <td>{formatCurrency(totalCost, currency)}</td>
                      <td>
                        <input
                          type="number"
                          className="pricing-mini-input"
                          min="0"
                          max="94"
                          value={draftMargins[product.id] ?? '40'}
                          onChange={(e) =>
                            setDraftMargins((prev) => ({
                              ...prev,
                              [product.id]: e.target.value,
                            }))
                          }
                          disabled={!canEdit}
                        />
                      </td>
                      <td>
                        <button
                          type="button"
                          className="pricing-chip-btn"
                          disabled={!canEdit || suggested <= 0}
                          onClick={() =>
                            setDraftPrices((prev) => ({
                              ...prev,
                              [product.id]: String(suggested),
                            }))
                          }
                          title="Usar precio sugerido"
                        >
                          {formatCurrency(suggested, currency)}
                        </button>
                      </td>
                      <td>
                        <input
                          type="number"
                          className="pricing-price-input"
                          min="0"
                          step="50"
                          value={draftPrices[product.id] ?? ''}
                          onChange={(e) =>
                            setDraftPrices((prev) => ({
                              ...prev,
                              [product.id]: e.target.value,
                            }))
                          }
                          disabled={!canEdit}
                        />
                      </td>
                      <td>
                        <span
                          className={`pricing-badge ${
                            realMargin >= targetMargin
                              ? 'good'
                              : realMargin > 15
                                ? 'warn'
                                : 'bad'
                          }`}
                        >
                          {realMargin.toFixed(1)}%
                        </span>
                      </td>
                      <td>
                        <strong>{formatCurrency(profit, currency)}</strong>
                      </td>
                      <td>
                        {canEdit && (
                          <button
                            type="button"
                            className="pricing-save-btn"
                            disabled={savingId === product.id}
                            onClick={() => void handleSaveProductPrice(product.id)}
                          >
                            {savingId === product.id ? 'Guardando...' : 'Guardar'}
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

      <section className="pricing-ai-card">
        <div className="pricing-ai-header">
          <div>
            <div className="pricing-ai-title">
              <Sparkles size={19} />
              <h3>Asistente IA de Costeo y Rentabilidad (OpenAI)</h3>
            </div>
            <p>
              Inferencia segura vía Supabase Edge Function con anonimización de datos,
              protección OWASP LLM01 y control de cuota por usuario.
            </p>
          </div>
          <span className="pricing-security-pill">
            <ShieldCheck size={14} /> OWASP LLM01 + API4 activos
          </span>
        </div>

        <div className="pricing-ai-controls">
          <div className="pricing-ai-field">
            <label htmlFor="ai-action">Tipo de análisis</label>
            <select
              id="ai-action"
              value={action}
              onChange={(e) => setAction(e.target.value as AdvisorAction)}
            >
              <option value="pricing_strategy">Estrategia de precios y margen</option>
              <option value="cost_audit">Auditoría de estructura de costos</option>
              <option value="material_optimization">Optimización de materiales</option>
              <option value="custom_question">Consulta personalizada</option>
            </select>
          </div>

          <div className="pricing-ai-field">
            <label htmlFor="ai-product">Foco de producto (opcional)</label>
            <select
              id="ai-product"
              value={selectedProductId}
              onChange={(e) => setSelectedProductId(e.target.value)}
            >
              <option value="">Todo el catálogo</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="pricing-ai-field">
          <label htmlFor="ai-question">
            Contexto adicional o pregunta de negocio ({question.length}/600)
          </label>
          <textarea
            id="ai-question"
            rows={2}
            maxLength={600}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ej: ¿Conviene lanzar un pack mayorista de 10 unidades con 15% de descuento manteniendo el margen?"
          />
        </div>

        <div className="pricing-ai-actions">
          <button
            type="button"
            className="pricing-ai-submit"
            disabled={aiLoading}
            onClick={() => void handleRunAiAdvisor()}
          >
            {aiLoading ? (
              <>
                <Loader2 size={16} className="spin" />
                Analizando estructura de costos con OpenAI...
              </>
            ) : (
              <>
                <Sparkles size={16} />
                Consultar Asistente IA
              </>
            )}
          </button>

          {aiLoading && (
            <button type="button" className="pricing-ai-cancel" onClick={handleCancelAi}>
              <XCircle size={16} />
              Cancelar
            </button>
          )}

          {aiResult && !aiLoading && (
            <button
              type="button"
              className="pricing-ai-clear"
              onClick={() => {
                setAiResult(null)
                setAiError('')
              }}
            >
              Limpiar resultado
            </button>
          )}
        </div>

        {aiError && (
          <div className="pricing-alert error" role="alert">
            <AlertCircle size={17} />
            <span>{aiError}</span>
          </div>
        )}

        {aiResult && (
          <div className="pricing-ai-output">
            <div className="pricing-ai-output-top">
              <div>
                <span className={`risk-pill ${aiResult.analysis.riskLevel}`}>
                  Riesgo {aiResult.analysis.riskLevel}
                </span>
                <h4>{aiResult.analysis.headline}</h4>
              </div>

              <div className="telemetry-pill">
                <Cpu size={14} />
                <span>
                  HTTP {aiResult.telemetry.httpStatus} · {aiResult.telemetry.latencyMs} ms ·{' '}
                  {aiResult.telemetry.totalTokens} tokens · {aiResult.telemetry.model}
                </span>
              </div>
            </div>

            <p className="pricing-ai-summary">{aiResult.analysis.summary}</p>

            <div className="pricing-ai-metrics">
              <div>
                <span>Margen recomendado</span>
                <strong>{aiResult.analysis.recommendedMarginPercent}%</strong>
              </div>
              {aiResult.analysis.suggestedPrice != null && (
                <div>
                  <span>Precio sugerido por IA</span>
                  <strong>{formatCurrency(aiResult.analysis.suggestedPrice, currency)}</strong>
                  {selectedProductId && canEdit && (
                    <button
                      type="button"
                      className="pricing-apply-ai"
                      onClick={() =>
                        void handleSaveProductPrice(
                          selectedProductId,
                          aiResult.analysis.suggestedPrice ?? undefined,
                        )
                      }
                    >
                      <TrendingUp size={13} /> Aplicar al producto
                    </button>
                  )}
                </div>
              )}
            </div>

            <div className="pricing-ai-lists">
              <div>
                <h5>Hallazgos principales</h5>
                <ul>
                  {(aiResult.analysis.findings ?? []).map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
              <div>
                <h5>Acciones recomendadas</h5>
                <ul>
                  {(aiResult.analysis.actionItems ?? []).map((item, idx) => (
                    <li key={idx}>{item}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  )
}
