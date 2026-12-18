import { createClient } from '@/utils/supabase/server'
import { getAuthUser } from '@/utils/supabase/auth'
import { redirect } from 'next/navigation'
import CreditorsClient from './CreditorsClient'
import { Creditor } from '@/types/database'

export const revalidate = 0

export default async function CreditorsPage() {
  const supabase = await createClient()
  const user = await getAuthUser(supabase)
  if (!user) redirect('/login')

  const { data } = await supabase.from('creditors').select('*').order('created_at', { ascending: false })

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Creditors & Suppliers</h1>
      <CreditorsClient initialCreditors={(data as Creditor[]) || []} />
    </div>
  )
}