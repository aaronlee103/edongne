'use client'

import Link from 'next/link'
import { MemberAvatar, MemberBadge } from '@/components/MemberBadge'
import { useMemberPreferences } from '@/lib/member-preferences'
import { publicMemberActivities } from '@/lib/member-activity'
import { activityPoints, type MemberActivity } from '@/lib/member-level'
import SocialFollow from '@/components/layout/SocialFollow'
import EditorialImage from '@/components/EditorialImage'
import { useState, useEffect, useMemo } from 'react'
import { useParams, useRouter } from 'next/navigation'
import {canEditPost,isStaff,getMemberStatus,memberStatusMessage,type MemberStatus} from '@/lib/member-governance'
import { createClient } from '@/lib/supabase-client'
import { classifyEdition, editionHref, EDITION_LABELS, CATEGORY_LABELS, compactHeadline, type Edition } from '@/lib/editions'
import { splitEditorialHeadline, editorialDeckPreview, renderEditorialBody, stripLeadingThumbnailImage } from '@/lib/article-presentation'
import { editorialThumbnail, type EditorialPost } from '@/lib/editorial-thumbnail'
import { boardHref, communityTitle, communityCategory, communityPostCategory, relativeDate } from '@/lib/community'

type RelatedPost={id:string;title:string;thumbnail?:string|null;created_at:string;category:string;town?:string|null}

function OptimizedHero({post,alt}:{post:EditorialPost;alt:string}){
  return <figure className="article-hero"><EditorialImage post={post} alt={alt} width={1200} height={675} sizes="(max-width: 700px) 100vw, (max-width: 1100px) 75vw, 850px" priority className="object-contain"/></figure>
}
function Heart({filled=false}:{filled?:boolean}){
  return <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill={filled?'currentColor':'none'} stroke="currentColor" strokeWidth="1.65" strokeLinecap="round"><path d="M20.5 8.5c0 3.5-4.4 7.5-8.5 11-4.1-3.5-8.5-7.5-8.5-11a4.6 4.6 0 0 1 8.5-2.4 4.6 4.6 0 0 1 8.5 2.4Z"/></svg>
}
function Bubble(){
  return <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round"><path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5H4l1.8-3.3A8.5 8.5 0 1 1 21 11.5Z"/></svg>
}
function LinkIcon(){
  return <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round"><path d="M13.8 10.2a4 4 0 0 0-5.6 0l-4 4a4 4 0 0 0 5.6 5.6l2-2m-1.6-4a4 4 0 0 0 5.6 0l4-4a4 4 0 1 0-5.6-5.6l-2 2"/></svg>
}
function ShareTools({id,title}:{id:string;title:string}){
  const url=`https://www.edongne.com/post/${id}`
  const [copied,setCopied]=useState(false)
  const [message,setMessage]=useState('')
  async function copy(){
    try{await navigator.clipboard.writeText(url);setCopied(true);setMessage('')}
    catch{setMessage('링크를 복사하지 못했습니다. 주소창에서 복사해 주세요.')}
  }
  return <div className="article-share">
    <span className="article-share-label">공유</span>
    <a href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`} target="_blank" rel="noopener noreferrer" aria-label="Facebook에 공유" className="article-share-icon facebook">f</a>
    <a href={`https://twitter.com/intent/tweet?url=${encodeURIComponent(url)}&text=${encodeURIComponent(title)}`} target="_blank" rel="noopener noreferrer" aria-label="X에 공유" className="article-share-icon">𝕏</a>
    <a href={`https://threads.net/intent/post?text=${encodeURIComponent(title+' '+url)}`} target="_blank" rel="noopener noreferrer" aria-label="Threads에 공유" className="article-share-icon">@</a>
    <button type="button" onClick={copy} className="article-share-copy" aria-label="기사 링크 복사"><LinkIcon/><span>{copied?'복사됨':'링크 복사'}</span></button>
    {message&&<p role="status" className="article-copy-error">{message}</p>}
  </div>
}
function RelatedArticles({posts,edition,loading}: {posts:RelatedPost[];edition:Edition;loading:boolean}) {
  return <section className="article-rail-section">
    <div className="article-rail-title"><h2>{edition==='all'?'관련 기사':`${EDITION_LABELS[edition]} 관련 기사`}</h2><Link href={editionHref('/',edition)}>더 보기 →</Link></div>
    {loading?<div className="article-related-loading">관련 기사를 불러오는 중입니다.</div>:posts.length>0?posts.map(p=><Link prefetch={false} key={p.id} href={`/post/${p.id}`} title={p.title} className="article-related-item">
      <div className="article-related-image"><EditorialImage post={p} alt="" fill sizes="108px" className="object-cover"/></div>
      <div><span>{CATEGORY_LABELS[p.category]||p.category}</span><h3>{compactHeadline(p.title,66)}</h3><small>{relativeDate(p.created_at)}</small></div>
    </Link>):<p className="article-related-loading">관련 기사가 준비되면 이곳에 표시됩니다.</p>}
  </section>
}
function ExpertCard({edition,expert}: {edition:Edition;expert:{href:string;label:string}}){
  return <section className="article-expert-card">
    <span>전문가 찾기</span><h2>{edition==='all'?'지역':EDITION_LABELS[edition]} {expert.label}</h2>
    <p>부동산에 관한 궁금한 점은 지역 전문가에게 문의하세요.</p>
    <Link className="community-primary" href={editionHref(expert.href,edition)}>전문가 보기 →</Link>
  </section>
}
function TableOfContents({sections}:{sections:{id:string;title:string;level:number}[]}){
  const principal=sections.filter(s=>s.level===2)
  const entries=principal.length>=2?principal:sections.filter(s=>s.level<=3)
  if(entries.length<2)return null
  return <nav className="article-toc article-rail-section" aria-label="기사 목차">
    <h2>기사 목차</h2>
    {entries.map(s=><a href={`#${s.id}`} key={s.id}>{s.title}</a>)}
  </nav>
}

export default function PostContent({ initialPost }: { initialPost?: any }) {
  const params=useParams()
  const router=useRouter()
  const postId=params.id as string
  const supabase=createClient()
  const [post,setPost]=useState<any>(initialPost||null)
  const [loading,setLoading]=useState(!initialPost)
  const [user,setUser]=useState<any>(null)
  const [authReady,setAuthReady]=useState(false)
  const [role,setRole]=useState('user')
  const [access,setAccess]=useState<MemberStatus|null>(null)
  const [editingComment,setEditingComment]=useState<string|null>(null)
  const [editCommentText,setEditCommentText]=useState('')
  const [commentBusy,setCommentBusy]=useState(false)
  const [negative,setNegative]=useState(false)
  const [negativeCount,setNegativeCount]=useState(0)
  const [comments,setComments]=useState<any[]>([])
  const [commentCount,setCommentCount]=useState(0)
  const [commentRefresh,setCommentRefresh]=useState(0)
  const [commentsLoading,setCommentsLoading]=useState(true)
  const [commentsError,setCommentsError]=useState(false)
  const [commentText,setCommentText]=useState('')
  const [commentLoading,setCommentLoading]=useState(false)
  const [liked,setLiked]=useState(false)
  const [likeCount,setLikeCount]=useState<number|null>(null)
  const [likeLoading,setLikeLoading]=useState(false)
  const prefs=useMemberPreferences()
  const [commentLimit,setCommentLimit]=useState<number>(prefs.commentsPerPage)
  const [activities,setActivities]=useState<Record<string,MemberActivity>>({})
  const [bookmarked,setBookmarked]=useState<boolean|null>(null)
  const [bookmarkBusy,setBookmarkBusy]=useState(false)
  const [bookmarkMsg,setBookmarkMsg]=useState('')
  const [relatedPosts,setRelatedPosts]=useState<RelatedPost[]>([])
  const [relatedLoading,setRelatedLoading]=useState(true)
  const [reportOpen,setReportOpen]=useState(false)
  const [reportReason,setReportReason]=useState('광고·도배')
  const [reportNote,setReportNote]=useState('')
  const [reportSending,setReportSending]=useState(false)
  const [reportMessage,setReportMessage]=useState('')
  const [reported,setReported]=useState(false)
  const isMagazine=post?.type==='magazine'||post?.type==='notice'
  const heroThumbnail=editorialThumbnail(post)
  const classified=classifyEdition(post||{})
  const edition:Edition=classified==='ny'||classified==='nj'?classified:'all'
  const parsed=useMemo(()=>isMagazine&&post?renderEditorialBody(stripLeadingThumbnailImage(post.content||'',post.thumbnail)):{html:'',sections:[]},[post,isMagazine])

  useEffect(()=>{
    let active=true
    if(initialPost){setPost(initialPost);setLoading(false)}
    else supabase.from('posts').select('*, users(nickname, avatar_animal, avatar_type, avatar_path), votes(value)').eq('id',postId).single().then(({data})=>{if(active){setPost(data||null);setLoading(false)}})
    async function loadEngagement(){
      try{
        const [session,votes]=await Promise.all([
          supabase.auth.getSession(),
          supabase.from('votes').select('id,user_id,value').eq('post_id',postId),
        ])
        if(!active)return
        const currentUser=session.data?.session?.user||null
        setUser(currentUser)
        setLikeCount(votes.error?null:(votes.data?.filter(v=>v.value===1).length||0))
        setNegativeCount(votes.data?.filter(v=>v.value===-1).length||0)
        setNegative(!!currentUser&&!!votes.data?.some(v=>v.user_id===currentUser.id&&v.value===-1))
        setLiked(!!currentUser&&!!votes.data?.some(v=>v.user_id===currentUser.id&&v.value===1))
        if(currentUser){
          await supabase.rpc('record_member_visit')
          const member=await getMemberStatus(supabase)
          // The membership RPC already returns the user's server-derived role.
          // Preserve the admin edit UI if that RPC is temporarily unavailable.
          const fallback=member?null:await supabase.from('users').select('role').eq('id',currentUser.id).single()
          if(active){setRole(member?.role||fallback?.data?.role||'user');setAccess(member)}
        }
      }catch{if(active)setLikeCount(null)}finally{if(active)setAuthReady(true)}
    }
    loadEngagement()
    return ()=>{active=false}
  },[postId]) // PostContent is keyed by post ID by its server parent.

  useEffect(()=>{
    if(!isMagazine||!post)return
    let active=true
    setRelatedLoading(true)
    async function loadRelated(){
      try{
        const qs=new URLSearchParams({id:postId,category:post.category,edition})
        const response=await fetch('/api/related-articles?'+qs.toString(),{signal:AbortSignal.timeout(8000)})
        if(!response.ok)throw new Error('관련 기사 조회 실패')
        const data=await response.json() as RelatedPost[]
        if(active)setRelatedPosts(data)
      }catch{if(active)setRelatedPosts([])}finally{if(active)setRelatedLoading(false)}
    }
    loadRelated()
    return ()=>{active=false}
  },[postId,isMagazine,post?.category,post?.region,edition])

  useEffect(()=>setCommentLimit(prefs.commentsPerPage),[postId,prefs.commentsPerPage])
  // Read only the selected number of comments (and an exact total), with
  // stable ordering and stale-request protection when paging or editing.
  useEffect(()=>{
    let active=true
    setCommentsLoading(true);setCommentsError(false)
    supabase.from('comments').select('id,user_id,content,created_at,updated_at,users(nickname,avatar_animal,avatar_type,avatar_path)',{count:'exact'})
      .eq('post_id',postId).eq('moderation_hidden',false)
      .order('created_at',{ascending:true}).order('id',{ascending:true})
      .limit(commentLimit).abortSignal(AbortSignal.timeout(8000))
      .then(({data,error,count})=>{
        if(active){if(!error){setComments(data||[]);setCommentCount(count??data?.length??0)}setCommentsError(!!error);setCommentsLoading(false)}
      },()=>{if(active){setCommentsError(true);setCommentsLoading(false)}})
    return ()=>{active=false}
  },[postId,commentLimit,commentRefresh,supabase])

  const memberIds=useMemo(()=>[post?.user_id,...comments.slice(0,commentLimit).map(c=>c.user_id)],[post?.user_id,comments,commentLimit])
  useEffect(()=>{let active=true;if(!isMagazine&&post?.type==='community'&&prefs.showLevels)publicMemberActivities(supabase,memberIds).then(data=>{if(active)setActivities(data)});else setActivities({});return()=>{active=false}},[isMagazine,post?.type,memberIds,prefs.showLevels,supabase])
  useEffect(()=>{
    if(!authReady)return
    let active=true
    setBookmarked(null);setBookmarkMsg('')
    if(!user){setBookmarked(false);return}
    supabase.from('bookmarks').select('id').eq('user_id',user.id).eq('post_id',postId).maybeSingle().then(({data,error})=>{if(active){setBookmarked(error?null:!!data);if(error)setBookmarkMsg('저장 상태를 확인하지 못했습니다.')}})
    return()=>{active=false}
  },[authReady,user?.id,postId,supabase])
  async function toggleBookmark(){
    if(!user){router.push(authPath);return}
    if(bookmarked===null||bookmarkBusy)return
    setBookmarkBusy(true);setBookmarkMsg('')
    try{
      const {error}=bookmarked?await supabase.from('bookmarks').delete().eq('post_id',postId).eq('user_id',user.id):await supabase.from('bookmarks').insert({post_id:postId,user_id:user.id})
      if(error)throw error
      setBookmarked(!bookmarked);setBookmarkMsg(bookmarked?'저장을 취소했습니다.':'마이페이지에 저장했습니다.')
    }catch{setBookmarkMsg('저장 상태를 변경하지 못했습니다. 다시 시도해 주세요.')}finally{setBookmarkBusy(false)}
  }
  const authPath=`/auth?next=${encodeURIComponent(`/post/${postId}`)}`
  async function handleVote(value:1|-1){
    if(!user){router.push(authPath);return}
    if(!access?.can_comment||post?.user_id===user.id){alert(post?.user_id===user.id?'내 글에는 추천할 수 없습니다.':memberStatusMessage(access));return}
    if(likeLoading)return
    setLikeLoading(true)
    const activeVote=value===1?liked:negative
    try{
      if(liked||negative){const {error}=await supabase.from('votes').delete().eq('post_id',postId).eq('user_id',user.id);if(error)throw error}
      // Clear local state even if a replacement fails.
      setLikeCount(prev=>prev===null?null:Math.max(0,prev-(liked?1:0)))
      setNegativeCount(prev=>Math.max(0,prev-(negative?1:0)));setLiked(false);setNegative(false)
      if(!activeVote){const {error}=await supabase.from('votes').insert({post_id:postId,user_id:user.id,value});if(error)throw error
        if(value===1){setLiked(true);setLikeCount(p=>p===null?null:p+1)}else{setNegative(true);setNegativeCount(p=>p+1)}
      }
    }catch{alert('추천을 반영하지 못했습니다. 다시 시도해 주세요.')}finally{setLikeLoading(false)}
  }
  async function updateComment(id:string,hide=false){
    if(!user||commentBusy||(!hide&&!editCommentText.trim()))return
    if(hide&&!confirm('이 댓글을 숨기시겠습니까?'))return
    setCommentBusy(true)
    try{let error
      if(hide&&isStaff(role)){const result=await supabase.rpc('admin_moderate_content',{kind:'comment',item:id,hide:true,reason_text:'관리자 상세 페이지에서 숨김'});error=result.error}
      else {const result=await supabase.from('comments').update(hide?{moderation_hidden:true}:{content:editCommentText.trim()},{count:'exact'}).eq('id',id);error=result.error||(result.count===0?new Error('수정 권한이 없습니다.'):null)}
      if(error)throw error
      setEditingComment(null);setEditCommentText('');await fetchComments()
    }catch(e:any){alert(e.message||'댓글을 변경하지 못했습니다.')}finally{setCommentBusy(false)}
  }
  async function reportComment(id:string){
    if(!user){router.push(authPath);return}
    const reason=prompt('신고 사유를 입력해 주세요. 민감한 개인정보는 입력하지 마세요.')
    if(!reason?.trim())return
    const {error}=await supabase.from('reports').insert({reporter_id:user.id,target_type:'comment',target_id:id,reason:reason.trim().slice(0,300)})
    alert(error?'신고를 접수하지 못했습니다.':'신고가 접수되었습니다.')
  }
  async function handleReport(e:React.FormEvent){
    e.preventDefault()
    if(!user){router.push(authPath);return}
    if(reportSending||reported)return
    setReportSending(true);setReportMessage('')
    try {
      const {error}=await supabase.from('reports').insert({
        reporter_id:user.id,target_type:'post',target_id:postId,
        reason:reportReason+(reportNote.trim()?': '+reportNote.trim():''),
      })
      if(error){setReportMessage('신고를 접수하지 못했습니다. 잠시 후 다시 시도하거나 문의하기를 이용해 주세요.');return}
      setReported(true);setReportMessage('신고가 접수되었습니다. 운영자가 확인합니다.')
      setReportOpen(false)
    } catch {setReportMessage('신고를 접수하지 못했습니다. 잠시 후 다시 시도해 주세요.')}
    finally {setReportSending(false)}
  }
  const canEdit=canEditPost(role,user?.id,post)&&(isStaff(role)||!!access?.can_comment)
  async function handleDelete(){
    if(!confirm('이 게시글을 비공개로 전환하시겠습니까?'))return
    const result=isStaff(role)&&!isMagazine?await supabase.rpc('admin_moderate_content',{kind:'post',item:postId,hide:true,reason_text:'관리자 상세 페이지에서 숨김'}):await supabase.from('posts').update({published:false},{count:'exact'}).eq('id',postId)
    const error=result.error||('count' in result&&result.count===0?new Error('권한이 없습니다.'):null)
    if(error)alert('삭제 실패: '+error.message)
    else router.push(isMagazine?editionHref('/',edition):boardHref(edition,communityPostCategory(post)))
  }
  async function fetchComments(){
    setCommentRefresh(n=>n+1)
  }
  async function handleComment(e:React.FormEvent){
    e.preventDefault()
    if(!user){router.push(authPath);return}
    if(!access?.can_comment){alert(memberStatusMessage(access));return}
    if(!commentText.trim()||commentLoading)return
    setCommentLoading(true)
    try{
      const {error}=await supabase.from('comments').insert({post_id:postId,user_id:user.id,content:commentText.trim()})
      if(error){alert('댓글 작성 실패: '+error.message);return}
      setCommentText('')
      await fetchComments()
    }catch{alert('댓글을 반영하지 못했습니다. 다시 시도해 주세요.')}finally{setCommentLoading(false)}
  }

  if(loading)return <div className="mag-wrap article-page"><p className="article-related-loading">불러오는 중...</p></div>
  if(!post)return <div className="mag-wrap article-page"><p>게시글을 찾을 수 없습니다.</p></div>
  const author=post.users?.nickname||(isMagazine?'이동네':'이동네 회원')
  const displayCategory=isMagazine?post.category:communityPostCategory(post)
  const isPromotion=!isMagazine&&displayCategory==='promo'
  const categoryLabel=isMagazine?(CATEGORY_LABELS[post.category]||post.category):(communityCategory(displayCategory).key==='all'?(CATEGORY_LABELS[displayCategory]||displayCategory):communityCategory(displayCategory).label)
  const primary=isMagazine?splitEditorialHeadline(post.title):{headline:communityTitle(post.title),deck:''}
  const deck=editorialDeckPreview(primary.deck)
  const date=new Intl.DateTimeFormat('ko-KR',{year:'numeric',month:'long',day:'numeric',timeZone:'America/New_York'}).format(new Date(post.created_at))
  const expert=post.category==='finance'?{href:'/mortgage',label:'주택융자 전문가'}:post.category==='legal'?{href:'/lawyers',label:'부동산 변호사'}:['construction','living'].includes(post.category)?{href:'/builders',label:'건축·인테리어 전문가'}:{href:'/realtors',label:'부동산 전문가'}
  const commentLabel=!isMagazine&&post.category==='qna'?'답변':'댓글'
  const backLink=isMagazine?editionHref('/',edition,{category:post.category}):boardHref(edition,displayCategory)

  return <div className={`mag-wrap article-page ${isMagazine?'article-magazine':'article-community'}`}>
    <nav className="article-breadcrumb" aria-label="현재 페이지">
      <Link href={editionHref('/',edition)}>홈</Link><span> / </span><Link href={isMagazine?editionHref('/',edition):boardHref(edition)}>{isMagazine?EDITION_LABELS[edition]+' 매거진':'커뮤니티'}</Link><span> / </span><Link href={backLink}>{categoryLabel}</Link>
    </nav>
    <div className="article-layout">
      <div className="article-main">
        <article>
          <header className="article-heading">
            <div className="article-kicker"><span className={classified==='ny'?'ny':classified==='nj'?'nj':''}>{!isMagazine&&classified==='unknown'?'지역 미분류':EDITION_LABELS[edition]}</span><span>·</span><Link className={isPromotion?'promo-label':undefined} href={backLink}>{categoryLabel}</Link></div>
            <h1>{primary.headline}</h1>
            {deck.summary&&<p className="article-deck">{deck.summary}</p>}
            {deck.remainder&&<details className="article-deck-more"><summary>부제목 전체 보기</summary><p>{deck.remainder}</p></details>}
            <div className="article-byline">
              <div className="article-author">
                {isMagazine&&author==='이동네'?<img src="/logo.svg" width="65" height="27" alt="이동네"/>:prefs.showAvatars?<MemberAvatar path={post.users?.avatar_path} avatarType={post.users?.avatar_type}/>:null}
                <div>{!(isMagazine&&author==='이동네')&&<strong className="member-author-inline">{author}{!isMagazine&&prefs.showLevels&&activities[post.user_id]&&<MemberBadge points={activityPoints(activities[post.user_id])}/>}</strong>}<time dateTime={post.created_at}>{date}</time></div>
              </div>
              <div className="article-meta-actions">
                <a href="#article-comments" className="article-comment-jump"><Bubble/><span>{commentLabel}{(commentsLoading||commentsError)?'':` ${commentCount}`}</span></a>
                {!isMagazine&&<button type="button" className="community-report-link" disabled={reported||!authReady} onClick={()=>{if(!user){router.push(authPath);return}setReportOpen(v=>!v);setReportMessage('')}}>{reported?'신고 접수됨':'신고'}</button>}
                {canEdit&&<><Link href={`/post/${postId}/edit`}>수정</Link><button type="button" onClick={handleDelete} className="article-delete">숨김</button></>}
              </div>
            </div>
          </header>
          {reportOpen&&<form onSubmit={handleReport} className="community-policy-note community-report-form"><strong>게시글 신고</strong>
            <label>신고 사유<select className="community-input" value={reportReason} onChange={e=>setReportReason(e.target.value)}>{['광고·도배','사기·사칭 의심','허위 정보','개인정보 노출','혐오·괴롭힘','기타'].map(reason=><option key={reason}>{reason}</option>)}</select></label>
            <label>추가 설명 (선택)<textarea className="community-input" rows={2} value={reportNote} maxLength={300} onChange={e=>setReportNote(e.target.value)} placeholder="민감한 개인정보는 입력하지 마세요."/></label>
            <div><button type="submit" disabled={reportSending} className="community-primary">{reportSending?'접수 중...':'신고 접수'}</button> <button type="button" className="community-outline" onClick={()=>setReportOpen(false)}>취소</button></div></form>}
          {reportMessage&&<p role="status" className="community-policy-note">{reportMessage}</p>}
          {isPromotion&&<div className="community-policy-note"><strong>업체홍보</strong><p>회원이 작성한 광고성 글입니다. 이동네가 업체를 인증하거나 추천한 것이 아닙니다. <Link href="/community-guidelines">운영정책</Link></p></div>}
          <div className="article-share-row"><ShareTools id={postId} title={primary.headline}/></div>
          {isMagazine&&heroThumbnail&&<OptimizedHero post={post} alt={primary.headline}/>}
          {isMagazine&&parsed.sections.length>1&&<details className="article-mobile-toc"><summary>기사 목차</summary><div>{parsed.sections.filter(s=>s.level<=3).map(s=><a key={s.id} href={`#${s.id}`}>{s.title}</a>)}</div></details>}
          {isMagazine?<div className="article-prose" dangerouslySetInnerHTML={{__html:parsed.html}}/>:<div className="article-prose community-post-body"><p>{post.content}</p>{post.image_url&&<figure><img src={post.image_url} alt="게시글 첨부 이미지" loading="lazy"/></figure>}</div>}
          {isMagazine&&Array.isArray(post.sources)&&post.sources.length>0&&<section className="article-sources" aria-label="출처"><strong>출처</strong><ul>{post.sources.filter((s:any)=>typeof s?.url==='string'&&/^https?:\/\//i.test(s.url)).map((s:any)=><li key={s.url}><a href={s.url} target="_blank" rel="noopener noreferrer">{s.title}</a></li>)}</ul></section>}
          {author==='이동네'&&isMagazine&&<p className="article-rights">© 이동네 edongne.com — 무단 전재 및 재배포 금지</p>}
          {isMagazine&&<div className="article-mobile-expert"><ExpertCard edition={edition} expert={expert}/></div>}
          <div className="article-engagement">
            <button type="button" onClick={()=>handleVote(1)} disabled={likeLoading||!authReady} aria-pressed={liked} className={`article-engagement-button ${liked?'liked':''}`}><Heart filled={liked}/> 좋아요 {likeCount===null?'':likeCount}</button>
            {!isMagazine&&<button type="button" onClick={()=>handleVote(-1)} disabled={likeLoading||!authReady} aria-pressed={negative} className="article-engagement-button">비추천 {negativeCount}</button>}
            <a href="#article-comments" className="article-engagement-button"><Bubble/> {commentLabel} {(commentsLoading||commentsError)?'':commentCount}</a>
            <button type="button" className="article-engagement-button" onClick={toggleBookmark} disabled={!authReady||bookmarkBusy||bookmarked===null} aria-pressed={bookmarked===true}>{bookmarked?"★ 저장됨":"☆ 저장"}</button>
            <ShareTools id={postId} title={primary.headline}/>
          </div>
          {bookmarkMsg&&<p className="member-note" role="status">{bookmarkMsg}</p>}
          {isMagazine&&<SocialFollow variant="strip"/>}
        </article>

        <section id="article-comments" className="article-comments">
          <div className="article-comments-heading"><h2>{commentLabel}{(commentsLoading||commentsError)?'':` ${commentCount}`}</h2><span>{isMagazine?'기사에 대한 의견을 나눠보세요.':'이웃에게 경험과 의견을 나눠주세요.'}</span></div>
          <form onSubmit={handleComment} className="article-comment-form">
            {!authReady?<p>로그인 상태를 확인하고 있습니다.</p>:user&&!access?.can_comment?<div className="article-comment-signin"><div><strong>댓글 활동 권한 안내</strong><p>{memberStatusMessage(access)}</p></div><Link href={access?.status==='approved'?'/mypage':'/join'} className="community-outline">확인</Link></div>:user?<><label className="sr-only" htmlFor="article-comment">댓글 내용</label><textarea id="article-comment" value={commentText} onChange={e=>setCommentText(e.target.value)} placeholder="의견을 남겨보세요." maxLength={2000} rows={3}/><div><span>{commentText.length}/2000</span><button type="submit" disabled={!commentText.trim()||commentLoading} className="community-primary">{commentLoading?'작성 중...':commentLabel+' 작성'}</button></div></>:<div className="article-comment-signin"><div><strong>{commentLabel}을 남겨보세요</strong><p>로그인하고 이웃들과 이야기하세요.</p></div><Link href={authPath} className="community-primary">로그인</Link></div>}
          </form>
          {commentsLoading?<p className="article-comment-empty">댓글을 불러오는 중입니다.</p>:commentsError?<div className="article-comment-empty">댓글을 불러오지 못했습니다. <button onClick={fetchComments} type="button" className="community-text-link">다시 불러오기</button></div>:comments.length===0?<p className="article-comment-empty">아직 {commentLabel}이 없어요. 첫 {commentLabel}을 남겨보세요.</p>:comments.slice(0,commentLimit).map(comment=><div key={comment.id} className="article-comment">
            {prefs.showAvatars&&<MemberAvatar path={comment.users?.avatar_path} avatarType={comment.users?.avatar_type}/>}
            <div><div className="article-comment-meta"><strong className="member-author-inline">{comment.users?.nickname||'이동네 회원'}{!isMagazine&&prefs.showLevels&&activities[comment.user_id]&&<MemberBadge points={activityPoints(activities[comment.user_id])}/>}</strong><time dateTime={comment.created_at}>{relativeDate(comment.created_at)}</time></div>{editingComment===comment.id?<div><textarea className="community-input" maxLength={2000} value={editCommentText} onChange={e=>setEditCommentText(e.target.value)}/><button className="member-primary" type="button" disabled={commentBusy||!editCommentText.trim()} onClick={()=>updateComment(comment.id)}>저장</button> <button className="member-secondary" onClick={()=>setEditingComment(null)}>취소</button></div>:<p>{comment.content}</p>}
            {comment.updated_at&&<small className="member-note">수정됨</small>}
            <div className="article-comment-meta">{user&&user.id===comment.user_id&&access?.can_comment&&<><button className="community-text-link" onClick={()=>{setEditingComment(comment.id);setEditCommentText(comment.content)}}>수정</button><button className="community-text-link" disabled={commentBusy} onClick={()=>updateComment(comment.id,true)}>삭제</button></>}{user&&isStaff(role)&&user.id!==comment.user_id&&<button className="community-text-link" disabled={commentBusy} onClick={()=>updateComment(comment.id,true)}>숨김</button>}{user&&user.id!==comment.user_id&&<button className="community-text-link" onClick={()=>reportComment(comment.id)}>신고</button>}</div></div>
          </div>)}
          {!commentsLoading&&!commentsError&&commentCount>commentLimit&&<button type="button" className="member-secondary" onClick={()=>setCommentLimit(n=>n+prefs.commentsPerPage)}>댓글 더 보기 ({Math.min(commentLimit,commentCount)}/{commentCount})</button>}
        </section>

        <div className="article-bottom-navigation"><Link href={backLink} className="community-outline">← {isMagazine?'기사 더 보기':'게시판으로'}</Link>{!isMagazine&&<Link href={editionHref('/write',edition,{category:communityCategory(displayCategory).key==='all'?undefined:displayCategory})} className="community-primary">글쓰기</Link>}</div>
      </div>
      <aside className="article-rail">
        {isMagazine?<><TableOfContents sections={parsed.sections}/><RelatedArticles posts={relatedPosts} edition={edition} loading={relatedLoading}/><div className="article-desktop-expert"><ExpertCard edition={edition} expert={expert}/></div><div className="article-advertise"><Link href="/pricing">이동네 광고 상품 안내 →</Link></div></>:<><section className="article-rail-section"><h2>동네 커뮤니티</h2><p>집과 동네 생활에 관한 질문과 경험을 이웃들과 나누세요.</p><div className="article-board-links"><Link href={boardHref(edition,'qna')}>질문답변 →</Link><Link href={boardHref(edition,'info')}>동네정보 →</Link><Link href={boardHref(edition,'free')}>자유이야기 →</Link><Link href={boardHref(edition,'promo')}>업체홍보 →</Link><Link href="/community-guidelines">운영정책 →</Link></div><Link href={editionHref('/write',edition,{category:'qna'})} className="community-primary">질문하기</Link></section><ExpertCard edition={edition} expert={expert}/></>}
      </aside>
    </div>
  </div>
}

