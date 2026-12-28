import type {SupabaseClient} from '@supabase/supabase-js'
import type {MemberActivity} from './member-level'
import {getMemberStatus} from './member-governance'
export async function ownMemberActivity(db:SupabaseClient,id:string):Promise<MemberActivity|null>{
  // The DB derives identity from auth.uid(), never from the client parameter.
  await db.rpc('record_member_visit')
  const s=await getMemberStatus(db)
  return s?{posts:s.posts,comments:s.comments,points:s.points}:null
}
export async function publicMemberActivities(db:SupabaseClient,ids:(string|null|undefined)[]):Promise<Record<string,MemberActivity>>{
  const unique=[...new Set(ids.filter((x):x is string=>!!x))].slice(0,30)
  if(!unique.length)return {}
  try{const {data,error}=await db.rpc('get_member_scores',{ids:unique}).abortSignal(AbortSignal.timeout(6500))
    if(error||!data)return {}
    return Object.fromEntries(data.map((r:{user_id:string;posts:number;comments:number;points:number})=>[r.user_id,{posts:r.posts,comments:r.comments,points:r.points}]))
  }catch{return {}}
}
