import { reply } from '@/lib/newsroom/server'
import { allowedRedirect, DCR_CLIENT } from '@/lib/newsroom/oauth'
export const dynamic = 'force-dynamic'
/** Stateless registration: only ChatGPT return addresses are accepted, nothing is stored. */
export async function POST(request: Request) {
  const raw = await request.text().catch(() => ''); let body: any = null
  if (raw.length < 20000) try { body = JSON.parse(raw) } catch {}
  const uris = body?.redirect_uris
  if (!Array.isArray(uris) || !uris.length || uris.length > 10 || !uris.every(allowedRedirect)) return reply({ error: 'invalid_redirect_uri' }, 400)
  return reply({ client_id: DCR_CLIENT, redirect_uris: uris, token_endpoint_auth_method: 'none', grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'] }, 201)
}
