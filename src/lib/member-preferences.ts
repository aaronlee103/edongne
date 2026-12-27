'use client'
import { useEffect, useState } from 'react'
export type MemberPreferences = {
  showAvatars:boolean; showLevels:boolean; showPreviews:boolean;
  commentsPerPage:10|25|50; boardSort:'latest'|'replies'
}
export const DEFAULT_MEMBER_PREFERENCES:MemberPreferences={
  showAvatars:true, showLevels:true, showPreviews:true, commentsPerPage:25, boardSort:'latest',
}
const KEY='edongne_member_display_v1'
const EVENT='edongne-member-display-change'
export function normalizePreferences(value:unknown):MemberPreferences {
  const v=(value&&typeof value==='object'?value:{}) as Record<string,unknown>
  return {
    showAvatars:typeof v.showAvatars==='boolean'?v.showAvatars:true,
    showLevels:typeof v.showLevels==='boolean'?v.showLevels:true,
    showPreviews:typeof v.showPreviews==='boolean'?v.showPreviews:true,
    commentsPerPage:v.commentsPerPage===10||v.commentsPerPage===50?v.commentsPerPage:25,
    boardSort:v.boardSort==='replies'?'replies':'latest',
  }
}
export function readMemberPreferences():MemberPreferences {
  try{return normalizePreferences(JSON.parse(window.localStorage.getItem(KEY)||'null'))}catch{return {...DEFAULT_MEMBER_PREFERENCES}}
}
export function saveMemberPreferences(value:MemberPreferences) {
  try{window.localStorage.setItem(KEY,JSON.stringify(normalizePreferences(value)));window.dispatchEvent(new Event(EVENT));return true}catch{return false}
}
export function useMemberPreferences() {
  const [prefs,setPrefs]=useState<MemberPreferences>(DEFAULT_MEMBER_PREFERENCES)
  useEffect(()=>{
    const sync=()=>setPrefs(readMemberPreferences())
    sync()
    window.addEventListener(EVENT,sync);window.addEventListener('storage',sync)
    return ()=>{window.removeEventListener(EVENT,sync);window.removeEventListener('storage',sync)}
  },[])
  return prefs
}
