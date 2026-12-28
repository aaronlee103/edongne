export const MEMBER_LEVELS = [
  { level: 1, name: '새 이웃', threshold: 0, color: '#7b6658', tint: '#f1eae3', description: '이동네에 처음 인사하는 이웃' },
  { level: 2, name: '동네 친구', threshold: 20, color: '#b55032', tint: '#f9e9df', description: '질문과 이야기로 이웃을 만나기 시작했어요' },
  { level: 3, name: '단골 이웃', threshold: 100, color: '#65805c', tint: '#eaf0e5', description: '동네 소식과 경험을 꾸준히 나누는 이웃' },
  { level: 4, name: '동네 도우미', threshold: 500, color: '#426780', tint: '#e4edf3', description: '유용한 정보와 답변으로 도움을 주는 이웃' },
  { level: 5, name: '동네 길잡이', threshold: 1000, color: '#806b9b', tint: '#eee8f4', description: '풍부한 경험으로 동네를 함께 만들어가는 이웃' },
  { level: 6, name: '동네 지킴이', threshold: 2000, color: '#9a6c24', tint: '#f8edd6', description: '오랫동안 이동네와 함께한 이웃' },
] as const

export const POST_POINTS = 5
export const COMMENT_POINTS = 2
export type MemberActivity = { posts: number; comments: number; points?:number }
export const emptyActivity = (): MemberActivity => ({posts:0,comments:0})
export function activityPoints(activity: MemberActivity) {
  if(typeof activity.points==='number'&&Number.isFinite(activity.points))return Math.trunc(activity.points)
  return Math.max(0,Math.floor(activity.posts||0))*POST_POINTS + Math.max(0,Math.floor(activity.comments||0))*COMMENT_POINTS
}
export function levelProgress(points:number) {
  const score=Number.isFinite(points)?Math.max(0,Math.floor(points)):0
  const index=MEMBER_LEVELS.findIndex(level=>level.threshold>score)
  const current=MEMBER_LEVELS[index===-1?MEMBER_LEVELS.length-1:index-1]
  const next=index===-1?null:MEMBER_LEVELS[index]
  return { current, next, points:score, remaining:next?next.threshold-score:0, percent:next?Math.floor(100*(score-current.threshold)/(next.threshold-current.threshold)):100 }
}
export const AVATAR_OPTIONS = [
  { key:'dog',emoji:'🐶',label:'이동네 강아지' },
  { key:'bear',emoji:'🐻',label:'곰' }, {key:'rabbit',emoji:'🐰',label:'토끼'},
  {key:'fox',emoji:'🦊',label:'여우'}, {key:'cat',emoji:'🐱',label:'고양이'},
  {key:'owl',emoji:'🦉',label:'부엉이'}, {key:'penguin',emoji:'🐧',label:'펭귄'}, {key:'deer',emoji:'🦌',label:'사슴'},
] as const
