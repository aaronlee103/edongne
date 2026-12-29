import { db, dbError, handle, newApiKey, readJson, reply, requireAdmin, requireSuper } from '@/lib/newsroom/server'
import { createReporter, dailyLimit, event, label, resolveReporter } from '@/lib/newsroom/access'
import { NewsroomError, isUuid } from '@/lib/newsroom/rules'
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

function keyError(error: { message?: string; code?: string }) { const e = dbError(error); return e.code === 'NOT_FOUND' ? new NewsroomError('NOT_FOUND', undefined, '사용 중인 인증키를 찾을 수 없습니다.') : e }

export async function GET(request: Request) {
  return handle(request, 'read', async ({ actor }) => {
    requireAdmin(actor)
    const q = new URL(request.url).searchParams, client = db()
    if (q.get('section') === 'access') {
      requireSuper(actor)
      const [r, k] = await Promise.all([
        client.from('article_reporters').select('id,name,active,user_id,created_at').order('created_at', { ascending: false }).limit(100),
        client.from('article_api_keys').select('id,reporter_id,kind,name,prefix,can_publish,daily_limit,expires_at,last_used_at,created_at,rotated_at,revoked_at').order('created_at', { ascending: false }).limit(200),
      ])
      if (r.error || k.error) throw dbError((r.error || k.error)!)
      return reply({ reporters: r.data, keys: k.data })
    }
    const page = Math.min(1000, Math.max(0, Math.floor(Number(q.get('page')) || 0))), size = 30
    let events = client.from('article_events').select('id,created_at,action,ok,channel,post_id,title,error_code,message,request_id,article_reporters(name),article_api_keys(name,prefix)', { count: 'exact' })
    if (q.get('only') === 'errors') events = events.eq('ok', false)
    const [list, failures, due] = await Promise.all([
      events.order('id', { ascending: false }).range(page * size, page * size + size - 1),
      client.from('article_events').select('id', { count: 'exact', head: true }).eq('ok', false).gte('created_at', new Date(Date.now() - 86400000).toISOString()),
      client.from('article_meta').select('post_id', { count: 'exact', head: true }).eq('status', 'scheduled').lt('scheduled_at', new Date(Date.now() - 300000).toISOString()),
    ])
    const error = list.error || failures.error || due.error
    if (error) throw dbError(error)
    return reply({ events: list.data, total: list.count || 0, page, size, failures_24h: failures.count || 0, overdue: due.count || 0 })
  }, { sessionOnly: true })
}
export async function POST(request: Request) {
  return handle(request, 'key_admin', async ({ actor }) => {
    requireSuper(actor)
    const body = await readJson(request, 20000), client = db(), id = isUuid(body.id) ? body.id : null
    switch (body.action) {
      case 'create_reporter': return reply({ id: await createReporter(actor, label(body.name, 40, '기자 이름'), typeof body.email === 'string' && body.email.trim() ? body.email.trim() : null) }, 201)
      case 'set_reporter_active': {
        if (!id) throw new NewsroomError('NOT_FOUND')
        const { data, error } = await client.from('article_reporters').update({ active: body.active === true }).eq('id', id).select('id,name').maybeSingle()
        if (error) throw dbError(error)
        if (!data) throw new NewsroomError('NOT_FOUND', undefined, '기자를 찾을 수 없습니다.')
        await event(actor, body.active === true ? 'reporter_resume' : 'reporter_stop', { reporter_id: id, message: data.name })
        return reply({ ok: true })
      }
      case 'create_key': {
        const name = label(body.name, 60, '인증키 이름'), limit = dailyLimit(body.daily_limit), days = Number(body.expires_days || 0)
        if (![0, 90, 180, 365].includes(days)) throw new NewsroomError('INVALID_ARTICLE', undefined, '만료 기간을 확인해 주세요.')
        const reporter = await resolveReporter(actor, body), k = newApiKey()
        const { data, error } = await client.from('article_api_keys').insert({ reporter_id: reporter, name, prefix: k.prefix, key_hash: k.hash, can_publish: body.can_publish === true, daily_limit: limit, created_by: actor.userId, expires_at: days ? new Date(Date.now() + days * 86400000).toISOString() : null }).select('id').single()
        if (error) throw dbError(error)
        await event(actor, 'key_create', { reporter_id: reporter, api_key_id: data.id, message: `${name} (${k.prefix})` })
        return reply({ key: k.key }, 201)
      }
      case 'rotate_key': {
        if (!id) throw new NewsroomError('NOT_FOUND')
        const k = newApiKey(), { error } = await client.rpc('newsroom_rotate_key', { p_id: id, p_admin: actor.userId, p_hash: k.hash, p_prefix: k.prefix })
        if (error) throw keyError(error)
        return reply({ key: k.key })
      }
      case 'revoke_key': {
        if (!id) throw new NewsroomError('NOT_FOUND')
        const { data, error } = await client.rpc('newsroom_revoke_key', { p_id: id, p_admin: actor.userId })
        if (error) throw keyError(error)
        return reply({ ok: true, unscheduled: data })
      }
      default: throw new NewsroomError('INVALID_ACTION', undefined, '알 수 없는 작업입니다.')
    }
  }, { sessionOnly: true })
}
