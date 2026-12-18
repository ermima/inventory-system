// src/lib/siteContent.ts
// Everything the public website shows, and the rules for cleaning it.
// Safe for the browser (the admin form uses it too). No database access here.
//
// The website always works: whatever is missing or broken in the database is replaced
// by the defaults below, so a visitor never sees an empty or crashed page.

export const ICON_KEYS = ['spray', 'flask', 'droplets', 'factory', 'shield', 'leaf', 'truck', 'users', 'award', 'package', 'recycle', 'sparkles'] as const
export type IconKey = (typeof ICON_KEYS)[number]

export const ICON_LABELS: Record<IconKey, string> = {
  spray: 'Spray bottle',
  flask: 'Flask',
  droplets: 'Water drops',
  factory: 'Factory',
  shield: 'Shield',
  leaf: 'Leaf',
  truck: 'Truck / delivery',
  users: 'People / support',
  award: 'Award / quality',
  package: 'Package',
  recycle: 'Recycle',
  sparkles: 'Sparkles / clean',
}

/** Free-to-use photos (Pexels licence) shown until the manager uploads their own. */
const px = (id: number, w: number) => `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=${w}`
export const DEFAULT_IMAGES = {
  hero: px(3082451, 1920), // gloved hands with blue liquid in laboratory flasks
  about: px(37466061, 1400), // production line in a manufacturing plant
  cta: px(932320, 1920), // water drop on blue
} as const

export const DEFAULT_LOGO = '/sunshine-logo.png'

export interface StatItem {
  value: string
  label: string
}
export interface ProductItem {
  title: string
  text: string
  icon: IconKey
  image_url: string | null
}
export interface WhyItem {
  title: string
  text: string
  icon: IconKey
}

export interface SiteContent {
  name: string
  logo_url: string | null
  seo: { title: string; description: string }
  hero: {
    eyebrow: string
    title: string
    subtitle: string
    image_url: string | null
    primary_label: string
    primary_href: string
    secondary_label: string
    secondary_href: string
    /** How dark the picture is covered so the text stays readable (30–90). */
    darkness: number
  }
  stats: StatItem[]
  about: { eyebrow: string; title: string; text: string; points: string[]; image_url: string | null }
  products: { eyebrow: string; title: string; subtitle: string; items: ProductItem[] }
  why: { eyebrow: string; title: string; subtitle: string; items: WhyItem[] }
  cta: { title: string; text: string; button_label: string; button_href: string; image_url: string | null }
  contact: {
    eyebrow: string
    title: string
    subtitle: string
    address: string
    phones: string[]
    email: string
    hours: string
    whatsapp: string
    telegram: string
    facebook: string
    instagram: string
    linkedin: string
    map_url: string
    map_embed_url: string
  }
  footer: { text: string }
  show_staff_login: boolean
}

export const DEFAULT_CONTENT: SiteContent = {
  name: 'Sunshine',
  logo_url: null,
  seo: {
    title: 'Sunshine | Sanitation & Industrial Chemical Manufacturer',
    description:
      'Sunshine manufactures dependable sanitation, hygiene and industrial chemical products for homes, businesses and industry.',
  },
  hero: {
    eyebrow: 'Sanitation & Industrial Chemical Manufacturer',
    title: 'Quality chemicals for a cleaner, safer world',
    subtitle:
      'We manufacture dependable sanitation, hygiene and industrial chemical products for homes, businesses and industry, made with care for people and the environment.',
    image_url: null,
    primary_label: 'Our products',
    primary_href: '#products',
    secondary_label: 'Contact us',
    secondary_href: '#contact',
    darkness: 70,
  },
  stats: [],
  about: {
    eyebrow: 'About us',
    title: 'A manufacturer you can rely on',
    text:
      'Sunshine is a manufacturer of sanitation and industrial chemical products. We combine careful formulation, consistent quality and dependable supply to help our customers keep their spaces clean, safe and productive.\n\nEvery product is made with attention to quality, safety and the environment.',
    points: ['Consistent product quality', 'Reliable supply for businesses of every size', 'Responsible, safety-conscious production'],
    image_url: null,
  },
  products: {
    eyebrow: 'What we make',
    title: 'Our products',
    subtitle: 'A range of sanitation and industrial chemical solutions for every need.',
    items: [
      {
        title: 'Sanitation & hygiene',
        text: 'Disinfectants, sanitisers and everyday hygiene products for homes, offices, hotels and public places.',
        icon: 'spray',
        image_url: null,
      },
      {
        title: 'Industrial cleaning chemicals',
        text: 'Strong degreasers, detergents and cleaners for factories, workshops and large facilities.',
        icon: 'factory',
        image_url: null,
      },
      {
        title: 'Water & process chemicals',
        text: 'Chemicals that support clean water and efficient industrial processes.',
        icon: 'droplets',
        image_url: null,
      },
      {
        title: 'Bulk & custom supply',
        text: 'Bulk orders and tailored formulations, packed to suit your business.',
        icon: 'flask',
        image_url: null,
      },
    ],
  },
  why: {
    eyebrow: 'Why Sunshine',
    title: 'Why customers choose us',
    subtitle: 'Quality, safety and service in everything we do.',
    items: [
      { title: 'Consistent quality', text: 'Careful formulation and steady standards in every batch we make.', icon: 'award' },
      { title: 'Safe & responsible', text: 'We take safety and the environment seriously in how we make and pack our products.', icon: 'leaf' },
      { title: 'Reliable supply', text: 'Dependable availability and delivery for retailers and businesses.', icon: 'truck' },
      { title: 'Friendly support', text: 'Our team is ready to help you choose the right product for your needs.', icon: 'users' },
    ],
  },
  cta: {
    title: 'Need a quote or a bulk order?',
    text: 'Tell us what you need and our team will get back to you.',
    button_label: 'Contact us',
    button_href: '#contact',
    image_url: null,
  },
  contact: {
    eyebrow: 'Contact',
    title: 'Get in touch',
    subtitle: 'We would love to hear from you.',
    address: '',
    phones: [],
    email: '',
    hours: '',
    whatsapp: '',
    telegram: '',
    facebook: '',
    instagram: '',
    linkedin: '',
    map_url: '',
    map_embed_url: '',
  },
  footer: { text: 'Quality sanitation and industrial chemical products.' },
  show_staff_login: true,
}

/* ------------------------------------------------------------------ cleaning */

const MAX = { short: 80, line: 160, para: 1200, url: 600 }

function str(v: unknown, fallback: string, max: number): string {
  return typeof v === 'string' ? v.replace(/\u0000/g, '').trim().slice(0, max) : fallback
}
/** Text the manager may leave empty on purpose. */
function optStr(v: unknown, max: number): string {
  return typeof v === 'string' ? v.replace(/\u0000/g, '').trim().slice(0, max) : ''
}
function arr<T>(v: unknown, max: number, each: (x: unknown) => T | null): T[] {
  if (!Array.isArray(v)) return []
  const out: T[] = []
  for (const x of v.slice(0, max)) {
    const r = each(x)
    if (r) out.push(r)
  }
  return out
}
function icon(v: unknown, fallback: IconKey): IconKey {
  return typeof v === 'string' && (ICON_KEYS as readonly string[]).includes(v) ? (v as IconKey) : fallback
}
function obj(v: unknown): Record<string, unknown> {
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, unknown>) : {}
}

/** Only links that are safe to put in an <a href>. Anything else becomes ''. */
export function safeHref(v: unknown): string {
  if (typeof v !== 'string') return ''
  const s = v.trim().slice(0, MAX.url)
  if (!s) return ''
  if (s.startsWith('#') && /^#[A-Za-z0-9_-]*$/.test(s)) return s
  if (s.startsWith('/') && !s.startsWith('//')) return s
  if (/^(https?:\/\/|mailto:|tel:)/i.test(s) && !/[\s<>"]/.test(s)) return s
  return ''
}
function webUrl(v: unknown): string {
  const s = safeHref(v)
  return /^https?:\/\//i.test(s) ? s : ''
}
/** Google Maps "embed" links only (so nothing else can be framed on the page). */
export function safeMapEmbed(v: unknown): string {
  const s = webUrl(v)
  return /^https:\/\/(www\.)?google\.com\/maps\/embed\?/i.test(s) ? s : ''
}
/** The manager may paste a whole <iframe ...> code from Google Maps: take the link out of it. */
export function extractMapEmbed(v: string): string {
  const m = v.match(/src=["']([^"']+)["']/i)
  return safeMapEmbed(m ? m[1].replace(/&amp;/g, '&') : v)
}

/** Pictures: either nothing (= default) or an https link (our own uploads / defaults). */
function imageUrl(v: unknown): string | null {
  if (typeof v !== 'string') return null
  const s = v.trim()
  return /^https:\/\/[^\s<>"']+$/i.test(s) && s.length <= 700 ? s : null
}

export function normalizeContent(raw: unknown): SiteContent {
  const d = DEFAULT_CONTENT
  const r = obj(raw)
  const hero = obj(r.hero)
  const about = obj(r.about)
  const products = obj(r.products)
  const why = obj(r.why)
  const cta = obj(r.cta)
  const contact = obj(r.contact)
  const seo = obj(r.seo)
  const footer = obj(r.footer)

  const darkness = Number(hero.darkness)

  return {
    name: str(r.name, d.name, MAX.short) || d.name,
    logo_url: imageUrl(r.logo_url),
    seo: {
      title: str(seo.title, d.seo.title, MAX.line) || d.seo.title,
      description: str(seo.description, d.seo.description, 300) || d.seo.description,
    },
    hero: {
      eyebrow: 'eyebrow' in hero ? optStr(hero.eyebrow, MAX.line) : d.hero.eyebrow,
      title: str(hero.title, d.hero.title, MAX.line) || d.hero.title,
      subtitle: 'subtitle' in hero ? optStr(hero.subtitle, 400) : d.hero.subtitle,
      image_url: imageUrl(hero.image_url),
      primary_label: 'primary_label' in hero ? optStr(hero.primary_label, 40) : d.hero.primary_label,
      primary_href: 'primary_href' in hero ? safeHref(hero.primary_href) : d.hero.primary_href,
      secondary_label: 'secondary_label' in hero ? optStr(hero.secondary_label, 40) : d.hero.secondary_label,
      secondary_href: 'secondary_href' in hero ? safeHref(hero.secondary_href) : d.hero.secondary_href,
      darkness: Number.isFinite(darkness) ? Math.min(90, Math.max(30, Math.round(darkness))) : d.hero.darkness,
    },
    stats: 'stats' in r
      ? arr(r.stats, 4, (x) => {
          const o = obj(x)
          const value = optStr(o.value, 20)
          const label = optStr(o.label, 50)
          return value || label ? { value, label } : null
        })
      : d.stats,
    about: {
      eyebrow: 'eyebrow' in about ? optStr(about.eyebrow, MAX.short) : d.about.eyebrow,
      title: str(about.title, d.about.title, MAX.line) || d.about.title,
      text: 'text' in about ? optStr(about.text, 2000) : d.about.text,
      points: 'points' in about ? arr(about.points, 6, (x) => optStr(x, MAX.line) || null) : d.about.points,
      image_url: imageUrl(about.image_url),
    },
    products: {
      eyebrow: 'eyebrow' in products ? optStr(products.eyebrow, MAX.short) : d.products.eyebrow,
      title: str(products.title, d.products.title, MAX.line) || d.products.title,
      subtitle: 'subtitle' in products ? optStr(products.subtitle, 300) : d.products.subtitle,
      items: 'items' in products
        ? arr(products.items, 8, (x) => {
            const o = obj(x)
            const title = optStr(o.title, MAX.line)
            if (!title) return null
            return { title, text: optStr(o.text, 400), icon: icon(o.icon, 'package'), image_url: imageUrl(o.image_url) }
          })
        : d.products.items,
    },
    why: {
      eyebrow: 'eyebrow' in why ? optStr(why.eyebrow, MAX.short) : d.why.eyebrow,
      title: str(why.title, d.why.title, MAX.line) || d.why.title,
      subtitle: 'subtitle' in why ? optStr(why.subtitle, 300) : d.why.subtitle,
      items: 'items' in why
        ? arr(why.items, 6, (x) => {
            const o = obj(x)
            const title = optStr(o.title, MAX.line)
            if (!title) return null
            return { title, text: optStr(o.text, 300), icon: icon(o.icon, 'award') }
          })
        : d.why.items,
    },
    cta: {
      title: str(cta.title, d.cta.title, MAX.line) || d.cta.title,
      text: 'text' in cta ? optStr(cta.text, 300) : d.cta.text,
      button_label: 'button_label' in cta ? optStr(cta.button_label, 40) : d.cta.button_label,
      button_href: 'button_href' in cta ? safeHref(cta.button_href) : d.cta.button_href,
      image_url: imageUrl(cta.image_url),
    },
    contact: {
      eyebrow: 'eyebrow' in contact ? optStr(contact.eyebrow, MAX.short) : d.contact.eyebrow,
      title: str(contact.title, d.contact.title, MAX.line) || d.contact.title,
      subtitle: 'subtitle' in contact ? optStr(contact.subtitle, 300) : d.contact.subtitle,
      address: optStr(contact.address, 300),
      phones: arr(contact.phones, 4, (x) => optStr(x, 30) || null),
      email: /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(optStr(contact.email, 120)) ? optStr(contact.email, 120) : '',
      hours: optStr(contact.hours, 200),
      whatsapp: optStr(contact.whatsapp, 30),
      telegram: optStr(contact.telegram, 60),
      facebook: webUrl(contact.facebook),
      instagram: webUrl(contact.instagram),
      linkedin: webUrl(contact.linkedin),
      map_url: webUrl(contact.map_url),
      map_embed_url: safeMapEmbed(contact.map_embed_url),
    },
    footer: { text: 'text' in footer ? optStr(footer.text, 200) : d.footer.text },
    show_staff_login: typeof r.show_staff_login === 'boolean' ? r.show_staff_login : d.show_staff_login,
  }
}

/* ----------------------------------------------------------------- link makers */

export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`
export const whatsappHref = (n: string) => {
  const digits = n.replace(/[^\d]/g, '')
  return digits.length >= 7 ? `https://wa.me/${digits}` : ''
}
export const telegramHref = (h: string) => {
  const handle = h.replace(/^https?:\/\/(t\.me|telegram\.me)\//i, '').replace(/^@/, '').trim()
  return /^[A-Za-z0-9_]{3,40}$/.test(handle) ? `https://t.me/${handle}` : ''
}

/** Every picture URL currently used by a content object (to tidy up replaced uploads). */
export function imageUrlsOf(c: SiteContent): string[] {
  return [
    c.logo_url,
    c.hero.image_url,
    c.about.image_url,
    c.cta.image_url,
    ...c.products.items.map((p) => p.image_url),
  ].filter((x): x is string => !!x)
}
