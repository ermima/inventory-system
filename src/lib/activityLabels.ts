// src/lib/activityLabels.ts
// How activity-log actions are named and grouped on screen. Safe for the browser.

export interface ActivityCategory {
  key: string
  label: string
  prefixes: string[]
  badge: string // tailwind classes
}

export const ACTIVITY_CATEGORIES: ActivityCategory[] = [
  { key: 'auth', label: 'Login / Logout', prefixes: ['auth'], badge: 'bg-blue-50 text-blue-700 border-blue-100' },
  { key: 'sale', label: 'Sales', prefixes: ['sale'], badge: 'bg-green-50 text-green-700 border-green-100' },
  { key: 'item', label: 'Items & stock', prefixes: ['item'], badge: 'bg-amber-50 text-amber-700 border-amber-100' },
  { key: 'customer', label: 'Customers', prefixes: ['customer'], badge: 'bg-violet-50 text-violet-700 border-violet-100' },
  { key: 'cost', label: 'Daily costs', prefixes: ['cost'], badge: 'bg-rose-50 text-rose-700 border-rose-100' },
  { key: 'finance', label: 'Stores & finance', prefixes: ['store', 'bank', 'creditor'], badge: 'bg-teal-50 text-teal-700 border-teal-100' },
  { key: 'user', label: 'Users', prefixes: ['user'], badge: 'bg-indigo-50 text-indigo-700 border-indigo-100' },
  { key: 'system', label: 'Settings & backup', prefixes: ['settings', 'backup'], badge: 'bg-gray-100 text-gray-700 border-gray-200' },
]

const ACTION_LABELS: Record<string, string> = {
  'auth.login': 'Logged in',
  'auth.login_failed': 'Failed login',
  'auth.logout': 'Logged out',
  'sale.checkout': 'Sale',
  'sale.update': 'Sale edited',
  'sale.delete': 'Sale deleted',
  'sale.clear': 'Sales cleared',
  'sale.payment': 'Credit payment',
  'item.create': 'Item added',
  'item.update': 'Item edited',
  'item.restock': 'Stock added',
  'item.archive': 'Item archived',
  'item.restore': 'Item restored',
  'item.delete': 'Item deleted',
  'item.clear_archived': 'Archived items cleared',
  'customer.create': 'Customer added',
  'customer.update': 'Customer edited',
  'customer.delete': 'Customer deleted',
  'cost.create': 'Cost added',
  'cost.delete': 'Cost deleted',
  'store.create': 'Store added',
  'store.delete': 'Store deleted',
  'bank.create': 'Bank account added',
  'bank.delete': 'Bank account deleted',
  'creditor.create': 'Creditor added',
  'creditor.delete': 'Creditor deleted',
  'user.create': 'User created',
  'user.role': 'User role changed',
  'user.delete': 'User deleted',
  'settings.branding': 'Branding changed',
  'settings.image': 'Picture changed',
  'settings.website': 'Website changed',
  'settings.logs': 'Log settings changed',
  'settings.backup': 'Backup settings changed',
  'backup.download': 'Backup downloaded',
  'backup.email': 'Backup e-mailed',
  'backup.auto': 'Automatic backup',
  'backup.test_email': 'Test e-mail',
}

export function categoryOf(action: string): ActivityCategory | undefined {
  const prefix = action.split('.')[0]
  return ACTIVITY_CATEGORIES.find((c) => c.prefixes.includes(prefix))
}

export function actionLabel(action: string): string {
  return ACTION_LABELS[action] ?? action
}

/** Failed things are shown in red no matter the category. */
export function isProblem(action: string, summary?: string | null): boolean {
  return action === 'auth.login_failed' || /FAILED/.test(summary ?? '')
}

export function formatLogTime(iso: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Addis_Ababa',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(new Date(iso))
}
