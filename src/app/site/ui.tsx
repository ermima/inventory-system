// src/app/site/ui.tsx
// Small building blocks shared by the public pages (no hooks: usable from server and client components).
import type { ReactNode } from 'react'

/** Buttons. The yellow one is the main call to action on dark backgrounds, the navy one on light backgrounds. */
const BTN = 'inline-flex items-center justify-center gap-2 rounded-md px-6 py-3.5 text-[15px] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2'
export const btnYellow = `${BTN} bg-sun-yellow text-sun-navy-dark hover:bg-[#ffc933] focus-visible:outline-white`
export const btnNavy = `${BTN} bg-sun-navy text-white hover:bg-sun-navy-dark focus-visible:outline-sun-blue`
export const btnOutlineLight = `${BTN} border border-white/60 text-white hover:bg-white hover:text-sun-navy focus-visible:outline-white`
export const btnOutlineNavy = `${BTN} border border-sun-navy/30 text-sun-navy hover:border-sun-navy hover:bg-sun-sky focus-visible:outline-sun-blue`

/** Container width used by every section. */
export const WRAP = 'mx-auto max-w-7xl px-4 sm:px-6 lg:px-8'

/** Responsive widths for a picture, when the link allows it (the default Pexels photos do). */
export function imgSrcSet(url: string, widths: number[]): string | undefined {
  if (!/^https:\/\/images\.pexels\.com\//.test(url) || !/[?&]w=\d+/.test(url)) return undefined
  return widths.map((w) => `${url.replace(/([?&]w=)\d+/, `$1${w}`)} ${w}w`).join(', ')
}

export function Eyebrow({ children, light }: { children: ReactNode; light?: boolean }) {
  return (
    <p className={`mb-4 flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.2em] ${light ? 'text-sun-yellow' : 'text-sun-blue'}`}>
      <span className={`h-px w-8 ${light ? 'bg-sun-yellow' : 'bg-sun-blue'}`} aria-hidden />
      {children}
    </p>
  )
}

export function SectionHead({
  eyebrow,
  title,
  subtitle,
  light,
  id,
  className = '',
}: {
  eyebrow?: string
  title: string
  subtitle?: string
  light?: boolean
  id?: string
  className?: string
}) {
  return (
    <div className={`max-w-2xl ${className}`}>
      {eyebrow && <Eyebrow light={light}>{eyebrow}</Eyebrow>}
      <h2 id={id} className={`font-display text-3xl font-semibold leading-tight tracking-tight sm:text-4xl ${light ? 'text-white' : 'text-sun-navy'}`}>
        {title}
      </h2>
      {subtitle && <p className={`mt-4 text-base leading-relaxed sm:text-lg ${light ? 'text-white/75' : 'text-slate-600'}`}>{subtitle}</p>}
    </div>
  )
}

/** Text with blank lines between paragraphs. */
export function Paragraphs({ text, className = '' }: { text: string; className?: string }) {
  return (
    <>
      {text
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean)
        .map((p, i) => (
          <p key={i} className={`whitespace-pre-line ${className}`}>
            {p}
          </p>
        ))}
    </>
  )
}
