// src/app/(dashboard)/customers/page.tsx
import { createClient } from '@/utils/supabase/server'
import { getAuthUser } from '@/utils/supabase/auth'
import { redirect } from 'next/navigation'
import CustomersClient from './CustomersClient'
import { fetchAllRows } from '@/utils/supabase/fetchAll'

export const revalidate = 0

export default async function CustomersPage() {
  const supabase = await createClient()

  // 1. Authenticate user
  const user = await getAuthUser(supabase)
  if (!user) redirect('/login')

  // 2. Get User Role
  let userRole = 'SELLS'
  const { data: roleData } = await supabase
    .from('user_roles')
    .select('role')
    .eq('id', user.id)
    .single()
    
  if (roleData) {
    userRole = roleData.role
  }

  // 3. Fetch Customers and their Sales in parallel
  const [
    { data: customers, error: custError },
    { data: sales, error: salesError }
  ] = await Promise.all([
    supabase.from('customers').select('*').order('created_at', { ascending: false }),
    fetchAllRows((from, to) =>
      supabase
        .from('sales')
        .select(`
          id,
          customer_id,
          total_amount,
          created_at,
          sold_items (
            quantity,
            price_at_time,
            item_name,
            item_code,
            items (
              id,
              name,
              code,
              unit
            )
          )
        `)
        .not('customer_id', 'is', null)
        .order('id')
        .range(from, to)
    )
  ])

  if (custError || salesError) {
    console.error('Error loading CRM data:', custError || salesError)
  }

  // 4. Map and Aggregate products bought per customer
  const enrichedCustomers = (customers || []).map((customer) => {
    const customerSales = (sales || []).filter((s) => s.customer_id === customer.id)
    const totalSpent = customerSales.reduce((sum, s) => sum + Number(s.total_amount), 0)

    // Aggregate products bought
    const productMap = new Map<string, {
      id: string
      name: string
      code: string
      unit: string
      totalQuantity: number
      totalSpent: number
      lastBought: string
    }>()

    customerSales.forEach((sale) => {
      sale.sold_items?.forEach((si: any) => {
        // If the item was deleted later, fall back to the name/code saved on the sale line.
        const item =
          si.items ??
          (si.item_code
            ? { id: `deleted:${si.item_code}`, name: si.item_name || si.item_code, code: si.item_code, unit: 'Pcs' }
            : null)
        if (!item) return

        const current = productMap.get(item.id) || {
          id: item.id,
          name: item.name,
          code: item.code,
          unit: item.unit || 'Pcs',
          totalQuantity: 0,
          totalSpent: 0,
          lastBought: sale.created_at,
        }

        current.totalQuantity += Number(si.quantity)
        current.totalSpent += Number(si.price_at_time) * Number(si.quantity)
        if (new Date(sale.created_at) > new Date(current.lastBought)) {
          current.lastBought = sale.created_at
        }

        productMap.set(item.id, current)
      })
    })

    return {
      ...customer,
      totalSpent,
      totalOrders: customerSales.length,
      purchasedProducts: Array.from(productMap.values()),
      recentSales: customerSales.map((s) => ({
        id: s.id,
        total_amount: Number(s.total_amount),
        created_at: s.created_at,
        itemsCount: s.sold_items?.length || 0,
      })),
    }
  })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Customers & Purchase History</h1>
        <p className="text-sm text-gray-500 mt-1">
          Complete client directory with purchase tracking, item breakdown, and lifetime customer value.
        </p>
      </div>

      <CustomersClient 
        initialCustomers={enrichedCustomers} 
        userRole={userRole}
      />
    </div>
  )
}