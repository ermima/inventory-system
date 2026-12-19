// src/app/site/EnquiryForm.tsx
'use client'

import { useActionState, useEffect, useId, useRef, useState } from 'react'
import { CircleAlert, CircleCheck, Loader2, Send } from 'lucide-react'
import { submitEnquiryAction } from './enquiryActions'
import {
  EMPTY_ENQUIRY,
  ENQUIRY_KINDS,
  ENQUIRY_LABELS,
  type EnquiryKind,
  type EnquiryState,
  type EnquiryValues,
} from './enquiryTypes'

const IDLE: EnquiryState = { ok: false, message: '' }

const fieldClass =
  'block w-full rounded-md border border-slate-300 bg-white px-3.5 py-3 text-base text-sun-ink placeholder:text-slate-400 focus:border-sun-blue focus:outline-2 focus:outline-offset-0 focus:outline-sun-blue/40 aria-[invalid=true]:border-red-500'

export default function EnquiryForm({
  anchorId,
  kinds = ENQUIRY_KINDS,
  initialKind = 'quote',
  product,
  productOptions = [],
  listenToHash = false,
  fallbackPhone,
  fallbackEmail,
}: {
  /** The id of the section that holds this form (used to scroll to it from "#quote-bulk" style links). */
  anchorId: string
  kinds?: readonly EnquiryKind[]
  initialKind?: EnquiryKind
  product?: { slug: string; name: string }
  productOptions?: string[]
  listenToHash?: boolean
  fallbackPhone?: string
  fallbackEmail?: string
}) {
  const uid = useId()
  // When the form appeared: the server rejects answers that come back faster than a person could type.
  const openedAt = useRef(0)
  const [state, action, pending] = useActionState(async (prev: EnquiryState, fd: FormData) => {
    fd.set('t', String(openedAt.current))
    return submitEnquiryAction(prev, fd)
  }, IDLE)
  const [v, setV] = useState<EnquiryValues>({ ...EMPTY_ENQUIRY, kind: initialKind, product: product?.name ?? '' })
  const [dismissed, setDismissed] = useState<EnquiryState | null>(null)

  useEffect(() => {
    openedAt.current = Date.now()
  }, [])

  // Links such as "#quote-bulk" or "#quote-distributor" open this form with that enquiry type selected.
  useEffect(() => {
    if (!listenToHash) return
    const apply = () => {
      const m = window.location.hash.match(/^#quote-(quote|bulk|distributor|general)$/)
      if (!m) return
      const kind = m[1] as EnquiryKind
      if (!kinds.includes(kind)) return
      setV((p) => ({ ...p, kind }))
      document.getElementById(anchorId)?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' })
    }
    apply()
    window.addEventListener('hashchange', apply)
    return () => window.removeEventListener('hashchange', apply)
  }, [listenToHash, anchorId, kinds])

  const set = <K extends keyof EnquiryValues>(k: K, value: EnquiryValues[K]) => setV((p) => ({ ...p, [k]: value }))
  const err = (k: keyof EnquiryValues) => (!state.ok ? state.errors?.[k] : undefined)
  const isDistributor = v.kind === 'distributor'
  const showThanks = state.ok && state !== dismissed

  if (showThanks) {
    return (
      <div role="status" className="rounded-md border border-green-200 bg-green-50 p-6 sm:p-8">
        <CircleCheck className="h-9 w-9 text-sun-green" aria-hidden />
        <h3 className="mt-4 font-display text-2xl font-semibold text-sun-navy">Enquiry sent</h3>
        <p className="mt-2 text-slate-700">{state.message}</p>
        {state.ref && (
          <p className="mt-4 text-sm text-slate-600">
            Your reference: <b className="font-semibold text-sun-navy">{state.ref}</b>
          </p>
        )}
        <button
          type="button"
          onClick={() => {
            setV((p) => ({ ...EMPTY_ENQUIRY, kind: p.kind, product: product?.name ?? '' }))
            openedAt.current = Date.now()
            setDismissed(state)
          }}
          className="mt-6 rounded-md border border-sun-navy/30 px-5 py-2.5 text-sm font-semibold text-sun-navy hover:bg-white focus-visible:outline-2 focus-visible:outline-sun-blue"
        >
          Send another enquiry
        </button>
      </div>
    )
  }

  const id = (n: string) => `${uid}-${n}`
  const errId = (k: keyof EnquiryValues) => (err(k) ? id(`${k}-err`) : undefined)

  return (
    <form action={action} noValidate={false} className="space-y-5">
      <input type="hidden" name="product_slug" value={product?.slug ?? ''} />
      {/* Trap for simple bots: invisible to people, never filled in by them. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Leave this empty
          <input type="text" name="company_website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <fieldset>
        <legend className="mb-2 text-sm font-semibold text-sun-navy">What can we help you with?</legend>
        <div className={`grid gap-2 ${kinds.length > 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-2'}`}>
          {kinds.map((k) => (
            <label
              key={k}
              className="relative flex cursor-pointer flex-col rounded-md border border-slate-300 bg-white px-4 py-3 transition-colors hover:border-sun-navy has-[:checked]:border-sun-navy has-[:checked]:bg-sun-sky has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-sun-blue"
            >
              <input type="radio" name="kind" value={k} checked={v.kind === k} onChange={() => set('kind', k)} className="sr-only" />
              <span className="text-sm font-semibold text-sun-navy">{ENQUIRY_LABELS[k].label}</span>
              <span className="text-xs text-slate-500">{ENQUIRY_LABELS[k].hint}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor={id('name')} className="mb-1.5 block text-sm font-semibold text-sun-navy">
            Your name <span aria-hidden className="text-red-600">*</span>
          </label>
          <input
            id={id('name')}
            name="name"
            required
            minLength={2}
            maxLength={100}
            autoComplete="name"
            value={v.name}
            onChange={(e) => set('name', e.target.value)}
            aria-invalid={!!err('name')}
            aria-describedby={errId('name')}
            className={fieldClass}
          />
          {err('name') && (
            <p id={id('name-err')} className="mt-1 text-sm text-red-600">
              {err('name')}
            </p>
          )}
        </div>
        <div>
          <label htmlFor={id('company')} className="mb-1.5 block text-sm font-semibold text-sun-navy">
            Company
          </label>
          <input id={id('company')} name="company" maxLength={120} autoComplete="organization" value={v.company} onChange={(e) => set('company', e.target.value)} className={fieldClass} />
        </div>
        <div>
          <label htmlFor={id('email')} className="mb-1.5 block text-sm font-semibold text-sun-navy">
            E-mail
          </label>
          <input
            id={id('email')}
            name="email"
            type="email"
            inputMode="email"
            maxLength={160}
            autoComplete="email"
            value={v.email}
            onChange={(e) => set('email', e.target.value)}
            aria-invalid={!!err('email')}
            aria-describedby={errId('email')}
            className={fieldClass}
          />
          {err('email') && (
            <p id={id('email-err')} className="mt-1 text-sm text-red-600">
              {err('email')}
            </p>
          )}
        </div>
        <div>
          <label htmlFor={id('phone')} className="mb-1.5 block text-sm font-semibold text-sun-navy">
            Phone
          </label>
          <input
            id={id('phone')}
            name="phone"
            type="tel"
            inputMode="tel"
            maxLength={30}
            autoComplete="tel"
            placeholder="+251 9XX XXX XXX"
            value={v.phone}
            onChange={(e) => set('phone', e.target.value)}
            aria-invalid={!!err('phone')}
            aria-describedby={errId('phone')}
            className={fieldClass}
          />
          {err('phone') && (
            <p id={id('phone-err')} className="mt-1 text-sm text-red-600">
              {err('phone')}
            </p>
          )}
        </div>
      </div>
      <p className="-mt-2 text-xs text-slate-500">Give an e-mail address or a phone number (or both) so we can reply.</p>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor={id('product')} className="mb-1.5 block text-sm font-semibold text-sun-navy">
            {isDistributor ? 'Products you are interested in' : 'Product(s) you need'}
          </label>
          <input
            id={id('product')}
            name="product"
            maxLength={200}
            list={productOptions.length ? id('products') : undefined}
            value={v.product}
            onChange={(e) => set('product', e.target.value)}
            className={fieldClass}
          />
          {productOptions.length > 0 && (
            <datalist id={id('products')}>
              {productOptions.map((n) => (
                <option key={n} value={n} />
              ))}
            </datalist>
          )}
        </div>
        <div>
          <label htmlFor={id('quantity')} className="mb-1.5 block text-sm font-semibold text-sun-navy">
            {isDistributor ? 'Area you would cover' : 'Quantity or pack size'}
          </label>
          <input
            id={id('quantity')}
            name="quantity"
            maxLength={120}
            placeholder={isDistributor ? 'City or region' : 'e.g. 200 kg, 20 containers'}
            value={v.quantity}
            onChange={(e) => set('quantity', e.target.value)}
            className={fieldClass}
          />
        </div>
      </div>

      <div>
        <label htmlFor={id('message')} className="mb-1.5 block text-sm font-semibold text-sun-navy">
          Message
        </label>
        <textarea
          id={id('message')}
          name="message"
          rows={5}
          maxLength={2000}
          value={v.message}
          onChange={(e) => set('message', e.target.value)}
          aria-invalid={!!err('message')}
          aria-describedby={errId('message')}
          placeholder="Tell us about your requirements."
          className={`${fieldClass} resize-y`}
        />
        {err('message') && (
          <p id={id('message-err')} className="mt-1 text-sm text-red-600">
            {err('message')}
          </p>
        )}
      </div>

      {!state.ok && state.message && (
        <div role="alert" className="flex gap-3 rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <CircleAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
          <div>
            <p>{state.message}</p>
            {!state.errors && (fallbackPhone || fallbackEmail) && (
              <p className="mt-1">
                {fallbackPhone && (
                  <>
                    Call <a className="font-semibold underline" href={`tel:${fallbackPhone.replace(/[^\d+]/g, '')}`}>{fallbackPhone}</a>
                  </>
                )}
                {fallbackPhone && fallbackEmail && ' or '}
                {fallbackEmail && (
                  <>
                    e-mail <a className="font-semibold underline" href={`mailto:${fallbackEmail}`}>{fallbackEmail}</a>
                  </>
                )}
                .
              </p>
            )}
          </div>
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="submit"
          disabled={pending}
          className="inline-flex items-center justify-center gap-2 rounded-md bg-sun-navy px-7 py-3.5 text-[15px] font-semibold text-white transition-colors hover:bg-sun-navy-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sun-blue disabled:opacity-60"
        >
          {pending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Send className="h-4 w-4" aria-hidden />}
          {pending ? 'Sending…' : 'Send enquiry'}
        </button>
        <p className="text-xs text-slate-500">We use your details only to reply to your enquiry.</p>
      </div>
    </form>
  )
}
