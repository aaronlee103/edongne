import 'server-only'
import { db, dbError, type Actor } from './server'
import { NewsroomError, isUuid } from './rules'

export function dailyLimit(v: unknown) { const n = Number(v ?? 10); if (!Number.isInteger(n) || n < 1 || n > 50) throw new NewsroomError('INVALID_ARTICLE', undefined, '하루 등록 수는 1~50 사이여야 합니다.'); return n }
export function label(v: unknown, max: number, field: string) { const s = typeof v === 'string' ? v.trim() : ''; if (!s || s.length > max) throw new NewsroomError('INVALID_ARTICLE', undefined, `${field}을(를) ${max}자 이내로 입력해 주세요.`); return s }

/** Uses an existing reporter, or creates an API-only one that cannot log in to the site. */
export async function resolveReporter(actor: Actor, body: Record<string, unknown>): Promise<string> {
  const client = db()
  if (body.reporter_id) {
    if (!isUuid(body.reporter_id)) throw new NewsroomError('NOT_FOUND', undefined, '기자를 찾을 수 없습니다.')
    const { data, error } = await client.from('article_reporters').select('id,active').eq('id', body.reporter_id).maybeSingle()
    if (error) throw dbError(error)
    if (!data?.active) throw new NewsroomError('NOT_FOUND', undefined, '사용 중인 기자를 찾을 수 없습니다.')
    return data.id
  }
  return createReporter(actor, label(body.reporter_name, 40, '기자 이름'), null)
}
export async function createReporter(actor: Actor, name: string, email: string | null): Promise<string> {
  const client = db(); let userId: string | null = null
  if (email) {
    const { data, error } = await client.from('users').select('id,role').eq('email', email.toLowerCase()).maybeSingle()
    if (error) throw dbError(error)
    if (!data) throw new NewsroomError('NOT_FOUND', undefined, '이 이메일로 가입한 회원이 없습니다. 먼저 사이트에 한 번 로그인해야 합니다.')
    if (['super', 'editor'].includes(data.role)) throw new NewsroomError('INVALID_ARTICLE', undefined, '관리자 계정은 기자로 등록할 수 없습니다. 이미 더 넓은 권한이 있습니다.')
    userId = data.id
  }
  const { data, error } = await client.from('article_reporters').insert({ name, user_id: userId, created_by: actor.userId }).select('id').single()
  if (error) { if (error.code === '23505') throw new NewsroomError('INVALID_ARTICLE', undefined, '이미 기자로 등록된 회원입니다.'); throw dbError(error) }
  await event(actor, 'reporter_create', { reporter_id: data.id, message: name })
  return data.id
}
export async function event(actor: Actor, action: string, extra: Record<string, unknown>) {
  const { error } = await db().from('article_events').insert({ action, ok: true, channel: 'system', user_id: actor.userId, ...extra })
  if (error) console.error('Newsroom log failed:', error.code)
}
