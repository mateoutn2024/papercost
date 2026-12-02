import { useEffect, useState, type FormEvent } from 'react'
import { Settings, Save, AlertCircle, CheckCircle2, LogOut } from 'lucide-react'
import { useAuth } from '../../../auth/AuthContext'
import {
  getBusinessSettings,
  updateBusinessSettings,
} from '../services/settingsService'
import './Settings.css'

export default function SettingsPage() {
  const { business, user, refreshBusiness, signOut } = useAuth()
  const businessId = business?.id ?? null
  const isAdmin = ['owner', 'admin'].includes(business?.role ?? '')

  const [name, setName] = useState(business?.name ?? '')
  const [currency, setCurrency] = useState(business?.currency ?? 'ARS')
  const [hourlyRate, setHourlyRate] = useState('3500')
  const [overheadCost, setOverheadCost] = useState('350')
  const [targetMargin, setTargetMargin] = useState('40')

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    if (!businessId) return
    let cancelled = false

    async function load() {
      setLoading(true)
      setError('')
      try {
        const settings = await getBusinessSettings(businessId!)
        if (cancelled) return
        setName(settings.name)
        setCurrency(settings.currency)
        setHourlyRate(String(settings.default_hourly_rate))
        setOverheadCost(String(settings.default_overhead_cost))
        setTargetMargin(String(settings.default_target_margin))
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Error al cargar configuración.')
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

  async function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (!businessId) return

    const trimmedName = name.trim()
    if (trimmedName.length < 2) {
      setError('El nombre del emprendimiento debe tener al menos 2 caracteres.')
      return
    }

    setSaving(true)
    setError('')
    setNotice('')
    try {
      await updateBusinessSettings(businessId, {
        name: trimmedName,
        currency,
        default_hourly_rate: Math.max(0, Number(hourlyRate) || 0),
        default_overhead_cost: Math.max(0, Number(overheadCost) || 0),
        default_target_margin: Math.min(94, Math.max(0, Number(targetMargin) || 40)),
      })
      await refreshBusiness()
      setNotice('Configuración actualizada correctamente.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la configuración.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return <div className="settings-state">Cargando configuración...</div>
  }

  return (
    <div className="settings-page">
      <div className="settings-heading">
        <div>
          <span className="eyebrow">PREFERENCIAS DEL EMPRENDIMIENTO</span>
          <h2>Configuración</h2>
          <p>Administrá los parámetros base de costeo, moneda y tu sesión.</p>
        </div>
      </div>

      {error && (
        <div className="settings-alert error" role="alert">
          <AlertCircle size={17} />
          <span>{error}</span>
        </div>
      )}

      {notice && (
        <div className="settings-alert success" role="status">
          <CheckCircle2 size={17} />
          <span>{notice}</span>
        </div>
      )}

      <div className="settings-grid">
        <form className="settings-card" onSubmit={handleSubmit}>
          <div className="settings-card-head">
            <div>
              <h3>Parámetros del taller</h3>
              <p>Valores predeterminados usados al costear nuevos productos.</p>
            </div>
            <Settings size={18} />
          </div>

          <div className="settings-field">
            <label htmlFor="biz-name">Nombre del emprendimiento</label>
            <input
              id="biz-name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={!isAdmin}
            />
          </div>

          <div className="settings-field">
            <label htmlFor="biz-currency">Moneda principal</label>
            <select
              id="biz-currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              disabled={!isAdmin}
            >
              <option value="ARS">ARS (Peso Argentino)</option>
              <option value="USD">USD (Dólar Estadounidense)</option>
              <option value="EUR">EUR (Euro)</option>
              <option value="CLP">CLP (Peso Chileno)</option>
              <option value="MXN">MXN (Peso Mexicano)</option>
            </select>
          </div>

          <div className="settings-field">
            <label htmlFor="biz-rate">Valor hora predeterminado ({currency})</label>
            <input
              id="biz-rate"
              type="number"
              min="0"
              value={hourlyRate}
              onChange={(e) => setHourlyRate(e.target.value)}
              disabled={!isAdmin}
            />
          </div>

          <div className="settings-field">
            <label htmlFor="biz-overhead">Indirectos base por unidad ({currency})</label>
            <input
              id="biz-overhead"
              type="number"
              min="0"
              value={overheadCost}
              onChange={(e) => setOverheadCost(e.target.value)}
              disabled={!isAdmin}
            />
          </div>

          <div className="settings-field">
            <label htmlFor="biz-margin">Margen objetivo predeterminado (%)</label>
            <input
              id="biz-margin"
              type="number"
              min="0"
              max="94"
              value={targetMargin}
              onChange={(e) => setTargetMargin(e.target.value)}
              disabled={!isAdmin}
            />
          </div>

          {isAdmin && (
            <button type="submit" className="settings-save-btn" disabled={saving}>
              <Save size={16} />
              {saving ? 'Guardando...' : 'Guardar configuración'}
            </button>
          )}
        </form>

        <section className="settings-card">
          <h3>Cuenta y seguridad</h3>
          <div className="settings-account-info">
            <div>
              <span>Correo autenticado</span>
              <strong>{user?.email}</strong>
            </div>
            <div>
              <span>Rol en el emprendimiento</span>
              <strong>{business?.role}</strong>
            </div>
            <div>
              <span>Aislamiento de datos</span>
              <strong>Multi-tenant RLS activo (Supabase)</strong>
            </div>
          </div>

          <button
            type="button"
            className="settings-logout-btn"
            onClick={() => void signOut()}
          >
            <LogOut size={16} />
            Cerrar sesión
          </button>
        </section>
      </div>
    </div>
  )
}
