import assert from 'node:assert/strict'
import {test} from 'node:test'
import {ComboCoach,controlsFor,handbook} from '../src/handbook'
import {directionsAt,stickAt,TouchState} from '../src/input'
import {heroIds,type Hero} from '../src/roster'
import type {Action,HitEvent} from '../src/types'

const axes={up:[0,-.75],down:[0,.75],left:[-.75,0],right:[.75,0]} as const
function play(hero:Hero,index:number,stick:boolean,mirror:boolean,delay:number,lead:number){
  const recipe=handbook[hero][index]
  const c=new ComboCoach(hero,recipe),m=c.createMatch(),input=new TouchState()
  if(mirror){
    m.player.x=960-m.player.x
    m.enemy.x=960-m.enemy.x
    m.player.face=-1
    m.enemy.face=1
  }
  const log:HitEvent[]=[]
  let at=3,release=0,press=0,button:Action|undefined
  for(let t=0;t<320&&!c.ended;t++){
    if(t===at){
      const keys=controlsFor(c.step[0],m.player.face)
      const direction=keys.find(k=>k in axes) as keyof typeof axes|undefined
      if(direction){
        const [x,y]=axes[direction]
        input.set(1,stick?stickAt(x,y).actions:directionsAt(x,y),stick?'stick':'button')
      }
      button=keys.find(k=>!(k in axes))
      press=t+(direction&&button?lead:0)
      release=press+3
    }
    if(t===press)input.set(2,button)
    if(t===release){input.set(1);input.set(2)}
    const before=c.count,events=m.step(input.read())
    log.push(...events)
    c.update(m,events)
    if(!c.ended&&before!==c.count)at=t+(c.recovery?53:delay)
  }
  const hits=log.filter(e=>e.kind==='hit'&&e.target)
  assert.ok(c.done,`${hero} ${index} ${stick} ${mirror} ${delay} ${lead}: ${c.failure} ${hits.map(e=>e.move)}`)
  assert.deepEqual(hits.map(e=>e.move),recipe.steps.flatMap(([,move,n=1])=>move==='jump'?[]:Array(n).fill(move)))
  assert.equal(m.winner,null)
  assert.equal(m.enemy.hp,m.enemy.maxHp)
  assert.equal(m.options.gear,'none')
  assert.deepEqual(m.options.arts,[null,null])
}

for(const hero of heroIds)test(hero+' • both book routes work from either facing with D-pad and joystick',()=>{
  assert.equal(handbook[hero].length,2)
  for(const i of [0,1])for(const stick of [false,true])for(const mirror of [false,true]){
    // A thumb can land on the direction a little before the attack.
    for(const delay of [5,8])for(const lead of [0,3,5])play(hero,i,stick,mirror,delay,lead)
  }
})

function attempt(hero:Hero,index:number){
  const c=new ComboCoach(hero,handbook[hero][index]),m=c.createMatch()
  function run(frames:number,...keys:Action[]){
    const log:HitEvent[]=[]
    for(let t=0;t<frames;t++){
      const held=new Set(t?[]:keys)
      const events=m.step({held,pressed:held})
      log.push(...events)
      c.update(m,events)
    }
    return log
  }
  return {c,m,run}
}
test('a tap, swing and even the first blade contact do not pass the two-cut lesson',()=>{
  const {c,run}=attempt('blade',0)
  run(19,'heavy')
  assert.equal(c.count,0)
  assert.equal(c.phase,0)
  run(5)
  assert.equal(c.phase,1)
  assert.equal(c.done,false)
  run(12)
  assert.equal(c.done,true)
})
test('a throw scores only at impact, not on catch, and requires separate takeoff',()=>{
  const {c,run}=attempt('lock',1)
  run(16,'down','heavy')
  run(9,'up')
  assert.equal(c.count,2)
  assert.ok(run(15,'grab').some(e=>e.kind==='catch'))
  assert.equal(c.done,false)
  assert.ok(run(30).some(e=>e.kind==='hit'&&e.move==='airGrab'))
  assert.ok(c.done)
  const missed=attempt('lock',1)
  missed.run(16,'down','heavy')
  missed.run(100,'up','grab')
  assert.ok(missed.c.failure)
  assert.ok(!missed.c.done)
})
test('a wrong move, block, whiff, stale combo and close staff hit fail until restart',()=>{
  const wrong=attempt('ink',0)
  wrong.run(12,'light')
  wrong.run(25,'light')
  assert.ok(wrong.c.failure)
  const blocked=attempt('titan',1)
  assert.ok(blocked.run(40,'heavy').some(e=>e.kind==='guard'))
  assert.match(blocked.c.failure,/막혔/)
  const miss=attempt('staff',0)
  miss.m.enemy.x+=45
  miss.run(40,'left','heavy')
  assert.match(miss.c.failure,/빗나갔/)
  const late=attempt('crane',0)
  late.run(40,'light')
  assert.match(late.c.failure,/끊겼/)
  const close=attempt('staff',0)
  close.m.enemy.x-=18
  close.run(72,'left','heavy')
  close.run(40,'heavy')
  assert.match(close.c.failure,/180/)
  for(const {c} of [wrong,blocked,miss,late,close]){
    assert.ok(c.ended&&!c.done)
    assert.equal(new ComboCoach(c.hero,c.recipe).ended,false)
  }
})
