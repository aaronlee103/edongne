import BusinessesContent from './BusinessesContent'
import { publicClient } from '@/lib/public-magazine'
import { fetchDirectory, normalizeDirectoryCategory, type Business } from '@/lib/public-directory'

export default async function DirectoryPage({initialCategory}:{initialCategory?:string}) {
 const category=normalizeDirectoryCategory(initialCategory)
 let items:Business[]=[]
 let failed=false
 try {items=await fetchDirectory(publicClient(),category)}catch{failed=true}
 const itemList=category==='realtor'?{
   '@context':'https://schema.org','@type':'ItemList',name:'부동산 에이전트',
   itemListElement:items.slice(0,30).map((b,i)=>({
     '@type':'ListItem',position:i+1,url:`https://www.edongne.com/business/${b.id}`,name:b.kor_name,
   })),
 }:null
 return <>
   {itemList&&!failed&&<script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(itemList).replace(/</g,'\\u003c')}}/>}
   <BusinessesContent key={category} initialCategory={category} initialItems={items} initialFailed={failed}/>
 </>
}
