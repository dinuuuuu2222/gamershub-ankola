'use client'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useState } from 'react'
import { LayoutDashboard, Users, CalendarCheck, Gamepad2, Share2, Coins, Gift, Crown, Trophy, Settings, LogOut, Menu } from 'lucide-react'
import { sb } from '@/lib/supabase/client'

const L = [['dashboard', 'Dashboard', LayoutDashboard], ['customers', 'Customers', Users], ['bookings', 'Bookings', CalendarCheck], ['sessions', 'Gaming sessions', Gamepad2], ['referrals', 'Referrals', Share2], ['points', 'Points', Coins], ['rewards', 'Rewards', Gift], ['ranks', 'Ranks', Crown], ['leaderboard', 'Leaderboard', Trophy], ['settings', 'Settings', Settings]]

export default function AdminShell({ name, children }) {
  const path = usePathname()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  async function out() { await sb().auth.signOut(); router.push('/admin'); router.refresh() }
  return (
    <div className="admin">
      <div className="atop"><b className="gold">GAMERSHUB Admin</b><button className="btn btn-ghost btn-sm" onClick={() => setOpen(!open)} aria-label="Menu"><Menu size={18} /></button></div>
      <aside className={'side' + (open ? ' open' : '')} onClick={() => setOpen(false)}>
        <div className="logo" style={{ padding: '.3rem .7rem 1rem' }}>GAMERSHUB <span>Admin</span></div>
        {L.map(([h, t, I]) => <Link key={h} href={'/admin/' + h} className={path === '/admin/' + h ? 'on' : ''}><I size={17} />{t}</Link>)}
        <hr style={{ borderColor: 'var(--line)', margin: '1rem 0' }} />
        <Link href="/dashboard">Customer site</Link>
        <a href="#" onClick={(e) => { e.preventDefault(); out() }}><LogOut size={17} />Log out ({name?.split(' ')[0]})</a>
      </aside>
      <main className="amain">{children}</main>
    </div>
  )
}
