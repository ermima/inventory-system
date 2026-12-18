// src/app/site/SiteHeader.tsx
'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { ArrowRight, Menu, X } from 'lucide-react'

export interface NavLink {
  href: string
  label: string
}

export default function SiteHeader({
  name,
  logoUrl,
  links,
  ctaLabel,
  ctaHref,
  showStaffLogin,
}: {
  name: string
  logoUrl: string
  links: NavLink[]
  ctaLabel: string
  ctaHref: string
  showStaffLogin: boolean
}) {
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <header
      className={`sticky top-0 z-50 bg-white/95 backdrop-blur transition-shadow ${scrolled ? 'shadow-[0_2px_16px_rgba(0,42,85,0.10)]' : 'border-b border-slate-100'}`}
    >
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:h-20 sm:px-6 lg:px-8">
        <a href="#top" className="flex shrink-0 items-center" aria-label={`${name} - home`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logoUrl} alt={name} className="h-10 w-auto max-w-[200px] object-contain sm:h-12 sm:max-w-[260px]" />
        </a>

        <nav className="hidden items-center gap-1 lg:flex" aria-label="Main">
          {links.map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="rounded-md px-3 py-2 text-sm font-semibold text-sun-ink/80 transition-colors hover:bg-sun-sky hover:text-sun-navy focus-visible:outline-2 focus-visible:outline-sun-blue"
            >
              {l.label}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {showStaffLogin && (
            <Link
              href="/login"
              className="hidden rounded-md px-3 py-2 text-sm font-semibold text-sun-ink/60 transition-colors hover:text-sun-navy sm:inline-block"
            >
              Staff login
            </Link>
          )}
          {ctaLabel && ctaHref && (
            <a
              href={ctaHref}
              className="hidden items-center gap-2 rounded-lg bg-sun-navy px-5 py-2.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-sun-blue focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sun-blue sm:inline-flex"
            >
              {ctaLabel}
              <ArrowRight className="h-4 w-4" aria-hidden />
            </a>
          )}
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-slate-200 text-sun-navy lg:hidden"
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? 'Close menu' : 'Open menu'}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {open && (
        <div id="mobile-menu" className="border-t border-slate-100 bg-white lg:hidden">
          <nav className="mx-auto flex max-w-7xl flex-col px-4 py-3 sm:px-6" aria-label="Mobile">
            {links.map((l) => (
              <a
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className="rounded-lg px-3 py-3.5 text-base font-semibold text-sun-ink hover:bg-sun-sky"
              >
                {l.label}
              </a>
            ))}
            <div className="mt-2 flex flex-col gap-2 border-t border-slate-100 pt-3">
              {ctaLabel && ctaHref && (
                <a
                  href={ctaHref}
                  onClick={() => setOpen(false)}
                  className="inline-flex items-center justify-center gap-2 rounded-lg bg-sun-navy px-5 py-3.5 text-base font-bold text-white"
                >
                  {ctaLabel}
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </a>
              )}
              {showStaffLogin && (
                <Link href="/login" className="rounded-lg px-3 py-3 text-center text-sm font-semibold text-sun-ink/60">
                  Staff login
                </Link>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  )
}
