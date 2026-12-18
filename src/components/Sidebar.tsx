// src/components/Sidebar.tsx
'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { UserRole } from '@/types/database'
import type { Branding } from '@/lib/branding'
import type { LucideIcon } from 'lucide-react'
import {
  Package, Store, FileText, ShoppingBag, Tag,
  Landmark, Users, UsersRound, TrendingUp, LayoutDashboard, X, Shield, Boxes, Wallet, BookUser, Settings
} from 'lucide-react'

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

type MenuGroup = 'Main' | 'Inventory' | 'Admin' | 'System'

interface MenuItem {
  name: string
  href: string
  icon: LucideIcon
  roles: string[]
  group: MenuGroup
}

// Grouped by how each role actually uses the app: SELLS only ever sees
// "Main", so their sidebar renders as one flat list with no group labels.
const allMenuItems: MenuItem[] = [
  { name: 'Dashboard', href: '/', icon: LayoutDashboard, roles: ['ADMIN', 'MANAGER', 'SELLS'], group: 'Main' },
  { name: 'Shop', href: '/shop', icon: ShoppingBag, roles: ['ADMIN', 'MANAGER', 'SELLS'], group: 'Main' },
  { name: 'Sold Items', href: '/sold-items', icon: Tag, roles: ['ADMIN', 'MANAGER', 'SELLS'], group: 'Main' },
  { name: 'Customers', href: '/customers', icon: UsersRound, roles: ['ADMIN', 'MANAGER', 'SELLS'], group: 'Main' },
  { name: 'Item', href: '/items', icon: Package, roles: ['ADMIN', 'MANAGER'], group: 'Inventory' },
  { name: 'Store', href: '/store', icon: Store, roles: ['ADMIN', 'MANAGER'], group: 'Inventory' },
  { name: 'Credit Sales', href: '/credit-sales', icon: BookUser, roles: ['ADMIN', 'MANAGER', 'SELLS'], group: 'Inventory' },
  { name: 'Daily Costs', href: '/costs', icon: Wallet, roles: ['ADMIN', 'MANAGER', 'SELLS'], group: 'Inventory' },
  { name: 'Report', href: '/report', icon: FileText, roles: ['ADMIN', 'MANAGER'], group: 'Inventory' },
  { name: 'Total Sells', href: '/total-sells', icon: TrendingUp, roles: ['ADMIN', 'MANAGER'], group: 'Inventory' },
  { name: 'Bank Info', href: '/bank', icon: Landmark, roles: ['ADMIN'], group: 'Admin' },
  { name: 'Creditors', href: '/creditors', icon: Users, roles: ['ADMIN'], group: 'Admin' },
  { name: 'Users', href: '/users', icon: Shield, roles: ['ADMIN'], group: 'Admin' },
  { name: 'Settings', href: '/settings', icon: Settings, roles: ['ADMIN', 'MANAGER'], group: 'System' },
]

const GROUP_ORDER: MenuGroup[] = ['Main', 'Inventory', 'Admin', 'System']

interface SidebarProps {
  role: UserRole;
  userEmail: string;
  userInitial: string;
  isMobileMenuOpen: boolean;
  setIsMobileMenuOpen: (val: boolean) => void;
  branding: Branding;
}

export default function Sidebar({ role, userEmail, userInitial, isMobileMenuOpen, setIsMobileMenuOpen, branding }: SidebarProps) {
  const pathname = usePathname()

  // Highlight the clicked item at once, instead of waiting for the next page to arrive.
  // It is only used while we are still on the page we clicked from.
  const [clicked, setClicked] = useState<{ href: string; from: string } | null>(null)
  const activePath = clicked && clicked.from === pathname ? clicked.href : pathname
  const menuItems = allMenuItems.filter(item => item.roles.includes(role))

  // Only split into labeled sections once a role actually has more than one
  // group to show — SELLS keeps a single clean list with no header chrome.
  const groupedMenu = GROUP_ORDER
    .map(group => ({ group, items: menuItems.filter(item => item.group === group) }))
    .filter(g => g.items.length > 0)

  return (
    <>
      {/* Mobile Dark Overlay (closes sidebar when clicked) */}
      {isMobileMenuOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-40 lg:hidden transition-opacity"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar Container */}
      <aside className={cn(
        "bg-white border-r border-gray-200 w-64 h-full flex flex-col fixed left-0 top-0 z-50 transform transition-transform duration-300 ease-in-out lg:translate-x-0",
        isMobileMenuOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        <div className="h-16 flex items-center justify-between px-6 border-b border-gray-200">
          <div className="flex items-center gap-2.5 min-w-0">
            {branding.sidebar_logo_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={branding.sidebar_logo_url} alt="" className="h-9 w-9 shrink-0 rounded-lg object-contain" />
            ) : (
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand text-white">
                <Boxes className="h-5 w-5" />
              </div>
            )}
            <div className="min-w-0 leading-tight">
              <p className="text-base font-bold text-gray-900 truncate" title={branding.company_name}>{branding.company_name}</p>
              {branding.company_subtitle && <p className="text-[11px] text-gray-500 truncate">{branding.company_subtitle}</p>}
            </div>
          </div>
          {/* Close button for mobile */}
          <button 
            onClick={() => setIsMobileMenuOpen(false)}
            className="lg:hidden text-gray-500 hover:text-red-500"
          >
            <X className="h-6 w-6" />
          </button>
        </div>
        
        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-5">
          {groupedMenu.map(({ group, items }) => (
            <div key={group}>
              {groupedMenu.length > 1 && (
                <p className="px-3 mb-1.5 text-xs font-medium text-gray-400">{group}</p>
              )}
              <div className="space-y-1">
                {items.map((item) => {
                  const isActive = activePath === item.href
                  const Icon = item.icon

                  return (
                    <Link
                      key={item.name}
                      href={item.href}
                      onClick={() => {
                        setClicked({ href: item.href, from: pathname })
                        setIsMobileMenuOpen(false) // Auto close menu on mobile when a link is clicked
                      }}
                      className={cn(
                        "flex items-center px-3 py-2.5 text-sm font-medium rounded-lg transition-colors group",
                        isActive 
                          ? "bg-brand text-white shadow-sm" 
                          : "text-gray-700 hover:bg-brand-light hover:text-brand"
                      )}
                    >
                      <Icon className={cn("mr-3 h-5 w-5 flex-shrink-0 transition-colors", isActive ? "text-white" : "text-gray-400 group-hover:text-brand")} />
                      {item.name}
                    </Link>
                  )
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* User Profile Section */}
        <div className="p-4 border-t border-gray-200 bg-gray-50/50">
          <div className="flex items-center">
            <div className="w-10 h-10 rounded-full bg-brand flex items-center justify-center text-white font-bold shadow-sm">
              {userInitial}
            </div>
            <div className="ml-3 truncate flex-1 min-w-0">
              <p className="text-sm font-medium text-gray-900 truncate" title={userEmail}>{userEmail}</p>
              <p className="text-xs text-brand font-bold tracking-wide">{role}</p>
            </div>
          </div>
        </div>

        {/* Developer credit + copyright */}
        <div className="px-4 py-3 border-t border-gray-100 text-center">
          <p className="text-[11px] text-gray-400">
            Developed by <span className="font-medium text-gray-500">GARDA Technologies</span>
          </p>
          <p className="text-[11px] text-gray-400 mt-0.5">
            &copy; {new Date().getFullYear()} GARDA Technologies. All rights reserved.
          </p>
        </div>
      </aside>
    </>
  )
}