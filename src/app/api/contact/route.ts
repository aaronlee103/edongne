import {NextResponse} from 'next/server'
import {createClient} from '@supabase/supabase-js'
import {validateInquiry,TOPIC_LABELS} from '@/lib/inquiries'
import {ADVERTISING_EMAIL} from '@/lib/advertising'

export async function POST(request:Request){
  try{
    const length=Number(request.headers.get('content-length')||0)
    if(length>32768)return NextResponse.json({error:'요청이 너무 큽니다.'},{status:413})
    const raw=await request.text()
    if(raw.length>32768)return NextResponse.json({error:'요청이 너무 큽니다.'},{status:413})
    let body:unknown
    try{body=JSON.parse(raw)}catch{return NextResponse.json({error:'잘못된 요청입니다.'},{status:400})}
    const validation=validateInquiry(body)
    if(!validation.ok)return NextResponse.json({error:validation.error},{status:400})
    const {name,email,phone,topic}=validation.value
    const supabase=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.SUPABASE_SERVICE_ROLE_KEY||process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,{auth:{persistSession:false}})
    const {error}=await supabase.from('inquiries').insert({name,email,phone,topic,message:validation.message})
    if(error){console.error('Inquiry insert failed:',error.code);return NextResponse.json({error:'문의를 저장하지 못했습니다. 다시 시도해주세요.'},{status:500})}
    // The admin database is the source of truth. Notification failure must not
    // cause duplicate submissions or return a false failure after saving.
    const key=process.env.RESEND_API_KEY
    if(key){
      try{
        const res=await fetch('https://api.resend.com/emails',{
          method:'POST',
          headers:{Authorization:`Bearer ${key}`,'Content-Type':'application/json'},
          body:JSON.stringify({from:process.env.RESEND_FROM_EMAIL||'onboarding@resend.dev',to:ADVERTISING_EMAIL,subject:`[이동네 문의] ${TOPIC_LABELS[topic]}`,text:'새로운 문의가 접수되었습니다.\n\n문의 유형: '+TOPIC_LABELS[topic]+'\n이름: '+name+'\n\n관리 페이지에서 연락처와 자세한 내용을 확인하세요.\nhttps://www.edongne.com/admin/inquiries'}),
          signal:AbortSignal.timeout(5000),
        })
        if(!res.ok)console.error('Inquiry notification failed:',res.status)
      }catch{console.error('Inquiry notification unavailable')}
    }
    return NextResponse.json({success:true})
  }catch{console.error('Inquiry API failed');return NextResponse.json({error:'서버 오류입니다. 다시 시도해주세요.'},{status:500})}
}
