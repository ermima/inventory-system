// src/app/(dashboard)/report/page.tsx
import { createClient } from '@/utils/supabase/server'
import { getAuthUser } from '@/utils/supabase/auth'
import { redirect } from 'next/navigation'
import { fetchAllRows } from '@/utils/supabase/fetchAll'
import ReportClient from './ReportClient'

export const revalidate = 0

export default async function ReportPage() {
  const supabase = await createClient()

  const user = await getAuthUser(supabase)
  if (!user) redirect('/login')

  // Security check: Only Admin and Manager should see deep financial reports
  let userRole = 'SELLS'
  const { data: roleData } = await supabase
    .from('user_roles')
    .select('role')
    .eq('id', user.id)
    .single()
    
  if (roleData) userRole = roleData.role

  if (userRole === 'SELLS') {
    redirect('/')
  }

  // Fetch all ACTIVE items to calculate stock valuations.
  // Archived items (is_active = false) are not part of the inventory any more.
  // Older rows with is_active = NULL count as active.
  const { data: items, error: itemsError } = await supabase
    .from('items')
    .select('price, cost_price, stock_quantity')
    .or('is_active.is.null,is_active.eq.true')

  // Fetch all sales to calculate total revenue
  const { data: sales, error: salesError } = await fetchAllRows((from, to) =>
    supabase.from('sales').select('total_amount').order('id').range(from, to)
  )

  if (itemsError || salesError) {
    console.error('Error loading analytics data:', itemsError || salesError)
  }

  // Calculations
  const totalItemsCount = items?.length || 0
  const totalStockUnits = items?.reduce((sum, item) => sum + item.stock_quantity, 0) || 0
  
  const totalCostValuation = items?.reduce((sum, item) => sum + (item.cost_price * item.stock_quantity), 0) || 0
  const totalRetailValuation = items?.reduce((sum, item) => sum + (item.price * item.stock_quantity), 0) || 0
  
  const totalSalesRevenue = sales?.reduce((sum, sale) => sum + Number(sale.total_amount), 0) || 0
  
  const lowStockCount = items?.filter(item => item.stock_quantity < 10).length || 0

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Enterprise Reports & Analytics</h1>
        <p className="text-sm text-gray-500 mt-1">Comprehensive financial valuation and inventory health overview in ETB.</p>
      </div>

      <ReportClient 
        totalItemsCount={totalItemsCount}
        totalStockUnits={totalStockUnits}
        totalCostValuation={totalCostValuation}
        totalRetailValuation={totalRetailValuation}
        totalSalesRevenue={totalSalesRevenue}
        lowStockCount={lowStockCount}
      />
    </div>
  )
}