import test from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/combat'
import {Coach} from '../src/coach'

test('practice prompts react to attack distance, missed attacks and a successful block',()=>{
  const m=new Match({rival:0,gear:'none',practice:true})
  const coach=new Coach()
  let blocked=false,missed=false
  for(let tick=0;tick<140;tick++){
    const events=m.step({held:new Set(['guard']),pressed:tick?new Set():new Set(['light'])})
    const label=coach.hint(m,events)
    if(events.some(e=>e.kind==='guard')){
      blocked=true
      assert.match(label,/방어 성공/)
    }
    if(events.some(e=>e.kind==='whiff')){
      missed=true
      assert.match(label,/가까이/)
    }
  }
  assert.ok(blocked&&missed)
  m.tick=400
  m.enemy.x=m.player.x+96
  assert.match(coach.hint(m,[]),/약 → 약/)
  m.enemy.x=m.player.x+220
  assert.match(coach.hint(m,[]),/좁히세요/)
})
