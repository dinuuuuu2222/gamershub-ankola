'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ShieldCheck } from 'lucide-react'
import { sb } from '@/lib/supabase/client'

export default function AdminLogin() {
  const router = useRouter()
  const [f, setF] = useState({ email: '', password: '' })
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(e) {
    e.preventDefault(); setBusy(true); setErr('')
    const c = sb()
    const { data, error } = await c.auth.signInWithPassword({ email: f.email.trim(), password: f.password })
    if (error) { setErr(error.message); setBusy(false); return }
    const { data: p } = await c.from('profiles').select('role,status').eq('id', data.user.id).single()
    if (p?.role !== 'admin' || p.status !== 'active') { await c.auth.signOut(); setErr('This account does not have admin access.'); setBusy(false); return }
    router.push('/admin/dashboard'); router.refresh()
  }
  return (
    <main className="container">
      <form className="card form" onSubmit={submit}>
        <ShieldCheck className="gold" /><h2>Admin sign in</h2>
        <label>Email</label><input type="email" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} autoComplete="email" />
        <label>Password</label><input type="password" required value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} autoComplete="current-password" />
        {err && <p className="neg">{err}</p>}
        <button className="btn btn-gold btn-block" style={{ marginTop: '1rem' }} disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </main>
  )
}
