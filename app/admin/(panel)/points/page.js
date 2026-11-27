'use client'
import { useState } from 'react'
import Link from 'next/link'
import { sb } from '@/lib/supabase/client'
import { useLoad, Skel, Empty, ErrBox, act, notify } from '@/lib/ui'
import { fmtDT } from '@/lib/util'

export default function AdminPoints() {
  const [q, setQ] = useState(''), [found, setFound] = useState([]), [user, setUser] = useState(null), [amt, setAmt] = useState(''), [why, setWhy] = useState('')
  const { data, loading, err, reload } = useLoad(async () => {
    const [t, s] = await Promise.all([sb().from('points_transactions').select('*,profiles!user_id(full_name)').order('created_at', { ascending: false }).limit(100), sb().from('settings').select('value').eq('key', 'points').single()])
    if (t.error) throw t.error
    return { t: t.data, per: s.data?.value?.per_hour }
  })
  async function search(e) {
    e.preventDefault()
    const s = q.replace(/[,()%*]/g, '').trim(); if (!s) return
    const { data } = await sb().from('profiles').select('id,full_name,email,phone,wallets(balance)').eq('role', 'customer').or(`full_name.ilike.%${s}%,email.ilike.%${s}%,phone.ilike.%${s}%`).limit(8)
    setFound(data || [])
  }
  async function apply(e) {
    e.preventDefault()
    const n = parseInt(amt, 10); if (!n) return notify('Enter a non-zero number (negative to deduct)', 'err')
    if (await act(() => sb().rpc('admin_adjust_points', { p_user: user.id, p_amount: n, p_reason: why }), 'Points updated')) { setAmt(''); setWhy(''); setUser(null); setFound([]); reload() }
  }
  if (loading) return <Skel />
  if (err) return <ErrBox err={err} />
  return (
    <div className="stack">
      <h2>Points</h2>
      <div className="card"><h3>Add or deduct points</h3>
        <form className="row" onSubmit={search}><input style={{ maxWidth: 300 }} placeholder="Find customer by name, email or phone" value={q} onChange={(e) => setQ(e.target.value)} /><button className="btn btn-sm">Search</button></form>
        {found.map((u) => <p key={u.id} className="row between sub"><span>{u.full_name} · {u.phone} · {u.wallets?.balance} pts</span><button className="btn btn-sm" onClick={() => setUser(u)}>Select</button></p>)}
        {user && <form onSubmit={apply} style={{ marginTop: '.8rem' }}><p>Adjusting <b className="gold">{user.full_name}</b> (balance {user.wallets?.balance})</p>
          <div className="row"><input style={{ maxWidth: 130 }} type="number" placeholder="e.g. 50 or -20" value={amt} onChange={(e) => setAmt(e.target.value)} required /><input style={{ flex: 1, minWidth: 160 }} placeholder="Reason (required)" value={why} onChange={(e) => setWhy(e.target.value)} required /><button className="btn btn-gold btn-sm">Apply</button></div></form>}</div>
      <p className="muted">Booking points: <b>{data.per}</b> per completed hour. Change points rules in <Link href="/admin/settings" className="gold">Settings</Link>.</p>
      <h3>Recent transactions</h3>
      {data.t.length ? <div className="tblwrap"><table><thead><tr><th>Date</th><th>Customer</th><th>Type</th><th>Reason</th><th className="right">Points</th></tr></thead><tbody>
        {data.t.map((x) => <tr key={x.id}><td>{fmtDT(x.created_at)}</td><td>{x.profiles?.full_name}</td><td>{x.type}</td><td>{x.reason}</td><td className={'right ' + (x.amount > 0 ? 'pos' : 'neg')}>{x.amount > 0 ? '+' : ''}{x.amount}</td></tr>)}</tbody></table></div> : <Empty>No transactions yet.</Empty>}
    </div>
  )
}
