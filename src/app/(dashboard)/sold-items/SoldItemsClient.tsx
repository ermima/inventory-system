// src/app/(dashboard)/sold-items/SoldItemsClient.tsx
'use client'

import { useState } from 'react'
import { SoldItemRecord } from '@/types/database'
import { formatETB, formatNumber, formatDate } from '@/utils/formatters'
import { Search, FileSpreadsheet } from 'lucide-react'

export default function SoldItemsClient({ initialData }: { initialData: SoldItemRecord[] }) {
  const [searchTerm, setSearchTerm] = useState('')

  // Filter by Item Name, Code, or Sale ID
  const filteredData = initialData.filter(record => 
    record.items?.name.toLowerCase().includes(searchTerm.toLowerCase()) || 
    record.items?.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
    record.sale_id.toLowerCase().includes(searchTerm.toLowerCase())
  )

  // Calculate total revenue on the current filtered view
  const totalFilteredRevenue = filteredData.reduce(
    (sum, record) => sum + (record.price_at_time * record.quantity), 0
  )

  return (
    <div className="space-y-6">
      {/* Header & Actions */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
        <div className="relative flex-1 max-w-md w-full">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
          <input 
            type="text" 
            placeholder="Search by item name, code, or receipt ID..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-brand focus:border-brand outline-none"
          />
        </div>
        <button className="w-full sm:w-auto bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 px-5 py-2.5 rounded-lg font-medium transition-colors shadow-sm flex items-center justify-center">
          <FileSpreadsheet className="h-5 w-5 mr-2 text-green-600" /> Export CSV
        </button>
      </div>

      {/* Summary Card */}
      <div className="bg-brand-light border border-brand/20 p-4 rounded-xl flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-brand">Total Revenue (Filtered)</p>
          <p className="text-2xl font-bold text-gray-900">{formatETB(totalFilteredRevenue)}</p>
        </div>
        <div className="text-right hidden sm:block">
          <p className="text-sm font-medium text-brand">Items Sold</p>
          <p className="text-2xl font-bold text-gray-900">
            {formatNumber(filteredData.reduce((sum, r) => sum + r.quantity, 0))}
          </p>
        </div>
      </div>

      {/* Data Table */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-gray-600 whitespace-nowrap">
            <thead className="bg-gray-50 text-gray-900 border-b border-gray-200">
              <tr>
                <th className="px-6 py-4 font-semibold">Date & Time</th>
                <th className="px-6 py-4 font-semibold">Receipt ID</th>
                <th className="px-6 py-4 font-semibold">Item Details</th>
                <th className="px-6 py-4 font-semibold text-right">Qty</th>
                <th className="px-6 py-4 font-semibold text-right">Unit Price</th>
                <th className="px-6 py-4 font-semibold text-right">Total Price</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filteredData.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-gray-500">
                    No sales records found.
                  </td>
                </tr>
              ) : (
                filteredData.map((record) => (
                  <tr key={record.id} className="hover:bg-gray-50/50 transition-colors">
                    <td className="px-6 py-4">
                      {formatDate(record.sales?.created_at || record.created_at)}
                    </td>
                    <td className="px-6 py-4 font-mono text-xs text-gray-500">
                      ...{record.sale_id.slice(-8)}
                    </td>
                    <td className="px-6 py-4">
                      <p className="font-medium text-gray-900">{record.items?.name || 'Unknown Item'}</p>
                      <p className="text-xs text-gray-500">{record.items?.code || 'N/A'}</p>
                    </td>
                    <td className="px-6 py-4 text-right font-medium">
                      {formatNumber(record.quantity)}
                    </td>
                    <td className="px-6 py-4 text-right">
                      {formatETB(record.price_at_time)}
                    </td>
                    <td className="px-6 py-4 text-right font-bold text-gray-900">
                      {formatETB(record.price_at_time * record.quantity)}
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