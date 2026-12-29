import { redirect } from 'next/navigation'
import { createServerSupabase } from '@/lib/supabase-server'
import { sessionActor } from '@/lib/newsroom/server'
import ArticleWorkspace from '@/components/newsroom/ArticleWorkspace'
export const dynamic = 'force-dynamic'
export default async function NewsroomPage() {
  const actor = await sessionActor()
  if (!actor) {
    const { data: { user } } = await createServerSupabase().auth.getUser()
    if (!user) redirect('/auth?next=%2Fnewsroom')
    return <div className="admin-panel"><h1>기자 권한이 없습니다</h1><p className="mt-3 text-muted">관리자에게 기자 등록을 요청해 주세요.</p></div>
  }
  if (actor.admin) redirect('/admin/newsroom')
  return <><div className="admin-page-heading"><div><h1>내 기사</h1><p>{actor.name} 기자 · 본인이 작성한 기사만 보이고 수정할 수 있습니다.</p></div></div><ArticleWorkspace admin={false} /></>
}
