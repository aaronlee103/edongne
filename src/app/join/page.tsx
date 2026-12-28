'use client'
import Link from 'next/link'
import {useEffect,useState} from 'react'
import {useRouter} from 'next/navigation'
import {createClient} from '@/lib/supabase-client'
import {getMemberStatus,memberStatusMessage,type MemberStatus} from '@/lib/member-governance'

export default function JoinPage(){
  const router=useRouter();const db=createClient()
  const [status,setStatus]=useState<MemberStatus|null>(null)
  const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[message,setMessage]=useState('')
  const [state,setState]=useState('NJ'),[town,setTown]=useState(''),[social,setSocial]=useState(''),[intro,setIntro]=useState(''),[agreed,setAgreed]=useState(false)
  useEffect(()=>{let alive=true;(async()=>{const {data:{user}}=await db.auth.getUser();if(!alive)return;if(!user){router.replace('/auth?next=%2Fjoin');return}const s=await getMemberStatus(db);if(alive){setStatus(s);setLoading(false)}})();return()=>{alive=false}},[db,router])
  async function submit(e:React.FormEvent){e.preventDefault();if(busy||!agreed||!town.trim())return;setBusy(true);setMessage('')
    try{const {error}=await db.rpc('submit_member_application',{s:state,t:town,social_handle:social,intro,agreed});if(error)throw error;setStatus(await getMemberStatus(db));setMessage('신청이 접수되었습니다.')}
    catch(e:any){setMessage(e?.message||'신청하지 못했습니다. 다시 시도해 주세요.')}finally{setBusy(false)}}
  return <main className="mag-wrap community-write member-dashboard"><div className="community-page-header"><div><h1>우리 동네의 새로운 이웃</h1><p>뉴욕·뉴저지에 거주하는 이웃을 위한 커뮤니티입니다.</p></div></div>
    {loading?<p className="member-note">회원 정보를 확인하고 있어요.</p>:!status?<section className="member-panel"><p>{memberStatusMessage(null)}</p><Link href="/contact" className="member-secondary">문의하기</Link></section>:
    status.status==='unsubmitted'||status.status==='rejected'?<form className="member-panel member-form" onSubmit={submit}><h2>이웃 가입 신청</h2><p className="member-note">이메일이 확인된 로그인 계정으로 신청합니다. 작성한 지역·소셜 정보는 관리자만 확인하며 다른 회원에게 공개하지 않습니다.</p>
      <label>거주 지역<select value={state} onChange={e=>setState(e.target.value)}><option value="NJ">뉴저지</option><option value="NY">뉴욕</option></select></label>
      <label>거주하는 동네<input required maxLength={100} value={town} onChange={e=>setTown(e.target.value)} placeholder="예: Fort Lee"/></label>
      <label>스레드 또는 인스타그램 (선택)<input maxLength={300} value={social} onChange={e=>setSocial(e.target.value)} placeholder="@username 또는 프로필 주소"/></label>
      <label>간단한 자기소개 (선택)<textarea className="community-input" rows={3} maxLength={500} value={intro} onChange={e=>setIntro(e.target.value)} placeholder="동네 생활과 관심사를 알려주세요."/></label>
      <div className="community-policy-note"><p>첫 30일 동안 댓글 중심으로 활동할 수 있습니다. 운영정책 위반 글·댓글은 숨김 또는 삭제되며 포인트 차감과 이용 제한이 적용될 수 있습니다.</p><p><Link href="/community-guidelines" target="_blank">커뮤니티 운영정책</Link> · <Link href="/privacy" target="_blank">개인정보처리방침</Link></p>
      <label className="community-policy-check"><input type="checkbox" required checked={agreed} onChange={e=>setAgreed(e.target.checked)}/> 위 내용을 읽고 동의합니다.</label></div>
      <button className="member-primary" disabled={busy||!agreed||!town.trim()}>{busy?'신청 중…':'가입 신청하기'}</button><p role="status">{message}</p>
    </form>:<section className="member-panel"><h2>{status.status==='approved'?'이웃 가입이 완료되었습니다':'가입 신청을 검토하고 있어요'}</h2><p>{memberStatusMessage(status)}</p><p role="status">{message}</p><div className="member-form-actions"><Link href="/mypage" className="member-primary">내 동네</Link><Link href="/board" className="member-secondary">게시판 둘러보기</Link></div></section>}
  </main>
}
