'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { sb } from '@/lib/supabase/client'

export default function Register() {
  const router = useRouter()
  const [f, setF] = useState({ full_name: '', phone: '', email: '', password: '', referral_code: '' })
  const [err, setErr] = useState('')
  const [info, setInfo] = useState('')
  const [busy, setBusy] = useState(false)
  useEffect(() => { const r = new URLSearchParams(window.location.search).get('ref'); if (r) setF((x) => ({ ...x, referral_code: r.toUpperCase() })) }, [])
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  async function submit(e) {
    e.preventDefault(); setErr('')
    const phone = f.phone.replace(/[\s-]/g, '')
    if (f.full_name.trim().length < 2) return setErr('Enter your full name.')
    if (!/^\+?[0-9]{10,13}$/.test(phone)) return setErr('Enter a valid phone number (10–13 digits).')
    if (f.password.length < 8) return setErr('Password must be at least 8 characters.')
    setBusy(true)
    const { data, error } = await sb().auth.signUp({
      email: f.email.trim(), password: f.password,
      options: { data: { full_name: f.full_name.trim(), phone, referral_code: f.referral_code.trim() }, emailRedirectTo: window.location.origin + '/auth/callback' },
    })
    setBusy(false)
    if (error) return setErr(/database error/i.test(error.message) ? 'That phone number is already registered.' : error.message)
    if (data.session) { router.push('/dashboard'); router.refresh() } else setInfo('Account created. Check your email and click the confirmation link, then log in.')
  }
  if (info) return <div className="card form"><h2>Almost there</h2><p>{info}</p><Link href="/login" className="btn btn-gold" style={{ marginTop: '1rem' }}>Go to log in</Link></div>
  return (
    <form className="card form" onSubmit={submit}>
      <h2>Join GAMERSHUB</h2>
      <label>Full name</label><input required value={f.full_name} onChange={set('full_name')} autoComplete="name" />
      <label>Phone number</label><input required inputMode="tel" value={f.phone} onChange={set('phone')} autoComplete="tel" />
      <label>Email</label><input type="email" required value={f.email} onChange={set('email')} autoComplete="email" />
      <label>Password (8+ characters)</label><input type="password" required minLength={8} value={f.password} onChange={set('password')} autoComplete="new-password" />
      <label>Referral code (optional)</label><input value={f.referral_code} onChange={(e) => setF({ ...f, referral_code: e.target.value.toUpperCase() })} />
      {err && <p className="neg">{err}</p>}
      <button className="btn btn-gold btn-block" style={{ marginTop: '1rem' }} disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
      <p className="muted" style={{ marginTop: '1rem' }}>Already registered? <Link href="/login" className="gold">Log in</Link></p>
    </form>
  )
}
