'use client'

import {useState} from 'react'
import Link from 'next/link'
import {ADVERTISING_EMAIL} from '@/lib/advertising'
import {BUSINESS_FIELDS,REGIONS,INQUIRY_TOPICS,EMPTY_INQUIRY,commercial,validateInquiry,type InquiryForm} from '@/lib/inquiries'
import styles from './contact.module.css'

const OPTIONS=[{value:'business_register',label:'전문가 등록',description:'운영팀의 도움으로 전문가 프로필을 등록하세요.'},{value:'advertising',label:'광고 상담',description:'지역 고객에게 사업을 알리고 싶어요.'},{value:'partnership',label:'콘텐츠 협업',description:'기사·기고·콘텐츠를 함께 만들고 싶어요.'}]
export default function ContactForm({initialTopic}:{initialTopic:string}){
  const [form,setForm]=useState<InquiryForm>({...EMPTY_INQUIRY,topic:initialTopic})
  const [submitting,setSubmitting]=useState(false)
  const [submitted,setSubmitted]=useState(false)
  const [error,setError]=useState('')
  const expert=form.topic==='business_register'
  const isCommercial=commercial(form.topic)
  function update<K extends keyof InquiryForm>(key:K,value:InquiryForm[K]){setForm(f=>({...f,[key]:value}));setError('')}
  async function submit(e:React.FormEvent){
    e.preventDefault()
    if(submitting)return
    const validation=validateInquiry(form)
    if(!validation.ok){setError(validation.error);return}
    setSubmitting(true);setError('')
    try{
      const res=await fetch('/api/contact',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(form)})
      const data=await res.json()
      if(!res.ok||!data.success){setError(data.error||'접수에 실패했습니다. 다시 시도해주세요.');return}
      setSubmitted(true)
    }catch{setError('접수에 실패했습니다. 다시 시도하거나 이메일로 문의해주세요.')}
    finally{setSubmitting(false)}
  }
  const label=(text:string,required=false)=><span>{text}{required&&<span className={styles.required}> *</span>}</span>
  if(submitted)return <div className={`mag-wrap ${styles.success}`} role="status"><span className={styles.eyebrow}>접수 완료</span><h1>문의가 접수되었습니다.</h1><p>이동네 운영팀이 내용을 확인하고 입력해주신 이메일로 연락드리겠습니다.</p><Link href="/" className="service-primary">홈으로 돌아가기</Link><p className={styles.note}>추가 문의: <a href={`mailto:${ADVERTISING_EMAIL}`}>{ADVERTISING_EMAIL}</a></p></div>
  return <div className={`mag-wrap ${styles.page}`}>
    <header className={styles.heading}><p className={styles.eyebrow}>이동네 · 문의 및 제휴</p><h1>이동네와 함께하세요.</h1><p>전문가 등록부터 광고, 콘텐츠 협업까지. 필요한 내용을 남겨주시면 운영팀이 직접 확인하고 연락드립니다.</p></header>
    <div className={styles.layout}>
      <main>
        <form onSubmit={submit} className={styles.form}>
          <fieldset disabled={submitting} className={styles.fieldset}>
            <legend>어떤 문의를 하시나요?</legend>
            <div className={styles.options}>{OPTIONS.map(option=><button key={option.value} type="button" aria-pressed={form.topic===option.value} onClick={()=>update('topic',option.value)} className={form.topic===option.value?styles.active:''}><strong>{option.label}</strong><small>{option.description}</small></button>)}</div>
            <label className={styles.field}>{label('문의 유형',true)}<select required value={form.topic} onChange={e=>update('topic',e.target.value)}><option value="" disabled>문의 유형을 선택해주세요</option>{INQUIRY_TOPICS.map(t=><option key={t.value} value={t.value}>{t.label}</option>)}</select></label>
          </fieldset>
          <fieldset disabled={submitting} className={styles.fieldset}>
            <legend>연락처</legend>
            <div className={styles.grid}>
              <label className={styles.field}>{label('이름',true)}<input required autoComplete="name" maxLength={100} value={form.name} onChange={e=>update('name',e.target.value)} placeholder="성함"/></label>
              <label className={styles.field}>{label('이메일',true)}<input required type="email" autoComplete="email" maxLength={254} value={form.email} onChange={e=>update('email',e.target.value)} placeholder="name@example.com"/></label>
              <label className={styles.field}>{label('전화번호 (선택)')}<input type="tel" autoComplete="tel" maxLength={60} value={form.phone} onChange={e=>update('phone',e.target.value)} placeholder="201-000-0000"/></label>
              {isCommercial&&<label className={styles.field}>{label('업체·브랜드명',true)}<input required autoComplete="organization" maxLength={150} value={form.company} onChange={e=>update('company',e.target.value)}/></label>}
            </div>
          </fieldset>
          {isCommercial&&<fieldset disabled={submitting} className={styles.fieldset}>
            <legend>{expert?'전문가 프로필 정보':'사업 정보'}</legend>
            <div className={styles.grid}>
              {expert&&<label className={styles.field}>{label('전문 분야',true)}<select required value={form.specialty} onChange={e=>update('specialty',e.target.value)}><option value="">선택해주세요</option>{BUSINESS_FIELDS.map(f=><option key={f.value} value={f.value}>{f.label}</option>)}</select></label>}
              <label className={styles.field}>{label('활동 지역',true)}<select required value={form.region} onChange={e=>update('region',e.target.value)}><option value="">선택해주세요</option>{REGIONS.map(r=><option key={r.value} value={r.value}>{r.label}</option>)}</select></label>
              <label className={styles.field}>{label('주요 활동 동네 (선택)')}<input maxLength={250} value={form.towns} onChange={e=>update('towns',e.target.value)} placeholder="예: 포트리, 맨해튼"/></label>
              <label className={styles.field}>{label('웹사이트 / 프로필 링크 (선택)')}<input type="url" maxLength={500} value={form.website} onChange={e=>update('website',e.target.value)} placeholder="https://"/></label>
              {expert&&<label className={styles.field}>{label('전문 면허 번호 (해당 시)')}<input maxLength={150} value={form.license} onChange={e=>update('license',e.target.value)} placeholder="주 및 공개 조회용 면허 번호"/></label>}
            </div>
          </fieldset>}
          <fieldset disabled={submitting} className={styles.fieldset}>
            <legend>{expert?'전문가 소개':'문의 내용'}</legend>
            <label className={styles.field}>{label(expert?'전문 분야, 경력 및 고객에게 소개하고 싶은 내용':'자세한 문의 내용',true)}<textarea rows={6} required maxLength={4000} value={form.message} onChange={e=>update('message',e.target.value)} placeholder={expert?'주요 서비스, 활동 지역과 소개 문구를 남겨주세요.':'어떤 도움이나 협업을 원하시는지 알려주세요.'}/><small>{form.message.length.toLocaleString()} / 4,000자 · 민감한 개인정보나 신분증 정보는 입력하지 마세요.</small></label>
          </fieldset>
          <label className={styles.trap} aria-hidden="true">웹사이트 확인<input tabIndex={-1} autoComplete="off" value={form.websiteTrap} onChange={e=>update('websiteTrap',e.target.value)}/></label>
          <div className={styles.consent}>
            <label><input type="checkbox" required checked={form.consent} onChange={e=>update('consent',e.target.checked)}/><span>문의 처리 목적의 개인정보 수집·이용에 동의합니다. (필수) <Link href="/privacy" target="_blank">개인정보처리방침</Link></span></label>
            {expert&&<label><input type="checkbox" checked={form.publicationConsent} onChange={e=>update('publicationConsent',e.target.checked)}/><span>전문가 소개 페이지 공개를 희망합니다. (선택 · 등록 전 최종 확인)</span></label>}
          </div>
          {error&&<p className={styles.error} role="alert">{error}</p>}
          <button className={styles.submit} type="submit" disabled={submitting}>{submitting?'접수 중…':'문의 접수하기'} <span aria-hidden="true">↗</span></button>
        </form>
      </main>
      <aside className={styles.aside}><h2>문의 후 진행</h2><ol><li><strong>문의 접수</strong><p>작성하신 내용은 운영팀이 확인합니다.</p></li><li><strong>개별 상담</strong><p>입력한 이메일로 필요한 정보를 안내합니다.</p></li><li><strong>확인 후 진행</strong><p>전문가 프로필은 내용과 공개 동의를 확인한 후 등록합니다.</p></li></ol><div className={styles.contact}><h3>이메일로 문의</h3><a href={`mailto:${ADVERTISING_EMAIL}`}>{ADVERTISING_EMAIL}</a><Link href="/pricing">광고·제휴 안내 →</Link></div></aside>
    </div>
  </div>
}
