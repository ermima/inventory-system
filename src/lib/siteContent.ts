// src/lib/siteContent.ts
// Everything the public website shows, and the rules for cleaning it.
// Safe for the browser (the admin form uses it too). No database access here.
//
// The website always works: whatever is missing or broken in the database is replaced
// by the defaults below, so a visitor never sees an empty or crashed page.
//
// Text written for the default site says only what is true of any manufacturer of
// sanitation and industrial chemicals. It contains no certifications, customer numbers,
// testimonials or achievements: those appear only when the manager types them in.

export const ICON_KEYS = [
  'spray', 'flask', 'droplets', 'factory', 'shield', 'leaf', 'truck', 'users', 'award', 'package', 'recycle', 'sparkles',
  'home', 'building', 'health', 'wrench', 'gauge', 'clipboard',
] as const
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
  home: 'Home',
  building: 'Building / hotel',
  health: 'Health care',
  wrench: 'Tools / workshop',
  gauge: 'Gauge',
  clipboard: 'Checklist',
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
export interface SpecRow {
  label: string
  value: string
}
export interface ProductItem {
  /** Address of the product page: /site/products/<slug> */
  slug: string
  name: string
  category: string
  /** One or two lines shown on the catalogue tile. */
  summary: string
  description: string
  applications: string[]
  packaging: string[]
  specs: SpecRow[]
  icon: IconKey
  image_url: string | null
  /** Hidden products are kept in Settings but not shown to visitors. */
  published: boolean
}
export interface IconItem {
  title: string
  text: string
  icon: IconKey
}
export interface CredentialItem {
  label: string
  text: string
}

export interface SiteContent {
  /** Content format. Older saved content (no version) is upgraded when it is read. */
  v: 2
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
  industries: { eyebrow: string; title: string; subtitle: string; items: IconItem[] }
  capabilities: { eyebrow: string; title: string; subtitle: string; items: IconItem[] }
  quality: { eyebrow: string; title: string; subtitle: string; items: IconItem[] }
  credentials: { eyebrow: string; title: string; subtitle: string; items: CredentialItem[] }
  why: { eyebrow: string; title: string; subtitle: string; items: IconItem[] }
  /** The quote / enquiry section. */
  cta: { eyebrow: string; title: string; text: string; image_url: string | null }
  enquiry: {
    /** Who receives an e-mail when a visitor sends an enquiry (falls back to the contact e-mail). */
    notify_email: string
  }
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

export const MAX_PRODUCTS = 40

const product = (slug: string, name: string, category: string, summary: string, icon: IconKey): ProductItem => ({
  slug,
  name,
  category,
  summary,
  description: '',
  applications: [],
  packaging: [],
  specs: [],
  icon,
  image_url: null,
  published: true,
})

export const DEFAULT_CONTENT: SiteContent = {
  v: 2,
  name: 'Sunshine',
  logo_url: null,
  seo: {
    title: 'Sunshine | Sanitation & Industrial Chemical Manufacturer',
    description:
      'Sunshine manufactures sanitation, hygiene and industrial chemical products. Browse the product range and request a quote.',
  },
  hero: {
    eyebrow: 'Sanitation & Industrial Chemical Manufacturer',
    title: 'Chemical solutions for sanitation and industry',
    subtitle:
      'Sunshine manufactures sanitation and industrial chemical products. Browse our range, then request a quote or talk to our team about what you need.',
    image_url: null,
    primary_label: 'Explore products',
    primary_href: '#products',
    secondary_label: 'Request a quote',
    secondary_href: '#quote',
    darkness: 70,
  },
  stats: [],
  about: {
    eyebrow: 'About Sunshine',
    title: 'A chemical manufacturer for sanitation and industry',
    text:
      'Sunshine manufactures sanitation and industrial chemical products for homes, businesses and industry.\n\nWhether you need a single product or a regular supply, tell us what you are looking for and our team will help you find the right product and pack size.',
    points: ['Sanitation and industrial chemical product range', 'Bulk and repeat-order enquiries welcome', 'Product information and advice on request'],
    image_url: null,
  },
  products: {
    eyebrow: 'Product catalogue',
    title: 'Our products',
    subtitle: 'Browse the range, open a product for details, and request a quote for the quantity you need.',
    items: [
      product('sanitation-and-hygiene', 'Sanitation & hygiene', 'Sanitation', 'Disinfectants, sanitisers and everyday hygiene products for homes, offices, hotels and public places.', 'spray'),
      product('industrial-cleaning-chemicals', 'Industrial cleaning chemicals', 'Industrial', 'Degreasers, detergents and cleaners for factories, workshops and large facilities.', 'factory'),
      product('water-and-process-chemicals', 'Water & process chemicals', 'Water & process', 'Chemicals that support clean water and industrial processes.', 'droplets'),
      product('bulk-and-custom-supply', 'Bulk & custom supply', 'Supply', 'Bulk orders and tailored requirements, packed to suit your business.', 'flask'),
    ],
  },
  industries: {
    eyebrow: 'Industries & applications',
    title: 'Where our products are used',
    subtitle: 'The settings our product range is designed for. Tell us about yours and we will suggest a suitable product.',
    items: [
      { title: 'Homes & retail', text: 'Everyday cleaning and hygiene.', icon: 'home' },
      { title: 'Hotels & hospitality', text: 'Rooms, kitchens, laundry and public areas.', icon: 'building' },
      { title: 'Health care & public facilities', text: 'Sanitation for clinics, schools and shared spaces.', icon: 'health' },
      { title: 'Factories & workshops', text: 'Degreasing and heavy-duty cleaning.', icon: 'wrench' },
      { title: 'Cosmetics & personal care', text: 'Surfactant and ingredient chemicals for formulators.', icon: 'flask' },
    ],
  },
  capabilities: {
    eyebrow: 'Manufacturing',
    title: 'From raw material to finished product',
    subtitle: 'How our products are made and supplied.',
    items: [
      { title: 'Formulation & blending', text: 'Our products are formulated and blended from raw materials at our plant.', icon: 'flask' },
      { title: 'Filling & packing', text: 'Products are filled, labelled and packed in containers sized for retail and bulk customers.', icon: 'package' },
      { title: 'Storage & dispatch', text: 'Finished goods are stored and dispatched to customers against confirmed orders.', icon: 'truck' },
    ],
  },
  quality: {
    eyebrow: 'Safety & responsible use',
    title: 'Use chemicals safely',
    subtitle: 'General guidance for handling cleaning and industrial chemicals. Always follow the label of the product you use.',
    items: [
      { title: 'Read the label', text: 'Follow the directions and precautions printed on the product label.', icon: 'clipboard' },
      { title: 'Store safely', text: 'Keep products in their original closed containers, away from children, food and heat.', icon: 'shield' },
      { title: 'Protect yourself', text: 'Wear suitable gloves and eye protection when handling concentrated chemicals.', icon: 'health' },
      { title: 'Ask us first', text: 'For handling, dilution or application advice on a specific product, contact our team before you order.', icon: 'users' },
    ],
  },
  credentials: { eyebrow: 'Trust & compliance', title: 'Licences, certificates and partners', subtitle: '', items: [] },
  why: {
    eyebrow: 'Why Sunshine',
    title: 'Why customers choose us',
    subtitle: '',
    items: [
      { title: 'Direct from the manufacturer', text: 'You deal directly with the company that makes the product.', icon: 'factory' },
      { title: 'From a few containers to bulk', text: 'Order a small quantity or arrange a regular bulk supply.', icon: 'package' },
      { title: 'Practical advice', text: 'Tell us your application and we will help you choose a suitable product.', icon: 'users' },
    ],
  },
  cta: {
    eyebrow: 'Request a quote',
    title: 'Tell us what you need',
    text: 'Send your requirements and our team will get back to you with a quotation, product advice or distribution details.',
    image_url: null,
  },
  enquiry: { notify_email: '' },
  contact: {
    eyebrow: 'Contact',
    title: 'Contact our team',
    subtitle: 'Call, message or visit us. We will be glad to help.',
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
  footer: { text: 'Sanitation and industrial chemical products.' },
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
function arr<T>(v: unknown, max: number, each: (x: unknown, i: number) => T | null): T[] {
  if (!Array.isArray(v)) return []
  const out: T[] = []
  for (const x of v.slice(0, max)) {
    const r = each(x, out.length)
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

/** "SLS K12 powder" -> "sls-k12-powder". Empty if the name has no latin letters or digits. */
export function slugify(name: string): string {
  return name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/g, '')
}
const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,59}$/

/* ------------------------------------------------- upgrade of older saved content */

/** The defaults of the first website version. Saved text that still equals one of these counts as "never changed". */
const LEGACY_V1 = {
  name: 'Sunshine',
  seo: {
    title: 'Sunshine | Sanitation & Industrial Chemical Manufacturer',
    description: 'Sunshine manufactures dependable sanitation, hygiene and industrial chemical products for homes, businesses and industry.',
  },
  hero: {
    eyebrow: 'Sanitation & Industrial Chemical Manufacturer',
    title: 'Quality chemicals for a cleaner, safer world',
    subtitle:
      'We manufacture dependable sanitation, hygiene and industrial chemical products for homes, businesses and industry, made with care for people and the environment.',
    primary_label: 'Our products',
    primary_href: '#products',
    secondary_label: 'Contact us',
    secondary_href: '#contact',
  },
  about: {
    eyebrow: 'About us',
    title: 'A manufacturer you can rely on',
    text:
      'Sunshine is a manufacturer of sanitation and industrial chemical products. We combine careful formulation, consistent quality and dependable supply to help our customers keep their spaces clean, safe and productive.\n\nEvery product is made with attention to quality, safety and the environment.',
    points: ['Consistent product quality', 'Reliable supply for businesses of every size', 'Responsible, safety-conscious production'],
  },
  products: {
    eyebrow: 'What we make',
    title: 'Our products',
    subtitle: 'A range of sanitation and industrial chemical solutions for every need.',
    items: [
      { title: 'Sanitation & hygiene', text: 'Disinfectants, sanitisers and everyday hygiene products for homes, offices, hotels and public places.', icon: 'spray', image_url: null },
      { title: 'Industrial cleaning chemicals', text: 'Strong degreasers, detergents and cleaners for factories, workshops and large facilities.', icon: 'factory', image_url: null },
      { title: 'Water & process chemicals', text: 'Chemicals that support clean water and efficient industrial processes.', icon: 'droplets', image_url: null },
      { title: 'Bulk & custom supply', text: 'Bulk orders and tailored formulations, packed to suit your business.', icon: 'flask', image_url: null },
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
  },
  contact: { eyebrow: 'Contact', title: 'Get in touch', subtitle: 'We would love to hear from you.' },
  footer: { text: 'Quality sanitation and industrial chemical products.' },
}

/** Same data, whatever the order of the keys (the database re-orders the keys of saved content). */
function sameData(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((x, i) => sameData(x, b[i]))
  }
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const ka = Object.keys(a)
    const kb = Object.keys(b)
    return ka.length === kb.length && ka.every((k) => k in b && sameData((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]))
  }
  return false
}

/** Removes every value that still equals the old built-in default, so the new default shows instead. */
function stripLegacy(raw: unknown, legacy: unknown): unknown {
  if (Array.isArray(raw)) return sameData(raw, legacy) ? undefined : raw
  if (raw && typeof raw === 'object') {
    if (!legacy || typeof legacy !== 'object' || Array.isArray(legacy)) return raw
    const out: Record<string, unknown> = {}
    for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
      const s = stripLegacy(v, (legacy as Record<string, unknown>)[k])
      if (s !== undefined) out[k] = s
    }
    return out
  }
  return raw === legacy ? undefined : raw
}

export function normalizeContent(rawInput: unknown): SiteContent {
  const d = DEFAULT_CONTENT
  const input = obj(rawInput)
  // Content saved by the first website version has no "v": whatever the manager never changed
  // is replaced by the new defaults; everything they did change is kept.
  const r = input.v === 2 ? input : obj(stripLegacy(input, LEGACY_V1))

  const hero = obj(r.hero)
  const about = obj(r.about)
  const products = obj(r.products)
  const industries = obj(r.industries)
  const capabilities = obj(r.capabilities)
  const quality = obj(r.quality)
  const credentials = obj(r.credentials)
  const why = obj(r.why)
  const cta = obj(r.cta)
  const enquiry = obj(r.enquiry)
  const contact = obj(r.contact)
  const seo = obj(r.seo)
  const footer = obj(r.footer)

  const darkness = Number(hero.darkness)

  const headings = (o: Record<string, unknown>, def: { eyebrow: string; title: string; subtitle: string }) => ({
    eyebrow: 'eyebrow' in o ? optStr(o.eyebrow, MAX.short) : def.eyebrow,
    title: str(o.title, def.title, MAX.line) || def.title,
    subtitle: 'subtitle' in o ? optStr(o.subtitle, 300) : def.subtitle,
  })
  const iconItems = (o: Record<string, unknown>, def: IconItem[], max: number, fb: IconKey): IconItem[] =>
    'items' in o
      ? arr(o.items, max, (x) => {
          const it = obj(x)
          const title = optStr(it.title, MAX.line)
          if (!title) return null
          return { title, text: optStr(it.text, 300), icon: icon(it.icon, fb) }
        })
      : def

  // Products. The first website version stored {title, text}; those are read as {name, summary}.
  const usedSlugs = new Set<string>()
  const cleanProducts: ProductItem[] =
    'items' in products
      ? arr(products.items, MAX_PRODUCTS, (x, i) => {
          const o = obj(x)
          const name = optStr(o.name ?? o.title, MAX.line)
          if (!name) return null
          let slug = typeof o.slug === 'string' && SLUG_RE.test(o.slug) ? o.slug : slugify(name) || `product-${i + 1}`
          const base = slug
          for (let n = 2; usedSlugs.has(slug); n++) slug = `${base.slice(0, 56)}-${n}`
          usedSlugs.add(slug)
          return {
            slug,
            name,
            category: optStr(o.category, 40),
            summary: optStr(o.summary ?? o.text, 300),
            description: optStr(o.description, 2000),
            applications: arr(o.applications, 10, (a) => optStr(a, 140) || null),
            packaging: arr(o.packaging, 10, (a) => optStr(a, 80) || null),
            specs: arr(o.specs, 14, (s) => {
              const sp = obj(s)
              const label = optStr(sp.label, 50)
              const value = optStr(sp.value, 140)
              return label && value ? { label, value } : null
            }),
            icon: icon(o.icon, 'package'),
            image_url: imageUrl(o.image_url),
            published: typeof o.published === 'boolean' ? o.published : true,
          }
        })
      : d.products.items

  return {
    v: 2,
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
    products: { ...headings(products, d.products), items: cleanProducts },
    industries: { ...headings(industries, d.industries), items: iconItems(industries, d.industries.items, 8, 'building') },
    capabilities: { ...headings(capabilities, d.capabilities), items: iconItems(capabilities, d.capabilities.items, 6, 'factory') },
    quality: { ...headings(quality, d.quality), items: iconItems(quality, d.quality.items, 6, 'shield') },
    credentials: {
      ...headings(credentials, d.credentials),
      items: 'items' in credentials
        ? arr(credentials.items, 8, (x) => {
            const it = obj(x)
            const label = optStr(it.label, 80)
            if (!label) return null
            return { label, text: optStr(it.text, 200) }
          })
        : d.credentials.items,
    },
    why: { ...headings(why, d.why), items: iconItems(why, d.why.items, 6, 'award') },
    cta: {
      eyebrow: 'eyebrow' in cta ? optStr(cta.eyebrow, MAX.short) : d.cta.eyebrow,
      title: str(cta.title, d.cta.title, MAX.line) || d.cta.title,
      text: 'text' in cta ? optStr(cta.text, 300) : d.cta.text,
      image_url: imageUrl(cta.image_url),
    },
    enquiry: {
      notify_email: /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(optStr(enquiry.notify_email, 120)) ? optStr(enquiry.notify_email, 120) : '',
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

/** Products visitors can see. */
export const publishedProducts = (c: SiteContent) => c.products.items.filter((p) => p.published)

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
