// src/lib/backup.ts
import 'server-only'
import { zipSync, strToU8 } from 'fflate'
import { createAdminClient } from '@/utils/supabase/admin'

/**
 * Every business table. The backup is READ-ONLY: it only selects, it never
 * changes or deletes anything. Passwords are not included (they live in the
 * login system and are never readable).
 */
export const BACKUP_TABLES = [
  'stores',
  'items',
  'item_restocks',
  'customers',
  'sales',
  'sold_items',
  'sale_payments',
  'bank_accounts',
  'creditors',
  'daily_costs',
  'user_roles',
] as const

type Row = Record<string, unknown>
export type BackupData = {
  tables: Record<string, Row[]>
  counts: Record<string, number>
  totalRows: number
}

const PAGE = 1000

async function readAll(table: string): Promise<Row[]> {
  const admin = createAdminClient()
  const rows: Row[] = []
  for (let from = 0; from < 2_000_000; from += PAGE) {
    // Stable order (by id) so paging never skips or repeats a row.
    const { data, error } = await admin.from(table).select('*').order('id').range(from, from + PAGE - 1)
    if (error) throw new Error(`Could not read "${table}": ${error.message}`)
    if (!data || data.length === 0) break
    rows.push(...(data as Row[]))
    if (data.length < PAGE) break
  }
  return rows
}

export async function collectBackup(): Promise<BackupData> {
  const results = await Promise.all(BACKUP_TABLES.map(async (t) => [t, await readAll(t)] as const))
  const tables: Record<string, Row[]> = {}
  const counts: Record<string, number> = {}
  let totalRows = 0

  for (const [name, rows] of results) {
    tables[name] = rows
    counts[name] = rows.length
    totalRows += rows.length
  }

  // Login e-mail of each user (so the backup is readable). Passwords are never included.
  try {
    const { data } = await createAdminClient().from('admin_user_list').select('*')
    if (data) {
      tables.users = data as Row[]
      counts.users = data.length
      totalRows += data.length
    }
  } catch {
    // optional extra: ignore
  }

  return { tables, counts, totalRows }
}

/** Date as YYYY-MM-DD in Ethiopia (UTC+3), so a file made at 23:30 is dated that day. */
export function localDate(d = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Addis_Ababa', year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)
}

export function localDateTime(d = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Addis_Ababa', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
  }).format(d)
  return parts.replace(',', '')
}

function csvCell(value: unknown): string {
  if (value === null || value === undefined) return ''
  let text = typeof value === 'object' ? JSON.stringify(value) : String(value)
  // A cell that starts with = or @ would run as a formula when opened in Excel.
  if (/^[=@]/.test(text)) text = "'" + text
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

function toCsv(rows: Row[]): string {
  if (rows.length === 0) return '\uFEFF'
  const columns: string[] = []
  const seen = new Set<string>()
  for (const row of rows) {
    for (const key of Object.keys(row)) {
      if (!seen.has(key)) {
        seen.add(key)
        columns.push(key)
      }
    }
  }
  const lines = [columns.map(csvCell).join(',')]
  for (const row of rows) lines.push(columns.map((c) => csvCell(row[c])).join(','))
  // \uFEFF makes Excel read Amharic and other non-English text correctly.
  return '\uFEFF' + lines.join('\r\n')
}

export function safeFileName(text: string): string {
  const cleaned = text.normalize('NFKD').replace(/[^\x20-\x7e]/g, '').replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '')
  return cleaned.slice(0, 40) || 'backup'
}

export function buildBackupZip(data: BackupData, company: string): Uint8Array {
  const createdAt = new Date()
  const files: Record<string, Uint8Array> = {}

  files['backup.json'] = strToU8(
    JSON.stringify({ app: 'inventory-system', format: 1, company, created_at: createdAt.toISOString(), counts: data.counts, tables: data.tables })
  )
  for (const [name, rows] of Object.entries(data.tables)) {
    files[`csv/${name}.csv`] = strToU8(toCsv(rows))
  }

  const lines = Object.entries(data.counts).map(([t, n]) => `  ${t.padEnd(16)} ${n}`)
  files['README.txt'] = strToU8(
    [
      `Backup of ${company}`,
      `Created: ${localDateTime(createdAt)} (Ethiopia time)`,
      '',
      'What is inside',
      '  backup.json   Everything in one file. Use this to restore the data.',
      '  csv/          One spreadsheet file per table. Open them in Excel to read the data.',
      '',
      'Rows saved',
      ...lines,
      '',
      'Keep this file safe: it contains your customers, sales and prices.',
      'Passwords are NOT included.',
      '',
    ].join('\r\n')
  )

  return zipSync(files, { level: 6 })
}
