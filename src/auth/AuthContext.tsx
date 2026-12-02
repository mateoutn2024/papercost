import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase/client'

export interface BusinessContext {
  id: string
  name: string
  currency: string
  role: string
}

interface AuthContextValue {
  user: User | null
  session: Session | null
  loading: boolean
  business: BusinessContext | null
  refreshBusiness: () => Promise<void>
  signIn: (email: string, password: string) => Promise<void>
  signUp: (email: string, password: string, fullName: string) => Promise<boolean>
  signOut: () => Promise<void>
  createBusiness: (name: string) => Promise<void>
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [business, setBusiness] = useState<BusinessContext | null>(null)
  const [loading, setLoading] = useState(true)

  const loadBusiness = useCallback(async (userId: string) => {
    const { data, error } = await supabase
      .from('business_members')
      .select('business_id, role, businesses!inner(id, name, currency)')
      .eq('user_id', userId)
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle()

    if (error) throw error
    if (!data) {
      setBusiness(null)
      return
    }

    const related = data.businesses as unknown as {
      id: string
      name: string
      currency: string
    }
    setBusiness({
      id: related.id,
      name: related.name,
      currency: related.currency,
      role: data.role,
    })
  }, [])

  const refreshBusiness = useCallback(async () => {
    if (!session?.user.id) {
      setBusiness(null)
      return
    }
    await loadBusiness(session.user.id)
  }, [session, loadBusiness])

  useEffect(() => {
    let alive = true

    async function initialize() {
      const { data, error } = await supabase.auth.getSession()
      if (error) console.error('No se pudo recuperar la sesión:', error.message)
      if (!alive) return
      setSession(data.session)
      if (data.session?.user) {
        try {
          await loadBusiness(data.session.user.id)
        } catch (err) {
          console.error('No se pudo recuperar el emprendimiento:', err)
        }
      }
      if (alive) setLoading(false)
    }

    void initialize()

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      if (!nextSession?.user) {
        setBusiness(null)
        setLoading(false)
        return
      }
      void loadBusiness(nextSession.user.id)
        .catch((err) => console.error('Error al cargar emprendimiento:', err))
        .finally(() => setLoading(false))
    })

    return () => {
      alive = false
      listener.subscription.unsubscribe()
    }
  }, [loadBusiness])

  async function signIn(email: string, password: string) {
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
  }

  async function signUp(email: string, password: string, fullName: string) {
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName } },
    })
    if (error) throw error
    return Boolean(data.session)
  }

  async function signOut() {
    const { error } = await supabase.auth.signOut()
    if (error) throw error
    setBusiness(null)
  }

  async function createBusiness(name: string) {
    const { data, error } = await supabase.rpc('create_business_for_current_user', {
      p_name: name.trim(),
      p_currency: 'ARS',
    })
    if (error) throw error
    if (!data) throw new Error('Supabase no devolvió el identificador del emprendimiento.')
    await loadBusiness(session!.user.id)
  }

  return (
    <AuthContext.Provider value={{
      user: session?.user ?? null,
      session,
      loading,
      business,
      refreshBusiness,
      signIn,
      signUp,
      signOut,
      createBusiness,
    }}>
      {children}
    </AuthContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth debe utilizarse dentro de AuthProvider')
  return value
}
