import assert from 'node:assert/strict'
import {test} from 'node:test'
import {LEFT, MIN_DISTANCE, RIGHT} from '../src/boundary'
import {Match,SUPER_STOP_TICKS} from '../src/combat'
import {baseSupers,supers} from '../src/supers'
import {heroIds} from '../src/roster'
import type {Action, HitEvent, MatchOptions} from '../src/types'

function drill(extra:Partial<MatchOptions>={}){
  return new Match({rival:0,gear:'none',practice:true,drill:'wall',...extra})
}
function run(m:Match,frames:number,input:Record<number,Action[]>={}){
  const all:HitEvent[]=[]
  for(let i=0;i<frames;i++){
    const keys=new Set(input[i])
    all.push(...m.step({held:keys,pressed:keys}))
    assert.ok(m.player.x>=LEFT && m.enemy.x<=RIGHT)
    assert.ok(m.enemy.x-m.player.x>=MIN_DISTANCE-1e-8)
  }
  return all
}
const superTap:Record<number,Action[]>={0:['special']}
const high:Record<number,Action[]>={0:['down','heavy'],19:['up','tech'],37:['light']}
const kinds=(events:HitEvent[])=>events.map(e=>e.kind)

test('all ten supers carry through the wall only on the last damaging hit, once each',()=>{
  for(const hero of heroIds){
    const m=drill({hero})
    const events=run(m,220+SUPER_STOP_TICKS,superTap)
    const hits=events.filter(e=>e.kind==='hit')
    assert.equal(hits.length,supers[hero].length)
    assert.deepEqual(kinds(events).filter(k=>k==='wall'||k==='breach'),['wall','breach'])
    assert.equal(events.find(e=>e.kind==='wall')?.x,RIGHT)
    assert.ok(kinds(events).lastIndexOf('hit')<kinds(events).indexOf('wall'))
    assert.equal(m.enemy.hp,m.enemy.maxHp-hits.reduce((n,e)=>n+e.damage,0))
    assert.equal(m.player.meter,0)
    assert.equal(m.enemy.meter,baseSupers[hero].length*9)
    assert.equal(m.boundary.origin,700)
    assert.ok(m.player.x+700>690 && m.enemy.x+700>RIGHT)
    m.player.x=690
    m.enemy.x=770
    m.player.meter=100
    assert.ok(!kinds(run(m,220,superTap)).includes('wall'))
    assert.equal(m.boundary.origin,700)
  }
  assert.equal(drill().boundary.origin,0)
})

test('air kick crosses the stage, hits the wall in flight, then lands exactly once',()=>{
  const m=drill({drill:'idle'})
  const events=run(m,160,{...high,62:['tech']})
  assert.equal(m.boundary.origin,700)
  assert.deepEqual(kinds(events).filter(k=>['wall','breach','crash'].includes(k)).sort(),['breach','crash','wall'])
  const hit=events.find(e=>e.kind==='hit'&&e.move==='eject')!
  assert.ok(hit.x<RIGHT-250 && hit.y<-300)
  assert.ok(events.find(e=>e.kind==='wall')!.y<-100)
  assert.equal(events.find(e=>e.kind==='crash')!.y,0)
  assert.equal(m.enemy.hp,45)
  assert.equal(m.enemy.height,0)
  assert.equal(m.player.height,0)
})

test('a spike needs actual contact, while a lethal hit cannot start a transition',()=>{
  for(const ender of ['heavy','special'] as const){
    const inputs={...high,62:[ender]}
    const center=drill({drill:'idle'}), edge=drill()
    for(const m of [center,edge]){
      const events=run(m,160,inputs)
      assert.equal(events.filter(e=>e.kind==='crash').length,1)
      assert.equal(m.boundary.travel,m===edge?1:0)
    }
    assert.equal(edge.enemy.hp,center.enemy.hp)
  }
  const ko=drill()
  ko.enemy.hp=1
  assert.equal(run(ko,120,superTap).filter(e=>e.kind==='ko').length,1)
  assert.equal(ko.boundary.fracture,0)
  assert.equal(ko.winner,0)
})

test('heavy breaks the near wall in either direction including a CPU counterattack',()=>{
  for(const cpu of [true,false]){
    const m=drill({drill:cpu?'strike':'idle'})
    m.player.x=cpu?110:760
    m.enemy.x=m.player.x+80
    const events=run(m,120,cpu?{}:{0:['heavy']})
    assert.equal(events.find(e=>e.kind==='wall')?.x,cpu?LEFT:RIGHT)
    assert.equal(m.boundary.origin,cpu?-700:700)
    assert.ok(m.player.x>LEFT&&m.enemy.x<RIGHT)
  }
})

test('guard, guard break, a light hit at the wall, a miss and a distant super do not break it',()=>{
  for(const scenario of ['guard','break','jab','miss','far']){
    const m=drill({drill:scenario==='guard'||scenario==='break'?'guard':'idle'})
    m.player.x=scenario==='miss'?300:scenario==='far'?440:800
    m.enemy.x=scenario==='far'?520:880
    if(scenario==='break')m.enemy.pressure=96
    const events=run(m,70,scenario==='jab'?{0:['light']}:superTap)
    const kind=scenario==='miss'?'whiff':scenario==='guard'||scenario==='break'?scenario:'hit'
    assert.ok(kinds(events).includes(kind),scenario)
    assert.equal(m.boundary.fracture,0)
  }
})

test('crossing keeps the round, health, cooldown clock and player control live',()=>{
  const m=drill()
  m.player.cooldowns[1]=180
  run(m,154+SUPER_STOP_TICKS,superTap)
  assert.ok(m.boundary.travel>0 && m.boundary.travel<1)
  const before=m.tick,hp=m.enemy.hp,cooldown=m.player.cooldowns[1]
  m.clearInput()
  run(m,10,{5:['up']})
  assert.equal(m.tick,before+10)
  assert.equal(m.player.cooldowns[1],cooldown-10)
  assert.ok(m.player.height>0)
  assert.equal(m.enemy.hp,hp)
  run(m,80)
  assert.equal(m.boundary.travel,1)
  assert.ok(kinds(run(m,44,{0:['heavy']})).includes('hit'))
})
