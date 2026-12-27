// Supabase Edge Function; deploy separately, then configure Before User Created HTTP hook.
// @ts-nocheck -- this is compiled by Deno in Supabase, not by the Next.js app.
import { Webhook } from 'https://esm.sh/standardwebhooks@1.0.0'
import { normalizeUSPhone, phoneRegion, signupPhoneAllowed } from '../_shared/local-phone.ts'

const result = (status: number, body: unknown) => new Response(JSON.stringify(body), {
  status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
})
const deny = (code: number, message: string) => result(code, { error: { http_code: code, message } })
const timeout = () => AbortSignal.timeout(2000)

async function approved(phone: string): Promise<boolean> {
  const base = Deno.env.get('SUPABASE_URL')
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (!base || !key) throw new Error('Exception configuration missing')
  const url = new URL('/rest/v1/local_signup_exceptions', base)
  url.searchParams.set('select', 'phone')
  url.searchParams.set('phone', 'eq.' + phone)
  url.searchParams.set('expires_at', 'gt.' + new Date().toISOString())
  url.searchParams.set('limit', '1')
  const response = await fetch(url, { headers: { apikey: key, Authorization: 'Bearer ' + key }, signal: timeout() })
  if (!response.ok) throw new Error('Exception check failed')
  return (await response.json()).length > 0
}
async function lineType(phone: string): Promise<string | null> {
  const key = Deno.env.get('TWILIO_LOOKUP_API_KEY')
  const secret = Deno.env.get('TWILIO_LOOKUP_API_SECRET')
  if (!key || !secret) throw new Error('Lookup configuration missing')
  const url = new URL('https://lookups.twilio.com/v2/PhoneNumbers/' + encodeURIComponent(phone))
  url.searchParams.set('Fields', 'line_type_intelligence')
  const response = await fetch(url, { headers: { Authorization: 'Basic ' + btoa(key + ':' + secret) }, signal: timeout() })
  if (!response.ok) throw new Error('Lookup unavailable')
  const data = await response.json()
  return data.valid === true && !data.line_type_intelligence?.error_code ? data.line_type_intelligence?.type ?? null : null
}
Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return deny(405, 'Method not allowed')
  const secret = Deno.env.get('BEFORE_USER_CREATED_HOOK_SECRET')
  if (!secret) return deny(503, '가입 인증을 준비 중입니다.')
  let event: any
  try {
    event = new Webhook(secret.replace(/^v1,whsec_/, '')).verify(await req.text(), Object.fromEntries(req.headers))
  } catch {
    return deny(401, 'Invalid hook signature')
  }
  const user = event?.user
  const phone = typeof user?.phone === 'string' ? normalizeUSPhone(user.phone) : null
  // Existing Google accounts are not created again and never pass through this hook.
  // New OAuth/email/anonymous accounts cannot bypass the phone check via direct Auth API.
  if (user?.app_metadata?.provider !== 'phone' || !phone || user?.is_anonymous || user?.email) {
    return deny(403, '신규 회원은 휴대전화 인증으로 가입해 주세요.')
  }
  try {
    const exception = !phoneRegion(phone) && await approved(phone)
    if (!phoneRegion(phone) && !exception) return deny(403, '뉴욕·뉴저지 지역번호만 가입할 수 있습니다. 타주 번호는 info@edongne.com으로 예외 인증을 신청해 주세요.')
    const type = await lineType(phone)
    if (!signupPhoneAllowed(phone, exception, type)) return deny(403, '실제 미국 휴대전화 번호로 인증해 주세요. 도움이 필요하면 info@edongne.com으로 문의하세요.')
    return result(200, {})
  } catch {
    // No raw phone, auth token, webhook payload, or API credential in logs.
    return deny(503, '지금은 번호 확인이 어렵습니다. 잠시 후 다시 시도해 주세요.')
  }
})
