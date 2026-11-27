import { redirect } from 'next/navigation'
import { serverSb } from '@/lib/supabase/server'
import AdminLogin from '@/components/AdminLogin'

export const dynamic = 'force-dynamic'
export default async function AdminEntry() {
  const s = serverSb()
  const { data: { user } } = await s.auth.getUser()
  if (user) {
    const { data: p } = await s.from('profiles').select('role,status').eq('id', user.id).single()
    if (p?.role === 'admin' && p.status === 'active') redirect('/admin/dashboard')
  }
  return <AdminLogin />
}
