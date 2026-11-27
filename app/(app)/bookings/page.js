'use client'
import { useState } from 'react'
import Link from 'next/link'
import { sb } from '@/lib/supabase/client'
import { useLoad, Skel, Badge, Empty, ErrBox, act } from '@/lib/ui'
import { todayIST, fmtDate, fmtTime, endTime, short } from '@/lib/util'

export default function Bookings() {
  const [tab, setTab] = useState('upcoming')
  const { data, loading, err, reload } = useLoad(async () => {
    const { data: { session } } = await sb().auth.getSession()
    const { data, error } = await sb().from('bookings').select('*,gaming_sessions(name)').eq('user_id', session.user.id).order('booking_date', { ascending: false }).order('start_time', { ascending: false })
    if (error) throw error
    return data
  })
  async function cancel(id) { if (confirm('Cancel this booking?') && (await act(() => sb().rpc('cancel_booking', { p_id: id }), 'Booking cancelled'))) reload() }
  if (loading) return <Skel n={4} />
  if (err) return <ErrBox err={err} />
  const t = todayIST()
  const f = { upcoming: (b) => ['pending', 'confirmed'].includes(b.status) && b.booking_date >= t, completed: (b) => b.status === 'completed', cancelled: (b) => b.status === 'cancelled', all: () => true }
  const rows = data.filter(f[tab])
  return (
    <div className="stack">
      <div className="row between"><h2>Booking history</h2><Link href="/booking" className="btn btn-gold btn-sm">New booking</Link></div>
      <div className="chips">{Object.keys(f).map((k) => <button key={k} className={'chip' + (tab === k ? ' on' : '')} onClick={() => setTab(k)}>{k}</button>)}</div>
      {rows.length ? <div className="tblwrap"><table><thead><tr><th>ID</th><th>Session</th><th>Date</th><th>Time</th><th>Duration</th><th>Status</th><th>Points</th><th /></tr></thead><tbody>
        {rows.map((b) => (
          <tr key={b.id}><td>{short(b.id)}</td><td>{b.gaming_sessions?.name}</td><td>{fmtDate(b.booking_date)}</td><td>{fmtTime(b.start_time)} – {endTime(b.start_time, b.duration_minutes)}</td><td>{b.duration_minutes / 60}h</td><td><Badge s={b.status} /></td><td>{b.status === 'completed' ? '+' + b.points_earned : '–'}</td>
            <td>{['pending', 'confirmed'].includes(b.status) && <button className="btn btn-sm btn-danger" onClick={() => cancel(b.id)}>Cancel</button>}</td></tr>
        ))}</tbody></table></div> : <Empty>No {tab} bookings.</Empty>}
    </div>
  )
}
