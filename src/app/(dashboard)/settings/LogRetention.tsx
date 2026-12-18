// src/app/(dashboard)/settings/LogRetention.tsx
'use client'

import { useState, useTransition } from 'react'
import { Clock, Check } from 'lucide-react'
import { saveLogRetentionAction } from './actions'

const OPTIONS = [1, 3, 7, 14, 30, 60, 90]

export default function LogRetention({ days }: { days: number }) {
  const [value, setValue] = useState(days)
  const [pending, start] = useTransition()
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null)

  const options = OPTIONS.includes(days) ? OPTIONS : [...OPTIONS, days].sort((a, b) => a - b)

  const save = () =>
    start(async () => {
      const r = await saveLogRetentionAction(value)
      setNote({ ok: r.ok, text: r.message })
    })

  return (
    <div className="bg-white p-4 rounded-xl border shadow-sm flex flex-col sm:flex-row sm:items-center gap-3">
      <div className="flex items-start gap-3 flex-1">
        <div className="p-2 rounded-lg bg-brand-light text-brand shrink-0">
          <Clock className="h-5 w-5" />
        </div>
        <div>
          <p className="text-sm font-semibold text-gray-900">Old logs are deleted automatically</p>
          <p className="text-xs text-gray-500 mt-0.5">Every login, logout and change is recorded. Entries older than the time below are removed every day.</p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <label htmlFor="retention" className="sr-only">Keep logs for</label>
        <select
          id="retention"
          value={value}
          onChange={(e) => {
            setValue(Number(e.target.value))
            setNote(null)
          }}
          className="px-3 py-2 text-sm border rounded-lg bg-white outline-none focus:ring-2 focus:ring-brand"
        >
          {options.map((d) => (
            <option key={d} value={d}>
              Keep {d} day{d === 1 ? '' : 's'}
            </option>
          ))}
        </select>
        <button
          type="button"
          onClick={save}
          disabled={pending || value === days}
          className="px-4 py-2 bg-brand text-white text-sm font-semibold rounded-lg disabled:opacity-50 hover:bg-brand-hover transition-colors"
        >
          {pending ? 'Saving…' : 'Save'}
        </button>
      </div>
      {note && (
        <p role="status" className={`text-xs flex items-center gap-1 ${note.ok ? 'text-green-700' : 'text-red-600'}`}>
          {note.ok && <Check className="h-3.5 w-3.5" />} {note.text}
        </p>
      )}
    </div>
  )
}
