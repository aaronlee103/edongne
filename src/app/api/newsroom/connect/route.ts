import { db, dbError, handle, readJson, reply, requireSuper, secret, sha256, SITE_URL } from '@/lib/newsroom/server'
import { parseAuthRequest, redirectTo } from '@/lib/newsroom/oauth'
import { dailyLimit, resolveReporter } from '@/lib/newsroom/access'
import { NewsroomError } from '@/lib/newsroom/rules'
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

/** The super administrator approves (or refuses) a ChatGPT connection. */
export async function POST(request: Request) {
  return handle(request, 'chatgpt_connect', async ({ actor }) => {
    requireSuper(actor)
    const body = await readJson(request, 20000)
    const auth = parseAuthRequest((body.request || {}) as Record<string, unknown>, SITE_URL)
    if (!auth) throw new NewsroomError('FORBIDDEN', undefined, 'ChatGPT에서 시작한 올바른 연결 요청이 아닙니다.')
    if (body.approve !== true) return reply({ redirect: redirectTo(auth, SITE_URL, { error: 'access_denied' }) })
    const limit = dailyLimit(body.daily_limit), reporter = await resolveReporter(actor, body), code = secret()
    const { error } = await db().from('article_oauth_codes').insert({ code_hash: sha256(code), reporter_id: reporter, client_id: auth.client_id, redirect_uri: auth.redirect_uri, code_challenge: auth.code_challenge, resource: auth.resource, can_publish: body.can_publish === true, daily_limit: limit, created_by: actor.userId, expires_at: new Date(Date.now() + 300000).toISOString() })
    if (error) throw dbError(error)
    return reply({ redirect: redirectTo(auth, SITE_URL, { code }) })
  }, { sessionOnly: true })
}
