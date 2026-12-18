import { createClient } from '@/utils/supabase/server'
import { getAuthUser } from '@/utils/supabase/auth'
import { redirect } from 'next/navigation'
import BankClient from './BankClient'
import { BankAccount } from '@/types/database'

export const revalidate = 0

export default async function BankPage() {
  const supabase = await createClient()
  const user = await getAuthUser(supabase)
  if (!user) redirect('/login')

  const { data } = await supabase.from('bank_accounts').select('*').order('created_at', { ascending: false })

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900">Bank Information</h1>
      <BankClient initialAccounts={(data as BankAccount[]) || []} />
    </div>
  )
}