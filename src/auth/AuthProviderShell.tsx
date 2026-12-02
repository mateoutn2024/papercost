import type { ReactNode } from 'react'
import './Auth.css'

export function AuthProviderShell({
  children,
  businessName,
  userEmail,
  onSignOut,
}: {
  children: ReactNode
  businessName: string
  userEmail: string
  onSignOut: () => Promise<void>
}) {
  return (
    <div className="authenticated-app">
      <div className="account-strip">
        <span><strong>{businessName}</strong> · {userEmail}</span>
        <button onClick={() => void onSignOut()}>Cerrar sesión</button>
      </div>
      {children}
    </div>
  )
}
