// src/app/(dashboard)/settings/enquiryAdminActions.ts
'use server'

import { revalidatePath } from 'next/cache'
import { createAdminClient } from '@/utils/supabase/admin'
import { requireSettingsAccess } from '@/lib/access'

type Result = { ok: boolean; message: string }
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function setEnquiryStatusAction(id: string, status: 'new' | 'handled'): Promise<Result> {
  const access = await requireSettingsAccess()
  if (!access.ok) return { ok: false, message: access.error }
  if (!UUID.test(id) || (status !== 'new' && status !== 'handled')) return { ok: false, message: 'Unknown enquiry.' }

  const { error } = await createAdminClient()
    .from('site_enquiries')
    .update(status === 'handled' ? { status, handled_at: new Date().toISOString(), handled_by: access.user.email } : { status, handled_at: null, handled_by: null })
    .eq('id', id)
  if (error) return { ok: false, message: `Could not update: ${error.message}` }
  revalidatePath('/settings')
  return { ok: true, message: status === 'handled' ? 'Marked as handled.' : 'Marked as new.' }
}

export async function deleteEnquiryAction(id: string): Promise<Result> {
  const access = await requireSettingsAccess()
  if (!access.ok) return { ok: false, message: access.error }
  if (!UUID.test(id)) return { ok: false, message: 'Unknown enquiry.' }

  const { error } = await createAdminClient().from('site_enquiries').delete().eq('id', id)
  if (error) return { ok: false, message: `Could not delete: ${error.message}` }
  revalidatePath('/settings')
  return { ok: true, message: 'Enquiry deleted.' }
}
