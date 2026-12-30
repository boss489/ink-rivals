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

test('practice teaches how to defend each height and when to jump after a launcher',()=>{
  const m=new Match({rival:0,gear:'none',practice:true})
  const coach=new Coach()
  const tips=new Set<string>()
  for(let tick=0;tick<350;tick++){
    const events=m.step({held:new Set(),pressed:new Set()})
    tips.add(coach.hint(m,events))
  }
  assert([...tips].some(t=>t.includes('하단 공격')))
  assert([...tips].some(t=>t.includes('서서 막거나')))
  const close=new Match({rival:0,gear:'none',practice:true})
  close.enemy.x=close.player.x+96
  const lesson=new Coach()
  for(let tick=0;tick<14;tick++){
    const events=close.step({held:new Set(['down']),pressed:tick?new Set():new Set(['down','heavy'])})
    const tip=lesson.hint(close,events)
    if(events.some(e=>e.kind==='hit')){
      assert.match(tip,/지금 ↑ \+ 약/)
      return
    }
  }
  assert.fail('expected a connected uppercut')
})

test('drill hints distinguish an attack with a follow-up from a finishing skill',()=>{
  for(const [id,expected] of [['rush',/약이나 강/],['meteor',/낙성각 적중/]] as const){
    const m=new Match({rival:0,gear:'none',practice:true,drill:'idle',arts:[id,null]})
    const coach=new Coach()
    let tip=''
    for(let i=0;i<40;i++){
      const events=m.step({held:new Set(),pressed:i?new Set():new Set(['tech'])})
      tip=coach.hint(m,events)
      if(events.some(e=>e.kind==='hit'))break
    }
    assert.match(tip,expected)
  }
})
