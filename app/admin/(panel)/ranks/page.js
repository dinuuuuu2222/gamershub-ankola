'use client'
import { useEffect, useState } from 'react'
import { sb } from '@/lib/supabase/client'
import { useLoad, Skel, ErrBox, act } from '@/lib/ui'

export default function AdminRanks() {
  const { data, loading, err, reload } = useLoad(async () => { const { data, error } = await sb().from('ranks').select('*').order('min_points'); if (error) throw error; return data })
  const [rows, setRows] = useState([])
  useEffect(() => { if (data) setRows(data) }, [data])
  const ch = (i, k, v) => setRows(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)))
  const save = async (r) => { if (await act(() => sb().from('ranks').update({ name: r.name, min_points: Number(r.min_points), color: r.color }).eq('id', r.id), 'Rank saved')) reload() }
  const del = async (r) => { if (confirm(`Delete rank ${r.name}?`) && (await act(() => sb().from('ranks').delete().eq('id', r.id), 'Rank deleted'))) reload() }
  const add = async () => { if (await act(() => sb().from('ranks').insert({ name: 'New rank', min_points: (Math.max(0, ...rows.map((r) => r.min_points)) + 500) }), 'Rank added')) reload() }
  if (loading) return <Skel />
  if (err) return <ErrBox err={err} />
  return (
    <div className="stack">
      <div className="row between"><h2>Ranks</h2><button className="btn btn-gold btn-sm" onClick={add}>Add rank</button></div>
      <p className="muted">A player&apos;s rank comes from their lifetime points. Keep one rank at 0 points so everyone has a rank.</p>
      {rows.map((r, i) => <div key={r.id} className="card row"><input type="color" style={{ width: 48, padding: 2 }} value={r.color} onChange={(e) => ch(i, 'color', e.target.value)} /><input style={{ maxWidth: 200 }} value={r.name} onChange={(e) => ch(i, 'name', e.target.value)} /><input style={{ maxWidth: 140 }} type="number" min={0} value={r.min_points} onChange={(e) => ch(i, 'min_points', e.target.value)} /><span className="muted sub">points needed</span><button className="btn btn-sm btn-gold" onClick={() => save(r)}>Save</button><button className="btn btn-sm btn-danger" onClick={() => del(r)}>Delete</button></div>)}
    </div>
  )
}
