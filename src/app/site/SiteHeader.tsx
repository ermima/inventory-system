// src/app/site/SiteHeader.tsx
'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Menu, Phone, X } from 'lucide-react'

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
  homeHref,
  phoneHref,
}: {
  name: string
  logoUrl: string
  links: NavLink[]
  ctaLabel: string
  ctaHref: string
  showStaffLogin: boolean
  /** "#top" on the home page, "/site" on other pages. */
  homeHref: string
  phoneHref?: string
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

  const linkClass =
    'relative px-3 py-2 text-[15px] font-medium text-slate-700 transition-colors hover:text-sun-navy focus-visible:outline-2 focus-visible:outline-sun-blue after:absolute after:inset-x-3 after:-bottom-0.5 after:h-0.5 after:origin-left after:scale-x-0 after:bg-sun-yellow after:transition-transform hover:after:scale-x-100'

  return (
    <header className={`sticky top-0 z-50 border-b bg-white transition-shadow ${scrolled ? 'border-slate-200 shadow-[0_2px_14px_rgba(0,42,85,0.08)]' : 'border-slate-200'}`}>
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:h-[76px] lg:px-8">
        <Link href={homeHref} className="flex shrink-0 items-center focus-visible:outline-2 focus-visible:outline-sun-blue" aria-label={`${name} - home`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={logoUrl} alt={name} className="h-9 w-auto max-w-[190px] object-contain sm:h-11 sm:max-w-[250px]" />
        </Link>

        <nav className="hidden items-center lg:flex" aria-label="Main">
          {links.map((l) => (
            <Link key={l.href} href={l.href} className={linkClass}>
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-2">
          {showStaffLogin && (
            <Link href="/login" className="hidden px-3 py-2 text-sm font-medium text-slate-500 transition-colors hover:text-sun-navy xl:inline-block">
              Staff login
            </Link>
          )}
          {phoneHref && (
            <a
              href={phoneHref}
              aria-label="Call us"
              className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-slate-200 text-sun-navy hover:bg-sun-sky focus-visible:outline-2 focus-visible:outline-sun-blue sm:hidden"
            >
              <Phone className="h-5 w-5" aria-hidden />
            </a>
          )}
          {ctaLabel && ctaHref && (
            <Link
              href={ctaHref}
              className="hidden items-center rounded-md bg-sun-navy px-5 py-2.5 text-[15px] font-semibold text-white transition-colors hover:bg-sun-navy-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sun-blue sm:inline-flex"
            >
              {ctaLabel}
            </Link>
          )}
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="inline-flex h-11 w-11 items-center justify-center rounded-md border border-slate-200 text-sun-navy hover:bg-sun-sky focus-visible:outline-2 focus-visible:outline-sun-blue lg:hidden"
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? 'Close menu' : 'Open menu'}
          >
            {open ? <X className="h-5 w-5" aria-hidden /> : <Menu className="h-5 w-5" aria-hidden />}
          </button>
        </div>
      </div>

      {open && (
        <div id="mobile-menu" className="border-t border-slate-200 bg-white lg:hidden">
          <nav className="mx-auto flex max-w-7xl flex-col px-4 py-3 sm:px-6" aria-label="Mobile">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className="border-b border-slate-100 px-1 py-4 text-base font-medium text-slate-800 last:border-0 hover:text-sun-navy"
              >
                {l.label}
              </Link>
            ))}
            <div className="mt-3 flex flex-col gap-2 pb-2">
              {ctaLabel && ctaHref && (
                <Link
                  href={ctaHref}
                  onClick={() => setOpen(false)}
                  className="inline-flex items-center justify-center rounded-md bg-sun-navy px-5 py-3.5 text-base font-semibold text-white"
                >
                  {ctaLabel}
                </Link>
              )}
              {showStaffLogin && (
                <Link href="/login" className="px-3 py-2 text-center text-sm font-medium text-slate-500">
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
