// src/app/site/page.tsx
// The public website. Visitors who are not signed in see this at "/" (see middleware.ts);
// anybody can also open it at /site. All text, pictures and contact details come from
// Settings -> Website; DEFAULT_CONTENT fills in whatever has not been set.
import type { Metadata } from 'next'
import { headers } from 'next/headers'
import { preload } from 'react-dom'
import Link from 'next/link'
import { ArrowRight, Check, Clock, ExternalLink, Mail, MapPin, MessageCircle, Phone, Send } from 'lucide-react'
import { getSiteContent } from '@/lib/siteData'
import {
  DEFAULT_IMAGES,
  DEFAULT_LOGO,
  telHref,
  telegramHref,
  whatsappHref,
  type SiteContent,
} from '@/lib/siteContent'
import SiteHeader, { type NavLink } from './SiteHeader'
import { ICONS } from './icons'

export async function generateMetadata(): Promise<Metadata> {
  const c = await getSiteContent()
  const h = await headers()
  const host = h.get('x-forwarded-host') ?? h.get('host')
  const proto = h.get('x-forwarded-proto') ?? 'https'
  const image = c.hero.image_url ?? DEFAULT_IMAGES.hero
  return {
    ...(host ? { metadataBase: new URL(`${proto}://${host}`) } : {}),
    title: { absolute: c.seo.title },
    description: c.seo.description,
    icons: { icon: '/sunshine-icon.png', apple: '/sunshine-icon.png' },
    alternates: { canonical: '/' },
    openGraph: { type: 'website', title: c.seo.title, description: c.seo.description, siteName: c.name, images: [{ url: image }] },
    twitter: { card: 'summary_large_image', title: c.seo.title, description: c.seo.description, images: [image] },
  }
}

const ACCENTS = [
  'bg-sun-navy/10 text-sun-navy',
  'bg-sun-blue/10 text-sun-blue',
  'bg-sun-green/10 text-sun-green',
  'bg-sun-yellow/20 text-amber-700',
]

/** A picture as a CSS background: if the link ever fails, nothing ugly shows, just the colour behind it. */
const bg = (url: string) => ({ backgroundImage: `url("${url.replace(/["\\\n\r]/g, '')}")` })

function gridCols(n: number) {
  if (n <= 2) return 'sm:grid-cols-2'
  if (n === 3 || n === 5 || n === 6) return 'sm:grid-cols-2 lg:grid-cols-3'
  return 'sm:grid-cols-2 lg:grid-cols-4'
}

function Heading({
  eyebrow,
  title,
  subtitle,
  light,
  center = true,
}: {
  eyebrow?: string
  title: string
  subtitle?: string
  light?: boolean
  center?: boolean
}) {
  return (
    <div className={`max-w-2xl ${center ? 'mx-auto text-center' : ''}`}>
      {eyebrow && (
        <p className={`mb-3 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] ${light ? 'text-sun-yellow' : 'text-sun-green'}`}>
          <span className={`h-0.5 w-6 rounded-full ${light ? 'bg-sun-yellow' : 'bg-sun-green'}`} aria-hidden />
          {eyebrow}
        </p>
      )}
      <h2 className={`text-3xl font-extrabold tracking-tight sm:text-4xl ${light ? 'text-white' : 'text-sun-navy'}`}>{title}</h2>
      {subtitle && <p className={`mt-4 text-base leading-relaxed sm:text-lg ${light ? 'text-white/75' : 'text-sun-ink/70'}`}>{subtitle}</p>}
    </div>
  )
}

function hasContact(c: SiteContent['contact']) {
  return !!(c.address || c.phones.length || c.email || c.hours || c.whatsapp || c.telegram || c.map_url || c.map_embed_url)
}

export default async function SitePage() {
  const c = await getSiteContent()
  const logo = c.logo_url ?? DEFAULT_LOGO
  const hero = c.hero
  const heroImage = hero.image_url ?? DEFAULT_IMAGES.hero
  preload(heroImage, { as: 'image', fetchPriority: 'high' })
  const overlay = hero.darkness / 100
  const contact = c.contact
  const wa = whatsappHref(contact.whatsapp)
  const tg = telegramHref(contact.telegram)
  const year = new Date().getFullYear()

  const nav: NavLink[] = [
    ...(c.about.title ? [{ href: '#about', label: 'About' }] : []),
    ...(c.products.items.length ? [{ href: '#products', label: 'Products' }] : []),
    ...(c.why.items.length ? [{ href: '#why', label: 'Why us' }] : []),
    { href: '#contact', label: 'Contact' },
  ]

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: c.name,
    description: c.seo.description,
    logo: logo.startsWith('http') ? logo : undefined,
    email: contact.email || undefined,
    telephone: contact.phones[0] || undefined,
    address: contact.address ? { '@type': 'PostalAddress', streetAddress: contact.address } : undefined,
    sameAs: [contact.facebook, contact.instagram, contact.linkedin].filter(Boolean),
  }

  return (
    <div id="top" className="bg-white text-sun-ink">
      <style
        dangerouslySetInnerHTML={{
          __html: `html{scroll-behavior:smooth}section[id]{scroll-margin-top:4.5rem}
@keyframes sunFadeUp{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}
.sun-fade{animation:sunFadeUp .7s cubic-bezier(.2,.7,.2,1) both}
@media (prefers-reduced-motion:reduce){html{scroll-behavior:auto}.sun-fade{animation:none}}`,
        }}
      />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />

      <a
        href="#about"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sun-navy focus:shadow-lg"
      >
        Skip to content
      </a>

      {/* Thin contact bar */}
      {(contact.phones[0] || contact.email || contact.hours) && (
        <div className="hidden bg-sun-navy text-xs text-white/90 sm:block">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-4 py-2 sm:px-6 lg:px-8">
            <div className="flex items-center gap-6">
              {contact.phones[0] && (
                <a href={telHref(contact.phones[0])} className="inline-flex items-center gap-1.5 hover:text-white">
                  <Phone className="h-3.5 w-3.5 text-sun-yellow" aria-hidden /> {contact.phones[0]}
                </a>
              )}
              {contact.email && (
                <a href={`mailto:${contact.email}`} className="inline-flex items-center gap-1.5 hover:text-white">
                  <Mail className="h-3.5 w-3.5 text-sun-yellow" aria-hidden /> {contact.email}
                </a>
              )}
            </div>
            {contact.hours && (
              <span className="inline-flex items-center gap-1.5">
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
        ctaLabel={hero.secondary_label || 'Contact us'}
        ctaHref={hero.secondary_href || '#contact'}
        showStaffLogin={c.show_staff_login}
      />

      <main>
        {/* ------------------------------------------------------------ hero */}
        <section className="relative isolate overflow-hidden bg-sun-navy-dark">
          <div className="absolute inset-0 -z-20 bg-cover bg-center" style={bg(heroImage)} aria-hidden />
          <div className="pointer-events-none absolute -right-24 top-1/2 -z-10 h-[34rem] w-[34rem] -translate-y-1/2 rounded-full bg-sun-yellow/20 blur-3xl" aria-hidden />
          <div
            className="absolute inset-0 -z-10"
            style={{
              background: `linear-gradient(100deg, rgba(0,42,85,${overlay}) 0%, rgba(0,64,127,${(overlay * 0.82).toFixed(3)}) 48%, rgba(0,64,127,${(overlay * 0.4).toFixed(3)}) 100%)`,
            }}
          />
          <div className="mx-auto max-w-7xl px-4 py-24 sm:px-6 sm:py-32 lg:px-8 lg:py-40">
            <div className="max-w-3xl">
              {hero.eyebrow && (
                <p className="sun-fade mb-6 inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 py-1.5 text-xs font-bold uppercase tracking-[0.16em] text-white backdrop-blur sm:text-sm">
                  <span className="h-2 w-2 rounded-full bg-sun-yellow" aria-hidden />
                  {hero.eyebrow}
                </p>
              )}
              <h1 className="sun-fade text-4xl font-extrabold leading-[1.08] tracking-tight text-white [animation-delay:80ms] sm:text-5xl lg:text-6xl">
                {hero.title}
              </h1>
              {hero.subtitle && (
                <p className="sun-fade mt-6 max-w-2xl text-lg leading-relaxed text-white/85 [animation-delay:160ms] sm:text-xl">{hero.subtitle}</p>
              )}
              <div className="sun-fade mt-10 flex flex-col gap-3 [animation-delay:240ms] sm:flex-row">
                {hero.primary_label && hero.primary_href && (
                  <a
                    href={hero.primary_href}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-sun-yellow px-7 py-4 text-base font-bold text-sun-navy-dark shadow-lg transition-transform hover:-translate-y-0.5 hover:bg-amber-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                  >
                    {hero.primary_label}
                    <ArrowRight className="h-5 w-5" aria-hidden />
                  </a>
                )}
                {hero.secondary_label && hero.secondary_href && (
                  <a
                    href={hero.secondary_href}
                    className="inline-flex items-center justify-center rounded-lg border-2 border-white/70 px-7 py-4 text-base font-bold text-white transition-colors hover:bg-white hover:text-sun-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                  >
                    {hero.secondary_label}
                  </a>
                )}
              </div>
            </div>
          </div>
          <div className="flex h-1.5" aria-hidden>
            <div className="flex-1 bg-sun-green" />
            <div className="flex-1 bg-sun-blue" />
            <div className="flex-1 bg-sun-yellow" />
          </div>
        </section>

        {/* ----------------------------------------------------------- numbers */}
        {c.stats.length > 0 && (
          <section aria-label="Key figures" className="relative z-10 -mt-10 px-4 sm:px-6 lg:px-8">
            <div className="mx-auto grid max-w-5xl grid-cols-2 gap-px overflow-hidden rounded-2xl bg-slate-200 shadow-xl shadow-sun-navy/10 lg:grid-cols-4">
              {c.stats.map((s, i) => (
                <div key={i} className="bg-white px-4 py-6 text-center sm:py-8">
                  <div className="text-3xl font-extrabold text-sun-navy sm:text-4xl">{s.value}</div>
                  <div className="mt-1 text-sm font-medium text-sun-ink/70">{s.label}</div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ------------------------------------------------------------- about */}
        <section id="about" className="py-20 sm:py-28">
          <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2 lg:gap-20 lg:px-8">
            <div>
              <Heading eyebrow={c.about.eyebrow} title={c.about.title} center={false} />
              <div className="mt-6 space-y-4 text-base leading-relaxed text-sun-ink/75 sm:text-lg">
                {c.about.text
                  .split(/\n{2,}/)
                  .filter(Boolean)
                  .map((p, i) => (
                    <p key={i} className="whitespace-pre-line">
                      {p}
                    </p>
                  ))}
              </div>
              {c.about.points.length > 0 && (
                <ul className="mt-8 space-y-3">
                  {c.about.points.map((p, i) => (
                    <li key={i} className="flex items-start gap-3 text-base font-semibold text-sun-ink">
                      <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sun-green text-white">
                        <Check className="h-4 w-4" aria-hidden />
                      </span>
                      {p}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="relative">
              <div className="absolute -bottom-4 -right-4 h-full w-full rounded-3xl bg-sun-yellow/40" aria-hidden />
              <div className="absolute -left-4 -top-4 h-24 w-24 rounded-2xl bg-sun-green/30" aria-hidden />
              <div
                role="img"
                aria-label=""
                className="relative aspect-[4/3] w-full rounded-3xl bg-sun-sky bg-cover bg-center shadow-2xl"
                style={bg(c.about.image_url ?? DEFAULT_IMAGES.about)}
              />
            </div>
          </div>
        </section>

        {/* ---------------------------------------------------------- products */}
        {c.products.items.length > 0 && (
          <section id="products" className="bg-sun-sky py-20 sm:py-28">
            <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
              <Heading eyebrow={c.products.eyebrow} title={c.products.title} subtitle={c.products.subtitle} />
              <div className={`mt-14 grid gap-6 ${gridCols(c.products.items.length)}`}>
                {c.products.items.map((p, i) => {
                  const Icon = ICONS[p.icon]
                  return (
                    <article
                      key={i}
                      className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1.5 hover:shadow-xl hover:shadow-sun-navy/10"
                    >
                      {p.image_url && <div className="h-48 w-full bg-sun-sky bg-cover bg-center" style={bg(p.image_url)} aria-hidden />}
                      <div className="flex flex-1 flex-col p-7">
                        <span className={`flex h-14 w-14 items-center justify-center rounded-xl ${ACCENTS[i % ACCENTS.length]}`}>
                          <Icon className="h-7 w-7" aria-hidden />
                        </span>
                        <h3 className="mt-5 text-xl font-bold text-sun-navy">{p.title}</h3>
                        {p.text && <p className="mt-3 text-[15px] leading-relaxed text-sun-ink/70">{p.text}</p>}
                        <a
                          href="#contact"
                          className="mt-auto inline-flex items-center gap-1.5 pt-6 text-sm font-bold text-sun-blue transition-colors hover:text-sun-navy"
                        >
                          Enquire <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden />
                        </a>
                      </div>
                    </article>
                  )
                })}
              </div>
            </div>
          </section>
        )}

        {/* --------------------------------------------------------- why us */}
        {c.why.items.length > 0 && (
          <section id="why" className="relative overflow-hidden bg-sun-navy py-20 sm:py-28">
            <div className="pointer-events-none absolute -right-32 -top-32 h-96 w-96 rounded-full bg-sun-blue/30 blur-3xl" aria-hidden />
            <div className="pointer-events-none absolute -bottom-40 -left-24 h-96 w-96 rounded-full bg-sun-green/20 blur-3xl" aria-hidden />
            <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
              <Heading light eyebrow={c.why.eyebrow} title={c.why.title} subtitle={c.why.subtitle} />
              <div className={`mt-14 grid gap-6 ${gridCols(c.why.items.length)}`}>
                {c.why.items.map((w, i) => {
                  const Icon = ICONS[w.icon]
                  return (
                    <div key={i} className="rounded-2xl border border-white/10 bg-white/5 p-7 backdrop-blur transition-colors hover:bg-white/10">
                      <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-sun-yellow text-sun-navy-dark">
                        <Icon className="h-6 w-6" aria-hidden />
                      </span>
                      <h3 className="mt-5 text-lg font-bold text-white">{w.title}</h3>
                      {w.text && <p className="mt-2 text-[15px] leading-relaxed text-white/70">{w.text}</p>}
                    </div>
                  )
                })}
              </div>
            </div>
          </section>
        )}

        {/* ------------------------------------------------------------- CTA */}
        <section aria-label="Request a quote" className="relative isolate overflow-hidden bg-sun-blue">
          <div className="absolute inset-0 -z-20 bg-cover bg-center" style={bg(c.cta.image_url ?? DEFAULT_IMAGES.cta)} aria-hidden />
          <div className="absolute inset-0 -z-10 bg-gradient-to-r from-sun-navy/95 via-sun-navy/85 to-sun-blue/70" />
          <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-8 px-4 py-16 sm:px-6 md:flex-row md:items-center lg:px-8">
            <div className="max-w-2xl">
              <h2 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">{c.cta.title}</h2>
              {c.cta.text && <p className="mt-3 text-lg text-white/85">{c.cta.text}</p>}
            </div>
            {c.cta.button_label && c.cta.button_href && (
              <a
                href={c.cta.button_href}
                className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-sun-yellow px-8 py-4 text-base font-bold text-sun-navy-dark shadow-lg transition-transform hover:-translate-y-0.5 hover:bg-amber-400"
              >
                {c.cta.button_label}
                <ArrowRight className="h-5 w-5" aria-hidden />
              </a>
            )}
          </div>
        </section>

        {/* ---------------------------------------------------------- contact */}
        <section id="contact" className="py-20 sm:py-28">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <Heading eyebrow={contact.eyebrow} title={contact.title} subtitle={contact.subtitle} />

            {!hasContact(contact) ? (
              <p className="mx-auto mt-12 max-w-xl rounded-2xl border border-dashed border-slate-300 bg-sun-sky/60 p-8 text-center text-sun-ink/70">
                Our contact details will be published here soon.
              </p>
            ) : (
              <div className="mt-14 grid gap-8 lg:grid-cols-5">
                <div className="space-y-4 lg:col-span-2">
                  {contact.address && (
                    <div className="flex gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-sun-navy/10 text-sun-navy">
                        <MapPin className="h-6 w-6" aria-hidden />
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold uppercase tracking-wider text-sun-ink/50">Address</h3>
                        <p className="mt-1 whitespace-pre-line break-words font-semibold text-sun-ink">{contact.address}</p>
                        {contact.map_url && (
                          <a href={contact.map_url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex items-center gap-1.5 text-sm font-bold text-sun-blue hover:text-sun-navy">
                            Get directions <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                          </a>
                        )}
                      </div>
                    </div>
                  )}
                  {contact.phones.length > 0 && (
                    <div className="flex gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-sun-green/10 text-sun-green">
                        <Phone className="h-6 w-6" aria-hidden />
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold uppercase tracking-wider text-sun-ink/50">Phone</h3>
                        <div className="mt-1 flex flex-col">
                          {contact.phones.map((p, i) => (
                            <a key={i} href={telHref(p)} className="font-semibold text-sun-ink hover:text-sun-blue">
                              {p}
                            </a>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                  {contact.email && (
                    <div className="flex gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-sun-blue/10 text-sun-blue">
                        <Mail className="h-6 w-6" aria-hidden />
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold uppercase tracking-wider text-sun-ink/50">E-mail</h3>
                        <a href={`mailto:${contact.email}`} className="mt-1 block break-all font-semibold text-sun-ink hover:text-sun-blue">
                          {contact.email}
                        </a>
                      </div>
                    </div>
                  )}
                  {contact.hours && (
                    <div className="flex gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-sun-yellow/20 text-amber-700">
                        <Clock className="h-6 w-6" aria-hidden />
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold uppercase tracking-wider text-sun-ink/50">Working hours</h3>
                        <p className="mt-1 whitespace-pre-line font-semibold text-sun-ink">{contact.hours}</p>
                      </div>
                    </div>
                  )}
                </div>

                <div className="lg:col-span-3">
                  {contact.map_embed_url ? (
                    <iframe
                      src={contact.map_embed_url}
                      title="Map"
                      loading="lazy"
                      referrerPolicy="no-referrer-when-downgrade"
                      className="h-80 w-full rounded-2xl border border-slate-200 shadow-sm lg:h-full lg:min-h-[420px]"
                    />
                  ) : (
                    <div className="flex h-full min-h-[320px] flex-col justify-center rounded-2xl bg-gradient-to-br from-sun-navy to-sun-blue p-8 text-white shadow-xl sm:p-12">
                      <h3 className="text-2xl font-extrabold sm:text-3xl">Talk to our team</h3>
                      <p className="mt-3 max-w-md text-white/80">Call, message or e-mail us. We will be glad to help you choose the right product.</p>
                      <div className="mt-8 flex flex-wrap gap-3">
                        {contact.phones[0] && (
                          <a href={telHref(contact.phones[0])} className="inline-flex items-center gap-2 rounded-lg bg-sun-yellow px-5 py-3 font-bold text-sun-navy-dark hover:bg-amber-400">
                            <Phone className="h-4 w-4" aria-hidden /> Call now
                          </a>
                        )}
                        {wa && (
                          <a href={wa} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-lg bg-white/15 px-5 py-3 font-bold text-white hover:bg-white/25">
                            <MessageCircle className="h-4 w-4" aria-hidden /> WhatsApp
                          </a>
                        )}
                        {tg && (
                          <a href={tg} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-lg bg-white/15 px-5 py-3 font-bold text-white hover:bg-white/25">
                            <Send className="h-4 w-4" aria-hidden /> Telegram
                          </a>
                        )}
                        {contact.email && (
                          <a href={`mailto:${contact.email}`} className="inline-flex items-center gap-2 rounded-lg bg-white/15 px-5 py-3 font-bold text-white hover:bg-white/25">
                            <Mail className="h-4 w-4" aria-hidden /> E-mail
                          </a>
                        )}
                        {contact.map_url && (
                          <a href={contact.map_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-lg bg-white/15 px-5 py-3 font-bold text-white hover:bg-white/25">
                            <MapPin className="h-4 w-4" aria-hidden /> Open map
                          </a>
                        )}
                      </div>
                    </div>
                  )}
                  {contact.map_embed_url && (wa || tg) && (
                    <div className="mt-4 flex flex-wrap gap-3">
                      {wa && (
                        <a href={wa} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-lg bg-sun-green px-5 py-3 text-sm font-bold text-white hover:opacity-90">
                          <MessageCircle className="h-4 w-4" aria-hidden /> Chat on WhatsApp
                        </a>
                      )}
                      {tg && (
                        <a href={tg} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 rounded-lg bg-sun-blue px-5 py-3 text-sm font-bold text-white hover:opacity-90">
                          <Send className="h-4 w-4" aria-hidden /> Message on Telegram
                        </a>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </section>
      </main>

      {/* ------------------------------------------------------------ footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-3 lg:px-8">
          <div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={logo} alt={c.name} className="h-12 w-auto max-w-[260px] object-contain" loading="lazy" />
            {c.footer.text && <p className="mt-4 max-w-xs text-sm leading-relaxed text-sun-ink/70">{c.footer.text}</p>}
          </div>
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-sun-navy">Quick links</h3>
            <ul className="mt-4 space-y-2 text-sm font-medium text-sun-ink/80">
              {nav.map((l) => (
                <li key={l.href}>
                  <a href={l.href} className="hover:text-sun-blue">
                    {l.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-sun-navy">Contact</h3>
            <ul className="mt-4 space-y-2 text-sm text-sun-ink/80">
              {contact.address && <li className="whitespace-pre-line">{contact.address}</li>}
              {contact.phones.map((p, i) => (
                <li key={i}>
                  <a href={telHref(p)} className="hover:text-sun-blue">
                    {p}
                  </a>
                </li>
              ))}
              {contact.email && (
                <li>
                  <a href={`mailto:${contact.email}`} className="break-all hover:text-sun-blue">
                    {contact.email}
                  </a>
                </li>
              )}
            </ul>
            {(contact.facebook || contact.instagram || contact.linkedin || tg || wa) && (
              <div className="mt-4 flex flex-wrap gap-2">
                {[
                  ['Facebook', contact.facebook],
                  ['Instagram', contact.instagram],
                  ['LinkedIn', contact.linkedin],
                  ['Telegram', tg],
                  ['WhatsApp', wa],
                ]
                  .filter(([, href]) => href)
                  .map(([label, href]) => (
                    <a
                      key={label}
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-full border border-sun-navy/20 bg-white px-3 py-1 text-xs font-semibold text-sun-navy hover:border-sun-blue hover:text-sun-blue"
                    >
                      {label}
                    </a>
                  ))}
              </div>
            )}
          </div>
        </div>
        <div className="bg-sun-navy-dark">
          <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-4 text-xs text-white/70 sm:flex-row sm:px-6 lg:px-8">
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
