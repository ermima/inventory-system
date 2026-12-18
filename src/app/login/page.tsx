// src/app/login/page.tsx
import Image from 'next/image'
import LoginForm from './LoginForm'
import { getBranding } from '@/lib/settings'

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ message?: string }>
}) {
  const resolvedParams = await searchParams;
  const message = resolvedParams?.message;
  const branding = await getBranding()

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8 bg-white p-10 rounded-xl shadow-lg border border-gray-100">

        {/* Header with Custom Logo */}
        <div>
          <div className="flex flex-col items-center">
            {branding.login_logo_url ? (
              <div className="relative flex items-center justify-center w-56 h-20 mb-2">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={branding.login_logo_url} alt={`${branding.company_name} logo`} className="max-h-full max-w-full object-contain drop-shadow-sm" />
              </div>
            ) : (
              /* Using Next.js Image for optimized rendering */
              <div className="relative flex items-center justify-center w-20 h-20 mb-2">
                <Image
                  src="/logonew.png"
                  alt="GARDA Logo"
                  fill
                  className="object-contain drop-shadow-sm"
                  priority // Priority ensures the logo loads immediately (Good for LCP)
                />
              </div>
            )}
            <h2 className="mt-2 text-center text-2xl font-bold text-gray-900 tracking-tight">{branding.company_name}</h2>
            {branding.company_subtitle && (
              <p className="text-center text-sm font-medium text-brand uppercase tracking-widest mt-1">{branding.company_subtitle}</p>
            )}
          </div>
          <p className="mt-6 text-center text-sm text-gray-600">
            Sign in to access your dashboard
          </p>
        </div>

        {/* Error message (from the URL, or from the form itself) + the form */}
        <LoginForm initialMessage={message} />
      </div>

      {/* Developer credit + copyright */}
      <div className="mt-8 text-center">
        <p className="text-xs text-gray-400">
          Developed by <span className="font-bold text-gray-500">GARDA Technologies</span>
        </p>
        <p className="text-xs text-gray-400 mt-1">
          &copy; {new Date().getFullYear()} GARDA Technologies. All rights reserved.
        </p>
      </div>
    </div>
  )
}