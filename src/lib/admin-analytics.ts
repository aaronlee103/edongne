/** View records contain session-scoped visitor IDs, not verified unique people. */
export type ViewEvent = { path: string; visitor_id: string | null; created_at: string }
const NY_DATE = new Intl.DateTimeFormat('en-CA', { timeZone:'America/New_York', year:'numeric',month:'2-digit',day:'2-digit' })
export function nyDate(date:Date|string):string {
  const parts=NY_DATE.formatToParts(typeof date==='string'?new Date(date):date)
  return ['year','month','day'].map(key=>parts.find(p=>p.type===key)?.value).join('-')
}
export function recentNYDates(now=new Date()):string[] {
  const [year,month,day]=nyDate(now).split('-').map(Number)
  return Array.from({length:7},(_,i)=>new Date(Date.UTC(year,month-1,day-6+i)).toISOString().slice(0,10))
}
export function isPublicPath(path:string):boolean {
  return /^\/(?!\/)[^\\\s]*$/.test(path)&&!/^\/admin(?:\/|$)/.test(path)
}
export function aggregateViews(rows:ViewEvent[],now=new Date()){
  const dates=recentNYDates(now), daily=new Map(dates.map(date=>[date,new Set<string>()]))
  const total=new Set<string>(),week=new Set<string>(),paths=new Map<string,Set<string>>()
  for(const row of rows){
    if(!row.visitor_id||!row.created_at||!isPublicPath(row.path)||!Number.isFinite(Date.parse(row.created_at)))continue
    const date=nyDate(row.created_at)
    if(date>dates[6])continue
    total.add(row.visitor_id)
    const visitors=daily.get(date)
    if(!visitors)continue
    visitors.add(row.visitor_id);week.add(row.visitor_id)
    if(!paths.has(row.path))paths.set(row.path,new Set())
    paths.get(row.path)!.add(row.visitor_id)
  }
  return {
    today:daily.get(dates[6])!.size,week:week.size,total:total.size,
    days:dates.map(date=>({date,count:daily.get(date)!.size})),
    topPages:[...paths].map(([path,visitors])=>({path,count:visitors.size})).sort((a,b)=>b.count-a.count||a.path.localeCompare(b.path)).slice(0,10),
  }
}
