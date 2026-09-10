// src/app/(dashboard)/page.tsx
import { createClient } from '@/utils/supabase/server'
import { formatETB, formatNumber, formatDate } from '@/utils/formatters'
import { StatCard, type StatCardData } from '@/components/dashboard/StatCard'
import { Plus, Receipt, TrendingUp, Package, ShoppingCart, Wallet, AlertTriangle } from 'lucide-react'
import Link from 'next/link'

// Ensures the dashboard doesn't cache stale data
export const revalidate = 0

/**
 * Whole-birr, decimal-free formatting for the headline stat cards, with
 * compact K/M notation once the amount gets large. `formatETB` (full
 * precision, always includes cents) is still what's used anywhere the exact
 * figure matters, e.g. receipts and reports — this is just for the
 * dashboard's summary tiles, where the goal is a number that reads at a
 * glance and never overflows the card.
 * Worth promoting to utils/formatters.ts if another summary view needs it.
 */
function formatCompactBirr(amount: number) {
  const abs = Math.abs(amount)
  if (abs >= 1_000_000) {
    return `${(amount / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
  }
  if (abs >= 100_000) {
    return `${(amount / 1_000).toFixed(1).replace(/\.0$/, '')}K`
  }
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(amount)
}

export default async function Home() {
  const supabase = await createClient()

  // 1. Calculate Date Boundaries (Start of Today & Start of Month)
  const now = new Date()
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString()
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString()

  // 2. Fetch all data in parallel for maximum performance
  const [
    { count: totalItemsCount },
    { count: lowStockCount },
    { data: todaySalesData },
    { data: monthSalesData },
    { data: recentSales },
  ] = await Promise.all([
    // Get total unique items
    supabase.from('items').select('*', { count: 'exact', head: true }),

    // Get low stock items (< 10)
    supabase.from('items').select('*', { count: 'exact', head: true }).lt('stock_quantity', 10),

    // Get today's sales for revenue
    supabase.from('sales').select('total_amount').gte('created_at', startOfDay),

    // Get this month's sales for revenue
    supabase.from('sales').select('total_amount').gte('created_at', startOfMonth),

    // Get 5 most recent receipts for the table
    supabase
      .from('sales')
      .select('id, total_amount, created_at')
      .order('created_at', { ascending: false })
      .limit(5),
  ])

  // 3. Calculate Totals
  const todayRevenue = todaySalesData?.reduce((sum, sale) => sum + Number(sale.total_amount), 0) || 0
  const monthRevenue = monthSalesData?.reduce((sum, sale) => sum + Number(sale.total_amount), 0) || 0
  const lowStock = lowStockCount || 0

  // 4. Prepare Stats Array for UI
  const stats: StatCardData[] = [
    {
      label: 'Total catalog items',
      value: formatNumber(totalItemsCount || 0),
      icon: Package,
    },
    {
      label: 'Sold today',
      value: formatCompactBirr(todayRevenue),
      unit: 'ETB',
      icon: ShoppingCart,
    },
    {
      label: 'Revenue this month',
      value: formatCompactBirr(monthRevenue),
      unit: 'ETB',
      icon: Wallet,
    },
    {
      label: 'Low stock alerts',
      value: formatNumber(lowStock),
      icon: AlertTriangle,
      tone: lowStock > 0 ? 'alert' : 'positive',
    },
  ]

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900">Overview Dashboard</h1>
          <p className="text-xs sm:text-sm text-gray-500 mt-1">
            Track your inventory, daily sells, and revenue in ETB.
          </p>
        </div>
        <Link
          href="/items"
          className="w-full sm:w-auto bg-brand hover:bg-brand-hover text-white px-5 py-2.5 rounded-lg font-medium transition-all shadow-sm hover:shadow-md active:scale-95 flex items-center justify-center"
        >
          <Plus className="w-5 h-5 mr-2" /> Add New Item
        </Link>
      </div>

      {/* Quick Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        {stats.map((stat) => (
          <StatCard key={stat.label} {...stat} />
        ))}
      </div>

      {/* Recent Activity Table Container */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-gray-200 flex justify-between items-center bg-gray-50/50">
          <h2 className="text-base sm:text-lg font-bold text-gray-900 flex items-center">
            <TrendingUp className="w-5 h-5 mr-2 text-brand" /> Recent Transactions
          </h2>
          <Link href="/sold-items" className="text-sm font-medium text-brand hover:text-brand-hover">
            View All &rarr;
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-gray-600 whitespace-nowrap">
            <thead className="bg-white text-gray-900 border-b border-gray-100">
              <tr>
                <th className="px-6 py-4 font-semibold">Receipt ID</th>
                <th className="px-6 py-4 font-semibold">Date & Time</th>
                <th className="px-6 py-4 font-semibold text-right">Total Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50 bg-white">
              {!recentSales || recentSales.length === 0 ? (
                <tr>
                  <td colSpan={3} className="px-6 py-12 text-center text-gray-500">
                    No sales recorded yet. Head over to the Shop to make a sale!
                  </td>
                </tr>
              ) : (
                recentSales.map((sale) => (
                  <tr key={sale.id} className="hover:bg-gray-50/80 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center text-gray-900 font-mono text-xs bg-gray-100 px-2 py-1 rounded w-max">
                        <Receipt className="w-3 h-3 mr-2 text-gray-500" />
                        ...{sale.id.slice(-8)}
                      </div>
                    </td>
                    <td className="px-6 py-4">{formatDate(sale.created_at)}</td>
                    <td className="px-6 py-4 text-right font-bold text-gray-900">
                      {formatETB(sale.total_amount)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}