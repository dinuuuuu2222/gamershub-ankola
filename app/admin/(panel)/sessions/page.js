'use client'
import { useState } from 'react'
import { sb } from '@/lib/supabase/client'
import { useLoad, Skel, Badge, Empty, ErrBox, Modal, act, notify } from '@/lib/ui'
import { fmtDate, todayIST } from '@/lib/util'

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const blank = { name: '', description: '', durations: '60,120,180', open_time: '10:00', close_time: '22:00', slot_minutes: 60, capacity: 1, days: [0, 1, 2, 3, 4, 5, 6], price_per_hour: 0, active: true }

export default function Sessions() {
  const [edit, setEdit] = useState(null), [blk, setBlk] = useState({ session_id: '', block_date: todayIST(), reason: '' })
  const { data, loading, err, reload } = useLoad(async () => {
    const c = sb()
    const [s, b] = await Promise.all([c.from('gaming_sessions').select('*').order('name'), c.from('blocked_dates').select('*,gaming_sessions(name)').gte('block_date', todayIST()).order('block_date')])
    if (s.error) throw s.error
    return { s: s.data, b: b.data || [] }
  })
  async function addBlock(e) {
    e.preventDefault()
    if (await act(() => sb().from('blocked_dates').insert({ session_id: blk.session_id || null, block_date: blk.block_date, reason: blk.reason || null }), 'Date blocked')) reload()
  }
  if (loading) return <Skel />
  if (err) return <ErrBox err={err} />
  return (
    <div className="stack">
      <div className="row between"><h2>Gaming sessions</h2><button className="btn btn-gold btn-sm" onClick={() => setEdit({ ...blank })}>New session</button></div>
      {data.s.length ? <div className="tblwrap"><table><thead><tr><th>Name</th><th>Hours</th><th>Slot</th><th>Seats</th><th>Durations</th><th>₹/hr</th><th>Status</th><th /></tr></thead><tbody>
        {data.s.map((s) => <tr key={s.id}><td>{s.name}</td><td>{s.open_time.slice(0, 5)}–{s.close_time.slice(0, 5)}</td><td>{s.slot_minutes}m</td><td>{s.capacity}</td><td>{s.durations.map((d) => d / 60 + 'h').join(', ')}</td><td>{Number(s.price_per_hour)}</td><td><Badge s={s.active ? 'active' : 'suspended'} /></td><td><button className="btn btn-sm" onClick={() => setEdit({ ...s, durations: s.durations.join(','), open_time: s.open_time.slice(0, 5), close_time: s.close_time.slice(0, 5) })}>Edit</button></td></tr>)}</tbody></table></div> : <Empty>No sessions yet.</Empty>}
      <div className="card"><h3>Block dates (holidays, maintenance)</h3>
        <form className="row" onSubmit={addBlock}><select style={{ maxWidth: 200 }} value={blk.session_id} onChange={(e) => setBlk({ ...blk, session_id: e.target.value })}><option value="">All sessions</option>{data.s.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
          <input style={{ maxWidth: 170 }} type="date" value={blk.block_date} onChange={(e) => setBlk({ ...blk, block_date: e.target.value })} required /><input style={{ maxWidth: 220 }} placeholder="Reason" value={blk.reason} onChange={(e) => setBlk({ ...blk, reason: e.target.value })} /><button className="btn btn-sm">Block date</button></form>
        {data.b.map((b) => <p key={b.id} className="row between sub"><span>{fmtDate(b.block_date)} · {b.gaming_sessions?.name || 'All sessions'} {b.reason && `· ${b.reason}`}</span><button className="btn btn-sm btn-danger" onClick={async () => (await act(() => sb().from('blocked_dates').delete().eq('id', b.id), 'Removed')) && reload()}>Remove</button></p>)}</div>
      {edit && <Editor s={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload() }} />}
    </div>
  )
}

function Editor({ s, onClose, onSaved }) {
  const [f, setF] = useState(s)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  async function save(e) {
    e.preventDefault()
    const durations = f.durations.split(',').map((x) => parseInt(x, 10)).filter((x) => x > 0)
    if (!durations.length) return notify('Enter durations in minutes, e.g. 60,120', 'err')
    const row = { name: f.name.trim(), description: f.description, durations, open_time: f.open_time, close_time: f.close_time, slot_minutes: Number(f.slot_minutes), capacity: Number(f.capacity), days: f.days, price_per_hour: Number(f.price_per_hour), active: f.active }
    const q = f.id ? sb().from('gaming_sessions').update(row).eq('id', f.id) : sb().from('gaming_sessions').insert(row)
    if (await act(() => q, 'Session saved')) onSaved()
  }
  return (
    <Modal title={f.id ? 'Edit session' : 'New session'} onClose={onClose}>
      <form onSubmit={save}>
        <label>Name</label><input required value={f.name} onChange={set('name')} />
        <label>Description</label><textarea rows={2} value={f.description || ''} onChange={set('description')} />
        <div className="grid g2"><div><label>Opens</label><input type="time" value={f.open_time} onChange={set('open_time')} required /></div><div><label>Closes</label><input type="time" value={f.close_time} onChange={set('close_time')} required /></div>
          <div><label>Slot length (minutes)</label><input type="number" min={15} step={15} value={f.slot_minutes} onChange={set('slot_minutes')} /></div><div><label>Seats per slot</label><input type="number" min={1} value={f.capacity} onChange={set('capacity')} /></div>
          <div><label>Durations offered (minutes, comma separated)</label><input value={f.durations} onChange={set('durations')} /></div><div><label>Price per hour (₹)</label><input type="number" min={0} value={f.price_per_hour} onChange={set('price_per_hour')} /></div></div>
        <label>Open days</label><div className="chips">{DAYS.map((d, i) => <button type="button" key={d} className={'chip' + (f.days.includes(i) ? ' on' : '')} onClick={() => setF({ ...f, days: f.days.includes(i) ? f.days.filter((x) => x !== i) : [...f.days, i] })}>{d}</button>)}</div>
        <label><input type="checkbox" checked={f.active} onChange={(e) => setF({ ...f, active: e.target.checked })} /> Active (visible to customers)</label>
        <button className="btn btn-gold" style={{ marginTop: '1rem' }}>Save session</button>
      </form>
    </Modal>
  )
}
