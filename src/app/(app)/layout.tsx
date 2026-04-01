// src/app/(app)/layout.tsx
import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import Sidebar from '@/components/layout/Sidebar'

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = createClient()
  const { data: { session } } = await supabase.auth.getSession()
  if (!session) redirect('/auth/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('full_name')
    .eq('user_id', session.user.id)
    .single()

  return (
    <div className="flex min-h-screen">
      <Sidebar userName={profile?.full_name ?? session.user.email ?? ''} />
      <main className="flex-1 px-8 py-8 max-w-5xl overflow-x-hidden">
        {children}
      </main>
    </div>
  )
}
