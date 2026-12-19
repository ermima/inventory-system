// src/app/site/page.tsx
// The public website. Visitors who are not signed in see this at "/" (see middleware.ts);
// anybody can also open it at /site. All text, pictures, products and contact details come
// from Settings -> Website; DEFAULT_CONTENT fills in whatever has not been set.
import type { Metadata } from 'next'
import { preload } from 'react-dom'
import { ArrowRight, Boxes, Check, ExternalLink, FileText, Handshake, Mail, MapPin, MessageCircle, Phone, Send, Warehouse } from 'lucide-react'
import { getSiteContent } from '@/lib/siteData'
import {
  DEFAULT_IMAGES,
  DEFAULT_LOGO,
  publishedProducts,
  telHref,
  telegramHref,
  whatsappHref,
  type SiteContent,
} from '@/lib/siteContent'
import SiteShell from './SiteShell'
import ProductCatalogue from './ProductCatalogue'
import EnquiryForm from './EnquiryForm'
import { ICONS } from './icons'
import { Eyebrow, Paragraphs, SectionHead, WRAP, btnNavy, btnOutlineLight, btnYellow, imgSrcSet } from './ui'

export async function generateMetadata(): Promise<Metadata> {
  const c = await getSiteContent()
  const image = c.hero.image_url ?? DEFAULT_IMAGES.hero
  return {
    title: { absolute: c.seo.title },
    description: c.seo.description,
    icons: { icon: '/sunshine-icon.png', apple: '/sunshine-icon.png' },
    alternates: { canonical: '/' },
    openGraph: { type: 'website', title: c.seo.title, description: c.seo.description, siteName: c.name, images: [{ url: image }] },
    twitter: { card: 'summary_large_image', title: c.seo.title, description: c.seo.description, images: [image] },
  }
}

const HERO_WIDTHS = [640, 960, 1280, 1920]

function hasContact(c: SiteContent['contact']) {
  return !!(c.address || c.phones.length || c.email || c.hours || c.whatsapp || c.telegram || c.map_url || c.map_embed_url)
}

function itemCols(n: number) {
  if (n <= 2) return 'md:grid-cols-2'
  if (n === 4) return 'md:grid-cols-2 lg:grid-cols-4'
  return 'md:grid-cols-3'
}

export default async function SitePage() {
  const c = await getSiteContent()
  const logo = c.logo_url ?? DEFAULT_LOGO
  const hero = c.hero
  const heroImage = hero.image_url ?? DEFAULT_IMAGES.hero
  const heroSet = imgSrcSet(heroImage, HERO_WIDTHS)
  preload(heroImage, { as: 'image', fetchPriority: 'high', ...(heroSet ? { imageSrcSet: heroSet, imageSizes: '100vw' } : {}) })
  const contact = c.contact
  const wa = whatsappHref(contact.whatsapp)
  const tg = telegramHref(contact.telegram)
  const products = publishedProducts(c)
  const aboutImage = c.about.image_url ?? DEFAULT_IMAGES.about
  const ctaImage = c.cta.image_url ?? DEFAULT_IMAGES.cta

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

  const quick = [
    { href: '#products', icon: Boxes, title: 'Explore products', text: 'Browse the range', show: products.length > 0 },
    { href: '#quote-quote', icon: FileText, title: 'Request a quote', text: 'Prices for what you need', show: true },
    { href: '#quote-bulk', icon: Warehouse, title: 'Bulk order enquiry', text: 'Large or regular supply', show: true },
    { href: '#quote-distributor', icon: Handshake, title: 'Become a distributor', text: 'Sell our products', show: true },
  ].filter((q) => q.show)

  return (
    <SiteShell c={c} home>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />

      {/* ------------------------------------------------------------ hero */}
      <section aria-labelledby="hero-title" className="relative isolate overflow-hidden bg-sun-navy-dark text-white">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={heroImage}
          srcSet={heroSet}
          sizes="100vw"
          alt=""
          fetchPriority="high"
          decoding="async"
          className="absolute inset-0 -z-20 h-full w-full object-cover"
        />
        <div className="absolute inset-0 -z-10" style={{ backgroundColor: `rgba(0,42,85,${Math.min(hero.darkness, 80) / 100})` }} aria-hidden />
        <div className={`${WRAP} pb-40 pt-20 sm:pb-44 sm:pt-28 lg:pb-52 lg:pt-36`}>
          <div className="max-w-3xl">
            {hero.eyebrow && <Eyebrow light>{hero.eyebrow}</Eyebrow>}
            <h1 id="hero-title" className="font-display text-4xl font-semibold leading-[1.05] tracking-tight sm:text-5xl lg:text-[4rem]">
              {hero.title}
            </h1>
            {hero.subtitle && <p className="mt-6 max-w-2xl text-lg leading-relaxed text-white/85 sm:text-xl">{hero.subtitle}</p>}
            <div className="mt-10 flex flex-col gap-3 sm:flex-row">
              {hero.primary_label && hero.primary_href && (
                <a href={hero.primary_href} className={btnYellow}>
                  {hero.primary_label}
                  <ArrowRight className="h-4 w-4" aria-hidden />
                </a>
              )}
              {hero.secondary_label && hero.secondary_href && (
                <a href={hero.secondary_href} className={btnOutlineLight}>
                  {hero.secondary_label}
                </a>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* ------------------------------------------------- quick actions */}
      <section aria-label="Quick actions" className="relative z-10 -mt-24 px-4 sm:px-6 lg:px-8">
        <ul className="mx-auto grid max-w-7xl grid-cols-2 divide-x divide-y divide-slate-200 overflow-hidden rounded-md border border-slate-200 bg-white shadow-[0_18px_40px_-18px_rgba(0,42,85,0.35)] lg:grid-cols-4 lg:divide-y-0">
          {quick.map(({ href, icon: Icon, title, text }) => (
            <li key={href}>
              <a
                href={href}
                className="group flex h-full flex-col gap-3 p-5 transition-colors hover:bg-sun-sky focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-sun-blue sm:p-7"
              >
                <Icon className="h-7 w-7 text-sun-blue" strokeWidth={1.5} aria-hidden />
                <span>
                  <span className="flex items-center gap-2 font-display text-[17px] font-semibold leading-snug text-sun-navy">
                    {title}
                    <ArrowRight className="hidden h-4 w-4 transition-transform group-hover:translate-x-1 sm:block" aria-hidden />
                  </span>
                  <span className="mt-1 block text-sm text-slate-600">{text}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </section>

      {/* ----------------------------------------------------------- numbers */}
      {c.stats.length > 0 && (
        <section aria-label="Key figures" className="px-4 pt-14 sm:px-6 lg:px-8">
          <dl className="mx-auto grid max-w-7xl grid-cols-2 gap-y-8 lg:grid-cols-4">
            {c.stats.map((s, i) => (
              <div key={i} className="flex flex-col border-l-2 border-sun-yellow pl-5">
                <dt className="order-2 mt-1 text-sm text-slate-600">{s.label}</dt>
                <dd className="font-display text-4xl font-semibold text-sun-navy">{s.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      {/* ------------------------------------------------------------- about */}
      <section id="about" aria-labelledby="about-title" className="py-20 sm:py-24 lg:py-28">
        <div className={`${WRAP} grid items-center gap-12 lg:grid-cols-12 lg:gap-16`}>
          <div className="lg:col-span-6">
            <SectionHead id="about-title" eyebrow={c.about.eyebrow} title={c.about.title} />
            <div className="mt-6 space-y-4 text-base leading-relaxed text-slate-600 sm:text-lg">
              <Paragraphs text={c.about.text} />
            </div>
            {c.about.points.length > 0 && (
              <ul className="mt-8 space-y-3">
                {c.about.points.map((p, i) => (
                  <li key={i} className="flex items-start gap-3 text-base font-medium text-sun-ink">
                    <Check className="mt-0.5 h-5 w-5 shrink-0 text-sun-green" strokeWidth={2.5} aria-hidden />
                    {p}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="lg:col-span-6">
            <div className="relative aspect-[4/3] overflow-hidden rounded-md bg-sun-sky">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={aboutImage}
                srcSet={imgSrcSet(aboutImage, [560, 840, 1120, 1400])}
                sizes="(min-width:1024px) 46vw, 92vw"
                alt=""
                loading="lazy"
                decoding="async"
                className="absolute inset-0 h-full w-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------- products */}
      {products.length > 0 && (
        <section id="products" aria-labelledby="products-title" className="border-y border-slate-200 bg-slate-50 py-20 sm:py-24 lg:py-28">
          <div className={WRAP}>
            <SectionHead id="products-title" eyebrow={c.products.eyebrow} title={c.products.title} subtitle={c.products.subtitle} className="mb-12" />
            <ProductCatalogue
              products={products.map((p) => ({ slug: p.slug, name: p.name, category: p.category, summary: p.summary, image_url: p.image_url, icon: p.icon }))}
            />
            <p className="mt-10 text-base text-slate-600">
              Cannot see what you need?{' '}
              <a href="#quote-quote" className="font-semibold text-sun-navy underline decoration-sun-yellow decoration-2 underline-offset-4 hover:text-sun-blue">
                Tell us your requirements
              </a>{' '}
              and we will advise.
            </p>
          </div>
        </section>
      )}

      {/* -------------------------------------------------------- industries */}
      {c.industries.items.length > 0 && (
        <section id="industries" aria-labelledby="industries-title" className="py-20 sm:py-24 lg:py-28">
          <div className={`${WRAP} grid gap-12 lg:grid-cols-12 lg:gap-16`}>
            <div className="lg:col-span-4">
              <div className="lg:sticky lg:top-28">
                <SectionHead id="industries-title" eyebrow={c.industries.eyebrow} title={c.industries.title} subtitle={c.industries.subtitle} />
              </div>
            </div>
            <ul className="divide-y divide-slate-200 border-y border-slate-200 lg:col-span-8">
              {c.industries.items.map((it, i) => {
                const Icon = ICONS[it.icon]
                return (
                  <li key={i} className="grid grid-cols-[3.25rem_1fr] gap-5 py-6 sm:gap-6">
                    <span className="flex h-12 w-12 items-center justify-center rounded-md border border-slate-200 bg-sun-sky text-sun-navy">
                      <Icon className="h-6 w-6" strokeWidth={1.5} aria-hidden />
                    </span>
                    <div>
                      <h3 className="font-display text-lg font-semibold text-sun-navy">{it.title}</h3>
                      {it.text && <p className="mt-1 text-base leading-relaxed text-slate-600">{it.text}</p>}
                    </div>
                  </li>
                )
              })}
            </ul>
          </div>
        </section>
      )}

      {/* ----------------------------------------------------- manufacturing */}
      {c.capabilities.items.length > 0 && (
        <section id="manufacturing" aria-labelledby="manufacturing-title" className="bg-sun-navy py-20 text-white sm:py-24 lg:py-28">
          <div className={WRAP}>
            <SectionHead light id="manufacturing-title" eyebrow={c.capabilities.eyebrow} title={c.capabilities.title} subtitle={c.capabilities.subtitle} />
            <ol className={`mt-14 grid gap-x-10 gap-y-10 ${itemCols(c.capabilities.items.length)}`}>
              {c.capabilities.items.map((it, i) => (
                <li key={i} className="border-t border-white/25 pt-6">
                  <span className="font-display text-sm font-semibold tracking-[0.2em] text-sun-yellow">{String(i + 1).padStart(2, '0')}</span>
                  <h3 className="mt-3 font-display text-xl font-semibold">{it.title}</h3>
                  {it.text && <p className="mt-2 text-base leading-relaxed text-white/75">{it.text}</p>}
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}

      {/* ------------------------------------------------------ safety & trust */}
      {(c.quality.items.length > 0 || c.credentials.items.length > 0) && (
        <section id="safety" aria-labelledby="safety-title" className="py-20 sm:py-24 lg:py-28">
          <div className={WRAP}>
            {c.quality.items.length > 0 && (
              <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
                <div className="lg:col-span-4">
                  <SectionHead id="safety-title" eyebrow={c.quality.eyebrow} title={c.quality.title} subtitle={c.quality.subtitle} />
                </div>
                <ul className="grid gap-x-10 gap-y-9 sm:grid-cols-2 lg:col-span-8">
                  {c.quality.items.map((it, i) => {
                    const Icon = ICONS[it.icon]
                    return (
                      <li key={i} className="flex gap-4">
                        <Icon className="mt-0.5 h-6 w-6 shrink-0 text-sun-green" strokeWidth={1.75} aria-hidden />
                        <div>
                          <h3 className="font-display text-lg font-semibold text-sun-navy">{it.title}</h3>
                          {it.text && <p className="mt-1 text-base leading-relaxed text-slate-600">{it.text}</p>}
                        </div>
                      </li>
                    )
                  })}
                </ul>
              </div>
            )}

            {c.credentials.items.length > 0 && (
              <div className={`${c.quality.items.length > 0 ? 'mt-16 border-t border-slate-200 pt-14' : ''} grid gap-10 lg:grid-cols-12 lg:gap-16`}>
                <div className="lg:col-span-4">
                  <SectionHead
                    id={c.quality.items.length ? undefined : 'safety-title'}
                    eyebrow={c.credentials.eyebrow}
                    title={c.credentials.title}
                    subtitle={c.credentials.subtitle}
                  />
                </div>
                <dl className="grid gap-x-10 gap-y-6 sm:grid-cols-2 lg:col-span-8">
                  {c.credentials.items.map((it, i) => (
                    <div key={i} className="border-l-2 border-sun-yellow pl-5">
                      <dt className="font-display text-lg font-semibold text-sun-navy">{it.label}</dt>
                      {it.text && <dd className="mt-1 text-base text-slate-600">{it.text}</dd>}
                    </div>
                  ))}
                </dl>
              </div>
            )}
          </div>
        </section>
      )}

      {/* ---------------------------------------------------------- why us */}
      {c.why.items.length > 0 && (
        <section id="why" aria-labelledby="why-title" className="border-y border-slate-200 bg-slate-50 py-20 sm:py-24 lg:py-28">
          <div className={WRAP}>
            <SectionHead id="why-title" eyebrow={c.why.eyebrow} title={c.why.title} subtitle={c.why.subtitle} />
            <ul className={`mt-14 grid gap-x-10 gap-y-10 ${itemCols(c.why.items.length)}`}>
              {c.why.items.map((w, i) => {
                const Icon = ICONS[w.icon]
                return (
                  <li key={i} className="border-t-2 border-sun-navy pt-6">
                    <Icon className="h-7 w-7 text-sun-blue" strokeWidth={1.5} aria-hidden />
                    <h3 className="mt-4 font-display text-xl font-semibold text-sun-navy">{w.title}</h3>
                    {w.text && <p className="mt-2 text-base leading-relaxed text-slate-600">{w.text}</p>}
                  </li>
                )
              })}
            </ul>
          </div>
        </section>
      )}

      {/* ------------------------------------------------------ quote / enquiry */}
      <section id="quote" aria-labelledby="quote-title" className="py-20 sm:py-24 lg:py-28">
        <div className={`${WRAP} grid gap-10 lg:grid-cols-12 lg:gap-12`}>
          <div className="relative isolate overflow-hidden rounded-md bg-sun-navy-dark p-8 text-white sm:p-10 lg:col-span-5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={ctaImage}
              srcSet={imgSrcSet(ctaImage, [640, 960, 1280])}
              sizes="(min-width:1024px) 40vw, 92vw"
              alt=""
              loading="lazy"
              decoding="async"
              className="absolute inset-0 -z-20 h-full w-full object-cover"
            />
            <div className="absolute inset-0 -z-10 bg-sun-navy-dark/90" aria-hidden />
            {c.cta.eyebrow && <Eyebrow light>{c.cta.eyebrow}</Eyebrow>}
            <h2 id="quote-title" className="font-display text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
              {c.cta.title}
            </h2>
            {c.cta.text && <p className="mt-4 text-base leading-relaxed text-white/80 sm:text-lg">{c.cta.text}</p>}

            <ul className="mt-8 space-y-3 text-[15px] text-white/90">
              {['Product quotations', 'Bulk and repeat-order enquiries', 'Distributor applications'].map((t) => (
                <li key={t} className="flex items-center gap-3">
                  <Check className="h-5 w-5 shrink-0 text-sun-yellow" strokeWidth={2.5} aria-hidden />
                  {t}
                </li>
              ))}
            </ul>

            {(contact.phones[0] || wa || tg || contact.email) && (
              <div className="mt-10 border-t border-white/20 pt-8">
                <p className="text-sm font-semibold text-white/70">Prefer to talk?</p>
                <div className="mt-4 flex flex-wrap gap-3">
                  {contact.phones[0] && (
                    <a href={telHref(contact.phones[0])} className={btnYellow}>
                      <Phone className="h-4 w-4" aria-hidden /> Call {contact.phones[0]}
                    </a>
                  )}
                  {wa && (
                    <a href={wa} target="_blank" rel="noopener noreferrer" className={btnOutlineLight}>
                      <MessageCircle className="h-4 w-4" aria-hidden /> WhatsApp
                    </a>
                  )}
                  {tg && (
                    <a href={tg} target="_blank" rel="noopener noreferrer" className={btnOutlineLight}>
                      <Send className="h-4 w-4" aria-hidden /> Telegram
                    </a>
                  )}
                  {contact.email && (
                    <a href={`mailto:${contact.email}`} className={btnOutlineLight}>
                      <Mail className="h-4 w-4" aria-hidden /> E-mail
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="rounded-md border border-slate-200 bg-white p-6 shadow-sm sm:p-8 lg:col-span-7">
            <EnquiryForm
              anchorId="quote"
              listenToHash
              productOptions={products.map((p) => p.name)}
              fallbackPhone={contact.phones[0]}
              fallbackEmail={contact.email || undefined}
            />
          </div>
        </div>
      </section>

      {/* ---------------------------------------------------------- contact */}
      <section id="contact" aria-labelledby="contact-title" className="border-t border-slate-200 bg-slate-50 py-20 sm:py-24 lg:py-28">
        <div className={WRAP}>
          <SectionHead id="contact-title" eyebrow={c.contact.eyebrow} title={c.contact.title} subtitle={c.contact.subtitle} />

          {!hasContact(contact) ? (
            <p className="mt-10 max-w-xl rounded-md border border-dashed border-slate-300 bg-white p-8 text-slate-600">
              Our contact details will be published here soon. In the meantime, send us an enquiry using the form above.
            </p>
          ) : (
            <>
              <dl className="mt-12 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
                {contact.address && (
                  <div className="border-t-2 border-sun-navy pt-5">
                    <dt className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Address</dt>
                    <dd className="mt-2 whitespace-pre-line break-words text-base font-medium text-sun-ink">{contact.address}</dd>
                    {contact.map_url && (
                      <a href={contact.map_url} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-sun-blue hover:text-sun-navy">
                        Get directions <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                      </a>
                    )}
                  </div>
                )}
                {contact.phones.length > 0 && (
                  <div className="border-t-2 border-sun-navy pt-5">
                    <dt className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Phone</dt>
                    <dd className="mt-2 flex flex-col gap-1">
                      {contact.phones.map((p, i) => (
                        <a key={i} href={telHref(p)} className="text-base font-medium text-sun-ink hover:text-sun-blue">
                          {p}
                        </a>
                      ))}
                    </dd>
                  </div>
                )}
                {contact.email && (
                  <div className="border-t-2 border-sun-navy pt-5">
                    <dt className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">E-mail</dt>
                    <dd className="mt-2">
                      <a href={`mailto:${contact.email}`} className="break-all text-base font-medium text-sun-ink hover:text-sun-blue">
                        {contact.email}
                      </a>
                    </dd>
                  </div>
                )}
                {contact.hours && (
                  <div className="border-t-2 border-sun-navy pt-5">
                    <dt className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Working hours</dt>
                    <dd className="mt-2 whitespace-pre-line text-base font-medium text-sun-ink">{contact.hours}</dd>
                  </div>
                )}
              </dl>

              {(wa || tg || (!contact.map_embed_url && !contact.address && contact.map_url)) && (
                <div className="mt-8 flex flex-wrap gap-3">
                  {wa && (
                    <a href={wa} target="_blank" rel="noopener noreferrer" className={btnNavy}>
                      <MessageCircle className="h-4 w-4" aria-hidden /> Chat on WhatsApp
                    </a>
                  )}
                  {tg && (
                    <a href={tg} target="_blank" rel="noopener noreferrer" className={btnNavy}>
                      <Send className="h-4 w-4" aria-hidden /> Message on Telegram
                    </a>
                  )}
                  {!contact.map_embed_url && !contact.address && contact.map_url && (
                    <a href={contact.map_url} target="_blank" rel="noopener noreferrer" className={btnNavy}>
                      <MapPin className="h-4 w-4" aria-hidden /> Open map
                    </a>
                  )}
                </div>
              )}

              {contact.map_embed_url && (
                <iframe
                  src={contact.map_embed_url}
                  title={`Map showing the location of ${c.name}`}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  className="mt-10 h-80 w-full rounded-md border border-slate-200 sm:h-96"
                />
              )}
            </>
          )}
        </div>
      </section>
    </SiteShell>
  )
}
