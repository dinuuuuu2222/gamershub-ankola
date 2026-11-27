import Nav from '@/components/Nav'
import { serverSb } from '@/lib/supabase/server'

export default async function AppLayout({ children }) {
  const s = serverSb()
  const { data: { user } } = await s.auth.getUser()
  let p = null
  if (user) p = (await s.from('profiles').select('role,status').eq('id', user.id).single()).data
  return (
    <>
      <Nav signedIn={!!user} isAdmin={p?.role === 'admin'} />
      <main className="container page">
        {p?.status === 'suspended'
          ? <div className="card"><h2>Account suspended</h2><p className="muted">Please speak to the GAMERSHUB staff to restore access.</p></div>
          : children}
      </main>
    </>
  )
}
