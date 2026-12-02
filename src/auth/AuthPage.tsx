import { useState, type FormEvent } from 'react'
import { useAuth } from './AuthContext'
import './Auth.css'

export function AuthPage({ onboarding = false }: { onboarding?: boolean }) {
  const { signIn, signUp, createBusiness, user, signOut } = useAuth()
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [businessName, setBusinessName] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event: FormEvent) {
    event.preventDefault()
    setError('')
    setMessage('')
    setBusy(true)
    try {
      if (onboarding) {
        await createBusiness(businessName)
        return
      }
      if (mode === 'login') {
        await signIn(email.trim(), password)
      } else {
        const hasSession = await signUp(email.trim(), password, fullName.trim())
        if (!hasSession) {
          setMessage('Cuenta creada. Revisá tu correo y confirmá la dirección antes de iniciar sesión.')
        } else {
          setMessage('Cuenta creada correctamente. Ahora podés crear tu emprendimiento.')
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ocurrió un error inesperado.')
    } finally {
      setBusy(false)
    }
  }

  async function logout() {
    try { await signOut() } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cerrar la sesión.')
    }
  }

  return (
    <main className="auth-screen">
      <section className="auth-card">
        <div className="auth-brand">
          <span className="auth-mark">P</span>
          <div><strong>PaperCost</strong><small>GESTIÓN INTELIGENTE</small></div>
        </div>

        {onboarding ? (
          <>
            <p className="auth-eyebrow">PRIMERA CONFIGURACIÓN</p>
            <h1>Creá tu emprendimiento</h1>
            <p className="auth-description">
              Este espacio mantendrá tus materiales, productos y costos separados de los demás negocios.
            </p>
            <form onSubmit={submit}>
              <label htmlFor="businessName">Nombre del emprendimiento</label>
              <input id="businessName" value={businessName} onChange={e => setBusinessName(e.target.value)} required minLength={2} maxLength={100} placeholder="Ej. Mi taller papercraft" />
              <button className="auth-submit" disabled={busy}>{busy ? 'Creando...' : 'Crear emprendimiento'}</button>
            </form>
            <button className="auth-link" onClick={() => void logout()}>Cerrar sesión</button>
          </>
        ) : (
          <>
            <p className="auth-eyebrow">TU TALLER, BAJO CONTROL</p>
            <h1>{mode === 'login' ? 'Bienvenido de nuevo' : 'Creá tu cuenta'}</h1>
            <p className="auth-description">
              {mode === 'login' ? 'Ingresá para administrar tu emprendimiento.' : 'Registrate para comenzar a usar PaperCost.'}
            </p>
            <form onSubmit={submit}>
              {mode === 'register' && <>
                <label htmlFor="fullName">Nombre y apellido</label>
                <input id="fullName" value={fullName} onChange={e => setFullName(e.target.value)} required maxLength={120} autoComplete="name" />
              </>}
              <label htmlFor="email">Correo electrónico</label>
              <input id="email" type="email" value={email} onChange={e => setEmail(e.target.value)} required autoComplete="email" />
              <label htmlFor="password">Contraseña</label>
              <input id="password" type="password" value={password} onChange={e => setPassword(e.target.value)} required minLength={8} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />
              <button className="auth-submit" disabled={busy}>{busy ? 'Procesando...' : mode === 'login' ? 'Ingresar' : 'Crear cuenta'}</button>
            </form>
            <button className="auth-link" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); setMessage('') }}>
              {mode === 'login' ? '¿No tenés cuenta? Registrate' : '¿Ya tenés cuenta? Iniciá sesión'}
            </button>
          </>
        )}

        {message && <p className="auth-message">{message}</p>}
        {error && <p className="auth-error">{error}</p>}
        {user && !onboarding && <p className="auth-message">Sesión iniciada como {user.email}</p>}
      </section>
    </main>
  )
}
