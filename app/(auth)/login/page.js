'use client'
import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { sb } from '@/lib/supabase/client'
import { safeNext } from '@/lib/util'

export default function Login() {
  const router = useRouter()
  const [f, setF] = useState({ email: '', password: '' })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(e) {
    e.preventDefault(); setBusy(true); setErr('')
    const c = sb()
    const { data, error } = await c.auth.signInWithPassword({ email: f.email.trim(), password: f.password })
    if (error) { setErr(error.message); setBusy(false); return }
    const { data: p } = await c.from('profiles').select('status').eq('id', data.user.id).single()
    if (p?.status === 'suspended') { await c.auth.signOut(); setErr('This account is suspended. Please contact the hub.'); setBusy(false); return }
    router.push(safeNext(new URLSearchParams(window.location.search).get('next')) || '/dashboard'); router.refresh()
  }
  return (
    <form className="card form" onSubmit={submit}>
      <h2>Welcome back</h2>
      <label>Email</label><input type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} autoComplete="email" />
      <label>Password</label><input type="password" required value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} autoComplete="current-password" />
      {err && <p className="neg">{err}</p>}
      <button className="btn btn-gold btn-block" style={{ marginTop: '1rem' }} disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
      <p className="muted" style={{ marginTop: '1rem' }}><Link href="/forgot-password">Forgot password?</Link> · New here? <Link href="/register" className="gold">Create an account</Link></p>
    </form>
  )
}
