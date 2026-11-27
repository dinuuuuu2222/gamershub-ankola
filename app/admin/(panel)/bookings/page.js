'use client'
import { useState } from 'react'
import { sb } from '@/lib/supabase/client'
import { useLoad, Skel, Badge, Empty, ErrBox, act } from '@/lib/ui'
import { todayIST, fmtDate, fmtTime, endTime, short } from '@/lib/util'

export default function AdminBookings() {
  const [status, setStatus] = useState(''), [date, setDate] = useState(''), [q, setQ] = useState(''), [view, setView] = useState('all')
  const { data, loading, err, reload } = useLoad(async () => {
    const { data, error } = await sb().from('bookings').select('*,profiles(full_name,email,phone),gaming_sessions(name)').order('booking_date', { ascending: false }).order('start_time', { ascending: false }).limit(500)
    if (error) throw error; return data
  })
  const set = async (id, s) => { if (await act(() => sb().rpc('admin_set_booking', { p_id: id, p_status: s }), 'Booking ' + s)) reload() }
  if (loading) return <Skel />
  if (err) return <ErrBox err={err} />
  const t = todayIST(), s = q.trim().toLowerCase()
  const rows = data.filter((b) => (!status || b.status === status) && (!date || b.booking_date === date)
    && (view === 'all' || (view === 'today' ? b.booking_date === t : b.booking_date >= t && ['pending', 'confirmed'].includes(b.status)))
    && (!s || [b.profiles?.full_name, b.profiles?.email, b.profiles?.phone, b.id].join(' ').toLowerCase().includes(s)))
  return (
    <div className="stack">
      <h2>Bookings</h2>
      <div className="chips">{['all', 'today', 'upcoming'].map((k) => <button key={k} className={'chip' + (view === k ? ' on' : '')} onClick={() => setView(k)}>{k}</button>)}</div>
      <div className="row"><input style={{ maxWidth: 260 }} placeholder="Search customer or ID" value={q} onChange={(e) => setQ(e.target.value)} />
        <select style={{ maxWidth: 160 }} value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All statuses</option>{['pending', 'confirmed', 'completed', 'cancelled'].map((x) => <option key={x}>{x}</option>)}</select>
        <input style={{ maxWidth: 170 }} type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
      {rows.length ? <div className="tblwrap"><table><thead><tr><th>ID</th><th>Customer</th><th>Session</th><th>Date</th><th>Time</th><th>Status</th><th>Actions</th></tr></thead><tbody>
        {rows.map((b) => <tr key={b.id}><td>{short(b.id)}</td><td>{b.profiles?.full_name}<br /><span className="muted sub">{b.profiles?.phone}</span></td><td>{b.gaming_sessions?.name}</td><td>{fmtDate(b.booking_date)}</td><td>{fmtTime(b.start_time)} – {endTime(b.start_time, b.duration_minutes)}</td><td><Badge s={b.status} /></td>
          <td><div className="row">{b.status === 'pending' && <button className="btn btn-sm" onClick={() => set(b.id, 'confirmed')}>Confirm</button>}
            {['pending', 'confirmed'].includes(b.status) && <><button className="btn btn-sm btn-gold" onClick={() => set(b.id, 'completed')}>Complete</button><button className="btn btn-sm btn-danger" onClick={() => confirm('Cancel this booking?') && set(b.id, 'cancelled')}>Cancel</button></>}</div></td></tr>)}</tbody></table></div> : <Empty>No bookings match.</Empty>}
    </div>
  )
}
