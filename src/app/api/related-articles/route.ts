import { NextResponse, type NextRequest } from 'next/server'
import { relatedPublicCandidates } from '@/lib/public-magazine'
import { articleMatches, classifyEdition, parseEdition, CATEGORY_LABELS } from '@/lib/editions'
import { editorialThumbnail } from '@/lib/editorial-thumbnail'

export const dynamic='force-dynamic'
export async function GET(request:NextRequest){
 const params=request.nextUrl.searchParams
 const id=params.get('id')||''
 const raw=params.get('category')||''
 const category=Object.prototype.hasOwnProperty.call(CATEGORY_LABELS,raw)?raw:'all'
 const edition=parseEdition(params.get('edition'))
 try{
  const candidates=(await relatedPublicCandidates(category)).filter(p=>p.id!==id&&articleMatches(p,edition))
  const priority=(p:typeof candidates[number])=>(edition!=='all'&&classifyEdition(p)===edition?2:0)+(p.category===category?1:0)
  const result=candidates.sort((a,b)=>priority(b)-priority(a)||Date.parse(b.created_at)-Date.parse(a.created_at)).slice(0,4)
    .map(p=>({...p,thumbnail:editorialThumbnail(p)}))
  return NextResponse.json(result,{headers:{'Cache-Control':'no-store'}})
 }catch{return NextResponse.json({error:'관련 기사 조회 실패'},{status:503})}
}
