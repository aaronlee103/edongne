import { createHash } from 'node:crypto'

export const DCR_CLIENT = 'edongne-chatgpt'
export const resourceUrl = (origin: string) => origin + '/api/mcp'
/** Only ChatGPT may connect: both the client and its return address are pinned. */
export function allowedClient(id: unknown): id is string { return id === DCR_CLIENT || (typeof id === 'string' && /^https:\/\/chatgpt\.com\/oauth\/(?:[A-Za-z0-9_-]{1,100}\/)?client\.json$/.test(id)) }
export function allowedRedirect(uri: unknown): uri is string { return typeof uri === 'string' && /^https:\/\/chatgpt\.com\/(?:connector_platform_oauth_redirect|connector\/oauth\/[A-Za-z0-9_-]{1,100})$/.test(uri) }
export function challenge(verifier: string) { return createHash('sha256').update(verifier).digest('base64url') }
export type AuthRequest = { client_id: string; redirect_uri: string; state: string; code_challenge: string; resource: string }
export function parseAuthRequest(v: Record<string, unknown>, origin: string): AuthRequest | null {
  const s = (k: string) => typeof v[k] === 'string' ? v[k] as string : ''
  if (!allowedClient(v.client_id) || !allowedRedirect(v.redirect_uri)) return null
  if (s('response_type') !== 'code' || s('code_challenge_method') !== 'S256' || !/^[A-Za-z0-9_-]{43}$/.test(s('code_challenge')) || s('state').length > 2000) return null
  if ((s('resource') || resourceUrl(origin)) !== resourceUrl(origin)) return null
  return { client_id: v.client_id, redirect_uri: v.redirect_uri, state: s('state'), code_challenge: s('code_challenge'), resource: resourceUrl(origin) }
}
export function redirectTo(r: AuthRequest, issuer: string, params: Record<string, string>) {
  const u = new URL(r.redirect_uri)
  for (const [k, v] of Object.entries({ ...params, iss: issuer, ...(r.state && { state: r.state }) })) u.searchParams.set(k, v)
  return u.href
}
