import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/combat'
import {Effects} from '../src/effects'
import {strikePoint} from '../src/fighter'
import {effectFor} from '../src/sound'
import {supers,type SuperHero} from '../src/supers'
import type {Action,HitEvent,Input} from '../src/types'
const tap=(...keys:Action[]):Input=>({pressed:new Set(keys),held:new Set(keys)})
const idle=tap()
const practice=(hero:SuperHero)=>new Match({hero,gear:'none',rival:0,practice:true,
  training:{stationary:true,infiniteHealth:false}})
function run(m:Match,n:number){
 const events:HitEvent[]=[]
 for(let i=0;i<n;i++)events.push(...m.step(idle))
 return events
}
for(const [hero,range,ticks,damage,stops] of [
 ['reed',235,[19,51,77,122],[6,5,5,12],[0,0,0,5]],
 ['kite',210,[20,51,81,125],[8,6,6,11],[0,0,0,6]],
 ['crane',216,[14,37,71,118],[13,5,5,9],[0,0,0,5]]
] as const){
 test(hero+' mirrors every actual super contact, hitstop and geometry',()=>{
  for(const face of [1,-1] as const){
   const m=practice(hero),p=m.player,e=m.enemy,fx=new Effects()
   p.face=face;e.face=face===1?-1:1;e.x=p.x+face*range
   const [start]=m.step(tap('special'))
   assert.equal(start.kind,'special');assert.equal(start.superHero,undefined);assert.equal(p.meter,0)
   assert.deepEqual(run(m,m.superStop),[])
   fx.emit(start);assert.equal(fx.focus(false),1)
   let count=0
   for(let t=1;t<=ticks.at(-1)!;t++){
    const events=m.step(idle).filter(e=>e.kind!=='land')
    if(t!==ticks[count]){assert.deepEqual(events,[]);continue}
    const [hit]=events
    assert.deepEqual([hit.kind,hit.superHero,hit.phase,hit.dir,hit.damage,m.freeze],
      ['hit',hero,count,face,damage[count],stops[count]])
    const point=strikePoint(p,e,0,0)
    if(hero==='reed'){
     assert.equal(point,undefined,'beam, not a phantom fist at the far end')
     assert.ok(Math.abs(p.x-e.x)>200)
    }else{
     assert.ok(point&&Math.abs(point.x-e.x)<24&&Math.abs(point.y-hit.y)<10)
     if(hero==='kite')assert.ok(p.height>(count?20:44)&&p.vy<0,'real descending flight')
    }
    const pose=[p.frame,p.x,p.hitIndex,e.x,e.hp,p.height]
    fx.emit(hit);assert.ok(fx.focus(false)>1);assert.equal(fx.focus(true),1)
    assert.deepEqual(run(m,m.freeze),[])
    assert.deepEqual([p.frame,p.x,p.hitIndex,e.x,e.hp,p.height],pose)
    count++
   }
   assert.equal(count,damage.length)
   for(let i=0;i<27;i++)fx.advance()
   assert.equal(fx.focus(false),1)
   run(m,65);assert.equal(p.height,0);assert.ok(p.free)
  }
 })
 test(hero+' preserves honest misses, first-hit KO cancellation and charge use',()=>{
  const poor=practice(hero);poor.player.meter=99
  assert.deepEqual(poor.step(tap('special')),[]);assert.equal(poor.player.meter,99)
  const miss=practice(hero);miss.enemy.x=891;miss.step(tap('special'))
  const missed=run(miss,100)
  assert.ok(missed.some(e=>e.kind==='whiff'))
  assert.ok(missed.every(e=>!e.superHero));assert.equal(miss.enemy.hp,miss.enemy.maxHp)
  assert.ok(miss.player.free);assert.equal(miss.player.height,0)
  const ko=practice(hero);ko.enemy.hp=damage[0];ko.step(tap('special'))
  const strikes=run(ko,100).filter(e=>e.kind==='hit'||e.kind==='ko')
  assert.deepEqual(strikes.map(e=>[e.kind,e.superHero]),[['hit',hero],['ko',undefined]])
  assert.equal(ko.winner,0);assert.equal(ko.player.hitIndex,0)
 })
 test(hero+' · actual guard discipline and normal light-light-super confirm',()=>{
  for(const drill of ['guard','lowGuard'] as const){
   const m=new Match({hero,gear:'none',rival:0,practice:true,drill})
   m.step(tap('special'))
   const contacts=run(m,190).filter(e=>e.kind==='hit'||e.kind==='guard')
   const guarded=hero==='reed'||hero==='kite'&&drill==='guard'||hero==='crane'&&drill==='lowGuard'
   assert.ok(contacts.length)
   assert.ok(contacts.every(e=>guarded?e.kind==='guard'&&!e.superHero:e.kind==='hit'&&e.superHero===hero))
   assert.equal(m.enemy.hp,m.enemy.maxHp-(guarded?0:damage.reduce((n,d)=>n+d,0)))
   if(guarded)assert.equal(m.player.hitIndex,0)
  }
  const m=practice(hero)
  for(const move of ['jab','cross']){
   m.step(tap('light'))
   let event:HitEvent|undefined
   for(let i=0;i<35&&!event;i++)event=m.step(idle).find(e=>e.kind==='hit')
   assert.equal(event?.move,move)
  }
  m.step(tap('special'))
  const hits=run(m,190).filter(e=>e.kind==='hit')
  assert.equal(hits.length,supers[hero].length)
  assert.ok(hits.every(e=>e.superHero===hero))
  assert.equal(m.player.meter,0)
 })
}
test('Crane retests the second heel instead of letting a captured opponent drift back; kick sounds change pitch',()=>{
 const m=practice('crane')
 m.step(tap('special'))
 assert.equal(run(m,m.superStop+14)[0]?.superHero,'crane')
 m.enemy.x+=230
 const after=run(m,85)
 assert.ok(after.some(e=>e.kind==='whiff'))
 assert.ok(after.every(e=>!e.superHero))
 assert.equal(m.enemy.hp,73)
 const first=effectFor('hit','special','crane',{phase:0}),last=effectFor('hit','special','crane',{phase:1})
 assert.equal(first?.index,6);assert.equal(last?.index,6)
 assert.notEqual(first?.rate,last?.rate)
})
