'use client'
import { useState } from 'react'
import Link from 'next/link'
import { sb } from '@/lib/supabase/client'

export default function Forgot() {
  const [email, setEmail] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(e) {
    e.preventDefault(); setBusy(true)
    await sb().auth.resetPasswordForEmail(email.trim(), { redirectTo: window.location.origin + '/auth/callback?next=/reset-password' })
    setBusy(false); setMsg('If that email has an account, a reset link is on its way.')
  }
  return (
    <form className="card form" onSubmit={submit}>
      <h2>Reset your password</h2>
      <label>Email</label><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      {msg && <p className="pos">{msg}</p>}
      <button className="btn btn-gold btn-block" style={{ marginTop: '1rem' }} disabled={busy}>Send reset link</button>
      <p className="muted" style={{ marginTop: '1rem' }}><Link href="/login">Back to log in</Link></p>
    </form>
  )
}
