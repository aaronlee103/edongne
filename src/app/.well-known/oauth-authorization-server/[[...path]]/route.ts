import { SITE_URL } from '@/lib/newsroom/server'
export const dynamic = 'force-dynamic'
export function GET() {
  return Response.json({
    issuer: SITE_URL, authorization_endpoint: SITE_URL + '/newsroom/connect', token_endpoint: SITE_URL + '/api/oauth/token', registration_endpoint: SITE_URL + '/api/oauth/register',
    response_types_supported: ['code'], grant_types_supported: ['authorization_code', 'refresh_token'], code_challenge_methods_supported: ['S256'], token_endpoint_auth_methods_supported: ['none'],
    scopes_supported: ['articles'], client_id_metadata_document_supported: true, authorization_response_iss_parameter_supported: true,
  })
}
