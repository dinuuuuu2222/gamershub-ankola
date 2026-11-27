'use client'
import { useEffect, useState } from 'react'
import { sb } from '@/lib/supabase/client'
import { useLoad, Skel, Badge, Empty, ErrBox, Modal, act } from '@/lib/ui'
import { fmtDate, fmtDT, fmtTime, short } from '@/lib/util'

export default function Customers() {
  const [q, setQ] = useState(''), [status, setStatus] = useState(''), [sel, setSel] = useState(null)
  const { data, loading, err, reload } = useLoad(async () => {
    let r = sb().from('profiles').select('*,wallets(balance,earned,spent)').eq('role', 'customer').order('created_at', { ascending: false }).limit(300)
    const s = q.replace(/[,()%*]/g, '').trim()
    if (s) r = r.or(`full_name.ilike.%${s}%,email.ilike.%${s}%,phone.ilike.%${s}%`)
    if (status) r = r.eq('status', status)
    const { data, error } = await r; if (error) throw error; return data
  }, [q, status])
  return (
    <div className="stack">
      <h2>Customers</h2>
      <div className="row"><input style={{ maxWidth: 320 }} placeholder="Search name, email or phone" value={q} onChange={(e) => setQ(e.target.value)} />
        <select style={{ maxWidth: 160 }} value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All statuses</option><option value="active">Active</option><option value="suspended">Suspended</option></select></div>
      {loading ? <Skel /> : err ? <ErrBox err={err} /> : data.length ? <div className="tblwrap"><table><thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Points</th><th>Hours</th><th>Status</th><th>Joined</th></tr></thead><tbody>
        {data.map((u) => <tr key={u.id} style={{ cursor: 'pointer' }} onClick={() => setSel(u)}><td>{u.full_name}</td><td>{u.email}</td><td>{u.phone}</td><td>{u.wallets?.balance}</td><td>{Number(u.total_hours).toFixed(1)}</td><td><Badge s={u.status} /></td><td>{fmtDate(u.created_at)}</td></tr>)}</tbody></table></div> : <Empty>No customers found.</Empty>}
      {sel && <Detail u={sel} onClose={() => setSel(null)} onChange={reload} />}
    </div>
  )
}

function Detail({ u, onClose, onChange }) {
  const [amt, setAmt] = useState(''), [why, setWhy] = useState('')
  const { data, loading, reload } = useLoad(async () => {
    const c = sb()
    const [b, t, r1, r2, rd, w] = await Promise.all([
      c.from('bookings').select('*,gaming_sessions(name)').eq('user_id', u.id).order('booking_date', { ascending: false }).limit(20),
      c.from('points_transactions').select('*').eq('user_id', u.id).order('created_at', { ascending: false }).limit(20),
      c.from('referrals').select('*,referred:profiles!referred_id(full_name)').eq('referrer_id', u.id),
      c.from('referrals').select('*,referrer:profiles!referrer_id(full_name)').eq('referred_id', u.id),
      c.from('reward_redemptions').select('*').eq('user_id', u.id).order('created_at', { ascending: false }).limit(20),
      c.from('wallets').select('*').eq('user_id', u.id).single()])
    return { b: b.data || [], t: t.data || [], r1: r1.data || [], r2: r2.data || [], rd: rd.data || [], w: w.data }
  }, [u.id])
  const toggle = async () => { if (await act(() => sb().rpc('admin_set_user_status', { p_user: u.id, p_status: u.status === 'active' ? 'suspended' : 'active' }), 'Account updated')) { onChange(); onClose() } }
  const adjust = async (e) => { e.preventDefault(); if (await act(() => sb().rpc('admin_adjust_points', { p_user: u.id, p_amount: parseInt(amt, 10), p_reason: why }), 'Points updated')) { setAmt(''); setWhy(''); reload(); onChange() } }
  return (
    <Modal title={u.full_name} onClose={onClose}>
      <p className="muted">{u.email} · {u.phone} · Referral code <b className="gold">{u.referral_code}</b></p>
      <div className="row" style={{ margin: '.6rem 0' }}><Badge s={u.status} /><button className={'btn btn-sm ' + (u.status === 'active' ? 'btn-danger' : '')} onClick={toggle}>{u.status === 'active' ? 'Suspend account' : 'Reactivate account'}</button></div>
      {loading ? <Skel n={2} /> : <div className="stack">
        <p>Balance <b className="gold">{data.w?.balance}</b> · earned {data.w?.earned} · spent {data.w?.spent}</p>
        <form className="row" onSubmit={adjust}><input style={{ maxWidth: 110 }} type="number" placeholder="+/- points" value={amt} onChange={(e) => setAmt(e.target.value)} required /><input style={{ flex: 1, minWidth: 140 }} placeholder="Reason" value={why} onChange={(e) => setWhy(e.target.value)} required /><button className="btn btn-gold btn-sm">Apply</button></form>
        <h4>Bookings</h4>{data.b.map((b) => <p key={b.id} className="sub">{short(b.id)} · {b.gaming_sessions?.name} · {fmtDate(b.booking_date)} {fmtTime(b.start_time)} · <Badge s={b.status} /></p>)}{!data.b.length && <p className="muted sub">None</p>}
        <h4>Points history</h4>{data.t.map((x) => <p key={x.id} className="sub">{fmtDT(x.created_at)} · <span className={x.amount > 0 ? 'pos' : 'neg'}>{x.amount}</span> · {x.reason}</p>)}{!data.t.length && <p className="muted sub">None</p>}
        <h4>Referrals</h4>{data.r2.map((r) => <p key={r.id} className="sub">Referred by {r.referrer?.full_name} · <Badge s={r.status} /></p>)}{data.r1.map((r) => <p key={r.id} className="sub">Referred {r.referred?.full_name} · <Badge s={r.status} /></p>)}{!data.r1.length && !data.r2.length && <p className="muted sub">None</p>}
        <h4>Reward redemptions</h4>{data.rd.map((r) => <p key={r.id} className="sub">{r.reward_name} · {r.points_spent} pts · <Badge s={r.status} /></p>)}{!data.rd.length && <p className="muted sub">None</p>}
      </div>}
    </Modal>
  )
}
