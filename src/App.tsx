import { useState } from 'react'

import { GateScreen } from '@/components/gate-screen'
import { WorkspaceScreen } from '@/components/workspace-screen'
import { tokenStore } from '@/omnara/browser-store'

export default function App() {
  const [token, setToken] = useState<string | null>(() => tokenStore.get())
  const [gateError, setGateError] = useState<string | null>(null)

  if (!token) {
    return (
      <GateScreen
        initialError={gateError}
        onSubmit={(next) => {
          tokenStore.set(next)
          setGateError(null)
          setToken(next)
        }}
      />
    )
  }

  return (
    <WorkspaceScreen
      key={token}
      token={token}
      onReplace={(next) => {
        tokenStore.set(next)
        setGateError(null)
        setToken(next)
      }}
      onSignOut={() => {
        tokenStore.clear()
        setGateError(null)
        setToken(null)
      }}
      onInvalid={(message) => {
        tokenStore.clear()
        setGateError(message)
        setToken(null)
      }}
    />
  )
}
