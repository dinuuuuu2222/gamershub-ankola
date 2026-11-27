import { NextResponse } from 'next/server'
import { serverSb } from '@/lib/supabase/server'
import { safeNext } from '@/lib/util'

export async function GET(req) {
  const url = new URL(req.url)
  const code = url.searchParams.get('code')
  if (code) await serverSb().auth.exchangeCodeForSession(code)
  return NextResponse.redirect(new URL(safeNext(url.searchParams.get('next')) || '/dashboard', url.origin))
}
