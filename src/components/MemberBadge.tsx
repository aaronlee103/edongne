'use client'

import Link from 'next/link'
import type { CSSProperties } from 'react'
import { levelProgress } from '@/lib/member-level'
import { avatarPublicUrl } from '@/lib/member-photo'
import { mascotFor } from '@/lib/member-mascots'

export function MemberAvatar({path,avatarType,large=false}:{path?:string|null;avatarType?:string|null;large?:boolean}){
  const image=avatarPublicUrl(path)
  const mascot=mascotFor(avatarType)
  return <span className={`member-avatar ${large?'member-avatar-large':''}`} role="img" aria-label={image?'회원 프로필 사진':`이동네 친구들 · ${mascot.label}`}>
    <img src={image||mascot.src} alt="" width={large?72:32} height={large?72:32} style={{objectFit:image?'cover':'contain'}} loading="lazy" onError={e=>{const img=e.currentTarget;const current=img.getAttribute('src');const fallback=current===mascot.src?'/apple-touch-icon.png':mascot.src;if(current!==fallback&&current!=='/apple-touch-icon.png'){img.src=fallback;img.style.objectFit='contain'}}}/>
  </span>
}
export function MemberBadge({points,withName=false,link=true}:{points:number;withName?:boolean;link?:boolean}){
  const {current}=levelProgress(points)
  const label=`레벨 ${current.level} · ${current.name}`
  const style={'--level-color':current.color,'--level-tint':current.tint} as CSSProperties
  const content=<><img src="/apple-touch-icon.png" alt="" width="18" height="18"/><b>{current.level}</b>{withName&&<span>{current.name}</span>}</>
  return link?<Link href="/levels" className="member-level-badge" style={style} title={label} aria-label={label+' 안내'}>{content}</Link>:<span className="member-level-badge" style={style} title={label} aria-label={label}>{content}</span>
}
