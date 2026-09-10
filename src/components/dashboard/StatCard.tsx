// src/components/dashboard/StatCard.tsx
import { LucideIcon } from 'lucide-react'

export type StatTone = 'default' | 'alert' | 'positive'

export interface StatCardData {
  label: string
  value: string
  unit?: string
  icon: LucideIcon
  tone?: StatTone
}

const TONE_STYLES: Record<StatTone, { badge: string; value: string }> = {
  default: {
    badge: 'bg-brand/10 text-brand',
    value: 'text-gray-900',
  },
  alert: {
    badge: 'bg-red-50 text-red-600',
    value: 'text-red-600',
  },
  positive: {
    badge: 'bg-emerald-50 text-emerald-600',
    value: 'text-gray-900',
  },
}

/**
 * Steps the value's font size down as it gets longer, so a wide number
 * (large birr amounts, big catalog counts) shrinks to fit the card instead
 * of being clipped with an ellipsis. `unit` gets its own smaller type, so it
 * only adds a little to the effective width.
 */
function valueTextClass(value: string, unit?: string) {
  const effectiveLength = value.length + (unit ? unit.length + 1 : 0)
  if (effectiveLength <= 7) return 'text-3xl'
  if (effectiveLength <= 10) return 'text-2xl'
  return 'text-xl'
}

export function StatCard({ label, value, unit, icon: Icon, tone = 'default' }: StatCardData) {
  const styles = TONE_STYLES[tone]

  return (
    <div className="flex min-w-0 flex-col gap-4 rounded-xl border border-gray-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md sm:p-6">
      <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${styles.badge}`}>
        <Icon className="h-[18px] w-[18px]" strokeWidth={2} />
      </div>

      <div className="min-w-0">
        <p
          className={`flex items-baseline gap-1.5 font-bold leading-tight tabular-nums ${valueTextClass(value, unit)} ${styles.value}`}
          title={unit ? `${unit} ${value}` : value}
        >
          {unit && <span className="text-[0.55em] font-medium text-gray-400">{unit}</span>}
          <span className="truncate">{value}</span>
        </p>
        <p className="mt-1 truncate text-sm text-gray-500">{label}</p>
      </div>
    </div>
  )
}
