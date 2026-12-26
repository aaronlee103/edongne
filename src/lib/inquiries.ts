export const INQUIRY_TOPICS = [
  {value:'business_register',label:'전문가·업체 등록'},
  {value:'advertising',label:'매거진 광고 상담'},
  {value:'partnership',label:'콘텐츠 제휴·협업'},
  {value:'plan_upgrade',label:'광고 및 이용 변경'},
  {value:'web_development',label:'웹사이트 제작'},
  {value:'bug_report',label:'오류 신고·기능 건의'},
  {value:'account',label:'계정 관련'},
  {value:'other',label:'기타 문의'},
] as const
export const TOPIC_LABELS:Record<string,string>=Object.fromEntries(INQUIRY_TOPICS.map(t=>[t.value,t.label]))
export const BUSINESS_FIELDS = [
  {value:'realtor',label:'부동산 에이전트'},
  {value:'builder',label:'건축·인테리어'},
  {value:'lawyer',label:'변호사'},
  {value:'mortgage',label:'주택융자'},
  {value:'mover',label:'이사'},
  {value:'other',label:'기타'},
] as const
export const REGIONS = [{value:'NY',label:'뉴욕'},{value:'NJ',label:'뉴저지'},{value:'BOTH',label:'뉴욕·뉴저지'}] as const
export function commercial(topic:string){return ['business_register','advertising','partnership','plan_upgrade'].includes(topic)}
export const EMPTY_INQUIRY = {topic:'',name:'',email:'',phone:'',company:'',specialty:'',region:'',towns:'',website:'',license:'',message:'',consent:false,publicationConsent:false,websiteTrap:''}
export type InquiryForm = typeof EMPTY_INQUIRY
export type InquiryRow={id:string;name:string;email:string;phone:string|null;topic:string;message:string;status:string|null;created_at:string}
export function validateInquiry(raw:unknown):{ok:true;value:InquiryForm;message:string}|{ok:false;error:string} {
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return {ok:false,error:'잘못된 요청입니다.'}
  const source=raw as Record<string,unknown>
  const form={...EMPTY_INQUIRY}
  const lengths:Record<string,number>={topic:40,name:100,email:254,phone:60,company:150,specialty:40,region:10,towns:250,website:500,license:150,message:4000,websiteTrap:100}
  for(const key of Object.keys(lengths)){
    if(source[key]!==undefined&&typeof source[key]!=='string')return {ok:false,error:'입력 형식을 확인해주세요.'}
    const value=String(source[key]??'').trim()
    if(value.length>lengths[key])return {ok:false,error:'입력 내용이 너무 깁니다.'}
    Object.assign(form,{[key]:value})
  }
  form.consent=source.consent===true
  form.publicationConsent=source.publicationConsent===true
  if(form.websiteTrap)return {ok:false,error:'요청을 처리할 수 없습니다.'}
  if(!INQUIRY_TOPICS.some(t=>t.value===form.topic)||!form.name||!/^\S+@[^\s@]+\.[^\s@]+$/.test(form.email)||/[\r\n]/.test(form.email)||!form.message||!form.consent)return {ok:false,error:'이름, 이메일, 문의 유형, 내용 및 개인정보 동의를 확인해주세요.'}
  if(commercial(form.topic)){
    if(!form.company||!REGIONS.some(r=>r.value===form.region))return {ok:false,error:'업체명과 활동 지역을 선택해주세요.'}
    if(form.topic==='business_register'&&!BUSINESS_FIELDS.some(f=>f.value===form.specialty))return {ok:false,error:'전문 분야를 선택해주세요.'}
    if(form.website){
      try {const url=new URL(form.website);if(!['https:','http:'].includes(url.protocol)||url.username||url.password)throw Error()}
      catch{return {ok:false,error:'웹사이트 주소는 https:// 또는 http://로 시작해야 합니다.'}}
    }
  }
  const structured=commercial(form.topic)?[
    ['업체·브랜드명',form.company],
    ['전문 분야',BUSINESS_FIELDS.find(f=>f.value===form.specialty)?.label||''],
    ['활동 지역',REGIONS.find(r=>r.value===form.region)?.label||''],
    ['활동 동네',form.towns],
    ['웹사이트 / 프로필',form.website],
    ['면허 번호 (선택)',form.license],
    ['프로필 공개 의향',form.topic==='business_register'?(form.publicationConsent?'있음 · 공개 전 최종 확인 필요':'아직 없음 · 공개 금지'):''],
  ].filter(([,v])=>v).map(([k,v])=>k+': '+v):[]
  const message=[...structured,'개인정보 수집·문의 처리 동의: 예','',form.topic==='business_register'?'전문가 소개 / 요청 사항':'문의 내용',form.message].join('\n')
  return {ok:true,value:form,message}
}
