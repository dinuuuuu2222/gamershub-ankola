import Nav from '@/components/Nav'
export default function AuthLayout({ children }) {
  return (<><Nav signedIn={false} /><main className="container">{children}</main></>)
}
