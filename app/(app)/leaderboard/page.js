'use client'
import { sb } from '@/lib/supabase/client'
import { useLoad, Skel, Empty, ErrBox } from '@/lib/ui'

export default function Leaderboard() {
  const { data, loading, err } = useLoad(async () => {
    const { data, error } = await sb().rpc('get_leaderboard', { p_limit: 50 })
    if (error) throw error
    return data
  })
  if (loading) return <Skel n={5} h={48} />
  if (err) return <ErrBox err={err} />
  return (
    <div className="stack">
      <h2>Leaderboard</h2><p className="muted">Ranked by lifetime points. Spending points on rewards never lowers your place.</p>
      {data.length ? <div className="tblwrap"><table><thead><tr><th>#</th><th>Player</th><th>Rank</th><th>Hours</th><th className="right">Points</th></tr></thead><tbody>
        {data.map((r) => <tr key={r.pos} className={r.is_me ? 'me' : ''}><td className="medal gold">{r.pos}</td><td>{r.full_name}{r.is_me && ' (you)'}</td><td>{r.rank_name}</td><td>{Number(r.hours).toFixed(1)}</td><td className="right">{r.points}</td></tr>)}</tbody></table></div> : <Empty>No players yet.</Empty>}
    </div>
  )
}
