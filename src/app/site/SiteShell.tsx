// src/app/site/SiteShell.tsx
// The frame around every public page: skip link, contact bar, header and footer.
import Link from 'next/link'
import { Clock, Mail, Phone } from 'lucide-react'
import { DEFAULT_LOGO, publishedProducts, telHref, telegramHref, whatsappHref, type SiteContent } from '@/lib/siteContent'
import SiteHeader, { type NavLink } from './SiteHeader'
import { WRAP } from './ui'

export default function SiteShell({ c, home, children }: { c: SiteContent; home: boolean; children: React.ReactNode }) {
  const logo = c.logo_url ?? DEFAULT_LOGO
  const base = home ? '' : '/site'
  const contact = c.contact
  const products = publishedProducts(c)
  const wa = whatsappHref(contact.whatsapp)
  const tg = telegramHref(contact.telegram)
  const year = new Date().getFullYear()

  const nav: NavLink[] = [
    ...(c.about.title ? [{ href: `${base}#about`, label: 'About' }] : []),
    ...(products.length ? [{ href: `${base}#products`, label: 'Products' }] : []),
    ...(c.industries.items.length ? [{ href: `${base}#industries`, label: 'Industries' }] : []),
    ...(c.capabilities.items.length ? [{ href: `${base}#manufacturing`, label: 'Manufacturing' }] : []),
    ...(c.quality.items.length ? [{ href: `${base}#safety`, label: 'Safety' }] : []),
    { href: `${base}#contact`, label: 'Contact' },
  ]
  const quoteHref = `${base}#quote`

  return (
    <div id="top" className="bg-white text-sun-ink antialiased">
      <style
        dangerouslySetInnerHTML={{
          __html: `html{scroll-behavior:smooth}[id]{scroll-margin-top:5.5rem}@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}}`,
        }}
      />
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-md focus:bg-white focus:px-4 focus:py-2 focus:font-semibold focus:text-sun-navy focus:shadow-lg"
      >
        Skip to content
      </a>

      {(contact.phones[0] || contact.email || contact.hours) && (
        <div className="hidden bg-sun-navy-dark text-[13px] text-white/85 sm:block">
          <div className={`${WRAP} flex items-center justify-between gap-6 py-2`}>
            <div className="flex items-center gap-6">
              {contact.phones[0] && (
                <a href={telHref(contact.phones[0])} className="inline-flex items-center gap-2 hover:text-white">
                  <Phone className="h-3.5 w-3.5 text-sun-yellow" aria-hidden /> {contact.phones[0]}
                </a>
              )}
              {contact.email && (
                <a href={`mailto:${contact.email}`} className="inline-flex items-center gap-2 hover:text-white">
                  <Mail className="h-3.5 w-3.5 text-sun-yellow" aria-hidden /> {contact.email}
                </a>
              )}
            </div>
            {contact.hours && (
              <span className="inline-flex items-center gap-2">
                <Clock className="h-3.5 w-3.5 text-sun-yellow" aria-hidden /> {contact.hours}
              </span>
            )}
          </div>
        </div>
      )}

      <SiteHeader
        name={c.name}
        logoUrl={logo}
        links={nav}
        ctaLabel="Request a quote"
        ctaHref={quoteHref}
        showStaffLogin={c.show_staff_login}
        homeHref={home ? '#top' : '/site'}
        phoneHref={contact.phones[0] ? telHref(contact.phones[0]) : undefined}
      />

      <main id="main" tabIndex={-1} className="outline-none">
        {children}
      </main>

      <footer className="border-t border-slate-200 bg-white">
        <div className={`${WRAP} grid gap-12 py-16 md:grid-cols-2 lg:grid-cols-12`}>
          <div className="lg:col-span-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={logo} alt={c.name} className="h-12 w-auto max-w-[260px] object-contain" loading="lazy" />
            {c.footer.text && <p className="mt-5 max-w-xs text-sm leading-relaxed text-slate-600">{c.footer.text}</p>}
            {(contact.facebook || contact.instagram || contact.linkedin || tg || wa) && (
              <ul className="mt-6 flex flex-wrap gap-2" aria-label="Social links">
                {[
                  ['Facebook', contact.facebook],
                  ['Instagram', contact.instagram],
                  ['LinkedIn', contact.linkedin],
                  ['Telegram', tg],
                  ['WhatsApp', wa],
                ]
                  .filter(([, href]) => href)
                  .map(([label, href]) => (
                    <li key={label}>
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-block rounded border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-sun-navy hover:text-sun-navy"
                      >
                        {label}
                      </a>
                    </li>
                  ))}
              </ul>
            )}
          </div>

          {products.length > 0 && (
            <nav className="lg:col-span-3" aria-label="Products">
              <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-sun-navy">Products</h2>
              <ul className="mt-5 space-y-2.5 text-sm text-slate-700">
                {products.slice(0, 7).map((p) => (
                  <li key={p.slug}>
                    <Link href={`/site/products/${p.slug}`} className="hover:text-sun-blue hover:underline">
                      {p.name}
                    </Link>
                  </li>
                ))}
                {products.length > 7 && (
                  <li>
                    <Link href={`${base}#products`} className="font-semibold text-sun-navy hover:underline">
                      All products
                    </Link>
                  </li>
                )}
              </ul>
            </nav>
          )}

          <nav className="lg:col-span-2" aria-label="Company">
            <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-sun-navy">Company</h2>
            <ul className="mt-5 space-y-2.5 text-sm text-slate-700">
              {nav.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="hover:text-sun-blue hover:underline">
                    {l.label}
                  </Link>
                </li>
              ))}
              <li>
                <Link href={quoteHref} className="font-semibold text-sun-navy hover:underline">
                  Request a quote
                </Link>
              </li>
            </ul>
          </nav>

          <div className="lg:col-span-3">
            <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-sun-navy">Contact</h2>
            <ul className="mt-5 space-y-2.5 text-sm text-slate-700">
              {contact.address && <li className="whitespace-pre-line">{contact.address}</li>}
              {contact.phones.map((p, i) => (
                <li key={i}>
                  <a href={telHref(p)} className="hover:text-sun-blue hover:underline">
                    {p}
                  </a>
                </li>
              ))}
              {contact.email && (
                <li>
                  <a href={`mailto:${contact.email}`} className="break-all hover:text-sun-blue hover:underline">
                    {contact.email}
                  </a>
                </li>
              )}
              {contact.hours && <li className="text-slate-500">{contact.hours}</li>}
              {!contact.address && !contact.phones.length && !contact.email && <li className="text-slate-500">Contact details coming soon.</li>}
            </ul>
          </div>
        </div>

        <div className="bg-sun-navy-dark">
          <div className={`${WRAP} flex flex-col items-center justify-between gap-2 py-4 text-xs text-white/70 sm:flex-row`}>
            <p>
              © {year} {c.name}. All rights reserved.
            </p>
            {c.show_staff_login && (
              <Link href="/login" className="hover:text-white">
                Staff login
              </Link>
            )}
          </div>
        </div>
      </footer>
    </div>
  )
}
