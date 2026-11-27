import './globals.css'
import { Rajdhani, Inter } from 'next/font/google'
import { serverSb } from '@/lib/supabase/server'

const head = Rajdhani({ subsets: ['latin'], weight: ['500', '600', '700'], variable: '--f-head' })
const body = Inter({ subsets: ['latin'], variable: '--f-body' })

export const metadata = { title: 'GAMERSHUB – ANKOLA', description: 'Book gaming sessions, earn points, climb the leaderboard.' }
export const viewport = { width: 'device-width', initialScale: 1, themeColor: '#09090a' }

export default async function Root({ children }) {
  let accent = '#d4af37'
  try {
    const { data } = await serverSb().from('settings').select('value').eq('key', 'site').single()
    const a = data?.value?.accent
    if (typeof a === 'string' && /^#[0-9a-f]{3,8}$/i.test(a)) accent = a
  } catch {}
  return (
    <html lang="en" className={`${head.variable} ${body.variable}`}>
      <body style={{ '--gold': accent }}>{children}</body>
    </html>
  )
}
