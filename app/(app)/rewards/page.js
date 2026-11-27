'use client'
import { sb } from '@/lib/supabase/client'
import { useLoad, Skel, Badge, Empty, ErrBox, act } from '@/lib/ui'
import { fmtDT } from '@/lib/util'

export default function Rewards() {
  const { data, loading, err, reload } = useLoad(async () => {
    const c = sb(); const { data: { session } } = await c.auth.getSession(); const uid = session.user.id
    const [r, w, h] = await Promise.all([c.from('rewards').select('*').eq('active', true).order('points_cost'), c.from('wallets').select('balance').eq('user_id', uid).single(), c.from('reward_redemptions').select('*').eq('user_id', uid).order('created_at', { ascending: false })])
    return { rewards: r.data || [], balance: w.data?.balance ?? 0, hist: h.data || [] }
  })
  async function redeem(r) { if (confirm(`Redeem "${r.name}" for ${r.points_cost} points?`) && (await act(() => sb().rpc('redeem_reward', { p_id: r.id }), 'Redemption requested. The hub will review it.'))) reload() }
  if (loading) return <Skel n={3} />
  if (err) return <ErrBox err={err} />
  return (
    <div className="stack">
      <div className="row between"><h2>Rewards</h2><span className="gold">{data.balance} points</span></div>
      <div className="grid g3">
        {data.rewards.map((r) => {
          const out = r.stock !== null && r.stock <= 0
          return <div className="card" key={r.id}><h3>{r.name}</h3><p className="muted">{r.description}</p><p className="gold">{r.points_cost} points{r.stock !== null && <span className="muted sub"> · {r.stock} left</span>}</p>
            <button className="btn btn-gold btn-sm" disabled={out || data.balance < r.points_cost} onClick={() => redeem(r)}>{out ? 'Out of stock' : data.balance < r.points_cost ? `Need ${r.points_cost - data.balance} more` : 'Redeem'}</button></div>
        })}
        {!data.rewards.length && <Empty>No rewards available right now.</Empty>}
      </div>
      <h3>Redemption history</h3>
      {data.hist.length ? <div className="tblwrap"><table><thead><tr><th>Date</th><th>Reward</th><th>Points</th><th>Status</th><th>Note</th></tr></thead><tbody>
        {data.hist.map((x) => <tr key={x.id}><td>{fmtDT(x.created_at)}</td><td>{x.reward_name}</td><td>{x.points_spent}</td><td><Badge s={x.status} /></td><td>{x.admin_note || '–'}</td></tr>)}</tbody></table></div> : <Empty>You haven&apos;t redeemed anything yet.</Empty>}
    </div>
  )
}
