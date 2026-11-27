'use client'
import { Coins, TrendingUp, ShoppingBag } from 'lucide-react'
import { sb } from '@/lib/supabase/client'
import { useLoad, Skel, Stat, Empty, ErrBox } from '@/lib/ui'
import { fmtDT } from '@/lib/util'

export default function Wallet() {
  const { data, loading, err } = useLoad(async () => {
    const c = sb(); const { data: { session } } = await c.auth.getSession(); const uid = session.user.id
    const [w, t] = await Promise.all([c.from('wallets').select('*').eq('user_id', uid).single(), c.from('points_transactions').select('*').eq('user_id', uid).order('created_at', { ascending: false }).limit(200)])
    if (w.error) throw w.error
    return { w: w.data, t: t.data || [] }
  })
  if (loading) return <Skel n={3} />
  if (err) return <ErrBox err={err} />
  return (
    <div className="stack">
      <h2>Points wallet</h2>
      <div className="grid g3"><Stat icon={Coins} label="Current balance" value={data.w.balance} /><Stat icon={TrendingUp} label="Total earned" value={data.w.earned} /><Stat icon={ShoppingBag} label="Total spent" value={data.w.spent} /></div>
      <h3>Transactions</h3>
      {data.t.length ? <div className="tblwrap"><table><thead><tr><th>Date</th><th>Reason</th><th className="right">Points</th></tr></thead><tbody>
        {data.t.map((x) => <tr key={x.id}><td>{fmtDT(x.created_at)}</td><td>{x.reason}</td><td className={'right ' + (x.amount > 0 ? 'pos' : 'neg')}>{x.amount > 0 ? '+' : ''}{x.amount}</td></tr>)}</tbody></table></div> : <Empty>No transactions yet. Complete a session to earn your first points.</Empty>}
    </div>
  )
}
