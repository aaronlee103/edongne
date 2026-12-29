import { bearer, reply, SITE_URL, tokenActor } from '@/lib/newsroom/server'
import { NewsroomError } from '@/lib/newsroom/rules'
import { rpc } from '@/lib/newsroom/mcp'
export const dynamic = 'force-dynamic'
export const runtime = 'nodejs'
export const maxDuration = 60

const challenge = { 'WWW-Authenticate': `Bearer resource_metadata="${SITE_URL}/.well-known/oauth-protected-resource/api/mcp", scope="articles"` }
export async function POST(request: Request) {
  let actor
  try { actor = await tokenActor(bearer(request), 'chatgpt') } catch (e) {
    if (e instanceof NewsroomError) return reply({ error: { code: e.code, message: e.message } }, e.status, e.code === 'RATE_LIMIT' ? { 'Retry-After': '60' } : {})
    console.error('Newsroom MCP auth failed'); return reply({ error: { code: 'SERVER_ERROR' } }, 500)
  }
  if (!actor) return reply({ error: 'invalid_token' }, 401, challenge)
  const raw = await request.text()
  if (raw.length > 200_000) return reply({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Request too large' } }, 413)
  let message: any
  try { message = JSON.parse(raw) } catch { return reply({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Parse error' } }, 400) }
  if (Array.isArray(message)) return reply({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'Batching is not supported' } }, 400)
  const result = await rpc(actor, message)
  return result ? reply(result) : new Response(null, { status: 202 })
}
export function GET() { return new Response(null, { status: 405, headers: { Allow: 'POST' } }) }
