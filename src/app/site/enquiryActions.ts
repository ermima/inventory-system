// src/app/site/enquiryActions.ts
'use server'

import { createHash } from 'node:crypto'
import { headers } from 'next/headers'
import { after } from 'next/server'
import { createAdminClient } from '@/utils/supabase/admin'
import { getSiteContent } from '@/lib/siteData'
import { getAppSettings } from '@/lib/settings'
import { EMAIL_RE, friendlyMailError, mailerConfigProblem, parseRecipients, sendMail } from '@/lib/mailer'
import { ENQUIRY_KINDS, ENQUIRY_LABELS, type EnquiryKind, type EnquiryState, type EnquiryValues } from './enquiryTypes'

// Anybody on the internet can call this, so it is strict: every field is checked and limited,
// a hidden trap field catches simple bots, and the number of enquiries per hour is capped.
const PER_IP_PER_HOUR = 5
const ALL_PER_HOUR = 60
const MIN_FILL_MS = 2500

const text = (v: FormDataEntryValue | null, max: number) =>
  typeof v === 'string' ? v.replace(/\u0000/g, '').replace(/\r\n/g, '\n').trim().slice(0, max) : ''
const oneLine = (s: string) => s.replace(/[\r\n\t]+/g, ' ').trim()
const PHONE_RE = /^[+()\d][\d\s().+-]{5,29}$/

const fail = (message: string, errors?: EnquiryState['errors']): EnquiryState => ({ ok: false, message, errors })

export async function submitEnquiryAction(_prev: EnquiryState, formData: FormData): Promise<EnquiryState> {
  // 1. A real person never fills the hidden trap field.
  if (text(formData.get('company_website'), 200)) return { ok: true, message: 'Thank you. We have received your enquiry.' }

  // 2. A form that is filled in and sent within a couple of seconds is a program, not a person.
  const t = Number(text(formData.get('t'), 20))
  if (Number.isFinite(t) && t > 0 && Date.now() - t < MIN_FILL_MS) {
    return fail('That was very quick. Please check your details and press Send again.')
  }

  const kindRaw = text(formData.get('kind'), 20)
  const kind: EnquiryKind = (ENQUIRY_KINDS as readonly string[]).includes(kindRaw) ? (kindRaw as EnquiryKind) : 'quote'
  const v: EnquiryValues = {
    kind,
    name: oneLine(text(formData.get('name'), 100)),
    company: oneLine(text(formData.get('company'), 120)),
    email: oneLine(text(formData.get('email'), 160)).toLowerCase(),
    phone: oneLine(text(formData.get('phone'), 30)),
    product: oneLine(text(formData.get('product'), 200)),
    quantity: oneLine(text(formData.get('quantity'), 120)),
    message: text(formData.get('message'), 2000),
  }
  const productSlug = /^[a-z0-9-]{1,60}$/.test(text(formData.get('product_slug'), 60)) ? text(formData.get('product_slug'), 60) : ''

  const errors: NonNullable<EnquiryState['errors']> = {}
  if (v.name.length < 2) errors.name = 'Please enter your name.'
  if (!v.email && !v.phone) errors.email = 'Enter an e-mail address or a phone number so we can reply.'
  if (v.email && !EMAIL_RE.test(v.email)) errors.email = 'This e-mail address does not look right.'
  if (v.phone && !PHONE_RE.test(v.phone)) errors.phone = 'This phone number does not look right.'
  if (kind === 'quote' || kind === 'bulk') {
    if (!v.product && v.message.length < 5) errors.message = 'Tell us which product you need, or write a short message.'
  } else if (v.message.length < 10) {
    errors.message = 'Please write a short message (at least a sentence).'
  }
  if ((v.message.match(/https?:\/\//gi) ?? []).length > 2) errors.message = 'Please remove the links from your message.'
  if (Object.keys(errors).length) return fail('Please check the fields marked below.', errors)

  const h = await headers()
  const ip = (h.get('x-forwarded-for') ?? '').split(',')[0].trim() || h.get('x-real-ip') || 'unknown'
  const ipHash = createHash('sha256').update(`${ip}|${(process.env.SUPABASE_SERVICE_ROLE_KEY ?? 'sunshine').slice(-16)}`).digest('hex').slice(0, 32)
  const userAgent = (h.get('user-agent') ?? '').slice(0, 200)

  const admin = createAdminClient()
  const since = new Date(Date.now() - 3_600_000).toISOString()
  const [mine, all] = await Promise.all([
    admin.from('site_enquiries').select('id', { count: 'exact', head: true }).eq('ip_hash', ipHash).gte('created_at', since).abortSignal(AbortSignal.timeout(6000)),
    admin.from('site_enquiries').select('id', { count: 'exact', head: true }).gte('created_at', since).abortSignal(AbortSignal.timeout(6000)),
  ])
  if (mine.error || all.error) {
    console.error('Enquiry: could not check limits:', (mine.error ?? all.error)?.message)
    return fail('Sorry, we could not send your enquiry just now. Please call or e-mail us instead.')
  }
  if ((mine.count ?? 0) >= PER_IP_PER_HOUR || (all.count ?? 0) >= ALL_PER_HOUR) {
    return fail('We have received several enquiries from your connection already. Please call us, or try again in an hour.')
  }

  const { data, error } = await admin
    .from('site_enquiries')
    .insert({
      kind,
      name: v.name,
      company: v.company || null,
      email: v.email || null,
      phone: v.phone || null,
      product: v.product || null,
      product_slug: productSlug || null,
      quantity: v.quantity || null,
      message: v.message || '(no message)',
      ip_hash: ipHash,
      user_agent: userAgent || null,
    })
    .select('id')
    .abortSignal(AbortSignal.timeout(8000))
    .single()
  if (error || !data) {
    console.error('Enquiry: could not save:', error?.message)
    return fail('Sorry, we could not send your enquiry just now. Please call or e-mail us instead.')
  }

  const id = String(data.id)
  const ref = `SE-${id.replace(/-/g, '').slice(0, 6).toUpperCase()}`
  const host = h.get('x-forwarded-host') ?? h.get('host')
  const proto = h.get('x-forwarded-proto') ?? 'https'

  // The visitor does not wait for the e-mail. If it fails the enquiry is still safe in Settings -> Enquiries.
  after(async () => {
    try {
      const [site, settings] = await Promise.all([getSiteContent(), getAppSettings()])
      const to =
        [site.enquiry.notify_email, site.contact.email, settings.backup_recipients]
          .map((x) => parseRecipients(x ?? '').list)
          .find((l) => l.length > 0) ?? []
      if (to.length === 0) return

      const { data: password } = await admin.rpc('get_smtp_password')
      const problem = mailerConfigProblem(settings, (password as string | null) ?? null)
      if (problem) {
        await admin.from('site_enquiries').update({ notify_error: 'E-mail alerts are not set up (Settings > Backup).' }).eq('id', id)
        return
      }

      const opt = (label: string, value: string) => (value ? [`${label}: ${value}`] : [])
      const lines = [
        `New website enquiry: ${ENQUIRY_LABELS[kind].label}`,
        `Reference: ${ref}`,
        '',
        `Name: ${v.name}`,
        ...opt('Company', v.company),
        ...opt('E-mail', v.email),
        ...opt('Phone', v.phone),
        ...opt('Product', v.product),
        ...opt('Quantity', v.quantity),
        '',
        v.message || '(no message)',
        ...(host ? ['', `Open it in the admin: ${proto}://${host}/settings?tab=enquiries`] : []),
      ]

      await sendMail(settings, password as string, {
        to,
        subject: oneLine(`[${site.name}] ${ENQUIRY_LABELS[kind].label} from ${v.name}`).slice(0, 150),
        text: lines.join('\n'),
        replyTo: v.email || undefined,
      })
      await admin.from('site_enquiries').update({ notified_at: new Date().toISOString(), notify_error: null }).eq('id', id)
    } catch (e) {
      const msg = friendlyMailError(e).slice(0, 300)
      console.error('Enquiry e-mail failed:', msg)
      await admin.from('site_enquiries').update({ notify_error: msg }).eq('id', id)
    }
  })

  return { ok: true, message: 'Thank you. We have received your enquiry and will reply as soon as we can.', ref }
}
