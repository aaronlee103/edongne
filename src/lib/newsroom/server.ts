import 'server-only'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { createServerSupabase } from '../supabase-server'
import { NewsroomError, isKnownCode } from './rules'

export type Channel = 'api' | 'chatgpt' | 'web'
export type Actor = {
  channel: Channel; admin: boolean; superuser: boolean; userId: string | null
  reporterId: string | null; name: string; keyId: string | null; canPublish: boolean; dailyLimit: number | null
}
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.edongne.com'

export function db() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) throw new Error('newsroom: server credentials missing')
  // Never let Next.js cache newsroom reads.
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false }, global: { fetch: (i, o) => fetch(i, { ...o, cache: 'no-store' }) } })
}
export const sha256 = (v: string | Buffer) => createHash('sha256').update(v).digest('hex')
export const secret = (bytes = 32) => randomBytes(bytes).toString('base64url')
export function newApiKey() { const key = `edn_${secret()}`; return { key, hash: sha256(key), prefix: key.slice(0, 10) + '…' } }
export const reply = (body: unknown, status = 200, headers: Record<string, string> = {}) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } })

/** Turns a Postgres exception raised by our functions into an API error. */
export function dbError(error: { message?: string; details?: string | null; code?: string }): NewsroomError {
  const code = (error.message || '').trim()
  if (isKnownCode(code)) return new NewsroomError(code, error.details || undefined)
  console.error('Newsroom database error:', error.code || 'unknown')
  return new NewsroomError('SERVER_ERROR')
}

export function bearer(request: Request) {
  const m = (request.headers.get('authorization') || '').match(/^Bearer\s+(\S{20,200})$/i)
  return m ? m[1] : null
}
export async function tokenActor(token: string | null, channel: Channel): Promise<Actor | null> {
  if (!token) return null
  const { data, error } = await db().rpc('newsroom_auth', { p_hash: sha256(token) })
  if (error) throw dbError(error)
  // API keys work on the REST API; ChatGPT tokens only on the ChatGPT endpoint.
  if (!data || data.kind !== (channel === 'chatgpt' ? 'oauth' : 'api')) return null
  if (data.limited) throw new NewsroomError('RATE_LIMIT')
  return { channel, admin: false, superuser: false, userId: data.user_id, reporterId: data.reporter_id, name: data.reporter_name, keyId: data.key_id, canPublish: data.can_publish, dailyLimit: data.daily_limit }
}
export async function sessionActor(): Promise<Actor | null> {
  const { data: { user }, error } = await createServerSupabase().auth.getUser()
  if (error || !user) return null
  const client = db()
  const [{ data: profile }, { data: reporter }] = await Promise.all([
    client.from('users').select('role,nickname').eq('id', user.id).maybeSingle(),
    client.from('article_reporters').select('id,name').eq('user_id', user.id).eq('active', true).maybeSingle(),
  ])
  const admin = !!profile && ['super', 'editor'].includes(profile.role)
  if (!admin && !reporter) return null
  return { channel: 'web', admin, superuser: profile?.role === 'super', userId: user.id, reporterId: admin ? null : reporter!.id, name: admin ? profile!.nickname : reporter!.name, keyId: null, canPublish: true, dailyLimit: null }
}
/** Cookie-authenticated writes must come from our own pages. */
export function assertSameOrigin(request: Request) {
  const origin = request.headers.get('origin'), host = request.headers.get('host')
  let same = false
  try { same = !!origin && new URL(origin).host === host } catch {}
  if (!same) throw new NewsroomError('BAD_ORIGIN')
}
export async function actorFor(request: Request): Promise<Actor> {
  let actor: Actor | null
  if (request.headers.has('authorization')) actor = await tokenActor(bearer(request), 'api')
  else {
    if (!['GET', 'HEAD'].includes(request.method)) assertSameOrigin(request)
    actor = await sessionActor()
  }
  if (!actor) throw new NewsroomError('UNAUTHORIZED')
  return actor
}
export function requireSuper(actor: Actor) { if (!actor.superuser) throw new NewsroomError('FORBIDDEN', undefined, '슈퍼관리자만 할 수 있는 작업입니다.') }
export function requireAdmin(actor: Actor) { if (!actor.admin) throw new NewsroomError('FORBIDDEN') }
export async function logFailure(actor: Actor | null, action: string, e: NewsroomError, extra: { postId?: string | null; title?: unknown; requestId: string }) {
  // Unauthenticated noise is not stored; it would let strangers fill the log.
  if (!actor) return
  const { error } = await db().from('article_events').insert({ action, ok: false, channel: actor.channel, post_id: extra.postId || null, reporter_id: actor.reporterId, api_key_id: actor.keyId, user_id: actor.admin ? actor.userId : null, title: typeof extra.title === 'string' ? extra.title.slice(0, 300) : null, error_code: e.code, message: e.message.slice(0, 500), request_id: extra.requestId })
  if (error) console.error('Newsroom log failed:', error.code)
}
export async function readJson(request: Request, limit = 200_000): Promise<Record<string, unknown>> {
  if (Number(request.headers.get('content-length') || 0) > limit) throw new NewsroomError('TOO_LARGE')
  const raw = await request.text()
  if (raw.length > limit) throw new NewsroomError('TOO_LARGE')
  try { const v = JSON.parse(raw); if (v && typeof v === 'object' && !Array.isArray(v)) return v } catch {}
  throw new NewsroomError('INVALID_JSON')
}
type Ctx = { actor: Actor; requestId: string; note: (v: { title?: unknown; postId?: string }) => void }
/** Common wrapper: authenticate, run, log failures, never leak internals. */
export async function handle(request: Request, action: string, run: (c: Ctx) => Promise<Response>, options: { sessionOnly?: boolean } = {}) {
  const requestId = randomUUID()
  let actor: Actor | null = null; const extra: { title?: unknown; postId?: string } = {}
  try {
    if (options.sessionOnly && request.headers.has('authorization')) throw new NewsroomError('FORBIDDEN')
    actor = await actorFor(request)
    const res = await run({ actor, requestId, note: v => Object.assign(extra, v) })
    res.headers.set('X-Request-Id', requestId)
    return res
  } catch (err) {
    const e = err instanceof NewsroomError ? err : new NewsroomError('SERVER_ERROR')
    if (e !== err) console.error('Newsroom request failed:', action, requestId, err instanceof Error ? err.name + ' ' + err.message : 'unknown')
    if (action !== 'read' || e.status >= 500) await logFailure(actor, action, e, { ...extra, requestId }).catch(() => {})
    return reply({ error: { code: e.code, message: e.message, ...(e.details !== undefined && { details: e.details }) }, request_id: requestId }, e.status, { 'X-Request-Id': requestId, ...(e.status === 401 && { 'WWW-Authenticate': 'Bearer' }), ...(e.code === 'RATE_LIMIT' && { 'Retry-After': '60' }) })
  }
}
