// src/components/dashboard/DashboardClient.tsx
'use client'

import { useState, useMemo } from 'react'
import { formatETB, formatNumber, formatDate } from '@/utils/formatters'
import { StatCard } from '@/components/dashboard/StatCard'
import { 
  TrendingUp, 
  ShoppingCart, 
  Wallet, 
  Landmark, 
  Banknote, 
  Receipt, 
  Layers, 
  Percent, 
  DollarSign,
  Filter,
  Building2,
  Calendar,
  PackageCheck,
  RotateCcw,
  MapPin
} from 'lucide-react'
import Link from 'next/link'

type TimePeriod = 'today' | 'week' | 'month' | 'all'

interface DashboardClientProps {
  sales: any[]
  soldItems: any[]
  dailyCosts: any[]
  stores: any[]
  items: any[]
  bankAccounts: any[]
  userRoles: any[]
  currentUserRole?: string
  currentStoreId?: string | null
  assignedStoreName?: string | null
}

function toOrdinalAm(n: number) {
  return `${n}ኛ`
}

const AM_WEEKDAYS = ['እሑድ', 'ሰኞ', 'ማክሰኞ', 'ረቡዕ', 'ሐሙስ', 'ዓርብ', 'ቅዳሜ']

const AM_MONTHS = [
  'ጃንዋሪ', 'ፌብሩዋሪ', 'ማርች', 'ኤፕሪል', 'ሜይ', 'ጁን',
  'ጁላይ', 'ኦገስት', 'ሴፕቴምበር', 'ኦክቶበር', 'ኖቬምበር', 'ዲሴምበር',
]

function getAmWeekday(d: Date) {
  return AM_WEEKDAYS[d.getDay()]
}

function getAmMonthYear(d: Date) {
  return `${AM_MONTHS[d.getMonth()]} ${d.getFullYear()}`
}

function paymentMethodLabelAm(method?: string) {
  if (method === 'CASH') return 'ጥሬ ገንዘብ'
  if (method === 'TRANSFER') return 'ዝውውር'
  return method || 'ጥሬ ገንዘብ'
}

function toLocalDateString(d: Date) {
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function toDisplayDate(d: Date) {
  const day = String(d.getDate()).padStart(2, '0')
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const year = d.getFullYear()
  return `${day}/${month}/${year}`
}

export default function DashboardClient({
  sales,
  soldItems,
  dailyCosts,
  stores,
  items,
  bankAccounts,
  userRoles,
  currentUserRole = 'ADMIN',
  currentStoreId = null,
  assignedStoreName = null,
}: DashboardClientProps) {
  // ተጠቃሚው አድሚን ካልሆነና ቅርንጫፍ ካለው፣ በነባሪነት ወደራሱ ቅርንጫፍ ይቆለፋል
  const isBranchRestricted = currentUserRole !== 'ADMIN' && !!currentStoreId

  const [period, setPeriod] = useState<TimePeriod>('today')
  const [selectedStoreId, setSelectedStoreId] = useState<string>(
    isBranchRestricted ? (currentStoreId as string) : 'all'
  )
  const [selectedItemId, setSelectedItemId] = useState<string>('all')

  // ንዑስ ማጣሪያዎች
  const [weekSubDay, setWeekSubDay] = useState<string>('all')
  const [monthSubWeek, setMonthSubWeek] = useState<number | 'all'>('all')
  const [monthSubDay, setMonthSubDay] = useState<string>('all')

  const handlePeriodChange = (newPeriod: TimePeriod) => {
    setPeriod(newPeriod)
    setWeekSubDay('all')
    setMonthSubWeek('all')
    setMonthSubDay('all')
  }

  const today = useMemo(() => new Date(), [])

  // ሳምንታዊ ቀናት (ያለፉት 7 ቀናት)
  const weekDaysList = useMemo(() => {
    const list = []
    for (let i = 6; i >= 0; i--) {
      const d = new Date()
      d.setDate(today.getDate() - i)
      list.push({
        iso: toLocalDateString(d),
        display: toDisplayDate(d),
        dayName: getAmWeekday(d),
        rawDate: d,
      })
    }
    return list
  }, [today])

  // የወር ሳምንታት
  const monthWeeksList = useMemo(() => {
    const year = today.getFullYear()
    const month = today.getMonth()
    const lastDayOfMonth = new Date(year, month + 1, 0).getDate()

    const weeks = [
      { weekNumber: 1, label: `ሳምንት 1 (${toOrdinalAm(1)} - ${toOrdinalAm(7)})`, startDay: 1, endDay: 7 },
      { weekNumber: 2, label: `ሳምንት 2 (${toOrdinalAm(8)} - ${toOrdinalAm(14)})`, startDay: 8, endDay: 14 },
      { weekNumber: 3, label: `ሳምንት 3 (${toOrdinalAm(15)} - ${toOrdinalAm(21)})`, startDay: 15, endDay: 21 },
      { weekNumber: 4, label: `ሳምንት 4 (${toOrdinalAm(22)} - ${toOrdinalAm(28)})`, startDay: 22, endDay: 28 },
    ]

    if (lastDayOfMonth > 28) {
      weeks.push({
        weekNumber: 5,
        label: `ሳምንት 5 (${toOrdinalAm(29)} - ${toOrdinalAm(lastDayOfMonth)})`,
        startDay: 29,
        endDay: lastDayOfMonth,
      })
    }
    return weeks
  }, [today])

  // በተመረጠው የወር ሳምንት ውስጥ ያሉ ቀናት
  const daysInSelectedMonthWeek = useMemo(() => {
    if (monthSubWeek === 'all') return []
    const weekDef = monthWeeksList.find((w) => w.weekNumber === monthSubWeek)
    if (!weekDef) return []

    const year = today.getFullYear()
    const month = today.getMonth()
    const days = []

    for (let day = weekDef.startDay; day <= weekDef.endDay; day++) {
      const d = new Date(year, month, day)
      days.push({
        iso: toLocalDateString(d),
        display: toDisplayDate(d),
        dayName: getAmWeekday(d),
        rawDate: d,
      })
    }
    return days
  }, [monthSubWeek, monthWeeksList, today])

  // ትክክለኛ የመነሻና የመድረሻ ሰዓት ማሕተም
  const { startMs, endMs, activeFilterLabel } = useMemo(() => {
    const start = new Date(today)
    const end = new Date(today)

    if (period === 'today') {
      start.setHours(0, 0, 0, 0)
      end.setHours(23, 59, 59, 999)
      return {
        startMs: start.getTime(),
        endMs: end.getTime(),
        activeFilterLabel: `ዛሬ (${toDisplayDate(today)})`,
      }
    }

    if (period === 'week') {
      if (weekSubDay !== 'all') {
        const [y, m, d] = weekSubDay.split('-').map(Number)
        const target = new Date(y, m - 1, d, 0, 0, 0, 0)
        const targetEnd = new Date(y, m - 1, d, 23, 59, 59, 999)
        return {
          startMs: target.getTime(),
          endMs: targetEnd.getTime(),
          activeFilterLabel: `ቀን፦ ${toDisplayDate(target)} (${getAmWeekday(target)})`,
        }
      } else {
        start.setDate(today.getDate() - 6)
        start.setHours(0, 0, 0, 0)
        end.setHours(23, 59, 59, 999)
        return {
          startMs: start.getTime(),
          endMs: end.getTime(),
          activeFilterLabel: `ሙሉ ሳምንት (${toDisplayDate(start)} - ${toDisplayDate(end)})`,
        }
      }
    }

    if (period === 'month') {
      const year = today.getFullYear()
      const month = today.getMonth()

      if (monthSubWeek === 'all') {
        const first = new Date(year, month, 1, 0, 0, 0, 0)
        const last = new Date(year, month + 1, 0, 23, 59, 59, 999)
        return {
          startMs: first.getTime(),
          endMs: last.getTime(),
          activeFilterLabel: `ሙሉ ወር (${getAmMonthYear(today)})`,
        }
      } else {
        const weekDef = monthWeeksList.find((w) => w.weekNumber === monthSubWeek)
        if (monthSubDay !== 'all') {
          const [y, m, d] = monthSubDay.split('-').map(Number)
          const target = new Date(y, m - 1, d, 0, 0, 0, 0)
          const targetEnd = new Date(y, m - 1, d, 23, 59, 59, 999)
          return {
            startMs: target.getTime(),
            endMs: targetEnd.getTime(),
            activeFilterLabel: `ሳምንት ${monthSubWeek} → ቀን፦ ${toDisplayDate(target)}`,
          }
        } else {
          const weekStart = new Date(year, month, weekDef?.startDay || 1, 0, 0, 0, 0)
          const weekEnd = new Date(year, month, weekDef?.endDay || 7, 23, 59, 59, 999)
          return {
            startMs: weekStart.getTime(),
            endMs: weekEnd.getTime(),
            activeFilterLabel: `ወር → ${weekDef?.label}`,
          }
        }
      }
    }

    return {
      startMs: 0,
      endMs: Infinity,
      activeFilterLabel: 'ጠቅላላ ታሪክ',
    }
  }, [period, weekSubDay, monthSubWeek, monthSubDay, today, monthWeeksList])

  const userStoreMap = useMemo(() => {
    const map = new Map<string, string>()
    userRoles.forEach((ur) => {
      if (ur.store_id) map.set(ur.id, ur.store_id)
    })
    return map
  }, [userRoles])

  const itemMap = useMemo(() => {
    const map = new Map<string, any>()
    items.forEach((item) => map.set(item.id, item))
    return map
  }, [items])

  // 1. ሽያጮችን ማጣራት
  const filteredSalesData = useMemo(() => {
    return sales.filter((sale) => {
      const saleTime = new Date(sale.created_at).getTime()
      if (saleTime < startMs || saleTime > endMs) return false

      if (selectedStoreId !== 'all') {
        const staffStore = userStoreMap.get(sale.user_id)
        if (staffStore !== selectedStoreId) return false
      }

      if (selectedItemId !== 'all') {
        const hasItem = sale.sold_items?.some((si: any) => si.item_id === selectedItemId)
        if (!hasItem) return false
      }

      return true
    })
  }, [sales, startMs, endMs, selectedStoreId, selectedItemId, userStoreMap])

  // 2. የተሸጡ ዕቃዎችን ማጣራት
  const filteredSoldItems = useMemo(() => {
    return soldItems.filter((si) => {
      const time = new Date(si.created_at).getTime()
      if (time < startMs || time > endMs) return false

      if (selectedItemId !== 'all' && si.item_id !== selectedItemId) return false

      if (selectedStoreId !== 'all') {
        // Deleted items are gone from itemMap: use the branch saved on the sale line.
        const itemStoreId = itemMap.get(si.item_id)?.store_id ?? si.item_store_id
        if (itemStoreId !== selectedStoreId) return false
      }

      return true
    })
  }, [soldItems, startMs, endMs, selectedItemId, selectedStoreId, itemMap])

  // 3. ዕለታዊ ወጪዎችን ማጣራት
  const filteredCosts = useMemo(() => {
    return dailyCosts.filter((cost) => {
      const time = new Date(cost.created_at).getTime()
      if (time < startMs || time > endMs) return false

      if (selectedStoreId !== 'all') {
        const staffStore = userStoreMap.get(cost.user_id)
        if (staffStore !== selectedStoreId) return false
      }

      return true
    })
  }, [dailyCosts, startMs, endMs, selectedStoreId, userStoreMap])

  // 4. የፋይናንስ ስሌት
  const grossSales = useMemo(() => {
    if (selectedItemId !== 'all') {
      return filteredSoldItems.reduce((sum, si) => sum + Number(si.price_at_time) * Number(si.quantity), 0)
    }
    return filteredSalesData.reduce((sum, s) => sum + Number(s.total_amount), 0)
  }, [filteredSalesData, filteredSoldItems, selectedItemId])

  const cashSales = useMemo(() => {
    return filteredSalesData
      .filter((s) => s.payment_method === 'CASH')
      .reduce((sum, s) => sum + Number(s.total_amount), 0)
  }, [filteredSalesData])

  const transferSales = useMemo(() => {
    return filteredSalesData
      .filter((s) => s.payment_method === 'TRANSFER')
      .reduce((sum, s) => sum + Number(s.total_amount), 0)
  }, [filteredSalesData])

  const bankBreakdown = useMemo(() => {
    const map = new Map<string, number>()
    filteredSalesData
      .filter((s) => s.payment_method === 'TRANSFER' && s.bank_account_id)
      .forEach((s) => {
        const current = map.get(s.bank_account_id) || 0
        map.set(s.bank_account_id, current + Number(s.total_amount))
      })

    return bankAccounts.map((b) => ({
      id: b.id,
      bank_name: b.bank_name,
      account_number: b.account_number,
      total: map.get(b.id) || 0,
    }))
  }, [filteredSalesData, bankAccounts])

  const totalUnitsSold = useMemo(() => {
    return filteredSoldItems.reduce((sum, si) => sum + Number(si.quantity), 0)
  }, [filteredSoldItems])

  const totalCOGS = useMemo(() => {
    return filteredSoldItems.reduce((sum, si) => {
      // Existing items: unchanged (current cost). Deleted items: the cost saved on the sale line.
      const itemObj = itemMap.get(si.item_id)
      const costSource = itemObj ? itemObj.cost_price : si.item_cost_price
      const unitCost = costSource ? Number(costSource) : 0
      return sum + unitCost * Number(si.quantity)
    }, 0)
  }, [filteredSoldItems, itemMap])

  const totalOperationalCosts = useMemo(() => {
    return filteredCosts.reduce((sum, c) => sum + Number(c.amount), 0)
  }, [filteredCosts])

  const grossProfit = grossSales - totalCOGS
  const netProfit = grossProfit - totalOperationalCosts
  const profitMargin = grossSales > 0 ? ((netProfit / grossSales) * 100).toFixed(1) : '0'

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* የማጣሪያ ፓነል */}
      <div className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm space-y-3">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          {/* ዋና የጊዜ ገደብ ትሮች */}
          <div className="flex items-center rounded-lg bg-gray-100 p-1">
            {(['today', 'week', 'month', 'all'] as TimePeriod[]).map((tab) => (
              <button
                key={tab}
                onClick={() => handlePeriodChange(tab)}
                className={`rounded-md px-3.5 py-1.5 text-xs font-bold transition-all ${
                  period === tab ? 'bg-brand text-white shadow-sm' : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                {tab === 'today' ? 'ዛሬ' : tab === 'week' ? 'ሳምንታዊ' : tab === 'month' ? 'ወርሃዊ' : 'ሁሉም ጊዜ'}
              </button>
            ))}
          </div>

          {/* የቅርንጫፍና የዕቃ መምረጫዎች */}
          <div className="flex flex-wrap items-center gap-3">
            {/* አድሚን ከሆነ ቅርንጫፍ መምረጥ ይችላል፤ ሻጭ ከሆነ ወደተመደበበት ቅርንጫፍ ይቆለፋል */}
            {isBranchRestricted ? (
              <div className="flex items-center gap-1.5 bg-brand-light text-brand px-3 py-1.5 rounded-lg border border-brand/20 text-xs font-bold">
                <MapPin className="h-3.5 w-3.5" />
                <span>{assignedStoreName || 'ቅርንጫፍ'}</span>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-500">
                <Building2 className="h-4 w-4 text-brand" />
                <select
                  value={selectedStoreId}
                  onChange={(e) => setSelectedStoreId(e.target.value)}
                  className="rounded-lg border border-gray-300 bg-gray-50 px-2.5 py-1.5 text-xs font-bold text-gray-800 outline-none focus:border-brand"
                >
                  <option value="all">ሁሉም ቅርንጫፎች</option>
                  {stores.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* የዕቃ ማጣሪያ */}
            <div className="flex items-center gap-1.5 text-xs font-semibold text-gray-500">
              <Filter className="h-4 w-4 text-brand" />
              <select
                value={selectedItemId}
                onChange={(e) => setSelectedItemId(e.target.value)}
                className="max-w-[160px] truncate rounded-lg border border-gray-300 bg-gray-50 px-2.5 py-1.5 text-xs font-bold text-gray-800 outline-none focus:border-brand"
              >
                <option value="all">ሁሉም ዕቃዎች</option>
                {items.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* ደረጃ 2: ለሳምንታዊ (WEEK) ንዑስ የቀን ማጣሪያ */}
        {period === 'week' && (
          <div className="border-t border-gray-100 pt-3 animate-in fade-in slide-in-from-top-1">
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              <span className="text-xs font-bold text-gray-400 whitespace-nowrap mr-1">ቀን ምረጥ፦</span>
              <button
                onClick={() => setWeekSubDay('all')}
                className={`px-3 py-1 text-xs font-bold rounded-lg transition-colors whitespace-nowrap ${
                  weekSubDay === 'all' ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                ሙሉ ሳምንት
              </button>
              {weekDaysList.map((day) => (
                <button
                  key={day.iso}
                  onClick={() => setWeekSubDay(day.iso)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap flex items-center gap-1 ${
                    weekSubDay === day.iso ? 'bg-brand text-white font-bold shadow-sm' : 'bg-gray-50 border border-gray-200 text-gray-700 hover:border-brand'
                  }`}
                >
                  <span className="font-bold">{day.dayName}</span>
                  <span className="opacity-75 font-mono text-[11px]">{day.display}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ደረጃ 2 እና 3: ለወርሃዊ (MONTH) ንዑስ የሳምንትና የቀን ማጣሪያ */}
        {period === 'month' && (
          <div className="border-t border-gray-100 pt-3 space-y-2.5 animate-in fade-in slide-in-from-top-1">
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              <span className="text-xs font-bold text-gray-400 whitespace-nowrap mr-1">ሳምንት ምረጥ፦</span>
              <button
                onClick={() => {
                  setMonthSubWeek('all')
                  setMonthSubDay('all')
                }}
                className={`px-3 py-1 text-xs font-bold rounded-lg transition-colors whitespace-nowrap ${
                  monthSubWeek === 'all' ? 'bg-gray-900 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                ሙሉ ወር
              </button>
              {monthWeeksList.map((w) => (
                <button
                  key={w.weekNumber}
                  onClick={() => {
                    setMonthSubWeek(w.weekNumber)
                    setMonthSubDay('all')
                  }}
                  className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                    monthSubWeek === w.weekNumber ? 'bg-brand text-white font-bold shadow-sm' : 'bg-gray-50 border border-gray-200 text-gray-700 hover:border-brand'
                  }`}
                >
                  {w.label}
                </button>
              ))}
            </div>

            {monthSubWeek !== 'all' && (
              <div className="flex items-center gap-2 overflow-x-auto pl-4 border-l-2 border-brand/40 pt-1">
                <span className="text-[11px] font-bold text-brand whitespace-nowrap">የሳምንት {monthSubWeek} ቀናት፦</span>
                <button
                  onClick={() => setMonthSubDay('all')}
                  className={`px-2.5 py-0.5 text-xs font-bold rounded transition-colors whitespace-nowrap ${
                    monthSubDay === 'all' ? 'bg-brand text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  ሁሉም ቀናት
                </button>
                {daysInSelectedMonthWeek.map((day) => (
                  <button
                    key={day.iso}
                    onClick={() => setMonthSubDay(day.iso)}
                    className={`px-2 py-0.5 text-xs rounded transition-colors whitespace-nowrap font-mono ${
                      monthSubDay === day.iso ? 'bg-gray-900 text-white font-bold' : 'bg-gray-50 border border-gray-200 text-gray-600 hover:border-gray-400'
                    }`}
                  >
                    {day.dayName} {day.display.slice(0, 5)}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* የተመረጠው ማጣሪያ አጭር መግለጫ */}
        <div className="flex items-center justify-between border-t border-gray-100 pt-2 text-xs text-gray-500">
          <div className="flex items-center gap-1 truncate font-medium">
            <Calendar className="h-3.5 w-3.5 text-brand" />
            <span>የተመረጠው ጊዜ፦</span>
            <strong className="text-gray-900 font-bold">{activeFilterLabel}</strong>
            {selectedStoreId !== 'all' && (
              <span className="ml-2 rounded bg-brand-light px-1.5 py-0.5 font-bold text-brand">
                {stores.find((s) => s.id === selectedStoreId)?.name}
              </span>
            )}
            {selectedItemId !== 'all' && (
              <span className="ml-1 rounded bg-blue-50 px-1.5 py-0.5 font-bold text-blue-700 truncate max-w-[120px]">
                {items.find((i) => i.id === selectedItemId)?.name}
              </span>
            )}
          </div>

          {(weekSubDay !== 'all' || monthSubWeek !== 'all' || (!isBranchRestricted && selectedStoreId !== 'all') || selectedItemId !== 'all') && (
            <button
              onClick={() => {
                setPeriod('today')
                setWeekSubDay('all')
                setMonthSubWeek('all')
                setMonthSubDay('all')
                if (!isBranchRestricted) setSelectedStoreId('all')
                setSelectedItemId('all')
              }}
              className="flex items-center text-xs font-semibold text-gray-400 hover:text-brand transition-colors"
            >
              <RotateCcw className="h-3 w-3 mr-1" /> ወደ ዛሬ ተመለስ
            </button>
          )}
        </div>
      </div>

      {/* ዋና የፋይናንስ መረጃ ካርዶች */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 sm:gap-6">
        <StatCard
          label="ጠቅላላ ገቢ"
          value={formatNumber(grossSales)}
          unit="ብር"
          icon={ShoppingCart}
          tone="default"
          subtitle={`${formatNumber(filteredSalesData.length)} ትዕዛዞች ተጠናቅቀዋል`}
        />

        <StatCard
          label="የተጣራ ትርፍ"
          value={formatNumber(netProfit)}
          unit="ብር"
          icon={Percent}
          tone={netProfit >= 0 ? 'positive' : 'alert'}
          subtitle={`የትርፍ ህዳግ፦ ${profitMargin}%`}
          trend={netProfit >= 0 ? 'ትርፋማ' : 'ጉድለት'}
        />

        <StatCard
          label="የምርት ወጪ (COGS)"
          value={formatNumber(totalCOGS)}
          unit="ብር"
          icon={Layers}
          tone="info"
          subtitle="ለተሸጡ ዕቃዎች የተከፈለ የግዢ ዋጋ"
        />

        <StatCard
          label="ዕለታዊ ወጪዎች"
          value={formatNumber(totalOperationalCosts)}
          unit="ብር"
          icon={Wallet}
          tone={totalOperationalCosts > 0 ? 'warning' : 'default'}
          subtitle="የሻጭ ትራንስፖርትና ዕለታዊ ወጪዎች"
        />
      </div>

      {/* የክፍያ መንገዶችና ዝርዝር ረድፍ */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* ግራ: ጥሬ ገንዘብ vs ዝውውር */}
        <div className="flex flex-col justify-between rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
          <div>
            <h3 className="flex items-center text-sm font-bold uppercase tracking-wider text-gray-900">
              <DollarSign className="mr-1.5 h-4 w-4 text-brand" /> የክፍያ መንገዶች
            </h3>
            <p className="mt-1 text-xs text-gray-500">በተመረጠው ጊዜ ውስጥ የተሰበሰበ።</p>
          </div>

          <div className="mt-6 space-y-4">
            <div className="flex items-center justify-between rounded-lg bg-emerald-50/60 p-3 border border-emerald-100">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-md bg-emerald-500 text-white">
                  <Banknote className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-gray-800">ጥሬ ገንዘብ</p>
                  <p className="text-[11px] text-gray-500">በገንዘብ ሳጥን የተሰበሰበ</p>
                </div>
              </div>
              <span className="font-extrabold text-emerald-700">{formatETB(cashSales)}</span>
            </div>

            <div className="flex items-center justify-between rounded-lg bg-brand-light/60 p-3 border border-brand/20">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-md bg-brand text-white">
                  <Landmark className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-gray-800">ባንክ / ቴሌብር</p>
                  <p className="text-[11px] text-gray-500">የኤሌክትሮኒክስ ዝውውሮች</p>
                </div>
              </div>
              <span className="font-extrabold text-brand">{formatETB(transferSales)}</span>
            </div>
          </div>

          <div className="mt-6 border-t border-gray-100 pt-4 flex items-center justify-between">
            <span className="flex items-center text-xs font-semibold text-gray-500">
              <PackageCheck className="mr-1.5 h-4 w-4 text-gray-400" /> የተሸጡ ዕቃዎች ብዛት፦
            </span>
            <span className="font-extrabold text-gray-900">{formatNumber(totalUnitsSold)} ዕቃዎች</span>
          </div>
        </div>

        {/* መሀል: የባንክና ቴሌብር ዝርዝር */}
        <div className="flex flex-col justify-between rounded-xl border border-gray-200 bg-white p-6 shadow-sm lg:col-span-2">
          <div>
            <h3 className="flex items-center text-sm font-bold uppercase tracking-wider text-gray-900">
              <Landmark className="mr-1.5 h-4 w-4 text-brand" /> የባንክና ቴሌብር ዝርዝር
            </h3>
            <p className="mt-1 text-xs text-gray-500">
              በዚህ ጊዜ ገደብ ውስጥ በእያንዳንዱ የተመዘገበ አካውንት የተገኘ ትክክለኛ የዝውውር ገቢ።
            </p>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {bankBreakdown.length === 0 ? (
              <div className="col-span-2 py-8 text-center text-xs text-gray-400">
                ምንም የባንክ አካውንት አልተመዘገበም። እባክዎ በባንክ መረጃ ስር አካውንት ይጨምሩ።
              </div>
            ) : (
              bankBreakdown.map((bank) => (
                <div key={bank.id} className="flex items-center justify-between rounded-lg border border-gray-200 bg-gray-50/50 p-3.5">
                  <div className="truncate pr-2">
                    <p className="truncate text-xs font-bold text-gray-800">{bank.bank_name}</p>
                    <p className="font-mono text-[10px] text-gray-400">አካውንት ቁጥር፦ {bank.account_number}</p>
                  </div>
                  <span className="shrink-0 text-sm font-extrabold text-gray-900">{formatETB(bank.total)}</span>
                </div>
              ))
            )}
          </div>

          <div className="mt-6 border-t border-gray-100 pt-3 text-[11px] text-gray-400">
            * የተጣራ ትርፍ ስሌት = <strong className="text-gray-700">ጠቅላላ ሽያጭ ({formatETB(grossSales)})</strong> − <strong className="text-gray-700">የምርት ወጪ ({formatETB(totalCOGS)})</strong> − <strong className="text-gray-700">የስራ ማስኬጃ ወጪ ({formatETB(totalOperationalCosts)})</strong>
          </div>
        </div>
      </div>

      {/* የተጣራ ግብይቶች መዝገብ */}
      <div className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-gray-200 bg-gray-50/50 px-4 py-4 sm:px-6">
          <h2 className="flex items-center text-base font-bold text-gray-900 sm:text-lg">
            <TrendingUp className="mr-2 h-5 w-5 text-brand" /> የግብይት መዝገብ ({activeFilterLabel})
          </h2>
          <Link href="/sold-items" className="text-xs sm:text-sm font-semibold text-brand hover:text-brand-hover">
            ሙሉ መዝገብ &rarr;
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full whitespace-nowrap text-left text-sm text-gray-600">
            <thead className="border-b border-gray-100 bg-white text-gray-900">
              <tr>
                <th className="px-6 py-4 font-semibold">የደረሰኝ ቁጥር</th>
                <th className="px-6 py-4 font-semibold">የክፍያ ዓይነት</th>
                <th className="px-6 py-4 font-semibold">ቀን እና ሰዓት</th>
                <th className="px-6 py-4 text-right font-semibold">መጠን</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50 bg-white">
              {filteredSalesData.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-6 py-12 text-center text-gray-500">
                    ለዚህ ጊዜ ገደብ የሚስማማ ግብይት አልተገኘም።
                  </td>
                </tr>
              ) : (
                filteredSalesData.slice(0, 10).map((sale) => (
                  <tr key={sale.id} className="transition-colors hover:bg-gray-50/80">
                    <td className="px-6 py-4">
                      <div className="flex w-max items-center rounded bg-gray-100 px-2 py-1 font-mono text-xs text-gray-900">
                        <Receipt className="mr-2 h-3 w-3 text-gray-500" />
                        ...{sale.id.slice(-8)}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center rounded px-2 py-0.5 text-xs font-bold ${
                        sale.payment_method === 'CASH' ? 'bg-emerald-100 text-emerald-800' : 'bg-brand-light text-brand'
                      }`}>
                        {paymentMethodLabelAm(sale.payment_method)}
                      </span>
                    </td>
                    <td className="px-6 py-4">{formatDate(sale.created_at)}</td>
                    <td className="px-6 py-4 text-right font-extrabold text-gray-900">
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