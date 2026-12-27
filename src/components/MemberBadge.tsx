'use client'

import Link from 'next/link'
import type { CSSProperties } from 'react'
import { levelProgress } from '@/lib/member-level'
import { avatarPublicUrl } from '@/lib/member-photo'

export function MemberAvatar({path,large=false}:{path?:string|null;large?:boolean;animal?:string|null}){
  const image=avatarPublicUrl(path)
  return <span className={`member-avatar ${large?'member-avatar-large':''}`} role="img" aria-label={image?'회원 프로필 사진':'이동네 기본 프로필'}>
    <img src={image||"/apple-touch-icon.png"} alt="" width={large?72:32} height={large?72:32} style={{objectFit:image?'cover':'contain'}} loading="lazy" onError={e=>{const img=e.currentTarget;if(img.getAttribute('src')!=='/apple-touch-icon.png'){img.src='/apple-touch-icon.png';img.style.objectFit='contain'}}}/>
  </span>
}
export function MemberBadge({points,withName=false,link=true}:{points:number;withName?:boolean;link?:boolean}){
  const {current}=levelProgress(points)
  const label=`레벨 ${current.level} · ${current.name}`
  const style={'--level-color':current.color,'--level-tint':current.tint} as CSSProperties
  const content=<><img src="/apple-touch-icon.png" alt="" width="18" height="18"/><b>{current.level}</b>{withName&&<span>{current.name}</span>}</>
  return link?<Link href="/levels" className="member-level-badge" style={style} title={label} aria-label={label+' 안내'}>{content}</Link>:<span className="member-level-badge" style={style} title={label} aria-label={label}>{content}</span>
}
