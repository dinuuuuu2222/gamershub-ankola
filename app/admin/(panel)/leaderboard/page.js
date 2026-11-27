'use client'
import { sb } from '@/lib/supabase/client'
import { useLoad, Skel, ErrBox, Empty, act } from '@/lib/ui'

export default function AdminLeaderboard() {
  const { data, loading, err, reload } = useLoad(async () => {
    const [l, s] = await Promise.all([sb().rpc('get_leaderboard', { p_limit: 100 }), sb().from('settings').select('value').eq('key', 'leaderboard').single()])
    if (l.error) throw l.error
    return { l: l.data, crit: s.data?.value?.criteria || 'points' }
  })
  const setCrit = async (v) => { if (await act(() => sb().from('settings').upsert({ key: 'leaderboard', value: { criteria: v }, updated_at: new Date().toISOString() }), 'Ranking rule updated')) reload() }
  if (loading) return <Skel />
  if (err) return <ErrBox err={err} />
  return (
    <div className="stack">
      <h2>Leaderboard</h2>
      <div className="card row"><label style={{ margin: 0 }}>Rank players by</label><select style={{ maxWidth: 240 }} value={data.crit} onChange={(e) => setCrit(e.target.value)}><option value="points">Lifetime points</option><option value="hours">Gaming hours</option></select></div>
      {data.l.length ? <div className="tblwrap"><table><thead><tr><th>#</th><th>Player</th><th>Rank</th><th>Hours</th><th className="right">Lifetime points</th></tr></thead><tbody>
        {data.l.map((r) => <tr key={r.pos}><td className="medal gold">{r.pos}</td><td>{r.full_name}</td><td>{r.rank_name}</td><td>{Number(r.hours).toFixed(1)}</td><td className="right">{r.points}</td></tr>)}</tbody></table></div> : <Empty>No players yet.</Empty>}
    </div>
  )
}
