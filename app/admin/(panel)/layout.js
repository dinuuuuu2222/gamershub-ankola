import { redirect } from 'next/navigation'
import { serverSb } from '@/lib/supabase/server'
import AdminShell from '@/components/AdminShell'

export const dynamic = 'force-dynamic'
export default async function PanelLayout({ children }) {
  const s = serverSb()
  const { data: { user } } = await s.auth.getUser()
  if (!user) redirect('/admin')
  const { data: p } = await s.from('profiles').select('role,status,full_name').eq('id', user.id).single()
  if (p?.role !== 'admin' || p.status !== 'active') redirect('/admin')   // server-side role check; the database re-checks on every write
  return <AdminShell name={p.full_name}>{children}</AdminShell>
}
