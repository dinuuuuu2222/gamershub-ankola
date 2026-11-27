'use client'
import { useEffect, useState } from 'react'
import Link from 'next/link'
import { sb } from '@/lib/supabase/client'
import { useLoad, Skel, notify, Empty } from '@/lib/ui'
import { todayIST, addDays, fmtTime, fmtDate, endTime, short } from '@/lib/util'

export default function Booking() {
  const { data: init, loading } = useLoad(async () => {
    const c = sb()
    const [s, st] = await Promise.all([c.from('gaming_sessions').select('*').eq('active', true).order('name'), c.from('settings').select('value').eq('key', 'booking').single()])
    return { sessions: s.data || [], cfg: st.data?.value || {} }
  })
  const [sel, setSel] = useState(null)
  const [date, setDate] = useState(todayIST())
  const [dur, setDur] = useState(60)
  const [slots, setSlots] = useState(null)
  const [start, setStart] = useState(null)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState(null)
  const [tick, setTick] = useState(0)

  useEffect(() => {
    if (!sel) return
    let live = true
    setSlots(null); setStart(null)
    sb().rpc('get_availability', { p_session: sel.id, p_date: date, p_duration: dur }).then(({ data, error }) => {
      if (!live) return
      if (error) notify(error.message, 'err')
      setSlots(data || [])
    })
    return () => { live = false }
  }, [sel, date, dur, tick])

  async function book() {
    setBusy(true)
    const { data, error } = await sb().rpc('book_session', { p_session: sel.id, p_date: date, p_start: start, p_duration: dur })
    setBusy(false)
    if (error) { notify(error.message, 'err'); setTick((x) => x + 1); return }
    setDone({ id: data, name: sel.name, date, start, dur }); setTick((x) => x + 1)
  }

  if (loading) return <Skel n={3} />
  if (done) return (
    <div className="card form"><h2>Booking placed</h2>
      <p>Reference <b className="gold">{short(done.id)}</b></p>
      <p>{done.name}<br />{fmtDate(done.date)}, {fmtTime(done.start)} – {endTime(done.start, done.dur)}</p>
      <p className="muted">{init.cfg.auto_confirm ? 'Your booking is confirmed.' : 'Status: pending. The hub will confirm it shortly.'}</p>
      <div className="row" style={{ marginTop: '1rem' }}><Link href="/bookings" className="btn btn-gold">View my bookings</Link><button className="btn" onClick={() => { setDone(null); setStart(null) }}>Book another</button></div></div>
  )
  return (
    <div className="stack">
      <h2>Book a session</h2>
      <div className="grid g3">
        {init.sessions.map((s) => (
          <div key={s.id} className={'card pick' + (sel?.id === s.id ? ' on' : '')} onClick={() => { setSel(s); setDur(s.durations[0]) }}>
            <h3>{s.name}</h3><p className="muted">{s.description}</p><p className="sub gold">₹{Number(s.price_per_hour)}/hour · {s.capacity} seats</p></div>
        ))}
        {!init.sessions.length && <Empty>No sessions are open for booking right now.</Empty>}
      </div>
      {sel && (
        <div className="card">
          <div className="grid g2">
            <div><label>Date</label><input type="date" value={date} min={todayIST()} max={addDays(todayIST(), init.cfg.max_advance_days || 30)} onChange={(e) => e.target.value && setDate(e.target.value)} /></div>
            <div><label>Duration</label><select value={dur} onChange={(e) => setDur(Number(e.target.value))}>{sel.durations.map((d) => <option key={d} value={d}>{d / 60} hour{d > 60 ? 's' : ''}</option>)}</select></div>
          </div>
          <label style={{ marginTop: '1rem' }}>Available time slots</label>
          {slots === null ? <Skel n={1} h={90} /> : slots.length ? (
            <div className="slots">{slots.map((x) => <button key={x.start} className={'slot' + (start === x.start ? ' on' : '')} disabled={x.free < 1} onClick={() => setStart(x.start)}>{fmtTime(x.start)}<small>{x.free < 1 ? 'Full' : x.free + ' free'}</small></button>)}</div>
          ) : <Empty>No slots on this date. Try another day.</Empty>}
          {start && <div className="row between" style={{ marginTop: '1rem' }}><span>{sel.name} · {fmtDate(date)} · {fmtTime(start)} – {endTime(start, dur)}</span><button className="btn btn-gold" disabled={busy} onClick={book}>{busy ? 'Booking…' : 'Confirm booking'}</button></div>}
        </div>
      )}
    </div>
  )
}
