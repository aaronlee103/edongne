import assert from 'node:assert/strict'
import {test} from 'node:test'
import {activityPoints, levelProgress, MEMBER_LEVELS} from '../src/lib/member-level.ts'
import {normalizePreferences, DEFAULT_MEMBER_PREFERENCES} from '../src/lib/member-preferences.ts'

test('community activity points and level boundaries',()=>{
  assert.equal(activityPoints({posts:3,comments:4}),23)
  assert.equal(activityPoints({posts:-1,comments:0}),0)
  assert.equal(activityPoints({posts:0,comments:0,points:-30}),-30)
  assert.equal(levelProgress(-30).current.level,1)
  for(const level of MEMBER_LEVELS){
    assert.equal(levelProgress(level.threshold).current.level,level.level)
    if(level.threshold>0)assert.equal(levelProgress(level.threshold-1).current.level,level.level-1)
  }
  assert.equal(levelProgress(10).percent,50)
  assert.equal(levelProgress(10).remaining,10)
  assert.equal(levelProgress(2000).next,null)
  assert.equal(levelProgress(99999).percent,100)
  assert.equal(levelProgress(NaN).current.level,1)
})
test('preferences preserve selected options and reject invalid values',()=>{
  assert.deepEqual(normalizePreferences(null),DEFAULT_MEMBER_PREFERENCES)
  assert.deepEqual(normalizePreferences({showAvatars:false,showLevels:false,showPreviews:false,commentsPerPage:50,boardSort:'replies'}),{showAvatars:false,showLevels:false,showPreviews:false,commentsPerPage:50,boardSort:'replies'})
  assert.deepEqual(normalizePreferences({showAvatars:'false',commentsPerPage:100,boardSort:'random'}),DEFAULT_MEMBER_PREFERENCES)
})
