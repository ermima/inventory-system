// src/app/(dashboard)/report/ReportClient.tsx
'use client'

import { useState } from 'react'
import { formatETB, formatNumber } from '@/utils/formatters'
import { FileText, TrendingUp, DollarSign, BarChart3, Download } from 'lucide-react'
import ConfirmModal from '@/components/ConfirmModal'

interface ReportProps {
  totalItemsCount: number;
  totalStockUnits: number;
  totalCostValuation: number;
  totalRetailValuation: number;
  totalSalesRevenue: number;
  lowStockCount: number;
}

export default function ReportClient({
  totalItemsCount,
  totalStockUnits,
  totalCostValuation,
  totalRetailValuation,
  totalSalesRevenue,
  lowStockCount
}: ReportProps) {
  
  // Custom modal states for exporting
  const [isExportModalOpen, setIsExportModalOpen] = useState(false)
  const [isExporting, setIsExporting] = useState(false)
  const [successMessage, setSuccessMessage] = useState('')

  const potentialProfit = totalRetailValuation - totalCostValuation

  const handleExportPDF = () => {
    setIsExporting(true)
    
    // Simulate generating a professional PDF report
    setTimeout(() => {
      setIsExporting(false)
      setIsExportModalOpen(false)
      setSuccessMessage('PDF Report successfully generated and downloaded!')
      
      // Clear success message after 4 seconds
      setTimeout(() => setSuccessMessage(''), 4000)
    }, 1500)
  }

  return (
    <div className="space-y-6 relative">

      {/* Success Toast Notification */}
      {successMessage && (
        <div className="absolute top-0 left-1/2 -translate-x-1/2 z-50 bg-green-500 text-white px-6 py-3 rounded-lg shadow-lg font-medium animate-in slide-in-from-top-5">
          {successMessage}
        </div>
      )}

      {/* Reusable Confirm/Action Modal */}
      <ConfirmModal 
        isOpen={isExportModalOpen}
        title="Download Enterprise Report"
        message="Are you sure you want to compile and download the complete financial and inventory summary report in PDF format?"
        confirmText="Download PDF"
        cancelText="Cancel"
        type="info"
        isLoading={isExporting}
        onConfirm={handleExportPDF}
        onCancel={() => setIsExportModalOpen(false)}
      />
      
      {/* Action Bar */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-4 rounded-xl border border-gray-200 shadow-sm">
        <div>
          <h2 className="text-base font-bold text-gray-900 flex items-center">
            <BarChart3 className="w-5 h-5 mr-2 text-brand" /> Financial & Inventory Analytics
          </h2>
          <p className="text-xs text-gray-500">Real-time calculations based on active database records.</p>
        </div>
        <button 
          onClick={() => setIsExportModalOpen(true)}
          className="bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 px-4 py-2 rounded-lg font-medium transition-colors shadow-sm flex items-center text-sm"
        >
          <Download className="h-4 w-4 mr-2 text-brand" /> Download PDF Report
        </button>
      </div>

      {/* Primary Financial Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm border-l-4 border-l-green-500">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">Total Sales Revenue</p>
              <h3 className="text-2xl sm:text-3xl font-extrabold text-gray-900 mt-2">
                {formatETB(totalSalesRevenue)}
              </h3>
            </div>
            <div className="p-3 bg-green-50 text-green-600 rounded-xl">
              <TrendingUp className="w-6 h-6" />
            </div>
          </div>
          <p className="text-xs text-gray-400 mt-4">Accumulated from completed POS checkouts.</p>
        </div>

        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm border-l-4 border-l-brand">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">Potential Inventory Value</p>
              <h3 className="text-2xl sm:text-3xl font-extrabold text-gray-900 mt-2">
                {formatETB(totalRetailValuation)}
              </h3>
            </div>
            <div className="p-3 bg-brand-light text-brand rounded-xl">
              <DollarSign className="w-6 h-6" />
            </div>
          </div>
          <p className="text-xs text-gray-400 mt-4">Total retail value of current stock units.</p>
        </div>

        <div className="bg-white p-6 rounded-xl border border-gray-200 shadow-sm border-l-4 border-l-blue-500">
          <div className="flex justify-between items-start">
            <div>
              <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">Estimated Profit Margin</p>
              <h3 className="text-2xl sm:text-3xl font-extrabold text-gray-900 mt-2">
                {formatETB(potentialProfit)}
              </h3>
            </div>
            <div className="p-3 bg-blue-50 text-blue-600 rounded-xl">
              <FileText className="w-6 h-6" />
            </div>
          </div>
          <p className="text-xs text-gray-400 mt-4">Calculated as (Retail Value - Cost Price).</p>
        </div>
      </div>

      {/* Secondary Stock Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm">
          <p className="text-xs font-semibold text-gray-500 uppercase">Catalog Items</p>
          <p className="text-2xl font-bold text-gray-900 mt-1">{formatNumber(totalItemsCount)}</p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm">
          <p className="text-xs font-semibold text-gray-500 uppercase">Total Stock Units</p>
          <p className="text-2xl font-bold text-gray-900 mt-1">{formatNumber(totalStockUnits)}</p>
        </div>

        <div className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm">
          <p className="text-xs font-semibold text-gray-500 uppercase">Total Inventory Capital</p>
          <p className="text-2xl font-bold text-gray-900 mt-1">{formatETB(totalCostValuation)}</p>
        </div>

        <div className={`bg-white p-5 rounded-xl border shadow-sm ${lowStockCount > 0 ? 'border-red-200 bg-red-50/30' : 'border-gray-200'}`}>
          <p className={`text-xs font-semibold uppercase ${lowStockCount > 0 ? 'text-red-600' : 'text-gray-500'}`}>Low Stock Alerts</p>
          <p className={`text-2xl font-bold mt-1 ${lowStockCount > 0 ? 'text-red-700' : 'text-gray-900'}`}>{formatNumber(lowStockCount)}</p>
        </div>
      </div>

    </div>
  )
}