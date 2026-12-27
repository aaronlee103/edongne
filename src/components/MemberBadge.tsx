import Link from 'next/link'
import type { CSSProperties } from 'react'
import { AVATAR_OPTIONS, levelProgress } from '@/lib/member-level'

export function MemberAvatar({animal,large=false}:{animal?:string|null;large?:boolean}){
  const option=AVATAR_OPTIONS.find(a=>a.key===animal)||AVATAR_OPTIONS[0]
  return <span className={`member-avatar ${large?'member-avatar-large':''}`} aria-label={option.label} role="img">
    {option.key==='dog'?<img src="/apple-touch-icon.png" alt="" width={large?70:32} height={large?70:32}/>:<span aria-hidden="true">{option.emoji}</span>}
  </span>
}
export function MemberBadge({points,withName=false,link=true}:{points:number;withName?:boolean;link?:boolean}){
  const {current}=levelProgress(points)
  const label=`레벨 ${current.level} · ${current.name}`
  const style={'--level-color':current.color,'--level-tint':current.tint} as CSSProperties
  const content=<><img src="/apple-touch-icon.png" alt="" width="18" height="18"/><b>{current.level}</b>{withName&&<span>{current.name}</span>}</>
  return link?<Link href="/levels" className="member-level-badge" style={style} title={label} aria-label={label+' 안내'}>{content}</Link>:<span className="member-level-badge" style={style} title={label} aria-label={label}>{content}</span>
}
