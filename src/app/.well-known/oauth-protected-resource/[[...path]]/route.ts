import { SITE_URL } from '@/lib/newsroom/server'
import { resourceUrl } from '@/lib/newsroom/oauth'
export const dynamic = 'force-dynamic'
export function GET() { return Response.json({ resource: resourceUrl(SITE_URL), authorization_servers: [SITE_URL], scopes_supported: ['articles'], bearer_methods_supported: ['header'], resource_name: '이동네 기사 등록' }) }
