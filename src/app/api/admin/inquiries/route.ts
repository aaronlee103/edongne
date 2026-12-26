import {NextResponse} from 'next/server'
import {createServerSupabase} from '@/lib/supabase-server'
import {createClient} from '@supabase/supabase-js'

export const dynamic='force-dynamic'
const json=(body:unknown,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'no-store'}})
async function authorizedClient(){
  const client=createServerSupabase()
  const {data:{user},error}=await client.auth.getUser()
  if(error||!user)return null
  const {data:profile}=await client.from('users').select('role').eq('id',user.id).single()
  if(!profile||!['super','editor'].includes(profile.role))return null
  const key=process.env.SUPABASE_SERVICE_ROLE_KEY
  return key?createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,key,{auth:{persistSession:false}}):client
}
const validId=(id:unknown)=>typeof id==='string'&&/^[0-9a-f-]{36}$/i.test(id)
export async function GET(request:Request){
  try{
    const client=await authorizedClient()
    if(!client)return json({error:'관리자 권한이 필요합니다.'},403)
    const url=new URL(request.url),id=url.searchParams.get('id')
    if(id){
      if(!validId(id))return json({error:'잘못된 요청입니다.'},400)
      const {data,error}=await client.from('inquiries').select('id,name,email,phone,topic,message,status,created_at').eq('id',id).single()
      if(error)return json({error:'문의를 불러오지 못했습니다.'},404)
      return json({inquiry:data})
    }
    const page=Math.max(0,Math.min(10000,Math.floor(Number(url.searchParams.get('page'))||0)))
    const topic=url.searchParams.get('topic'),status=url.searchParams.get('status')
    let query=client.from('inquiries').select('id,name,email,phone,topic,status,created_at',{count:'exact'})
    if(topic)query=query.eq('topic',topic)
    if(status==='unread')query=query.or('status.neq.read,status.is.null')
    if(status==='read')query=query.eq('status','read')
    const {data,error,count}=await query.order('created_at',{ascending:false}).range(page*30,page*30+29)
    if(error)return json({error:'문의 목록을 불러오지 못했습니다.'},500)
    const {count:unread,error:countError}=await client.from('inquiries').select('id',{head:true,count:'exact'}).or('status.neq.read,status.is.null')
    return json({inquiries:data,count,unread:countError?null:unread})
  }catch{return json({error:'문의 목록을 불러오지 못했습니다.'},500)}
}
export async function PATCH(request:Request){
  try{
    const client=await authorizedClient()
    if(!client)return json({error:'관리자 권한이 필요합니다.'},403)
    const {id,status}=await request.json()
    if(!validId(id)||!['read','unread'].includes(status))return json({error:'잘못된 요청입니다.'},400)
    const {data,error}=await client.from('inquiries').update({status}).eq('id',id).select('id,status').single()
    if(error||!data)return json({error:'상태를 변경하지 못했습니다.'},500)
    return json({success:true})
  }catch{return json({error:'상태를 변경하지 못했습니다.'},500)}
}
export async function DELETE(request:Request){
  try{
    const client=await authorizedClient()
    if(!client)return json({error:'관리자 권한이 필요합니다.'},403)
    const {id}=await request.json()
    if(!validId(id))return json({error:'잘못된 요청입니다.'},400)
    const {data,error}=await client.from('inquiries').delete().eq('id',id).select('id').single()
    if(error||!data)return json({error:'삭제하지 못했습니다.'},500)
    return json({success:true})
  }catch{return json({error:'삭제하지 못했습니다.'},500)}
}
