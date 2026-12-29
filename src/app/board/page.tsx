import { Suspense } from 'react'
import { communityCategory } from '@/lib/community'
import { publicClient } from '@/lib/public-magazine'
import { fetchCommunityFeed } from '@/lib/community-feed'
import BoardContent from './BoardContent'

export const dynamic = 'force-dynamic'

async function PublicBoard({category,edition}:{category:string;edition:string}) {
  // No persistent cache: newly moderated/hidden posts must disappear.
  try {
    const posts=await fetchCommunityFeed(publicClient(),category)
    return <BoardContent key={category+':'+edition} initialPosts={posts} initialFailed={false}/>
  } catch {
    return <BoardContent key={category+':'+edition} initialPosts={[]} initialFailed/>
  }
}

export default function BoardPage({searchParams}:{searchParams:Record<string,string|string[]|undefined>}) {
  const category=communityCategory(typeof searchParams.cat==='string'?searchParams.cat:undefined).key
  const edition=typeof searchParams.edition==='string'?searchParams.edition:'all'
  return <Suspense fallback={<div className="mag-wrap community-page"><div className="community-page-header"><h1>동네 커뮤니티</h1></div><p role="status">게시글을 불러오는 중입니다.</p></div>}>
    <PublicBoard category={category} edition={edition}/>
  </Suspense>
}
