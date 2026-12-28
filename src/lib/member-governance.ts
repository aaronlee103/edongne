import type { SupabaseClient } from '@supabase/supabase-js'

export type MemberStatus = {
  status:'unsubmitted'|'pending'|'approved'|'rejected'; local_state:string|null; town:string|null;
  grandfathered:boolean; suspended_until:string|null; blocked:boolean; role:string;
  joined_at:string; points:number; posts:number; comments:number;
  can_comment:boolean; can_post:boolean; can_trade:boolean; can_promote:boolean
}
export const STAFF_ROLES=['super','editor']
export function isStaff(role?:string|null){return !!role&&STAFF_ROLES.includes(role)}
export function canEditPost(role:string|undefined,uid:string|undefined,post:{type:string;user_id?:string|null;moderation_hidden?:boolean}|null|undefined){
  return !!uid&&!!post&&(isStaff(role)||(post.type==='community'&&post.user_id===uid&&!post.moderation_hidden))
}
export function canWriteCategory(status:MemberStatus|null,category:string){
  return !!status&&(category==='promo'?status.can_promote:['housing','buysell','jobs'].includes(category)?status.can_trade:status.can_post)
}
export function memberStatusMessage(s:MemberStatus|null){
  if(!s)return '회원 권한을 확인하지 못했습니다. 다시 로그인하거나 잠시 후 확인해 주세요.'
  if(s.blocked)return '활동이 제한된 계정입니다. 문의하기에서 재심사를 신청할 수 있습니다.'
  if(s.suspended_until&&Date.parse(s.suspended_until)>Date.now())return '활동 제한 중입니다. 내 동네에서 종료 날짜를 확인해 주세요.'
  if(s.status==='unsubmitted')return '뉴욕·뉴저지 이웃 가입 신청을 완료해 주세요.'
  if(s.status==='pending')return '관리자 승인 대기 중입니다. 기사와 커뮤니티 글은 읽을 수 있어요.'
  if(s.status==='rejected')return '가입 신청을 다시 확인해 주세요. 문의하기에서 도움을 받을 수 있습니다.'
  if(!s.can_post)return '새 이웃은 가입 30일, 댓글 5개, 활동 20P를 충족하면 글을 작성할 수 있어요.'
  return '이웃과 자유롭게 이야기를 나눠보세요.'
}
export async function getMemberStatus(db:SupabaseClient):Promise<MemberStatus|null>{
  try{const {data,error}=await db.rpc('get_member_status');return error||!data?null:data as MemberStatus}catch{return null}
}
