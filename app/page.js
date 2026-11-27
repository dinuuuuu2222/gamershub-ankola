import Link from 'next/link'
import { Gamepad2, Gift, Trophy, Users, Phone, Mail, MapPin, Clock } from 'lucide-react'
import Nav from '@/components/Nav'
import { serverSb } from '@/lib/supabase/server'

export const dynamic = 'force-dynamic'

export default async function Home() {
  const s = serverSb()
  const [{ data: { user } }, { data: st }, { data: sessions }, { data: lb }] = await Promise.all([
    s.auth.getUser(), s.from('settings').select('*'),
    s.from('gaming_sessions').select('*').eq('active', true).order('name'), s.rpc('get_leaderboard', { p_limit: 5 }),
  ])
  let isAdmin = false
  if (user) isAdmin = (await s.from('profiles').select('role').eq('id', user.id).single()).data?.role === 'admin'
  const cfg = Object.fromEntries((st || []).map((r) => [r.key, r.value]))
  const site = cfg.site || {}, contact = cfg.contact || {}, ref = cfg.referral || {}, pts = cfg.points || {}

  return (
    <>
      <Nav signedIn={!!user} isAdmin={isAdmin} />
      <section className="hero"><div className="container">
        <h1>{site.name || 'GAMERSHUB – ANKOLA'}</h1>
        <p className="lead">{site.tagline} {site.about}</p>
        <div className="row" style={{ marginTop: '1.4rem' }}>
          <Link href={user ? '/booking' : '/register'} className="btn btn-gold">Book now</Link>
          {!user && <Link href="/login" className="btn">Customer login</Link>}
          {!user && <Link href="/register" className="btn btn-ghost">Register</Link>}
        </div>
        <div className="board" aria-label="Stations">
          {(sessions || []).map((x) => <div key={x.id}><b>{x.name}</b><span>{x.capacity} seats · from ₹{Number(x.price_per_hour)}/hr</span></div>)}
        </div>
      </div></section>

      <section className="section" id="services"><div className="container">
        <h2>Gaming sessions</h2>
        <div className="grid g3">
          {(sessions || []).map((x) => (
            <div className="card" key={x.id}><Gamepad2 className="gold" /><h3 style={{ marginTop: '.5rem' }}>{x.name}</h3>
              <p className="muted">{x.description}</p>
              <p className="sub muted">{x.durations.map((d) => d / 60 + 'h').join(' · ')} sessions · ₹{Number(x.price_per_hour)}/hour</p>
              <Link href="/booking" className="btn btn-sm" style={{ marginTop: '.6rem' }}>Check slots</Link></div>
          ))}
          {!sessions?.length && <div className="empty">Sessions will appear here soon.</div>}
        </div>
      </div></section>

      <section className="section"><div className="container">
        <h2>How booking works</h2>
        <div className="grid g4 steps">
          {[['Create an account', 'Register with your phone and email in a minute.'], ['Pick a session and slot', 'Choose the station, date and how long you want to play.'], ['Get confirmed', 'The hub confirms your booking. Cancel from your bookings page if plans change.'], ['Play and earn', 'Every completed hour earns points that count toward rewards and rank.']]
            .map(([t, d]) => <div className="card" key={t}><h3>{t}</h3><p className="muted">{d}</p></div>)}
        </div>
      </div></section>

      <section className="section"><div className="container grid g2">
        <div className="card"><Gift className="gold" /><h3 style={{ marginTop: '.5rem' }}>Rewards program</h3>
          <p className="muted">Earn {pts.per_hour ?? 10} points for every completed hour and trade them for free sessions, snacks and more.</p>
          <Link href={user ? '/rewards' : '/register'} className="btn btn-sm">See rewards</Link></div>
        <div className="card"><Users className="gold" /><h3 style={{ marginTop: '.5rem' }}>Referral program</h3>
          <p className="muted">Bring a friend. When they finish their first session you earn {ref.referrer_points ?? 50} points and they get {ref.referred_points ?? 25}.</p>
          <Link href={user ? '/referral' : '/register'} className="btn btn-sm">Get my code</Link></div>
      </div></section>

      <section className="section"><div className="container">
        <h2>Leaderboard</h2>
        <div className="tblwrap"><table><thead><tr><th>#</th><th>Player</th><th>Rank</th><th>Points</th></tr></thead><tbody>
          {(lb || []).map((r) => <tr key={r.pos}><td className="medal gold">{r.pos}</td><td>{r.full_name}</td><td>{r.rank_name}</td><td>{r.points}</td></tr>)}
          {!lb?.length && <tr><td colSpan={4} className="muted">No players on the board yet. Be the first.</td></tr>}
        </tbody></table></div>
        <Link href="/leaderboard" className="btn btn-sm" style={{ marginTop: '.8rem' }}><Trophy size={14} /> Full leaderboard</Link>
      </div></section>

      <footer className="footer" id="contact"><div className="container grid g3">
        <div><b className="gold">{site.name}</b><p>{site.tagline}</p></div>
        <div className="stack">
          {contact.phone && <p><Phone size={14} /> {contact.phone}</p>}{contact.email && <p><Mail size={14} /> {contact.email}</p>}
          {contact.address && <p><MapPin size={14} /> {contact.address}</p>}{contact.hours && <p><Clock size={14} /> {contact.hours}</p>}
        </div>
        <div><Link href="/admin" className="muted sub">Staff login</Link></div>
      </div></footer>
    </>
  )
}
