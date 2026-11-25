// src/app/(dashboard)/credit-sales/creditHelpers.ts
//
// Shared by the page, the server action and the client, so the "how much is
// still owed" rule exists in exactly ONE place.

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
  
  /** Paid at the counter (cash + transfer), shown for partial-credit sales. */
  export function paidUpfront(sale: CreditSale): number {
    return num(sale.cash_amount) + num(sale.transfer_amount)
  }
  
  /**
   * The change that settles a sale: the owed amount becomes cash, the credit
   * amount goes to 0 and the sale is PAID. A plain CREDIT sale becomes CASH (the
   * behaviour this page always had); a PARTIAL_CREDIT sale keeps its method so
   * its history stays visible.
   */
  export function settlementPatch(sale: CreditSale) {
    const owed = owedAmount(sale)
    const method = (sale.payment_method ?? '').toUpperCase()
    return {
      payment_status: 'PAID',
      cash_amount: num(sale.cash_amount) + owed,
      credit_amount: 0,
      ...(method === 'CREDIT' ? { payment_method: 'CASH' } : {}),
    }
  }
  
  /** The customers join can come back as an object or a one-item array. */
  export function normalizeSales(rows: unknown[] | null): CreditSale[] {
    return (rows ?? []).map((row) => {
      const r = row as Record<string, unknown>
      const c = r.customers
      return { ...r, customers: Array.isArray(c) ? (c[0] ?? null) : (c ?? null) } as CreditSale
    })
  }