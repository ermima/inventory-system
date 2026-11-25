// src/app/(dashboard)/sold-items/paymentUtils.ts
// Plain helpers (NOT a 'use server' file) shared by actions.ts and SoldItemsClient.tsx

type Num = number | string | null | undefined

export interface SaleAmountsInput {
  total_amount: Num
  payment_method?: string | null
  payment_status?: string | null
  cash_amount?: Num
  transfer_amount?: Num
  credit_amount?: Num
}

export interface SaleBreakdown {
  total: number
  cash: number
  transfer: number
  credit: number // credit portion of the sale (history)
  owed: number   // credit still unpaid right now
  paid: number   // everything already received (total - owed)
}

/** Amount columns for the simple payment methods. Returns null for PARTIAL_CREDIT / SPLIT_PAY. */
export function amountsForMethod(method: string | null | undefined, total: number) {
  switch ((method || '').toUpperCase()) {
    case 'CASH':
      return { cash_amount: total, transfer_amount: 0, credit_amount: 0 }
    case 'TRANSFER':
      return { cash_amount: 0, transfer_amount: total, credit_amount: 0 }
    case 'CREDIT':
      return { cash_amount: 0, transfer_amount: 0, credit_amount: total }
    default:
      return null
  }
}

/** Works for new sales (amount columns filled) and old sales (columns empty -> derived from method). */
export function getSaleBreakdown(sale: SaleAmountsInput): SaleBreakdown {
  const total = Number(sale.total_amount) || 0
  let cash = Number(sale.cash_amount) || 0
  let transfer = Number(sale.transfer_amount) || 0
  let credit = Number(sale.credit_amount) || 0

  // Legacy rows created before the amount columns existed
  if (cash + transfer + credit <= 0 && total > 0) {
    const fallback = amountsForMethod(sale.payment_method, total)
    if (fallback) {
      cash = fallback.cash_amount
      transfer = fallback.transfer_amount
      credit = fallback.credit_amount
    }
  }

  const settled = (sale.payment_status || '').toUpperCase() === 'PAID'
  const owed = settled ? 0 : Math.min(credit, total)
  const paid = Math.max(0, total - owed)

  return { total, cash, transfer, credit, owed, paid }
}

export function summarizeSales(sales: SaleAmountsInput[]) {
  return sales.reduce(
    (acc, s) => {
      const b = getSaleBreakdown(s)
      acc.total += b.total
      acc.paid += b.paid
      acc.owed += b.owed
      return acc
    },
    { total: 0, paid: 0, owed: 0 },
  )
}