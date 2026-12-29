import type { SupabaseClient } from '@supabase/supabase-js'
export type Business = {
 id:string;kor_name:string;eng_name?:string;type:string;region:string;area?:string;specialty?:string;
 hero_image?:string;reviews?:{score:number}[]
}
export function normalizeDirectoryCategory(value:unknown):string {
 return typeof value==='string'&&['realtor','builder','lawyer','mortgage','mover'].includes(value)?value:'all'
}
export async function fetchDirectory(db:SupabaseClient,rawCategory:string):Promise<Business[]> {
 const category=normalizeDirectoryCategory(rawCategory)
 // Filter unpublished/inactive companies at the DB, before its row limit.
 let req=db.from('businesses').select('id,kor_name,eng_name,type,region,area,specialty,hero_image,reviews(score)')
  .in('region',['NY','NJ']).or('status.is.null,status.eq.active').or('published.is.null,published.eq.true')
 if(category!=='all')req=req.eq('type',category)
 const {data,error}=await req.order('sort_priority',{ascending:false}).order('created_at',{ascending:false}).abortSignal(AbortSignal.timeout(8000))
 if(error)throw error
 return (data||[]) as Business[]
}
