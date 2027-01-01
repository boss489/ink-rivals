import assert from 'node:assert/strict'
import {test} from 'node:test'
import {bossCue,bossSign,INTRO_TICKS} from '../src/boss-cues'
import {Match,PARRY_TICKS} from '../src/combat'
import {rivals} from '../src/story'
import type {Action} from '../src/types'

function run(m:Match,ticks:number,keys:Action[]=[]){
  const held=new Set(keys)
  return Array.from({length:ticks},(_,i)=>m.step({held,pressed:i?new Set():held})).flat()
}

test('only the first two story bosses have crests, timed to recovery rather than HP alone',()=>{
  assert.deepEqual(rivals.map((_,i)=>bossSign(i)).filter(Boolean),['eclipse','wings'])
  for(const rival of [3,7]){
    const m=new Match({rival,gear:'none'}),sign=bossSign(rival)!
    assert.match(bossCue(m,sign,INTRO_TICKS)!.text,new RegExp(rivals[rival].name))
    m.enemy.enter('hurt',3)
    m.enemy.hp=m.enemy.maxHp/2
    run(m,2)
    assert.equal(m.enraged,false)
    assert.equal(bossCue(m,sign,0),undefined)
    run(m,1)
    assert.ok(m.enraged)
    const shift=m.tick,cue=bossCue(m,sign,0,shift)
    assert.ok(cue?.shift)
    m.freeze=5
    run(m,5)
    assert.deepEqual(bossCue(m,sign,0,shift),cue)
    // Contacts during the phase add hitstop frames, not combat ticks.
    while(m.tick-shift<cue.remaining)run(m,1)
    assert.ok(!bossCue(m,sign,0,shift)?.shift)
    m.winner=0
    assert.equal(bossCue(m,sign,0,shift),undefined)
  }
})

test('the first and last advertised eclipse guard inputs parry a real smash',()=>{
  for(const left of [PARRY_TICKS,1]){
    const m=new Match({rival:3,gear:'none'})
    run(m,80-PARRY_TICKS-1)
    assert.equal(bossCue(m,'eclipse',0)?.urgent,false)
    run(m,PARRY_TICKS+1-left)
    assert.equal(bossCue(m,'eclipse',0)?.urgent,true)
    assert.ok(run(m,left,['guard']).some(e=>e.kind==='parry'))
    assert.equal(m.player.hp,100)
    assert.equal(bossCue(m,'eclipse',0),undefined)
  }
})

test('a premature guard on cooldown never receives a false parry call',()=>{
  const m=new Match({rival:3,gear:'none'})
  run(m,67)
  run(m,9,['guard'])
  assert.match(bossCue(m,'eclipse',0)!.text,/뒤로 두 번/)
  assert.ok(run(m,4,['guard']).some(e=>e.kind==='break'))
  assert.equal(bossCue(m,'eclipse',0),undefined)
})

test('guarding at takeoff blocks White Night standing, but crouching draws a delayed kick',()=>{
  for(const low of [false,true]){
    const m=new Match({rival:7,gear:'none'})
    run(m,40)
    assert.match(bossCue(m,'wings',0)!.text,/도약/)
    const held=new Set<Action>(low?['down','guard']:['guard'])
    const events=Array.from({length:30},(_,i)=>{
      const hits=m.step({held,pressed:i?new Set():held})
      if(i===(low?21:11))assert.match(bossCue(m,'wings',0)!.text,/공중킥.*서서 가드/)
      return hits
    }).flat()
    assert.ok(events.some(e=>e.kind===(low?'hit':'guard')))
    assert.equal(bossCue(m,'wings',0),undefined)
  }
})
