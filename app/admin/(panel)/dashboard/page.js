'use client'
import { Users, CalendarCheck, Clock, Share2, Coins, Gift, CalendarDays, CheckCircle2 } from 'lucide-react'
import { sb } from '@/lib/supabase/client'
import { useLoad, Skel, Stat, ErrBox, Empty } from '@/lib/ui'
import { fmtDT, actLabel } from '@/lib/util'

export default function AdminDashboard() {
  const { data: s, loading, err } = useLoad(async () => { const { data, error } = await sb().rpc('admin_stats'); if (error) throw error; return data })
  if (loading) return <Skel n={4} />
  if (err) return <ErrBox err={err} />
  const max = Math.max(1, ...s.daily.map((x) => x.c)), rd = s.redemptions || {}
  return (
    <div className="stack">
      <h2>Dashboard</h2>
      <div className="grid g4">
        <Stat icon={Users} label="Customers" value={s.customers} /><Stat icon={CalendarCheck} label="Total bookings" value={s.bookings} />
        <Stat icon={CalendarDays} label="Today's bookings" value={s.today} /><Stat icon={CalendarCheck} label="Upcoming" value={s.upcoming} />
        <Stat icon={CheckCircle2} label="Completed" value={s.completed} /><Stat icon={Clock} label="Gaming hours" value={Number(s.hours).toFixed(1)} />
        <Stat icon={Share2} label="Referrals" value={s.referrals} /><Stat icon={Coins} label="Points issued" value={s.points_issued} />
      </div>
      <div className="grid g2">
        <div className="card"><h3>Bookings, last 7 days</h3><div className="chart">{s.daily.map((x) => <div key={x.d}><i style={{ height: (x.c / max) * 110 + 'px' }} />{x.c}<br />{x.d.slice(5)}</div>)}</div></div>
        <div className="card"><h3><Gift size={16} className="gold" /> Reward redemptions</h3>
          <p>Pending: <b>{rd.pending || 0}</b></p><p>Approved: <b className="pos">{rd.approved || 0}</b></p><p>Rejected: <b className="neg">{rd.rejected || 0}</b></p></div>
      </div>
      <div className="card"><h3>Recent activity</h3>{s.recent.length ? s.recent.map((a, i) => <p key={i} className="row between sub"><span>{actLabel(a.action)}{a.who ? ` · ${a.who}` : ''}</span><span className="muted">{fmtDT(a.created_at)}</span></p>) : <Empty>No activity yet.</Empty>}</div>
    </div>
  )
}
