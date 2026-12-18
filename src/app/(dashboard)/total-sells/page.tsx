import { createClient } from '@/utils/supabase/server'
import { getAuthUser } from '@/utils/supabase/auth'
import { redirect } from 'next/navigation'
import { fetchAllRows } from '@/utils/supabase/fetchAll'
import { formatETB, formatDate } from '@/utils/formatters'
import { TrendingUp, Receipt } from 'lucide-react'

export const revalidate = 0

export default async function TotalSellsPage() {
  const supabase = await createClient()
  const user = await getAuthUser(supabase)
  if (!user) redirect('/login')

  const { data: sales, error } = await fetchAllRows((from, to) =>
    supabase
      .from('sales')
      .select('*')
      .order('created_at', { ascending: false })
      .order('id')
      .range(from, to)
  )

  const totalRevenue = sales?.reduce((sum, s) => sum + Number(s.total_amount), 0) || 0

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Total Sells Summary</h1>
        <p className="text-sm text-gray-500 mt-1">Master transaction log of all checkout receipts.</p>
      </div>

      <div className="bg-brand-light border border-brand/20 p-6 rounded-xl flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-brand">Grand Total Revenue</p>
          <p className="text-3xl font-extrabold text-gray-900 mt-1">{formatETB(totalRevenue)}</p>
        </div>
        <div className="p-3 bg-brand text-white rounded-xl shadow-sm">
          <TrendingUp className="w-8 h-8" />
        </div>
      </div>

      <div className="bg-white rounded-xl border border-gray-200 overflow-x-auto shadow-sm">
        <table className="w-full text-left text-sm text-gray-600 whitespace-nowrap">
          <thead className="bg-gray-50 text-gray-900 border-b">
            <tr>
              <th className="px-6 py-4 font-semibold">Receipt Reference ID</th>
              <th className="px-6 py-4 font-semibold">Timestamp</th>
              <th className="px-6 py-4 font-semibold text-right">Amount Collected</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {!sales || sales.length === 0 ? (
              <tr><td colSpan={3} className="px-6 py-12 text-center text-gray-500">No checkout transactions found.</td></tr>
            ) : (
              sales.map(sale => (
                <tr key={sale.id} className="hover:bg-gray-50">
                  <td className="px-6 py-4 font-mono text-xs">
                    <span className="bg-gray-100 px-2.5 py-1 rounded text-gray-800 flex items-center w-max">
                      <Receipt className="w-3.5 h-3.5 mr-1.5 text-gray-500" /> {sale.id}
                    </span>
                  </td>
                  <td className="px-6 py-4">{formatDate(sale.created_at)}</td>
                  <td className="px-6 py-4 text-right font-bold text-gray-900">{formatETB(sale.total_amount)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}