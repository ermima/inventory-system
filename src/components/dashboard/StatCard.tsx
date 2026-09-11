// src/components/dashboard/StatCard.tsx
import { LucideIcon } from 'lucide-react'

export type StatTone = 'default' | 'alert' | 'positive' | 'info' | 'warning'

export interface StatCardData {
  label: string
  value: string
  unit?: string
  icon: LucideIcon
  tone?: StatTone
  subtitle?: string
  trend?: string
}

// የቀለም ዘይቤዎች ለእያንዳንዱ ካርድ ሁኔታ (tone)
const TONE_STYLES: Record<StatTone, { badge: string; value: string; border: string }> = {
  default: {
    badge: 'bg-brand/10 text-brand',
    value: 'text-gray-900',
    border: 'border-l-brand',
  },
  alert: {
    badge: 'bg-red-50 text-red-600',
    value: 'text-red-600',
    border: 'border-l-red-500',
  },
  positive: {
    badge: 'bg-emerald-50 text-emerald-600',
    value: 'text-emerald-600',
    border: 'border-l-emerald-500',
  },
  info: {
    badge: 'bg-blue-50 text-blue-600',
    value: 'text-blue-600',
    border: 'border-l-blue-500',
  },
  warning: {
    badge: 'bg-amber-50 text-amber-600',
    value: 'text-amber-600',
    border: 'border-l-amber-500',
  },
}

// ረጅም ቁጥር/አሃዝ ካለ የፊደል መጠኑን በራስ-ሰር ያሳንሳል፤ እንዳይቆራረጥ
function valueTextClass(value: string, unit?: string) {
  const effectiveLength = value.length + (unit ? unit.length + 1 : 0)
  if (effectiveLength <= 8) return 'text-3xl'
  if (effectiveLength <= 12) return 'text-2xl'
  return 'text-xl'
}

export function StatCard({ label, value, unit, icon: Icon, tone = 'default', subtitle, trend }: StatCardData) {
  const styles = TONE_STYLES[tone]

  return (
    <div className={`flex min-w-0 flex-col justify-between rounded-xl border border-gray-200 border-l-4 ${styles.border} bg-white p-5 shadow-sm transition-all hover:shadow-md sm:p-6`}>
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wider text-gray-500">{label}</span>
        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${styles.badge}`}>
          <Icon className="h-5 w-5" strokeWidth={2} />
        </div>
      </div>

      <div className="mt-3 min-w-0">
        <p
          className={`flex items-baseline gap-1.5 font-extrabold leading-tight tabular-nums tracking-tight ${valueTextClass(value, unit)} ${styles.value}`}
          title={unit ? `${value} ${unit}` : value}
        >
          <span className="truncate">{value}</span>
          {unit && <span className="text-[0.55em] font-bold text-gray-400">{unit}</span>}
        </p>

        {(subtitle || trend) && (
          <div className="mt-2 flex items-center justify-between text-xs text-gray-500">
            {subtitle && <span className="truncate">{subtitle}</span>}
            {trend && <span className="font-semibold text-gray-700">{trend}</span>}
          </div>
        )}
      </div>
    </div>
  )
}