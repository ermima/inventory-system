// src/components/Sidebar.tsx
'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'
import { UserRole } from '@/types/database'
import { 
  Package, Store, FileText, ShoppingBag, Tag, 
  Landmark, Users, UsersRound, TrendingUp, LayoutDashboard, X, Shield
} from 'lucide-react'

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

const allMenuItems = [
  { name: 'Dashboard', href: '/', icon: LayoutDashboard, roles: ['ADMIN', 'MANAGER', 'SELLS'] },
  { name: 'Shop', href: '/shop', icon: ShoppingBag, roles: ['ADMIN', 'MANAGER', 'SELLS'] },
  { name: 'Sold Items', href: '/sold-items', icon: Tag, roles: ['ADMIN', 'MANAGER', 'SELLS'] },
  { name: 'Customers', href: '/customers', icon: UsersRound, roles: ['ADMIN', 'MANAGER', 'SELLS'] },
  { name: 'Item', href: '/items', icon: Package, roles: ['ADMIN', 'MANAGER'] },
  { name: 'Store', href: '/store', icon: Store, roles: ['ADMIN', 'MANAGER'] },
  { name: 'Report', href: '/report', icon: FileText, roles: ['ADMIN', 'MANAGER'] },
  { name: 'Total Sells', href: '/total-sells', icon: TrendingUp, roles: ['ADMIN', 'MANAGER'] },
  { name: 'Bank Info', href: '/bank', icon: Landmark, roles: ['ADMIN'] },
  { name: 'Creditors', href: '/creditors', icon: Users, roles: ['ADMIN'] },
  { name: 'Users', href: '/users', icon: Shield, roles: ['ADMIN'] },
]

interface SidebarProps {
  role: UserRole;
  userEmail: string;
  userInitial: string;
  isMobileMenuOpen: boolean;
  setIsMobileMenuOpen: (val: boolean) => void;
}

export default function Sidebar({ role, userEmail, userInitial, isMobileMenuOpen, setIsMobileMenuOpen }: SidebarProps) {
  const pathname = usePathname()
  const menuItems = allMenuItems.filter(item => item.roles.includes(role))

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
          <h1 className="text-xl sm:text-2xl font-bold text-brand">InventoryPro</h1>
          {/* Close button for mobile */}
          <button 
            onClick={() => setIsMobileMenuOpen(false)}
            className="lg:hidden text-gray-500 hover:text-red-500"
          >
            <X className="h-6 w-6" />
          </button>
        </div>
        
        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
          <div className="px-3 mb-2 text-xs font-semibold text-gray-400 uppercase tracking-wider">
            Main Menu
          </div>
          {menuItems.map((item) => {
            const isActive = pathname === item.href
            const Icon = item.icon
            
            return (
              <Link
                key={item.name}
                href={item.href}
                onClick={() => setIsMobileMenuOpen(false)} // Auto close menu on mobile when a link is clicked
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
        </nav>

        {/* User Profile Section at Bottom */}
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
      </aside>
    </>
  )
}