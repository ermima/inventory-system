// src/app/login/LoginForm.tsx
'use client'

import { useActionState } from 'react'
import { Loader2 } from 'lucide-react'
import { signInAction } from './actions'

const inputClass =
  'appearance-none rounded-lg relative block w-full px-4 py-3 border border-gray-300 placeholder-gray-400 text-gray-900 focus:outline-none focus:ring-2 focus:ring-brand focus:border-transparent sm:text-sm transition-all read-only:bg-gray-50 read-only:text-gray-500'

export default function LoginForm({ initialMessage }: { initialMessage?: string }) {
  // isPending stays true from the click until the dashboard has loaded,
  // because a successful sign-in ends with a redirect.
  const [state, formAction, isPending] = useActionState(signInAction, {})

  // While a new attempt is running, hide the previous error.
  const message = isPending ? undefined : (state.error ?? initialMessage)

  return (
    <>
      {message && (
        <div
          role="alert"
          className="bg-red-50 text-red-500 p-3 rounded-lg text-sm text-center border border-red-100 animate-in fade-in zoom-in-95 duration-200"
        >
          {message}
        </div>
      )}

      <form className="mt-8 space-y-6" action={formAction} aria-busy={isPending}>
        <div className="rounded-md shadow-sm space-y-4">
          <div>
            <label htmlFor="email-address" className="sr-only">Email address</label>
            <input
              id="email-address"
              name="email"
              type="email"
              required
              autoComplete="email"
              readOnly={isPending}
              defaultValue={state.email}
              className={inputClass}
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
              autoComplete="current-password"
              readOnly={isPending}
              className={inputClass}
              placeholder="Password"
            />
          </div>
        </div>

        <div className="flex gap-4">
          <button
            type="submit"
            disabled={isPending}
            aria-busy={isPending}
            className="group relative w-full flex items-center justify-center gap-2 py-3 px-4 border border-transparent text-sm font-bold rounded-lg text-white bg-brand hover:bg-brand-hover focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-brand transition-all shadow-sm hover:shadow active:scale-95 disabled:opacity-70 disabled:cursor-not-allowed disabled:active:scale-100"
          >
            {isPending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Signing in...
              </>
            ) : (
              'Sign in'
            )}
          </button>
        </div>
      </form>
    </>
  )
}