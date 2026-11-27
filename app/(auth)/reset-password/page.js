'use client'
import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { sb } from '@/lib/supabase/client'

export default function Reset() {
  const router = useRouter()
  const [pw, setPw] = useState('')
  const [err, setErr] = useState('')
  async function submit(e) {
    e.preventDefault()
    if (pw.length < 8) return setErr('Password must be at least 8 characters.')
    const { error } = await sb().auth.updateUser({ password: pw })
    if (error) return setErr(error.message)
    router.push('/dashboard')
  }
  return (
    <form className="card form" onSubmit={submit}>
      <h2>Choose a new password</h2>
      <label>New password</label><input type="password" required minLength={8} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" />
      {err && <p className="neg">{err}</p>}
      <button className="btn btn-gold btn-block" style={{ marginTop: '1rem' }}>Save password</button>
    </form>
  )
}
