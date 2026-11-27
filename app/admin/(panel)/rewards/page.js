'use client'
import { useState } from 'react'
import { sb } from '@/lib/supabase/client'
import { useLoad, Skel, Badge, Empty, ErrBox, Modal, act } from '@/lib/ui'
import { fmtDT } from '@/lib/util'

const blank = { name: '', description: '', points_cost: 100, stock: '', active: true }

export default function AdminRewards() {
  const [edit, setEdit] = useState(null)
  const { data, loading, err, reload } = useLoad(async () => {
    const c = sb()
    const [r, d] = await Promise.all([c.from('rewards').select('*').order('points_cost'), c.from('reward_redemptions').select('*,profiles(full_name,phone)').order('created_at', { ascending: false }).limit(200)])
    if (r.error) throw r.error
    return { r: r.data, d: d.data || [] }
  })
  const review = async (id, ok) => { const note = ok ? null : prompt('Reason for rejecting (shown to the customer; points are refunded):') ; if (!ok && note === null) return; if (await act(() => sb().rpc('admin_review_redemption', { p_id: id, p_approve: ok, p_note: note }), ok ? 'Approved' : 'Rejected and refunded')) reload() }
  const del = async (r) => { if (confirm(`Delete "${r.name}"? Past redemptions are kept.`) && (await act(() => sb().from('rewards').delete().eq('id', r.id), 'Reward deleted'))) reload() }
  async function save(e) {
    e.preventDefault()
    const row = { name: edit.name.trim(), description: edit.description, points_cost: Number(edit.points_cost), stock: edit.stock === '' || edit.stock === null ? null : Number(edit.stock), active: edit.active }
    const q = edit.id ? sb().from('rewards').update(row).eq('id', edit.id) : sb().from('rewards').insert(row)
    if (await act(() => q, 'Reward saved')) { setEdit(null); reload() }
  }
  if (loading) return <Skel />
  if (err) return <ErrBox err={err} />
  const pending = data.d.filter((x) => x.status === 'pending')
  return (
    <div className="stack">
      <div className="row between"><h2>Rewards</h2><button className="btn btn-gold btn-sm" onClick={() => setEdit({ ...blank })}>New reward</button></div>
      <div className="tblwrap"><table><thead><tr><th>Name</th><th>Cost</th><th>Stock</th><th>Status</th><th /></tr></thead><tbody>
        {data.r.map((r) => <tr key={r.id}><td>{r.name}<br /><span className="muted sub">{r.description}</span></td><td>{r.points_cost}</td><td>{r.stock ?? '∞'}</td><td><Badge s={r.active ? 'active' : 'suspended'} /></td><td><div className="row"><button className="btn btn-sm" onClick={() => setEdit({ ...r, stock: r.stock ?? '' })}>Edit</button><button className="btn btn-sm btn-danger" onClick={() => del(r)}>Delete</button></div></td></tr>)}</tbody></table></div>
      <h3>Redemption requests ({pending.length} pending)</h3>
      {data.d.length ? <div className="tblwrap"><table><thead><tr><th>Date</th><th>Customer</th><th>Reward</th><th>Points</th><th>Status</th><th /></tr></thead><tbody>
        {data.d.map((x) => <tr key={x.id}><td>{fmtDT(x.created_at)}</td><td>{x.profiles?.full_name}<br /><span className="muted sub">{x.profiles?.phone}</span></td><td>{x.reward_name}</td><td>{x.points_spent}</td><td><Badge s={x.status} /></td>
          <td>{x.status === 'pending' && <div className="row"><button className="btn btn-sm btn-gold" onClick={() => review(x.id, true)}>Approve</button><button className="btn btn-sm btn-danger" onClick={() => review(x.id, false)}>Reject</button></div>}</td></tr>)}</tbody></table></div> : <Empty>No redemption requests.</Empty>}
      {edit && <Modal title={edit.id ? 'Edit reward' : 'New reward'} onClose={() => setEdit(null)}><form onSubmit={save}>
        <label>Name</label><input required value={edit.name} onChange={(e) => setEdit({ ...edit, name: e.target.value })} />
        <label>Description</label><textarea rows={2} value={edit.description || ''} onChange={(e) => setEdit({ ...edit, description: e.target.value })} />
        <div className="grid g2"><div><label>Points cost</label><input type="number" min={1} required value={edit.points_cost} onChange={(e) => setEdit({ ...edit, points_cost: e.target.value })} /></div><div><label>Stock (empty = unlimited)</label><input type="number" min={0} value={edit.stock} onChange={(e) => setEdit({ ...edit, stock: e.target.value })} /></div></div>
        <label><input type="checkbox" checked={edit.active} onChange={(e) => setEdit({ ...edit, active: e.target.checked })} /> Available to customers</label>
        <button className="btn btn-gold" style={{ marginTop: '1rem' }}>Save reward</button></form></Modal>}
    </div>
  )
}
