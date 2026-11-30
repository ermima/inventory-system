// src/app/(dashboard)/credit-sales/creditHelpers.ts
//
// Shared by the page, the server action and the client, so the "how much is
// still owed" rule exists in exactly ONE place on the app side (the database
// function record_credit_payment applies the same rule on its side).

export interface CreditSale {
  id: string
  total_amount: number | string
  cash_amount: number | string | null
  transfer_amount: number | string | null
  credit_amount: number | string | null
  payment_method: string | null
  payment_status: string | null
  created_at: string
  due_date: string | null
  customers: { name: string } | null
}

/** A bank account the customer can pay into (only what the payment form needs). */
export interface BankOption {
  id: string
  bank_name: string
}

/** What the database function returns after recording a payment. */
export interface CreditPaymentResult {
  payment_status: string
  payment_method: string | null
  cash_amount: number
  transfer_amount: number
  credit_amount: number
  paid: number
  remaining: number
  settled: boolean
}

/** Columns the credit-sales page needs from the `sales` table. */
export const CREDIT_SALE_COLUMNS =
  'id, total_amount, cash_amount, transfer_amount, credit_amount, payment_method, payment_status, created_at, due_date, customers(name)'

/**
 * Which sales belong on this page. A customer can buy fully on credit (CREDIT),
 * pay part now and the rest later (PARTIAL_CREDIT), or have any credit portion
 * recorded in credit_amount. Any sale still marked UNPAID is included too, so
 * no debt can hide just because of how its method was recorded.
 */
export const CREDIT_SALES_FILTER =
  'payment_method.in.(CREDIT,PARTIAL_CREDIT),credit_amount.gt.0,payment_status.eq.UNPAID'

/** Avoids floating point drift (0.1 + 0.2) when comparing / sending money amounts. */
export const round2 = (n: number) => Math.round(n * 100) / 100

const num = (value: number | string | null | undefined) => {
  const n = Number(value)
  return Number.isFinite(n) ? n : 0
}

const isUnpaid = (sale: Pick<CreditSale, 'payment_status'>) =>
  (sale.payment_status ?? '').toUpperCase() === 'UNPAID'

/** The credit portion of a sale: what the customer did not pay at the counter. */
export function creditPortion(sale: CreditSale): number {
  const credit = num(sale.credit_amount)
  if (credit > 0) return credit
  const method = (sale.payment_method ?? '').toUpperCase()
  if (method === 'CREDIT' || method === 'PARTIAL_CREDIT' || isUnpaid(sale)) {
    // Older rows may have no credit_amount: whatever was not paid is the credit.
    return Math.max(0, num(sale.total_amount) - num(sale.cash_amount) - num(sale.transfer_amount))
  }
  return 0
}

/** What the customer still owes on this sale (0 once it is settled). */
export function owedAmount(sale: CreditSale): number {
  return isUnpaid(sale) ? creditPortion(sale) : 0
}

/** Paid so far (cash + transfer): at the counter and any payments received later. */
export function paidUpfront(sale: CreditSale): number {
  return num(sale.cash_amount) + num(sale.transfer_amount)
}

/* -------------------------------------------------------------------------- */
/*  Receiving a payment                                                        */
/* -------------------------------------------------------------------------- */

export type PayMode = 'full' | 'part'
/** CASH = all cash, TRANSFER = all transfer, BOTH = some cash and the rest by transfer. */
export type PayMethod = 'CASH' | 'TRANSFER' | 'BOTH'

export interface PaymentForm {
  mode: PayMode
  partAmount: string // typed amount, used when mode === 'part'
  method: PayMethod
  cashPart: string // typed cash portion, used when method === 'BOTH'
  bankId: string // required when any part is paid by transfer
}

export type PaymentCheck =
  | { ok: true; amount: number; cash: number; transfer: number; remaining: number }
  | { ok: false; message: string }

/** Parses a typed money amount. Returns null if empty, not a number, negative or > 2 decimals. */
export function parseMoney(value: string): number | null {
  const t = value.trim()
  if (t === '') return null
  const n = Number(t)
  if (!Number.isFinite(n) || n < 0) return null
  if (Math.abs(n * 100 - Math.round(n * 100)) > 1e-6) return null
  return round2(n)
}

const fail = (message: string): PaymentCheck => ({ ok: false, message })

/** Validates the payment form and works out the cash / transfer split and what stays owed. */
export function checkPayment(owedRaw: number, f: PaymentForm): PaymentCheck {
  const owed = round2(owedRaw)
  if (owed <= 0) return fail('Nothing is owed on this sale.')

  let amount: number
  if (f.mode === 'full') {
    amount = owed
  } else {
    const typed = parseMoney(f.partAmount)
    if (typed === null) return fail('Enter how much the customer is paying now (up to 2 decimals).')
    amount = typed
  }
  if (amount <= 0) return fail('The amount must be greater than 0.')
  if (amount > owed) return fail(`The amount cannot be more than the ${owed.toFixed(2)} still owed.`)

  let cash: number
  let transfer: number
  if (f.method === 'CASH') {
    cash = amount
    transfer = 0
  } else if (f.method === 'TRANSFER') {
    cash = 0
    transfer = amount
  } else {
    const typedCash = parseMoney(f.cashPart)
    if (typedCash === null) return fail('Enter the cash part (up to 2 decimals).')
    if (typedCash <= 0 || typedCash >= amount) {
      return fail('The cash part must be more than 0 and less than the amount, so some is paid by transfer.')
    }
    cash = typedCash
    transfer = round2(amount - typedCash)
  }

  if (transfer > 0 && !f.bankId) return fail('Select the bank account that received the transfer.')

  return { ok: true, amount, cash, transfer, remaining: round2(owed - amount) }
}

/** The customers join can come back as an object or a one-item array. */
export function normalizeSales(rows: unknown[] | null): CreditSale[] {
  return (rows ?? []).map((row) => {
    const r = row as Record<string, unknown>
    const c = r.customers
    return { ...r, customers: Array.isArray(c) ? (c[0] ?? null) : (c ?? null) } as CreditSale
  })
}