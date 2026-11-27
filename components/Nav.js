'use client'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useState } from 'react'
import { Gamepad2, Menu, X } from 'lucide-react'
import { sb } from '@/lib/supabase/client'

export default function Nav({ signedIn, isAdmin }) {
  const path = usePathname()
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const links = signedIn
    ? [['/dashboard', 'Dashboard'], ['/booking', 'Book'], ['/bookings', 'Bookings'], ['/wallet', 'Wallet'], ['/rewards', 'Rewards'], ['/referral', 'Referral'], ['/leaderboard', 'Leaderboard'], ['/profile', 'Profile']]
    : [['/', 'Home'], ['/leaderboard', 'Leaderboard']]
  async function out() { await sb().auth.signOut(); router.push('/'); router.refresh() }
  return (
    <header className="nav">
      <div className="container navin">
        <Link href="/" className="logo"><Gamepad2 size={22} className="gold" /> GAMERSHUB <span>ANKOLA</span></Link>
        <button className="burger" onClick={() => setOpen(!open)} aria-label="Menu">{open ? <X /> : <Menu />}</button>
        <nav className={'links' + (open ? ' open' : '')} onClick={() => setOpen(false)}>
          {links.map(([h, t]) => <Link key={h} href={h} className={path === h ? 'on' : ''}>{t}</Link>)}
          {isAdmin && <Link href="/admin/dashboard">Admin</Link>}
          {signedIn ? <button className="btn btn-ghost btn-sm" onClick={out}>Log out</button> : (
            <><Link href="/login" className="btn btn-ghost btn-sm">Log in</Link><Link href="/register" className="btn btn-gold btn-sm">Register</Link></>
          )}
        </nav>
      </div>
    </header>
  )
}
