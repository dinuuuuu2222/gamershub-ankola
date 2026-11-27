import { createServerClient } from '@supabase/ssr'
import { NextResponse } from 'next/server'

const CUSTOMER = ['/dashboard', '/booking', '/bookings', '/profile', '/wallet', '/referral', '/rewards']

export async function middleware(req) {
  let res = NextResponse.next({ request: req })
  const s = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll(list) {
        list.forEach(({ name, value }) => req.cookies.set(name, value))
        res = NextResponse.next({ request: req })
        list.forEach(({ name, value, options }) => res.cookies.set(name, value, options))
      },
    },
  })
  const { data: { user } } = await s.auth.getUser()
  const p = req.nextUrl.pathname
  const protectedPath = CUSTOMER.some((x) => p === x || p.startsWith(x + '/')) || p.startsWith('/admin/')
  if (protectedPath && !user) {
    const u = req.nextUrl.clone()
    u.pathname = p.startsWith('/admin') ? '/admin' : '/login'
    u.search = ''
    return NextResponse.redirect(u)
  }
  return res   // admin role is verified again on the server in app/admin/(panel)/layout.js and in every database function
}

export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'] }
