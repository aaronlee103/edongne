import { db, reply, secret, sha256, SITE_URL } from '@/lib/newsroom/server'
import { allowedClient, allowedRedirect, challenge, resourceUrl } from '@/lib/newsroom/oauth'
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'

export async function POST(request: Request) {
  const fail = (error: string, status = 400) => reply({ error }, status, { Pragma: 'no-cache' })
  const raw = await request.text().catch(() => '')
  if (!raw || raw.length > 10000) return fail('invalid_request')
  const f = new URLSearchParams(raw), v = (k: string) => f.get(k) || ''
  if (!allowedClient(v('client_id'))) return fail('invalid_client', 401)
  const access = 'edna_' + secret(), refresh = 'ednr_' + secret()
  let result
  if (v('grant_type') === 'authorization_code') {
    if (!/^[A-Za-z0-9._~-]{43,128}$/.test(v('code_verifier')) || !allowedRedirect(v('redirect_uri')) || !v('code')) return fail('invalid_grant')
    result = await db().rpc('newsroom_oauth_exchange', { p_code: sha256(v('code')), p_client: v('client_id'), p_redirect: v('redirect_uri'), p_challenge: challenge(v('code_verifier')), p_resource: v('resource') || resourceUrl(SITE_URL), p_access: sha256(access), p_refresh: sha256(refresh) })
  } else if (v('grant_type') === 'refresh_token') {
    if (v('resource') && v('resource') !== resourceUrl(SITE_URL)) return fail('invalid_target')
    result = await db().rpc('newsroom_oauth_refresh', { p_old: sha256(v('refresh_token')), p_client: v('client_id'), p_access: sha256(access), p_refresh: sha256(refresh) })
  } else return fail('unsupported_grant_type')
  if (result.error) { console.error('Newsroom OAuth failed:', result.error.code); return fail('temporarily_unavailable', 503) }
  if (!result.data) return fail('invalid_grant')
  return reply({ access_token: access, token_type: 'Bearer', expires_in: 3600, refresh_token: refresh, scope: 'articles' }, 200, { Pragma: 'no-cache' })
}
