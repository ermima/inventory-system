// src/lib/branding.ts
// Settings types and small helpers. Safe to import from the browser too.

export interface AppSettings {
  company_name: string
  company_subtitle: string
  sidebar_logo_url: string | null
  login_logo_url: string | null
  favicon_url: string | null
  brand_color: string
  log_retention_days: number
  backup_enabled: boolean
  backup_recipients: string
  backup_time: string
  smtp_host: string | null
  smtp_port: number | null
  smtp_secure: boolean | null
  smtp_user: string | null
  smtp_from_name: string | null
  app_url: string | null
  last_backup_at: string | null
  last_backup_status: string | null
  last_backup_message: string | null
  updated_at: string | null
  updated_by: string | null
}

export type Branding = Pick<
  AppSettings,
  'company_name' | 'company_subtitle' | 'sidebar_logo_url' | 'login_logo_url' | 'favicon_url' | 'brand_color'
>

export const DEFAULT_BRAND_COLOR = '#ed9a51'

// What the app looked like before Settings existed. Nothing changes until someone edits it.
export const DEFAULT_SETTINGS: AppSettings = {
  company_name: 'GARDA',
  company_subtitle: 'Inventory',
  sidebar_logo_url: null,
  login_logo_url: null,
  favicon_url: null,
  brand_color: DEFAULT_BRAND_COLOR,
  log_retention_days: 7,
  backup_enabled: false,
  backup_recipients: '',
  backup_time: '23:00',
  smtp_host: null,
  smtp_port: 587,
  smtp_secure: false,
  smtp_user: null,
  smtp_from_name: null,
  app_url: null,
  last_backup_at: null,
  last_backup_status: null,
  last_backup_message: null,
  updated_at: null,
  updated_by: null,
}

export const HEX_COLOR = /^#[0-9a-fA-F]{6}$/

function channels(hex: string): [number, number, number] {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]
}

function toHex([r, g, b]: [number, number, number]): string {
  return '#' + [r, g, b].map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')
}

function mix(hex: string, target: [number, number, number], amount: number): string {
  const c = channels(hex)
  return toHex([
    c[0] + (target[0] - c[0]) * amount,
    c[1] + (target[1] - c[1]) * amount,
    c[2] + (target[2] - c[2]) * amount,
  ])
}

/** The three colours the app uses: normal, darker (hover) and very light (backgrounds). */
export function brandPalette(hex: string) {
  return {
    brand: hex.toLowerCase(),
    hover: mix(hex, [0, 0, 0], 0.13),
    light: mix(hex, [255, 255, 255], 0.92),
  }
}

/** White text on a very light brand colour is hard to read. */
export function isTooLightForWhiteText(hex: string): boolean {
  const [r, g, b] = channels(hex)
  const lin = (v: number) => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  }
  const luminance = 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b)
  return luminance > 0.5
}

export function brandCss(hex: string): string | null {
  if (!HEX_COLOR.test(hex) || hex.toLowerCase() === DEFAULT_BRAND_COLOR) return null
  const p = brandPalette(hex)
  return `html:root{--color-brand:${p.brand};--color-brand-hover:${p.hover};--color-brand-light:${p.light}}`
}
