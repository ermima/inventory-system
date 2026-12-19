// src/app/site/enquiryTypes.ts
// Shared by the enquiry form (browser) and the enquiry action (server).
// Kept out of the 'use server' file because that file may only export functions.

export const ENQUIRY_KINDS = ['quote', 'bulk', 'distributor', 'general'] as const
export type EnquiryKind = (typeof ENQUIRY_KINDS)[number]

export const ENQUIRY_LABELS: Record<EnquiryKind, { label: string; hint: string }> = {
  quote: { label: 'Request a quote', hint: 'Prices for the products you need' },
  bulk: { label: 'Bulk order', hint: 'Large or regular quantities' },
  distributor: { label: 'Become a distributor', hint: 'Sell our products in your area' },
  general: { label: 'General question', hint: 'Anything else' },
}

export interface EnquiryValues {
  kind: EnquiryKind
  name: string
  company: string
  email: string
  phone: string
  product: string
  quantity: string
  message: string
}

export interface EnquiryState {
  ok: boolean
  message: string
  errors?: Partial<Record<keyof EnquiryValues, string>>
  /** Short reference the visitor can quote when they call. */
  ref?: string
}

export const EMPTY_ENQUIRY: EnquiryValues = { kind: 'quote', name: '', company: '', email: '', phone: '', product: '', quantity: '', message: '' }
