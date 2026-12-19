// src/app/site/products/[slug]/page.tsx
// One product: description, applications, packaging, technical specifications and an enquiry form.
// Everything comes from Settings -> Website -> Products.
import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowRight, Check, ChevronRight, MessageCircle, Phone } from 'lucide-react'
import { getSiteContent } from '@/lib/siteData'
import { DEFAULT_IMAGES, publishedProducts, telHref, whatsappHref } from '@/lib/siteContent'
import SiteShell from '../../SiteShell'
import SmartImage from '../../SmartImage'
import ProductTile from '../../ProductTile'
import EnquiryForm from '../../EnquiryForm'
import { ICONS } from '../../icons'
import { Paragraphs, WRAP, btnNavy, btnOutlineNavy } from '../../ui'

type Params = { slug: string }

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params
  const c = await getSiteContent()
  const p = publishedProducts(c).find((x) => x.slug === slug)
  if (!p) return { title: { absolute: `Product not found | ${c.name}` }, robots: { index: false } }
  const description = (p.summary || p.description || c.seo.description).slice(0, 200)
  const title = `${p.name} | ${c.name}`
  const image = p.image_url ?? c.hero.image_url ?? DEFAULT_IMAGES.hero
  return {
    title: { absolute: title },
    description,
    icons: { icon: '/sunshine-icon.png', apple: '/sunshine-icon.png' },
    alternates: { canonical: `/site/products/${p.slug}` },
    openGraph: { type: 'website', title, description, siteName: c.name, images: [{ url: image }] },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
  }
}

export default async function ProductPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params
  const c = await getSiteContent()
  const all = publishedProducts(c)
  const p = all.find((x) => x.slug === slug)
  if (!p) notFound()

  const Icon = ICONS[p.icon]
  const contact = c.contact
  const wa = whatsappHref(contact.whatsapp)
  const related = [...all.filter((x) => x.slug !== p.slug)]
    .sort((a, b) => Number(b.category === p.category && !!p.category) - Number(a.category === p.category && !!p.category))
    .slice(0, 3)
  const hasDetails = !!(p.description || p.applications.length || p.specs.length)

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: p.name,
    description: p.summary || p.description || undefined,
    image: p.image_url || undefined,
    category: p.category || undefined,
    brand: { '@type': 'Brand', name: c.name },
  }

  return (
    <SiteShell c={c} home={false}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />

      <div className="border-b border-slate-200 bg-slate-50">
        <nav aria-label="Breadcrumb" className={`${WRAP} py-4`}>
          <ol className="flex flex-wrap items-center gap-1.5 text-sm text-slate-600">
            <li>
              <Link href="/site" className="hover:text-sun-navy hover:underline">
                Home
              </Link>
            </li>
            <ChevronRight className="h-4 w-4 text-slate-400" aria-hidden />
            <li>
              <Link href="/site#products" className="hover:text-sun-navy hover:underline">
                Products
              </Link>
            </li>
            <ChevronRight className="h-4 w-4 text-slate-400" aria-hidden />
            <li aria-current="page" className="font-medium text-sun-navy">
              {p.name}
            </li>
          </ol>
        </nav>
      </div>

      <article className="py-12 sm:py-16">
        <div className={`${WRAP} grid gap-10 lg:grid-cols-12 lg:gap-14`}>
          <div className="lg:col-span-6">
            <div className="relative flex aspect-square items-center justify-center overflow-hidden rounded-md border border-slate-200 bg-slate-100">
              <Icon className="h-24 w-24 text-sun-navy/20" strokeWidth={1} aria-hidden />
              {p.image_url && (
                <SmartImage
                  src={p.image_url}
                  alt={p.name}
                  eager
                  sizes="(min-width:1024px) 46vw, 92vw"
                  className="absolute inset-0 h-full w-full bg-slate-100 object-contain p-4"
                />
              )}
            </div>
          </div>

          <div className="lg:col-span-6">
            {p.category && <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sun-blue">{p.category}</p>}
            <h1 className="mt-3 font-display text-3xl font-semibold leading-tight tracking-tight text-sun-navy sm:text-4xl lg:text-5xl">{p.name}</h1>
            {p.summary && <p className="mt-5 text-lg leading-relaxed text-slate-600">{p.summary}</p>}

            {p.packaging.length > 0 && (
              <div className="mt-8">
                <h2 className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-500">Available packaging</h2>
                <ul className="mt-3 flex flex-wrap gap-2">
                  {p.packaging.map((x, i) => (
                    <li key={i} className="rounded border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-sun-ink">
                      {x}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <a href="#enquire" className={btnNavy}>
                Request a quote
                <ArrowRight className="h-4 w-4" aria-hidden />
              </a>
              {contact.phones[0] && (
                <a href={telHref(contact.phones[0])} className={btnOutlineNavy}>
                  <Phone className="h-4 w-4" aria-hidden /> Call {contact.phones[0]}
                </a>
              )}
              {wa && (
                <a href={wa} target="_blank" rel="noopener noreferrer" className={btnOutlineNavy}>
                  <MessageCircle className="h-4 w-4" aria-hidden /> WhatsApp
                </a>
              )}
            </div>
          </div>
        </div>

        <div className={`${WRAP} mt-16 grid gap-12 lg:grid-cols-12 lg:gap-14`}>
          <div className="space-y-12 lg:col-span-7">
            {p.description && (
              <section aria-labelledby="desc-title">
                <h2 id="desc-title" className="font-display text-2xl font-semibold text-sun-navy">
                  About this product
                </h2>
                <div className="mt-4 space-y-4 text-base leading-relaxed text-slate-600">
                  <Paragraphs text={p.description} />
                </div>
              </section>
            )}

            {p.applications.length > 0 && (
              <section aria-labelledby="apps-title">
                <h2 id="apps-title" className="font-display text-2xl font-semibold text-sun-navy">
                  Applications
                </h2>
                <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                  {p.applications.map((a, i) => (
                    <li key={i} className="flex items-start gap-3 text-base text-sun-ink">
                      <Check className="mt-0.5 h-5 w-5 shrink-0 text-sun-green" strokeWidth={2.5} aria-hidden />
                      {a}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {p.specs.length > 0 && (
              <section aria-labelledby="specs-title">
                <h2 id="specs-title" className="font-display text-2xl font-semibold text-sun-navy">
                  Technical specifications
                </h2>
                <div className="mt-4 overflow-hidden rounded-md border border-slate-200">
                  <table className="w-full border-collapse text-left text-[15px]">
                    <caption className="sr-only">Technical specifications of {p.name}</caption>
                    <tbody>
                      {p.specs.map((s, i) => (
                        <tr key={i} className="border-b border-slate-200 last:border-0 odd:bg-slate-50">
                          <th scope="row" className="w-2/5 px-4 py-3 align-top font-semibold text-sun-navy">
                            {s.label}
                          </th>
                          <td className="px-4 py-3 text-slate-700">{s.value}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {!hasDetails && (
              <section className="rounded-md border border-dashed border-slate-300 bg-slate-50 p-8">
                <h2 className="font-display text-xl font-semibold text-sun-navy">Product information on request</h2>
                <p className="mt-2 text-slate-600">
                  Specifications, pack sizes and handling advice for {p.name} are available from our team. Send an enquiry and we will reply with the details you need.
                </p>
              </section>
            )}
          </div>

          <aside id="enquire" aria-labelledby="enquire-title" className="lg:col-span-5">
            <div className="rounded-md border border-slate-200 bg-white p-6 shadow-sm sm:p-8 lg:sticky lg:top-28">
              <h2 id="enquire-title" className="font-display text-2xl font-semibold text-sun-navy">
                Enquire about this product
              </h2>
              <p className="mt-2 text-sm text-slate-600">Tell us the quantity you need and we will send you a quotation.</p>
              <div className="mt-6">
                <EnquiryForm
                  anchorId="enquire"
                  kinds={['quote', 'bulk']}
                  product={{ slug: p.slug, name: p.name }}
                  fallbackPhone={contact.phones[0]}
                  fallbackEmail={contact.email || undefined}
                />
              </div>
            </div>
          </aside>
        </div>
      </article>

      {related.length > 0 && (
        <section aria-labelledby="related-title" className="border-t border-slate-200 bg-slate-50 py-16">
          <div className={WRAP}>
            <h2 id="related-title" className="font-display text-2xl font-semibold text-sun-navy">
              Other products
            </h2>
            <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((r) => (
                <li key={r.slug}>
                  <ProductTile p={{ slug: r.slug, name: r.name, category: r.category, summary: r.summary, image_url: r.image_url, icon: r.icon }} />
                </li>
              ))}
            </ul>
            <p className="mt-8">
              <Link href="/site#products" className="inline-flex items-center gap-2 font-semibold text-sun-navy hover:underline">
                See the full catalogue <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </p>
          </div>
        </section>
      )}
    </SiteShell>
  )
}
