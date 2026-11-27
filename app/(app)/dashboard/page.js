'use client'
import Link from 'next/link'
import { CalendarCheck, Clock, Coins, Crown, Users, Gift } from 'lucide-react'
import { sb } from '@/lib/supabase/client'
import { useLoad, Skel, Stat, Badge, ErrBox, Empty } from '@/lib/ui'
import { todayIST, fmtDate, fmtTime, fmtDT, rankInfo, actLabel } from '@/lib/util'

export default function Dashboard() {
  const { data: d, loading, err } = useLoad(async () => {
    const c = sb()
    const { data: { session } } = await c.auth.getSession()
    const uid = session.user.id
    const [p, w, rk, b, rf, rw, ac, pos] = await Promise.all([
      c.from('profiles').select('*').eq('id', uid).single(),
      c.from('wallets').select('*').eq('user_id', uid).single(),
      c.from('ranks').select('*'),
      c.from('bookings').select('*,gaming_sessions(name)').eq('user_id', uid).order('booking_date').order('start_time'),
      c.from('referrals').select('id', { count: 'exact', head: true }).eq('referrer_id', uid),
      c.from('rewards').select('id,points_cost').eq('active', true),
      c.from('activity_logs').select('*').eq('user_id', uid).order('created_at', { ascending: false }).limit(6),
      c.rpc('my_position'),
    ])
    for (const r of [p, w]) if (r.error) throw r.error
    return { p: p.data, w: w.data, ranks: rk.data || [], b: b.data || [], refs: rf.count || 0, rw: rw.data || [], ac: ac.data || [], pos: pos.data }
  })
  if (loading) return <Skel n={4} />
  if (err) return <ErrBox err={err} />
  const t = todayIST()
  const upcoming = d.b.filter((x) => ['pending', 'confirmed'].includes(x.status) && x.booking_date >= t)
  const ri = rankInfo(d.w.earned, d.ranks)
  return (
    <div className="stack">
      <div className="row between">
        <div><h2>Welcome back, {d.p.full_name.split(' ')[0]}</h2><p className="muted">Leaderboard position #{d.pos}</p></div>
        <Link href="/booking" className="btn btn-gold">Quick booking</Link>
      </div>
      <div className="grid g4">
        <Stat icon={CalendarCheck} label="Total bookings" value={d.b.filter((x) => x.status !== 'cancelled').length} />
        <Stat icon={Clock} label="Gaming hours" value={Number(d.p.total_hours).toFixed(1)} />
        <Stat icon={Coins} label="Points" value={d.w.balance} />
        <Stat icon={Crown} label="Rank" value={ri.cur?.name} />
        <Stat icon={Users} label="Referrals" value={d.refs} />
        <Stat icon={Gift} label="Rewards you can redeem" value={d.rw.filter((r) => r.points_cost <= d.w.balance).length} />
      </div>
      {ri.next && <div className="card"><div className="row between"><span>Next rank: <b className="gold">{ri.next.name}</b></span><span className="muted">{ri.next.min_points - d.w.earned} points to go</span></div><div className="bar" style={{ marginTop: '.6rem' }}><i style={{ width: ri.pct + '%' }} /></div></div>}
      <div className="grid g2">
        <div className="card"><h3>Upcoming bookings</h3>
          {upcoming.length ? upcoming.slice(0, 5).map((b) => (
            <div key={b.id} className="row between" style={{ padding: '.5rem 0', borderBottom: '1px solid var(--line)' }}>
              <span>{b.gaming_sessions?.name}<br /><span className="muted sub">{fmtDate(b.booking_date)} · {fmtTime(b.start_time)} · {b.duration_minutes / 60}h</span></span><Badge s={b.status} /></div>
          )) : <Empty>No upcoming sessions. <Link href="/booking" className="gold">Book one</Link></Empty>}
        </div>
        <div className="card"><h3>Recent activity</h3>
          {d.ac.length ? d.ac.map((a) => <p key={a.id} className="row between sub"><span>{actLabel(a.action)}</span><span className="muted">{fmtDT(a.created_at)}</span></p>) : <Empty>Nothing yet.</Empty>}
        </div>
      </div>
    </div>
  )
}
