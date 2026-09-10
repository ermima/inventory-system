// src/app/login/page.tsx
import { login, signup } from './actions'
import Image from 'next/image'

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ message?: string }>
}) {
  const resolvedParams = await searchParams;
  const message = resolvedParams?.message;

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-md w-full space-y-8 bg-white p-10 rounded-xl shadow-lg border border-gray-100">
        
        {/* Header with Custom Logo */}
        <div>
          <div className="flex flex-col items-center">
            {/* Using Next.js Image for optimized rendering */}
            <div className="relative flex items-center justify-center w-20 h-20 mb-2">
              <Image 
                src="/logo.png" 
                alt="GARDA Logo" 
                fill
                className="object-contain drop-shadow-sm"
                priority // Priority ensures the logo loads immediately (Good for LCP)
              />
            </div>
            <h2 className="mt-2 text-center text-2xl font-bold text-gray-900 tracking-tight">GARDA</h2>
            <p className="text-center text-sm font-medium text-brand uppercase tracking-widest mt-1">Inventory</p>
          </div>
          <p className="mt-6 text-center text-sm text-gray-600">
            Sign in to access your dashboard
          </p>
        </div>

        {/* Display Error Message here if it exists */}
        {message && (
          <div className="bg-red-50 text-red-500 p-3 rounded-lg text-sm text-center border border-red-100 animate-in fade-in zoom-in-95 duration-200">
            {message}
          </div>
        )}

        <form className="mt-8 space-y-6" action={login}>
          <div className="rounded-md shadow-sm space-y-4">
            <div>
              <label htmlFor="email-address" className="sr-only">Email address</label>
              <input
                id="email-address"
                name="email"
                type="email"
                required
                className="appearance-none rounded-lg relative block w-full px-4 py-3 border border-gray-300 placeholder-gray-400 text-gray-900 focus:outline-none focus:ring-2 focus:ring-brand focus:border-transparent sm:text-sm transition-all"
                placeholder="Email address"
              />
            </div>
            <div>
              <label htmlFor="password" className="sr-only">Password</label>
              <input
                id="password"
                name="password"
                type="password"
                required
                className="appearance-none rounded-lg relative block w-full px-4 py-3 border border-gray-300 placeholder-gray-400 text-gray-900 focus:outline-none focus:ring-2 focus:ring-brand focus:border-transparent sm:text-sm transition-all"
                placeholder="Password"
              />
            </div>
          </div>

          <div className="flex gap-4">
            <button
              type="submit"
              className="group relative w-full flex justify-center py-3 px-4 border border-transparent text-sm font-bold rounded-lg text-white bg-brand hover:bg-brand-hover focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-brand transition-all shadow-sm hover:shadow active:scale-95"
            >
              Sign in
            </button>
            
          </div>
        </form>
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