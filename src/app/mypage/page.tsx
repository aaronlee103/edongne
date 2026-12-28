'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase-client'
import { MemberAvatar, MemberBadge } from '@/components/MemberBadge'
import { activityPoints, levelProgress, type MemberActivity } from '@/lib/member-level'
import { useMemberPreferences, saveMemberPreferences, DEFAULT_MEMBER_PREFERENCES, type MemberPreferences } from '@/lib/member-preferences'
import { ownMemberActivity } from '@/lib/member-activity'
import { prepareAvatar, ownsAvatar } from '@/lib/member-photo'
import { MASCOTS, mascotFor, mascotType, legacyMascotAnimal, type MascotKey } from '@/lib/member-mascots'
import { getMemberStatus,memberStatusMessage,type MemberStatus } from '@/lib/member-governance'
import { communityTitle } from '@/lib/community'

const TABS = [['posts','내가 쓴 글'],['comments','내 댓글'],['bookmarks','저장한 글'],['profile','프로필'],['settings','환경설정']] as const
type Tab=typeof TABS[number][0]
const ROLE_LABEL:Record<string,string>={super:'슈퍼관리자',editor:'에디터',business:'업체회원',user:'일반회원'}
const date=(s:string)=>new Intl.DateTimeFormat('ko-KR',{dateStyle:'medium',timeZone:'America/New_York'}).format(new Date(s))
const LIMIT=30

export default function MyPage(){
  const router=useRouter()
  const db=createClient()
  const [tab,setTab]=useState<Tab>('posts')
  const [profile,setProfile]=useState<any>(null)
  const [loading,setLoading]=useState(true)
  const [profileError,setProfileError]=useState(false)
  const [access,setAccess]=useState<MemberStatus|null>(null)
  const [activity,setActivity]=useState<MemberActivity|null>(null)
  const [activityLoading,setActivityLoading]=useState(true)
  const [nickname,setNickname]=useState('')
  const [photoBlob,setPhotoBlob]=useState<Blob|null>(null)
  const [photoPreview,setPhotoPreview]=useState<string|null>(null)
  const [resetPhoto,setResetPhoto]=useState(false)
  const [selectedMascot,setSelectedMascot]=useState<MascotKey>('dog')
  const [photoBusy,setPhotoBusy]=useState(false)
  useEffect(()=>{if(!photoBlob){setPhotoPreview(null);return}const url=URL.createObjectURL(photoBlob);setPhotoPreview(url);return()=>URL.revokeObjectURL(url)},[photoBlob])
  const [saving,setSaving]=useState(false)
  const [profileMsg,setProfileMsg]=useState('')
  const prefs=useMemberPreferences()
  const [draft,setDraft]=useState<MemberPreferences>(prefs)
  const [settingsMsg,setSettingsMsg]=useState('')
  const [rows,setRows]=useState<any[]>([])
  const [listLoading,setListLoading]=useState(true)
  const [listError,setListError]=useState(false)
  const [limit,setLimit]=useState(LIMIT)
  const [removeBusy,setRemoveBusy]=useState<string|null>(null)
  const [listMsg,setListMsg]=useState('')
  useEffect(()=>setDraft(prefs),[prefs])

  useEffect(()=>{
    let active=true
    async function load(){
      try{
        const {data:{user},error:authError}=await db.auth.getUser()
        if(!active)return
        if(!user){if(authError&&authError.name!=='AuthSessionMissingError'){setProfileError(true);return}router.replace('/auth?next=%2Fmypage');return}
        const fields='id,nickname,avatar_animal,avatar_type,avatar_path,role,created_at'
        const {data,error}=await db.from('users').select(fields).eq('id',user.id).single()

        if(!active)return
        if(error||!data){setProfileError(true);return}
        setProfile({...data,email:user.email});setNickname(data.nickname||'');setSelectedMascot(mascotFor(data.avatar_type).key)
        setLoading(false)
        const a=await ownMemberActivity(db,user.id)
        if(active){setActivity(a);setActivityLoading(false);setAccess(await getMemberStatus(db))}
      }catch{if(active)setProfileError(true)}finally{if(active)setLoading(false)}
    }
    load();return()=>{active=false}
  },[db,router])

  useEffect(()=>{
    if(!profile?.id||tab==='profile'||tab==='settings')return
    let active=true
    setListLoading(true);setListError(false);setRows([]);setListMsg('')
    async function load(){
      try{
        const id=profile.id
        const query=tab==='posts'?db.from('posts').select('id,title,category,created_at,views').eq('user_id',id):
          tab==='comments'?db.from('comments').select('id,content,created_at,post:posts(id,title)').eq('user_id',id):
          db.from('bookmarks').select('id,created_at,post:posts(id,title,category)').eq('user_id',id)
        const {data,error}=await query.order('created_at',{ascending:false}).limit(limit+1)
        if(active){setRows(data||[]);setListError(!!error)}
      }catch{if(active)setListError(true)}finally{if(active)setListLoading(false)}
    }
    load();return()=>{active=false}
  },[db,profile?.id,tab,limit])

  async function choosePhoto(file:File){
    setPhotoBusy(true);setProfileMsg('')
    try{setPhotoBlob(await prepareAvatar(file));setResetPhoto(false)}
    catch(e){setProfileMsg(e instanceof Error?e.message:'이미지를 불러오지 못했습니다.')}
    finally{setPhotoBusy(false)}
  }
  function chooseMascot(key:MascotKey){
    setSelectedMascot(key);setPhotoBlob(null);setResetPhoto(true);
    setProfileMsg('저장을 누르면 선택한 캐릭터가 적용됩니다.')
  }
  async function saveProfile(e:React.FormEvent){
    e.preventDefault()
    const name=nickname.trim()
    if(!profile||!name||saving||photoBusy)return
    setSaving(true);setProfileMsg('')
    try{
      const {data,error:duplicateError}=await db.from('users').select('id').eq('nickname',name).neq('id',profile.id).limit(1)
      if(duplicateError)throw duplicateError
      if(data?.length){setProfileMsg('이미 사용 중인 닉네임입니다.');return}
      let nextPath=resetPhoto?null:profile.avatar_path
      if(photoBlob){
        nextPath=profile.id+'/'+crypto.randomUUID()+'.jpg'
        const {error:uploadError}=await db.storage.from('avatars').upload(nextPath,photoBlob,{contentType:'image/jpeg',cacheControl:'3600',upsert:false})
        if(uploadError)throw uploadError
      }
      const {data:updated,error}=await db.from('users').update({nickname:name,avatar_animal:legacyMascotAnimal(selectedMascot),avatar_type:mascotType(selectedMascot),avatar_path:nextPath}).eq('id',profile.id).select('id,nickname,avatar_animal,avatar_type,avatar_path').single()
      if(error||!updated)throw error||new Error('update failed')
      setProfile((p:any)=>({...p,...updated}));setPhotoBlob(null);setResetPhoto(false);setProfileMsg('프로필을 저장했습니다.')
      if(profile.avatar_path!==nextPath&&ownsAvatar(profile.avatar_path,profile.id)){
        const {error:cleanupError}=await db.storage.from('avatars').remove([profile.avatar_path])
        if(cleanupError)setProfileMsg('프로필은 저장했지만 이전 사진을 정리하지 못했습니다. 문의해 주세요.')
      }
    }catch{setProfileMsg('저장하지 못했습니다. 잠시 후 다시 시도해 주세요.')}finally{setSaving(false)}
  }
  async function removeBookmark(id:string){
    if(!profile||removeBusy)return
    setRemoveBusy(id);setListMsg('')
    try{
      const {error}=await db.from('bookmarks').delete().eq('id',id).eq('user_id',profile.id)
      if(error)throw error
      setRows(r=>r.filter(b=>b.id!==id));setListMsg('저장한 글에서 삭제했습니다.')
    }catch{setListMsg('삭제하지 못했습니다. 다시 시도해 주세요.')}finally{setRemoveBusy(null)}
  }
  if(loading)return <main className="mag-wrap member-dashboard"><p className="member-note" role="status">내 동네를 불러오는 중입니다…</p></main>
  if(profileError||!profile)return <main className="mag-wrap member-dashboard"><h1>마이페이지</h1><p>회원 정보를 불러오지 못했습니다.</p><button className="member-secondary" onClick={()=>window.location.reload()}>다시 시도</button></main>
  const progress=activity?levelProgress(activityPoints(activity)):null
  const score=activity?activityPoints(activity):null
  return <main className="mag-wrap member-dashboard">
    <header className="member-heading"><div><h1>내 동네</h1><p>나의 활동과 관심사를 한곳에서 관리하세요.</p></div><Link href="/board" className="member-secondary">커뮤니티로 →</Link></header>
    <section className="member-panel"><h2>커뮤니티 활동 권한</h2><p>{memberStatusMessage(access)}</p>{access?.suspended_until&&Date.parse(access.suspended_until)>Date.now()&&<p>제한 종료: {date(access.suspended_until)}</p>}{access?.status!=='approved'&&<Link href="/join" className="member-secondary">가입 상태 확인 →</Link>} {access?.blocked&&<Link href="/contact">재심사 문의</Link>}</section>
    <section className="member-profile-hero">
      <div className="member-profile-person"><MemberAvatar path={profile.avatar_path} avatarType={profile.avatar_type} large/><div><h2>{profile.nickname}님, 반가워요.</h2><p>{ROLE_LABEL[profile.role]||'회원'} · {date(profile.created_at)} 가입</p>{progress&&<MemberBadge points={progress.points} withName/>}</div></div>
      <div className="member-progress">
        <div className="member-progress-title"><strong>나의 동네 레벨</strong><Link href="/levels">레벨 안내 →</Link></div>
        {progress?<><div className="member-point-line"><span>{progress.current.name}</span><strong>{(score??0).toLocaleString('ko-KR')} <small>P</small></strong></div><div className="member-progress-track" role="progressbar" aria-label="다음 레벨까지 진행률" aria-valuenow={progress.percent} aria-valuemin={0} aria-valuemax={100}><span style={{width:progress.percent+'%',background:progress.current.color}}/></div><p>{progress.next?<>다음 레벨 <b>{progress.next.name}</b>까지 {progress.remaining.toLocaleString('ko-KR')} P</>:'최고 레벨에 도달했어요!'}</p></>:<p role="status">{activityLoading?'활동 기록을 확인하고 있어요.':'활동 점수를 불러오지 못했습니다. 잠시 후 다시 방문해 주세요.'}</p>}
      </div>
    </section>
    <div className="member-stats"><div><span>공개 커뮤니티 글</span><strong>{activity?activity.posts.toLocaleString('ko-KR'):'—'}</strong></div><div><span>공개 댓글·답변</span><strong>{activity?activity.comments.toLocaleString('ko-KR'):'—'}</strong></div><div><span>나의 활동 포인트</span><strong>{progress?(score??0).toLocaleString('ko-KR')+' P':'—'}</strong></div></div>
    <nav className="member-tabs" aria-label="마이페이지 메뉴">{TABS.map(([key,label])=><button type="button" key={key} aria-current={tab===key?'page':undefined} className={tab===key?'selected':''} onClick={()=>{if(key!==tab){setTab(key);setLimit(LIMIT);setRows([]);setListLoading(true)}}}>{label}</button>)}</nav>
    <section className="member-panel member-tab-panel">
      {tab==='profile'?<form className="member-form" onSubmit={saveProfile}>
        <h2>내 프로필</h2><p className="member-note">닉네임과 프로필 사진은 커뮤니티에 공개됩니다.</p>
        <label>닉네임<input value={nickname} onChange={e=>{setNickname(e.target.value);setProfileMsg('')}} maxLength={20} required/></label>
        <div><strong>프로필 사진</strong><div className="member-photo-editor">
          {photoBlob&&photoPreview?<img className="member-avatar-preview" src={photoPreview} alt="변경할 프로필 사진 미리보기" width={88} height={88}/>:<MemberAvatar path={resetPhoto?null:profile.avatar_path} avatarType={mascotType(selectedMascot)} large/>}
          <div><label className="member-secondary member-photo-picker">{photoBusy?'사진 준비 중…':'내 사진 선택'}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={saving||photoBusy} onChange={e=>{const f=e.target.files?.[0];e.target.value='';if(f)void choosePhoto(f)}}/></label>
          <button type="button" className="member-secondary" disabled={saving||photoBusy} onClick={()=>chooseMascot('dog')}>기본 아이콘으로</button></div>
        </div><p className="member-note">JPG·PNG·WebP, 최대 10MB. 정사각형으로 자동 조정됩니다. 공개해도 되는 이미지만 선택해 주세요.</p></div>
        <fieldset className="member-mascot-selector">
          <legend>이동네 친구들</legend>
          <p className="member-note">마음에 드는 캐릭터를 프로필로 선택하세요.</p>
          <div className="member-avatar-grid">
            {MASCOTS.map(m=>{
              const selected=!photoBlob&&(resetPhoto||!profile.avatar_path)&&selectedMascot===m.key
              return <button type="button" key={m.key} aria-pressed={selected} disabled={saving||photoBusy} onClick={()=>chooseMascot(m.key)}>
                <span className="member-mascot-check" aria-hidden="true">{selected?'✓':''}</span>
                <MemberAvatar avatarType={mascotType(m.key)} large/><span>{m.label}</span>
              </button>
            })}
          </div>
        </fieldset>
        <div><strong>로그인 계정</strong><p className="member-note">{profile.email||'—'}</p></div><div className="member-form-actions"><button className="member-primary" type="submit" disabled={saving||photoBusy||!nickname.trim()}>{saving?'저장 중…':'프로필 저장'}</button><span role="status">{profileMsg}</span></div>
      </form>:tab==='settings'?<form className="member-form" onSubmit={e=>{e.preventDefault();setSettingsMsg(saveMemberPreferences(draft)?'환경설정을 저장했습니다.':'이 브라우저에서 설정을 저장하지 못했습니다.')}}>
        <h2>환경설정</h2><p className="member-note">현재 브라우저에 저장되는 게시판 표시 설정입니다.</p>
        <div className="member-settings-list">
          {([['showAvatars','프로필 사진 표시','게시판과 댓글의 프로필 사진을 표시합니다.'],['showLevels','동네 레벨 표시','글쓴이와 댓글 작성자의 레벨 배지를 표시합니다.'],['showPreviews','게시글 미리보기','게시판 제목 아래에 본문 일부를 보여줍니다.']] as const).map(([key,label,desc])=><label key={key} className="member-setting-row"><span><b>{label}</b><small>{desc}</small></span><input className="member-switch" type="checkbox" checked={draft[key]} onChange={e=>setDraft(d=>({...d,[key]:e.target.checked}))}/></label>)}
          <label className="member-setting-row"><span><b>댓글 표시 개수</b><small>글 상세에서 처음 표시할 댓글 수</small></span><select value={draft.commentsPerPage} onChange={e=>setDraft(d=>({...d,commentsPerPage:Number(e.target.value) as MemberPreferences['commentsPerPage']}))}>{[10,25,50].map(n=><option key={n} value={n}>{n}개</option>)}</select></label>
          <label className="member-setting-row"><span><b>게시판 기본 정렬</b><small>커뮤니티를 처음 열었을 때 정렬 방식</small></span><select value={draft.boardSort} onChange={e=>setDraft(d=>({...d,boardSort:e.target.value as MemberPreferences['boardSort']}))}><option value="latest">최신순</option><option value="replies">댓글 많은 순</option></select></label>
        </div><div className="member-form-actions"><button type="submit" className="member-primary">환경설정 저장</button><button type="button" className="member-secondary" onClick={()=>{setDraft(DEFAULT_MEMBER_PREFERENCES);setSettingsMsg('기본값으로 되돌렸습니다. 저장을 눌러 적용하세요.')}}>기본값</button><span role="status">{settingsMsg}</span></div>
      </form>:<>
        <div className="member-panel-title"><h2>{TABS.find(t=>t[0]===tab)?.[1]}</h2>{tab==='posts'&&<Link href="/write" className="member-secondary">글쓰기</Link>}</div>
        {listLoading?<p className="member-note" role="status">불러오는 중…</p>:listError?<p className="member-note">목록을 불러오지 못했습니다. 탭을 다시 열어 주세요.</p>:rows.length===0?<div className="member-empty"><MemberAvatar large/><strong>{tab==='posts'?'첫 동네 이야기를 남겨보세요.':tab==='comments'?'이웃에게 첫 댓글을 남겨보세요.':'관심 있는 글을 저장해 보세요.'}</strong><Link href="/board" className="member-secondary">커뮤니티 둘러보기</Link></div>:<div className="member-activity-list">{rows.slice(0,limit).map(row=>{
          const post=tab==='posts'?row:row.post
          const title=tab==='comments'?row.content:post?.title?communityTitle(post.title):'삭제되었거나 볼 수 없는 글'
          return <div key={row.id} className="member-activity-row"><div>{post?.id?<Link href={'/post/'+post.id+(tab==='comments'?'#article-comments':'')}>{title}</Link>:<strong>{title}</strong>}<small>{date(row.created_at)}{tab==='comments'&&post?.title?' · '+communityTitle(post.title):tab==='posts'?' · 조회 '+(row.views||0):''}</small></div>{tab==='bookmarks'&&<button type="button" className="member-secondary" disabled={removeBusy!==null} onClick={()=>removeBookmark(row.id)}>{removeBusy===row.id?'삭제 중…':'저장 취소'}</button>}</div>
        })}</div>}{!listLoading&&!listError&&rows.length>limit&&<button type="button" className="member-secondary" onClick={()=>setLimit(n=>n+LIMIT)}>더 보기</button>}{listMsg&&<p role="status" className="member-note">{listMsg}</p>}
      </>}
    </section>
    <p className="member-note">포인트는 공개 커뮤니티 활동을 기준으로 계산됩니다. 업체홍보 제외. <Link href="/levels">레벨 안내</Link> · <Link href="/community-guidelines">운영정책</Link></p>
  </main>
}
