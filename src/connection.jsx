import React, { useState } from 'react'
import { ArrowRight, LockKeyhole, LogOut } from 'lucide-react'

export const hybrid = import.meta.env.MODE === 'hybrid'
const session = 'aura.connection'
let key = hybrid ? sessionStorage.getItem(session) : null

export function disconnect() {
  sessionStorage.removeItem(session)
  key = null
  location.reload()
}

export async function request(path, options = {}, connection = key) {
  const route = '/api/' + path
  if (!hybrid) return fetch(route, options)
  const parts = /^([a-z0-9-]{1,63})\.([0-9a-f]{64})$/.exec(connection || '')
  if (!parts) throw Error('Paste the complete connection key from your laptop.')
  const [, host, password] = parts
  const response = await fetch('https://' + host + '.trycloudflare.com' + route, {
    ...options,
    headers: { ...options.headers, Authorization: 'Bearer ' + password },
    credentials: 'omit',
    cache: 'no-store',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
  })
  if (response.status === 401 && key) disconnect()
  return response
}

export function SignOut() {
  return <button className="bare" title="Disconnect this tab" aria-label="Disconnect this tab" onClick={disconnect}><LogOut/></button>
}

export function Connection({ children }) {
  const [ready, setReady] = useState(!hybrid || Boolean(key))
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  if (ready) return children
  async function connect(e) {
    e.preventDefault()
    const input = e.currentTarget.elements.access.value.trim()
    setBusy(true)
    setError('')
    try {
      const r = await request('models', {signal: AbortSignal.timeout(15000)}, input)
      if (r.status === 401) throw Error('Key rejected. Use the latest key from your laptop.')
      if (!r.ok || !Array.isArray(await r.json())) throw Error('AURA is offline. Check Docker and your connection key.')
      sessionStorage.setItem(session, input)
      key = input
      setReady(true)
    } catch (err) {
      setError(err.name === 'Error' ? err.message : 'Cannot reach your laptop. Check the tunnel and use the latest key.')
    } finally {
      setBusy(false)
    }
  }
  return <div className="pair">
    <form className="panel" onSubmit={connect}>
      <div className="brand"><img src="/aura.svg" alt=""/>AURA</div>
      <h1>Connect to your workspace</h1>
      <p>Enter your laptop’s connection key to access your agents, tasks and saved results.</p>
      <label><span className="row"><LockKeyhole size={15}/>Connection key</span>
        <input name="access" required maxLength={128} type="password" autoComplete="off" placeholder="Paste your connection key"/>
      </label>
      {error && <div className="error" role="alert">{error}</div>}
      <button className="primary" disabled={busy}>{busy ? 'Connecting…' : 'Connect'} <ArrowRight/></button>
      <small>Keep Docker and Ollama running on your laptop. If the tunnel restarts, use the new key.</small>
    </form>
  </div>
}
