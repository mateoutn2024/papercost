import { useState } from 'react'
import {
  LayoutDashboard,
  Package,
  Layers3,
  Factory,
  Calculator,
  Tags,
  ChartNoAxesCombined,
  Settings,
  Search,
  Bell,
  Menu,
  X,
} from 'lucide-react'

import { useAuth } from '../auth/AuthContext'
import { AuthPage } from '../auth/AuthPage'
import { AuthProviderShell } from '../auth/AuthProviderShell'
import { DashboardHome } from '../modules/dashboard'
import { MaterialsPage } from '../modules/materials'
import { ProductsPage } from '../modules/products'
import { ProductionPage } from '../modules/production'
import { CostingPage } from '../modules/costing'
import { PricingPage } from '../modules/pricing'
import { ReportsPage } from '../modules/reports'
import { SettingsPage } from '../modules/settings'
import './App.css'

const navigation = [
  { label: 'Inicio', icon: LayoutDashboard },
  { label: 'Materiales', icon: Layers3 },
  { label: 'Productos', icon: Package },
  { label: 'Producción', icon: Factory },
  { label: 'Calculadora de costos', icon: Calculator },
  { label: 'Precios y rentabilidad', icon: Tags },
  { label: 'Reportes', icon: ChartNoAxesCombined },
]

function Dashboard() {
  const { user, business } = useAuth()
  const [activePage, setActivePage] = useState('Inicio')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [quickJumpOpen, setQuickJumpOpen] = useState(false)
  const [quickQuery, setQuickQuery] = useState('')

  const userEmail = user?.email ?? ''
  const avatarLetter = (business?.name?.[0] || userEmail[0] || 'P').toUpperCase()
  const userLetter = (userEmail[0] || 'U').toUpperCase()

  const allPages = [...navigation.map((n) => n.label), 'Configuración']
  const matchingPages = allPages.filter((page) =>
    page.toLowerCase().includes(quickQuery.trim().toLowerCase()),
  )

  function navigateTo(page: string) {
    setActivePage(page)
    setSidebarOpen(false)
    setQuickJumpOpen(false)
    setQuickQuery('')
  }

  return (
    <div className="app-container">
      <aside className={`sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <div className="brand-symbol">P</div>
          <div>
            <h1>PaperCost</h1>
            <span>GESTIÓN INTELIGENTE</span>
          </div>

          <button
            className="mobile-close"
            onClick={() => setSidebarOpen(false)}
            aria-label="Cerrar menú"
          >
            <X size={20} />
          </button>
        </div>

        <div className="business-selector">
          <div className="business-avatar">{avatarLetter}</div>
          <div>
            <strong>{business?.name ?? 'Mi emprendimiento'}</strong>
            <span>Moneda {business?.currency ?? 'ARS'}</span>
          </div>
        </div>

        <span className="menu-caption">MENÚ PRINCIPAL</span>

        <nav className="navigation">
          {navigation.map((item) => {
            const Icon = item.icon

            return (
              <button
                key={item.label}
                className={`nav-item ${activePage === item.label ? 'active' : ''}`}
                onClick={() => navigateTo(item.label)}
              >
                <Icon size={19} strokeWidth={1.8} />
                <span>{item.label}</span>
              </button>
            )
          })}
        </nav>

        <div className="sidebar-bottom">
          <button
            className={`nav-item ${activePage === 'Configuración' ? 'active' : ''}`}
            onClick={() => navigateTo('Configuración')}
          >
            <Settings size={19} />
            <span>Configuración</span>
          </button>

          <div className="profile">
            <div className="profile-avatar">{userLetter}</div>
            <div>
              <strong>{userEmail || 'Mi cuenta'}</strong>
              <span>Rol: {business?.role ?? 'editor'}</span>
            </div>
          </div>
        </div>
      </aside>

      {sidebarOpen && (
        <div
          className="sidebar-overlay"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <main className="main-content">
        <header className="topbar">
          <button
            className="mobile-menu"
            onClick={() => setSidebarOpen(true)}
            aria-label="Abrir menú"
          >
            <Menu size={22} />
          </button>

          <div className="breadcrumb">
            <span>PaperCost</span>
            <span className="breadcrumb-divider">/</span>
            <strong>{activePage}</strong>
          </div>

          <div className="topbar-actions">
            {quickJumpOpen && (
              <div className="quick-jump">
                <input
                  type="text"
                  value={quickQuery}
                  onChange={(e) => setQuickQuery(e.target.value)}
                  placeholder="Ir a sección..."
                  aria-label="Buscar sección"
                  autoFocus
                />
                {quickQuery.trim() && matchingPages.length > 0 && (
                  <div className="quick-jump-menu">
                    {matchingPages.map((page) => (
                      <button
                        key={page}
                        type="button"
                        onClick={() => navigateTo(page)}
                      >
                        {page}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            <button
              className="icon-button"
              aria-label="Buscar sección"
              onClick={() => setQuickJumpOpen((prev) => !prev)}
            >
              <Search size={19} />
            </button>

            <button
              className="icon-button notification"
              aria-label="Ver auditoría y reportes"
              title="Ir a Reportes y Auditoría IA"
              onClick={() => navigateTo('Reportes')}
            >
              <Bell size={19} />
              <span />
            </button>

            <div className="topbar-avatar" title={userEmail}>
              {userLetter}
            </div>
          </div>
        </header>

        <div className="page-content">
          {activePage === 'Materiales' ? (
            <MaterialsPage />
          ) : activePage === 'Productos' ? (
            <ProductsPage />
          ) : activePage === 'Producción' ? (
            <ProductionPage />
          ) : activePage === 'Calculadora de costos' ? (
            <CostingPage />
          ) : activePage === 'Precios y rentabilidad' ? (
            <PricingPage />
          ) : activePage === 'Reportes' ? (
            <ReportsPage />
          ) : activePage === 'Configuración' ? (
            <SettingsPage />
          ) : (
            <DashboardHome onNavigate={navigateTo} />
          )}
        </div>
      </main>
    </div>
  )
}

function App() {
  const { user, loading, business, signOut } = useAuth()

  if (loading) return <div className="auth-loading">Cargando PaperCost...</div>
  if (!user) return <AuthPage />
  if (!business) return <AuthPage onboarding />

  return (
    <AuthProviderShell
      businessName={business.name}
      userEmail={user.email ?? ''}
      onSignOut={signOut}
    >
      <Dashboard />
    </AuthProviderShell>
  )
}

export default App
