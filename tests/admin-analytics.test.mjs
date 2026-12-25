import { test } from 'node:test'
import assert from 'node:assert/strict'
import { aggregateViews, recentNYDates, isPublicPath, nyDate } from '../src/lib/admin-analytics.ts'

test('New York day and seven-day window remain correct around UTC midnight',()=>{
  const now=new Date('2026-12-26T02:00:00Z')
  assert.equal(nyDate(now),'2026-12-25')
  assert.deepEqual(recentNYDates(now),['2026-12-19','2026-12-20','2026-12-21','2026-12-22','2026-12-23','2026-12-24','2026-12-25'])
})
test('counts unique sessions for consistent today, week and all totals',()=>{
  const row=(path,visitor_id,created_at)=>({path,visitor_id,created_at})
  const now=new Date('2026-12-26T02:00:00Z')
  const rows=[
    row('/','a','2026-12-25T14:00:00Z'),row('/','a','2026-12-25T15:00:00Z'),row('/board','a','2026-12-25T15:00:00Z'),
    row('/','b','2026-12-24T14:00:00Z'),row('/','a','2026-12-24T14:00:00Z'),row('/','c','2026-12-17T14:00:00Z'),
    row('/admin','admin','2026-12-25T14:00:00Z'),row('/','', '2026-12-25T14:00:00Z'),row('//example.com','x','2026-12-25T14:00:00Z')
  ]
  const result=aggregateViews(rows,now)
  assert.equal(result.today,1);assert.equal(result.week,2);assert.equal(result.total,3)
  assert.deepEqual(result.days.map(d=>d.count),[0,0,0,0,0,2,1])
  assert.deepEqual(result.topPages,[{path:'/',count:2},{path:'/board',count:1}])
})
test('day calculations account for DST and reject invalid navigation paths',()=>{
  assert.equal(nyDate('2026-03-09T03:30:00Z'),'2026-03-08')
  for(const s of ['/admin','/admin/users','//evil.example','/\\evil.example','javascript:alert(1)','/bad path'])assert.equal(isPublicPath(s),false,s)
  assert.equal(isPublicPath('/post/123'),true)
})
