'use client'
import { sb } from '@/lib/supabase/client'
import { useLoad, Skel, Badge, Empty, ErrBox, notify } from '@/lib/ui'
import { fmtDate } from '@/lib/util'

export default function Referral() {
  const { data, loading, err } = useLoad(async () => {
    const c = sb(); const { data: { session } } = await c.auth.getSession()
    const [p, h, s] = await Promise.all([c.from('profiles').select('referral_code').eq('id', session.user.id).single(), c.rpc('my_referrals'), c.from('settings').select('value').eq('key', 'referral').single()])
    if (p.error) throw p.error
    return { code: p.data.referral_code, hist: h.data || [], rules: s.data?.value || {} }
  })
  if (loading) return <Skel n={3} />
  if (err) return <ErrBox err={err} />
  const link = `${window.location.origin}/register?ref=${data.code}`
  const share = async () => { if (navigator.share) { try { await navigator.share({ title: 'GAMERSHUB – ANKOLA', text: `Join me at GAMERSHUB! Use my code ${data.code}`, url: link }) } catch {} } else copy(link) }
  const copy = (t) => navigator.clipboard.writeText(t).then(() => notify('Copied'))
  return (
    <div className="stack">
      <h2>Refer a friend</h2>
      <div className="card"><p className="muted">Your referral code</p><div className="sv gold" style={{ font: '700 2.4rem var(--f-head)', letterSpacing: '.12em' }}>{data.code}</div>
        <div className="row" style={{ marginTop: '.6rem' }}><button className="btn btn-sm" onClick={() => copy(data.code)}>Copy code</button><button className="btn btn-sm" onClick={() => copy(link)}>Copy link</button><button className="btn btn-gold btn-sm" onClick={share}>Share</button></div>
        <p className="muted sub" style={{ marginTop: '.8rem' }}>{data.rules.enabled === false ? 'Referral rewards are paused.' : `When a friend completes their first session you earn ${data.rules.referrer_points} points and they get ${data.rules.referred_points}.`}</p></div>
      <h3>Referral history</h3>
      {data.hist.length ? <div className="tblwrap"><table><thead><tr><th>Friend</th><th>Joined</th><th>Status</th><th className="right">Points</th></tr></thead><tbody>
        {data.hist.map((r, i) => <tr key={i}><td>{r.name}</td><td>{fmtDate(r.created_at)}</td><td><Badge s={r.status} /></td><td className="right">{r.points_awarded || '–'}</td></tr>)}</tbody></table></div> : <Empty>No referrals yet. Share your code to get started.</Empty>}
    </div>
  )
}
