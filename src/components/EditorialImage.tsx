'use client'

import Image, { type ImageProps } from 'next/image'
import { useState } from 'react'
import { editorialThumbnail, fallbackEditorialThumbnail, isLocalEditorialArt, type EditorialPost } from '@/lib/editorial-thumbnail'

type Props=Omit<ImageProps,'src'|'onError'|'unoptimized'>&{post:EditorialPost}
function canOptimize(src:string) {
  if(src.startsWith('/')&&!src.startsWith('//'))return true
  try {
    const url=new URL(src)
    return url.protocol==='https:'&&(url.hostname.endsWith('.supabase.co')||url.hostname==='images.unsplash.com')
  } catch {return false}
}

/** Use the same editorial cover on every magazine surface. When a remote
 * thumbnail fails to load, use a local subject illustration instead of a blank. */
export default function EditorialImage({post,...props}:Props){
  const source=editorialThumbnail(post)
  const fallback=fallbackEditorialThumbnail(post)
  const [failedSource,setFailedSource]=useState<string|null>(null)
  const isMagazine=post.type==null||post.type==='magazine'
  const src=isMagazine&&(!source||failedSource===source)?fallback:source
  if(!src)return null
  return <Image {...props} src={src} unoptimized={isLocalEditorialArt(src)||!canOptimize(src)}
    onError={()=>{if(isMagazine&&src!==fallback)setFailedSource(src)}}/>
}
