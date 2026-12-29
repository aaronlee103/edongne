import { redirect } from 'next/navigation'
import { createServerSupabase } from '@/lib/supabase-server'
import { db, sessionActor, SITE_URL } from '@/lib/newsroom/server'
import { parseAuthRequest } from '@/lib/newsroom/oauth'
import ConnectForm from './ConnectForm'
export const dynamic = 'force-dynamic'
export default async function ConnectPage({ searchParams }: { searchParams: Record<string, string | string[] | undefined> }) {
  const notice = (title: string, body: string) => <div className="admin-panel"><h1>{title}</h1><p className="mt-3 text-muted">{body}</p></div>
  const auth = parseAuthRequest(searchParams, SITE_URL)
  if (!auth) return notice('연결 요청을 확인할 수 없습니다', 'ChatGPT의 플러그인 화면에서 연결을 다시 시작해 주세요.')
  const actor = await sessionActor()
  if (!actor) {
    const { data: { user } } = await createServerSupabase().auth.getUser()
    if (!user) redirect('/auth?next=' + encodeURIComponent('/newsroom/connect?' + new URLSearchParams(Object.entries(searchParams).filter((e): e is [string, string] => typeof e[1] === 'string'))))
  }
  if (!actor?.superuser) return notice('슈퍼관리자만 연결할 수 있습니다', '슈퍼관리자 계정으로 로그인한 뒤 ChatGPT에서 다시 시도해 주세요.')
  const { data } = await db().from('article_reporters').select('id,name,active').eq('active', true).order('created_at')
  const request = Object.fromEntries(['response_type', 'client_id', 'redirect_uri', 'state', 'code_challenge', 'code_challenge_method', 'resource'].map(k => [k, searchParams[k]]))
  return <ConnectForm request={request} reporters={data || []} />
}
