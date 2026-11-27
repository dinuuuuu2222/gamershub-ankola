'use client'
import { useState } from 'react'
import { sb } from '@/lib/supabase/client'
import { useLoad, Skel, Badge, Empty, ErrBox, act } from '@/lib/ui'
import { fmtDate } from '@/lib/util'

export default function AdminReferrals() {
  const [filter, setFilter] = useState('')
  const { data, loading, err, reload } = useLoad(async () => {
    const { data, error } = await sb().from('referrals').select('*,referrer:profiles!referrer_id(full_name,referral_code),referred:profiles!referred_id(full_name,phone)').order('created_at', { ascending: false }).limit(300)
    if (error) throw error; return data
  })
  const go = async (id, a) => { if (await act(() => sb().rpc('admin_review_referral', { p_id: id, p_action: a }), 'Referral updated')) reload() }
  if (loading) return <Skel />
  if (err) return <ErrBox err={err} />
  const rows = data.filter((r) => !filter || r.status === filter)
  return (
    <div className="stack">
      <h2>Referrals</h2><p className="muted">Rewards pay out automatically when the referred customer completes a first booking. Flagged referrals need your review. Reward amounts are in Settings → Referral Rules.</p>
      <div className="chips">{['', 'pending', 'flagged', 'rewarded', 'rejected'].map((k) => <button key={k} className={'chip' + (filter === k ? ' on' : '')} onClick={() => setFilter(k)}>{k || 'all'}</button>)}</div>
      {rows.length ? <div className="tblwrap"><table><thead><tr><th>Referrer</th><th>Code</th><th>New customer</th><th>Date</th><th>Status</th><th>Points</th><th>Note</th><th /></tr></thead><tbody>
        {rows.map((r) => <tr key={r.id}><td>{r.referrer?.full_name}</td><td>{r.code_used}</td><td>{r.referred?.full_name}<br /><span className="muted sub">{r.referred?.phone}</span></td><td>{fmtDate(r.created_at)}</td><td><Badge s={r.status} /></td><td>{r.points_awarded || '–'}</td><td className="sub">{r.note}</td>
          <td><div className="row">{['pending', 'flagged'].includes(r.status) && <><button className="btn btn-sm btn-gold" onClick={() => go(r.id, 'reward')}>Reward</button><button className="btn btn-sm btn-danger" onClick={() => go(r.id, 'reject')}>Reject</button></>}{r.status === 'pending' && <button className="btn btn-sm" onClick={() => go(r.id, 'flag')}>Flag</button>}</div></td></tr>)}</tbody></table></div> : <Empty>No referrals.</Empty>}
    </div>
  )
}
