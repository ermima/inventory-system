// src/components/DashboardLayoutClient.tsx
'use client'

import { useState } from 'react'
import Sidebar from './Sidebar'
import { UserRole } from '@/types/database'
import { Menu } from 'lucide-react'
import type { Branding } from '@/lib/branding'

interface Props {
  children: React.ReactNode;
  role: UserRole;
  userEmail: string;
  userInitial: string;
  branding: Branding;
}

export default function DashboardLayoutClient({ children, role, userEmail, userInitial, branding }: Props) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      {/* Sidebar Component with Mobile State passed down */}
      <Sidebar 
        role={role} 
        userEmail={userEmail} 
        userInitial={userInitial} 
        branding={branding}
        isMobileMenuOpen={isMobileMenuOpen}
        setIsMobileMenuOpen={setIsMobileMenuOpen}
      />
      
      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden lg:ml-64 transition-all duration-300">
        {/* Top Header */}
        <header className="h-16 bg-white border-b border-gray-200 flex items-center justify-between px-4 sm:px-8 shadow-sm flex-shrink-0 z-10">
          
          {/* Mobile Hamburger Button */}
          <div className="flex items-center gap-4">
            <button 
              onClick={() => setIsMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 text-gray-600 hover:text-brand transition-colors rounded-md hover:bg-brand-light"
            >
              <Menu className="h-6 w-6" />
            </button>
            <h2 className="text-base sm:text-lg font-semibold text-gray-800 hidden sm:block">
              {role === 'ADMIN' ? 'Admin Workspace' : role === 'MANAGER' ? 'Manager Workspace' : 'Sales Workspace'}
            </h2>
          </div>

          {/* Sign Out Button */}
          <form action="/auth/signout" method="post">
            <button className="text-xs sm:text-sm font-medium text-gray-500 hover:text-brand transition-colors border border-gray-200 px-3 py-1.5 rounded-lg hover:border-brand hover:bg-brand-light">
              Sign Out
            </button>
          </form>
        </header>
        
        {/* Scrollable Page Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          {children}
        </div>
      </main>
    </div>
  )
}