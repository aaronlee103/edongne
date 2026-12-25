import type { ReactNode } from 'react'

export type AdminIconName = 'dashboard' | 'article' | 'posts' | 'users' | 'business' | 'ads' | 'report' | 'mail' | 'external' | 'logout' | 'menu' | 'close' | 'plus' | 'arrow' | 'refresh' | 'search' | 'chart' | 'left' | 'check'
const paths: Record<AdminIconName,ReactNode> = {
  dashboard:<><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
  article:<><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 7h8M8 11h8M8 15h4"/></>,
  posts:<><path d="M20 11a8 8 0 0 1-8 8H4l2-4a8 8 0 1 1 14-4Z"/><path d="M9 10h6M9 13h4"/></>,
  users:<><circle cx="10" cy="8" r="3"/><path d="M3 20v-2a7 7 0 0 1 14 0v2M17 5a3 3 0 0 1 0 6m2 3a5 5 0 0 1 3 4v2"/></>,
  business:<><path d="M4 21V7l8-4 8 4v14M2 21h20M9 21v-5h6v5M8 9h1m6 0h1m-8 3h1m6 0h1"/></>,
  ads:<><path d="m3 10 14-5v14L3 14v-4Zm5 6 2 5h3l-2-4m9-8 2-1m-2 8 2 1"/></>,
  report:<><path d="M12 3 2 20h20L12 3Z"/><path d="M12 9v4m0 3v.2"/></>,
  mail:<><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m4 7 8 6 8-6"/></>,
  external:<><path d="M14 4h6v6m0-6-9 9M11 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5"/></>,
  logout:<><path d="M10 4H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h5m5-13 5 5-5 5m5-5H9"/></>,
  menu:<path d="M4 6h16M4 12h16M4 18h16"/>, close:<path d="m6 6 12 12M18 6 6 18"/>,
  plus:<path d="M12 5v14M5 12h14"/>, arrow:<path d="M5 12h14m-6-6 6 6-6 6"/>,
  refresh:<><path d="M20 11a8 8 0 1 0-2 6m2-12v6h-6"/></>,
  search:<><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></>,
  chart:<><path d="M4 4v16h16M8 15l4-5 4 2 4-6"/></>,
  left:<path d="m15 5-7 7 7 7"/>, check:<path d="m5 12 4 4 10-10"/>,
}
export default function AdminIcon({name,size=19}:{name:AdminIconName;size?:number}) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>
}
