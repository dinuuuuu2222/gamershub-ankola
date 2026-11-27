'use client'
import { useEffect, useState } from 'react'
import { sb } from '@/lib/supabase/client'
import { useLoad, Skel, ErrBox, act } from '@/lib/ui'

const TITLES = { site: 'Website and branding', contact: 'Contact information', booking: 'Booking settings', points: 'Points rules', referral: 'Referral rules', rewards: 'Rewards settings', leaderboard: 'Leaderboard and rank settings' }
const ORDER = Object.keys(TITLES)

export default function AdminSettings() {
  const { data, loading, err } = useLoad(async () => { const { data, error } = await sb().from('settings').select('*'); if (error) throw error; return data })
  const [vals, setVals] = useState({})
  useEffect(() => { if (data) setVals(Object.fromEntries(data.map((r) => [r.key, r.value]))) }, [data])
  const set = (k, f, v) => setVals((x) => ({ ...x, [k]: { ...x[k], [f]: v } }))
  const save = (k) => act(() => sb().from('settings').upsert({ key: k, value: vals[k], updated_at: new Date().toISOString() }), 'Settings saved')
  if (loading) return <Skel />
  if (err) return <ErrBox err={err} />
  return (
    <div className="stack">
      <h2>Settings</h2><p className="muted">Session hours, seats and durations are edited under Gaming sessions. Ranks have their own page.</p>
      <div className="grid g2">
        {ORDER.filter((k) => vals[k]).map((k) => (
          <div className="card" key={k}><h3>{TITLES[k]}</h3>
            {Object.entries(vals[k]).map(([f, v]) => (
              <div key={f}>
                {typeof v === 'boolean' ? <label><input type="checkbox" checked={v} onChange={(e) => set(k, f, e.target.checked)} /> {f.replace(/_/g, ' ')}</label> : <>
                  <label>{f.replace(/_/g, ' ')}</label>
                  {k === 'leaderboard' && f === 'criteria' ? <select value={v} onChange={(e) => set(k, f, e.target.value)}><option value="points">Lifetime points</option><option value="hours">Gaming hours</option></select>
                    : typeof v === 'number' ? <input type="number" value={v} onChange={(e) => set(k, f, Number(e.target.value))} />
                    : f === 'about' ? <textarea rows={3} value={v} onChange={(e) => set(k, f, e.target.value)} />
                    : f === 'accent' ? <input type="color" value={v} onChange={(e) => set(k, f, e.target.value)} />
                    : <input value={v} onChange={(e) => set(k, f, e.target.value)} />}</>}
              </div>))}
            <button className="btn btn-gold btn-sm" style={{ marginTop: '1rem' }} onClick={() => save(k)}>Save</button></div>))}
      </div>
    </div>
  )
}
