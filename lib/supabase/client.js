import { createBrowserClient } from '@supabase/ssr'
let c
export function sb() {
  return (c ??= createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY))
}
