// src/app/(dashboard)/customers/actions.ts
'use server'

import { createClient } from '@/utils/supabase/server'
import { revalidatePath } from 'next/cache'
import { logActivity } from '@/lib/activity'

// Who may do what. For now EVERY signed-in user may edit and delete.
// To restrict deleting later: remove roles from CAN_DELETE here AND drop the
// database rule "Allow auth delete on customers" (see customers_delete_policy.sql).
const CAN_EDIT = ['ADMIN', 'MANAGER', 'SELLS']
const CAN_DELETE = ['ADMIN', 'MANAGER', 'SELLS']

type Fields = { name: string; phone: string; email: string; address: string }

async function getContext() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { ok: false as const, error: 'You must be signed in.' }

  const { data: roleRow } = await supabase.from('user_roles').select('role').eq('id', user.id).single()
  const role = String((roleRow as { role?: string } | null)?.role ?? 'SELLS')
  return { ok: true as const, supabase, role }
}

function parseCustomer(formData: FormData): { error: string } | { fields: Fields } {
  const text = (key: string) => String(formData.get(key) ?? '').trim()
  const fields: Fields = { name: text('name'), phone: text('phone'), email: text('email'), address: text('address') }

  if (!fields.name) return { error: 'Customer name is required.' }
  if (fields.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email)) {
    return { error: 'Enter a valid email address, or leave it empty.' }
  }
  return { fields }
}

function friendlyError(error: { code?: string; message: string }) {
  if (error.code === '23505') return 'A customer with the same details (for example phone or email) already exists.'
  return error.message
}

export async function addCustomer(formData: FormData) {
  const ctx = await getContext()
  if (!ctx.ok) return { error: ctx.error }

  const parsed = parseCustomer(formData)
  if ('error' in parsed) return { error: parsed.error }

  const { error } = await ctx.supabase.from('customers').insert([parsed.fields])
  if (error) return { error: friendlyError(error) }

  logActivity({ action: 'customer.create', entity: 'customer', summary: `Added customer ${parsed.fields.name}`, details: { phone: parsed.fields.phone } })
  revalidatePath('/customers')
  return { success: true }
}

/** Edit a customer's name, phone, email and address. Purchase history is untouched. */
export async function updateCustomer(id: string, formData: FormData) {
  const ctx = await getContext()
  if (!ctx.ok) return { error: ctx.error }
  if (!CAN_EDIT.includes(ctx.role)) return { error: 'You do not have permission to edit customers.' }

  const parsed = parseCustomer(formData)
  if ('error' in parsed) return { error: parsed.error }

  const { data, error } = await ctx.supabase
    .from('customers')
    .update({ ...parsed.fields, updated_at: new Date().toISOString() })
    .eq('id', id)
    .select('*')

  if (error) return { error: friendlyError(error) }
  // No error but no row changed = the customer is gone, or the database policy (RLS) refused it.
  if (!data || data.length === 0) {
    return {
      error:
        'The customer was not updated. It may have been deleted, or the database policy (RLS) on "customers" does not allow UPDATE for your role.',
    }
  }

  logActivity({ action: 'customer.update', entity: 'customer', entityId: id, summary: `Edited customer ${parsed.fields.name}`, details: { phone: parsed.fields.phone } })
  revalidatePath('/customers')
  return { success: true, customer: data[0] as Record<string, unknown> }
}

/**
 * Delete a customer. A customer who has any sale is NEVER deleted: that would
 * erase (or detach) their purchase history and any credit they still owe.
 */
export async function deleteCustomer(id: string) {
  const ctx = await getContext()
  if (!ctx.ok) return { error: ctx.error }
  if (!CAN_DELETE.includes(ctx.role)) return { error: 'You do not have permission to delete customers.' }

  const { data: sales, error: salesError } = await ctx.supabase
    .from('sales')
    .select('id, payment_status')
    .eq('customer_id', id)

  if (salesError) return { error: salesError.message }

  if (sales && sales.length > 0) {
    const unpaid = sales.filter((s) => String((s as { payment_status?: string }).payment_status ?? '').toUpperCase() === 'UNPAID').length
    return {
      error:
        `This customer has ${sales.length} sale${sales.length === 1 ? '' : 's'}` +
        (unpaid > 0 ? ` (${unpaid} still unpaid)` : '') +
        ', so it cannot be deleted: its purchase history would be lost. Edit the customer instead.',
    }
  }

  const { data, error } = await ctx.supabase.from('customers').delete().eq('id', id).select('id, name')

  if (error) {
    if (error.code === '23503') {
      return { error: 'This customer is used in other records, so it cannot be deleted.' }
    }
    return { error: error.message }
  }
  if (!data || data.length === 0) {
    return {
      error:
        'The customer was not deleted. It may already be gone, or the database policy (RLS) on "customers" does not allow DELETE for your role.',
    }
  }

  logActivity({
    action: 'customer.delete',
    entity: 'customer',
    entityId: id,
    summary: `Deleted customer ${(data[0] as { name?: string }).name ?? ''}`,
  })
  revalidatePath('/customers')
  return { success: true }
}