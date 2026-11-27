'use client'
import { useEffect, useState } from 'react'
import { sb } from '@/lib/supabase/client'
import { useLoad, Skel, ErrBox, act, notify, Empty } from '@/lib/ui'
import { fmtDT, fmtDate, actLabel } from '@/lib/util'

export default function Profile() {
  const { data, loading, err, reload } = useLoad(async () => {
    const c = sb(); const { data: { session } } = await c.auth.getSession(); const uid = session.user.id
    const [p, a] = await Promise.all([c.from('profiles').select('*').eq('id', uid).single(), c.from('activity_logs').select('*').eq('user_id', uid).order('created_at', { ascending: false }).limit(15)])
    if (p.error) throw p.error
    return { p: p.data, a: a.data || [] }
  })
  const [f, setF] = useState({ full_name: '', phone: '' })
  const [pw, setPw] = useState('')
  useEffect(() => { if (data) setF({ full_name: data.p.full_name, phone: data.p.phone || '' }) }, [data])

  async function save(e) {
    e.preventDefault()
    const phone = f.phone.replace(/[\s-]/g, '')
    if (f.full_name.trim().length < 2) return notify('Enter your full name', 'err')
    if (!/^\+?[0-9]{10,13}$/.test(phone)) return notify('Enter a valid phone number', 'err')
    if (await act(() => sb().from('profiles').update({ full_name: f.full_name.trim(), phone }).eq('id', data.p.id), 'Profile updated')) reload()
  }
  async function changePw(e) {
    e.preventDefault()
    if (pw.length < 8) return notify('Password must be at least 8 characters', 'err')
    if (await act(() => sb().auth.updateUser({ password: pw }), 'Password changed')) setPw('')
  }
  async function upload(e) {
    const file = e.target.files?.[0]; if (!file) return
    if (!file.type.startsWith('image/') || file.size > 2_000_000) return notify('Choose an image under 2 MB', 'err')
    const c = sb(); const path = `${data.p.id}/avatar`
    const up = await c.storage.from('avatars').upload(path, file, { upsert: true, contentType: file.type })
    if (up.error) return notify(up.error.message, 'err')
    const url = c.storage.from('avatars').getPublicUrl(path).data.publicUrl + '?v=' + Date.now()
    if (await act(() => c.from('profiles').update({ avatar_url: url }).eq('id', data.p.id), 'Photo updated')) reload()
  }
  if (loading) return <Skel n={3} />
  if (err) return <ErrBox err={err} />
  return (
    <div className="stack">
      <h2>My profile</h2>
      <div className="grid g2">
        <form className="card" onSubmit={save}>
          <div className="row">{data.p.avatar_url ? <img className="avatar" src={data.p.avatar_url} alt="Profile" /> : <div className="avatar" />}<div><label style={{ margin: 0 }}>Profile picture</label><input type="file" accept="image/*" onChange={upload} /></div></div>
          <label>Full name</label><input value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} required />
          <label>Phone</label><input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} required inputMode="tel" />
          <button className="btn btn-gold" style={{ marginTop: '1rem' }}>Save changes</button>
        </form>
        <div className="stack">
          <div className="card"><h3>Account details</h3><p className="muted">Email: <span style={{ color: 'var(--text)' }}>{data.p.email}</span></p><p className="muted">Member since: {fmtDate(data.p.created_at)}</p><p className="muted">Referral code: <b className="gold">{data.p.referral_code}</b></p></div>
          <form className="card" onSubmit={changePw}><h3>Change password</h3><label>New password</label><input type="password" minLength={8} value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" /><button className="btn btn-sm" style={{ marginTop: '.8rem' }}>Update password</button></form>
        </div>
      </div>
      <h3>Account activity</h3>
      {data.a.length ? <div className="card">{data.a.map((x) => <p key={x.id} className="row between sub"><span>{actLabel(x.action)}</span><span className="muted">{fmtDT(x.created_at)}</span></p>)}</div> : <Empty>No activity yet.</Empty>}
    </div>
  )
}
