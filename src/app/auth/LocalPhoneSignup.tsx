'use client'
import { useCallback, useEffect, useRef, useState } from 'react'
import Script from 'next/script'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase-client'
import { normalizeUSPhone, phoneRegion } from '../../../supabase/functions/_shared/local-phone'

const CAPTCHA_KEY=process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY
type Turnstile = {render:(node:HTMLElement,options:Record<string,unknown>)=>string;reset:(id:string)=>void;remove:(id:string)=>void}
function captchaAPI(){return (window as unknown as {turnstile?:Turnstile}).turnstile}
const exceptionLink='mailto:info@edongne.com?subject='+encodeURIComponent('이동네 지역 가입 인증 문의')+'&body='+encodeURIComponent('안녕하세요. 뉴욕·뉴저지에 거주하지만 다른 지역번호를 사용하고 있어 가입 심사를 신청합니다.\n거주 지역 (동네/카운티):\n사용하는 미국 휴대전화 번호:\n\n인증코드, 신분증 사본 등 민감한 정보는 보내지 마세요.')

export default function LocalPhoneSignup(){
  const router=useRouter(),db=createClient()
  const [phone,setPhone]=useState(''),[sentPhone,setSentPhone]=useState<string|null>(null),[code,setCode]=useState('')
  const [token,setToken]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[cooldown,setCooldown]=useState(0),[verified,setVerified]=useState(false)
  const [scriptReady,setScriptReady]=useState(false)
  const captchaNode=useRef<HTMLDivElement>(null),widget=useRef<string|null>(null)
  const formatted=normalizeUSPhone(phone)
  const region=phoneRegion(phone)
  useEffect(()=>{
    if(!CAPTCHA_KEY||!scriptReady||!captchaNode.current||verified)return
    const api=captchaAPI()
    if(!api)return
    setToken('')
    widget.current=api.render(captchaNode.current,{sitekey:CAPTCHA_KEY,callback:(t:string)=>setToken(t),'expired-callback':()=>setToken(''),'error-callback':()=>{setToken('');setMessage('보안 확인을 다시 시도해 주세요.')}})
    return ()=>{if(widget.current!==null){try{api.remove(widget.current)}catch{}widget.current=null}}
  },[scriptReady,verified,!!sentPhone])
  const resetCaptcha=useCallback(()=>{setToken('');if(widget.current!==null)captchaAPI()?.reset(widget.current)},[])
  useEffect(()=>{if(cooldown<=0)return;const timer=window.setTimeout(()=>setCooldown(s=>Math.max(s-1,0)),1000);return()=>window.clearTimeout(timer)},[cooldown])
  async function send(e?:React.FormEvent){
    e?.preventDefault()
    if(!formatted||!token||busy||cooldown||!CAPTCHA_KEY)return
    setBusy(true);setMessage('')
    try {
      const {error}=await db.auth.signInWithOtp({phone:formatted,options:{shouldCreateUser:true,captchaToken:token,channel:'sms'}})
      if(error){setMessage('문자 인증을 시작하지 못했어요. 번호가 유효한지, 지역 가입 자격 또는 별도 승인 상태를 확인해 주세요. 잠시 후 다시 시도하거나 이메일로 문의해 주세요.');return}
      setSentPhone(formatted);setCode('');setCooldown(60);setMessage('문자로 받은 인증번호를 입력해 주세요.')
    }catch{setMessage('인증 서비스를 이용할 수 없습니다. 잠시 후 다시 시도해 주세요.')}finally{resetCaptcha();setBusy(false)}
  }
  async function finishProfile(){
    const {error}=await db.rpc('ensure_phone_member_profile')
    if(error){setMessage('전화번호 인증은 완료됐지만 회원 정보를 저장하지 못했어요. 다시 시도해 주세요.');return}
    const raw=new URLSearchParams(window.location.search).get('next')||'/mypage'
    let next='/mypage'
    try{const target=new URL(raw,window.location.origin);if(target.origin===window.location.origin&&raw.startsWith('/'))next=target.pathname+target.search+target.hash}catch{}
    router.replace(next);router.refresh()
  }
  async function verify(e?:React.FormEvent){
    e?.preventDefault()
    if(busy||!sentPhone||(!verified&&!/^\d{6}$/.test(code)))return
    setBusy(true);setMessage('')
    try{
      if(!verified){
        const {data,error}=await db.auth.verifyOtp({phone:sentPhone,token:code,type:'sms'})
        if(error||!data.session){setMessage('인증번호가 틀렸거나 만료되었습니다. 확인 후 다시 시도해 주세요.');return}
        setVerified(true)
      }
      await finishProfile()
    }catch{setMessage('가입을 완료하지 못했습니다. 잠시 후 다시 시도해 주세요.')}finally{setBusy(false)}
  }
  return <section className="local-phone-signup">
    <div className="local-phone-kicker"><span>NY</span><span>NJ</span> 지역 회원</div>
    <h2>휴대전화로 시작하기</h2>
    <p className="member-note">뉴욕·뉴저지 지역번호의 미국 휴대전화를 인증해 주세요. 타주 번호를 쓰는 지역 주민은 이메일 심사를 먼저 받을 수 있어요.</p>
    {CAPTCHA_KEY&&<Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" strategy="afterInteractive" onReady={()=>setScriptReady(true)} onError={()=>setMessage('보안 확인을 불러오지 못했습니다. 새로고침해 주세요.')}/>}
    {!sentPhone?<form onSubmit={send} className="member-form">
      <label>휴대전화 번호<div className="local-phone-field"><span>+1</span><input type="tel" inputMode="tel" autoComplete="tel-national" placeholder="201 555 0123" maxLength={20} value={phone} onChange={e=>{setPhone(e.target.value);setMessage('')}} required/></div></label>
      {formatted&&<p className="member-note">{region?region==='ny'?'뉴욕 지역번호':'뉴저지 지역번호':'다른 지역번호입니다. 별도 승인을 받은 번호라면 인증할 수 있어요.'}</p>}
      <div ref={captchaNode} aria-label="자동 가입 방지 확인"/>
      {!CAPTCHA_KEY&&<p className="member-note">문자 인증 서비스 준비 중입니다.</p>}
      <button className="member-primary" type="submit" disabled={!formatted||!token||busy||cooldown>0}>{busy?'요청 중…':cooldown>0?cooldown+'초 후 다시 요청':formatted&&!region?'승인받은 번호로 인증':'문자 인증번호 받기'}</button>
    </form>:<form className="member-form" onSubmit={verify}>
      <p className="member-note">인증 대상: {sentPhone.slice(0,5)} ••• {sentPhone.slice(-4)}</p>
      {!verified&&<label>문자 인증번호<input value={code} onChange={e=>setCode(e.target.value.replace(/\D/g,'').slice(0,6))} type="text" inputMode="numeric" autoComplete="one-time-code" placeholder="6자리 숫자" maxLength={6} required/></label>}
      <button className="member-primary" type="submit" disabled={busy||(!verified&&code.length!==6)}>{busy?'확인 중…':verified?'회원 정보 다시 저장':'인증하고 계속하기'}</button>
      {!verified&&<><div ref={captchaNode} aria-label="자동 가입 방지 확인"/><button className="member-secondary" type="button" onClick={()=>send()} disabled={busy||cooldown>0||!token}>{cooldown>0?cooldown+'초 후 다시 보내기':'인증번호 다시 보내기'}</button><button type="button" className="community-text-link" onClick={()=>{setSentPhone(null);setCode('');setMessage('');resetCaptcha()}}>번호 변경</button></>}
    </form>}
    <p className="member-note">인증번호를 요청하면 로그인·가입 확인용 문자 메시지를 받게 됩니다. 통신사 요금이 적용될 수 있어요.</p>
    {message&&<p role="status" className="local-auth-message">{message}</p>}
    <div className="local-phone-exception"><strong>지역번호가 다르신가요?</strong><p>뉴욕·뉴저지 거주 중이지만 타주 번호를 사용한다면 이메일로 별도 인증을 신청해 주세요. 확인 후 승인된 번호로 문자 인증을 받으실 수 있어요.</p><a href={exceptionLink}>별도 가입 인증 신청 →</a></div>
  </section>
}
