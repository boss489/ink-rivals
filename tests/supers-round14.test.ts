import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Match} from '../src/combat'
import {Effects} from '../src/effects'
import {strikePoint} from '../src/fighter'
import {effectFor} from '../src/sound'
import {supers,hasSuper} from '../src/supers'
import {heroIds} from '../src/roster'
import type {Hero} from '../src/roster'
import type {Action,HitEvent,Input} from '../src/types'
const tap=(...keys:Action[]):Input=>({pressed:new Set(keys),held:new Set(keys)})
const idle=tap()
const practice=(hero:Hero)=>new Match({hero,gear:'none',rival:0,practice:true,training:{stationary:true,infiniteHealth:false}})
function run(m:Match,n:number){const all:HitEvent[]=[];for(let i=0;i<n;i++)all.push(...m.step(idle));return all}
test('all ten roster supers have committed identities and timing',()=>{
 assert.equal(Object.keys(supers).length,10)
 assert.ok(heroIds.every(hasSuper))
})
test('Lock catches both guard heights at actual grounded reach; only the slam is a confirmed hit',()=>{
 for(const face of [1,-1] as const)for(const low of [true,false]){
  const m=new Match({hero:'lock',gear:'none',rival:0,practice:true,drill:low?'lowGuard':'guard'}),p=m.player,e=m.enemy,fx=new Effects()
  p.face=face;e.face=face===1?-1:1;p.x=480-face*105;e.x=p.x+face*171;e.low=low
  assert.equal(m.step(tap('special'))[0].kind,'special');assert.equal(p.meter,0)
  assert.deepEqual(run(m,m.superStop+19),[])
  const [caught]=run(m,1)
  assert.equal(caught.kind,'catch');assert.equal(caught.superHero,undefined);assert.equal(e.hp,86)
  assert.equal(p.mode,'throw');assert.equal(e.mode,'caught')
  fx.emit(caught);assert.equal(fx.focus(false),1)
  assert.deepEqual(run(m,103),[])
  const [slam]=run(m,1)
  assert.deepEqual([slam.kind,slam.superHero,slam.damage,slam.dir,m.freeze,e.hp,e.mode],['hit','lock',35,face,6,51,'down'])
  fx.emit(slam);assert.ok(fx.focus(false)>1);assert.equal(fx.focus(true),1)
  assert.deepEqual(run(m,70),[]);assert.equal(p.meter,0)
 }
})
test('Lock cannot capture an airborne or invulnerable rival or reach across the arena',()=>{
 for(const avoid of ['air','lock','distance'] as const){
  const m=practice('lock'),p=m.player,e=m.enemy
  if(avoid==='distance')e.x=891
  else if(avoid==='lock')e.grabLock=50
  m.step(tap('special'));run(m,m.superStop+19)
  if(avoid==='air'){e.enter('jump');e.height=75;e.vy=2}
  const all=run(m,200)
  assert.ok(all.some(e=>e.kind==='whiff'));assert.ok(all.every(e=>!e.superHero&&e.kind!=='catch'));assert.equal(e.hp,86);assert.equal(p.meter,0)
 }
})
test('actual story rival command grab is escapable on tick 15 but the late press fails',()=>{
 for(const frame of [14,15]){
  const m=new Match({rival:14,hero:'ink',gear:'none'})
  m.enemy.x=m.player.x+110;m.enemy.meter=100
  let telegraphed=false
  for(let i=0;i<40&&!telegraphed;i++)telegraphed=m.step(idle).some(e=>e.kind==='special')
  assert.ok(telegraphed)
  const duration=30+m.superStop
  for(let i=0;i<duration&&m.player.mode!=='caught';i++)m.step(i===0?tap('guard'):{held:new Set(['guard']),pressed:new Set()})
  assert.equal(m.player.mode,'caught');assert.equal(m.player.hp,m.player.maxHp)
  run(m,frame)
  const all=[...m.step(tap('grab')),...run(m,26)]
  if(frame===14){assert.ok(all.some(e=>e.kind==='tech'));assert.ok(all.every(e=>!e.superHero));assert.equal(m.player.hp,m.player.maxHp)}
  else{assert.ok(all.some(e=>e.kind==='hit'&&e.superHero==='lock'));assert.ok(m.player.hp<m.player.maxHp)}
 }
})
for(const [hero,range,frames,damage,stops,index] of [
 ['staff',249,[17,48,76,122],[11,4,4,8],[0,0,0,5],1],
 ['blade',239,[16,41,75,119],[14,4,4,8],[0,0,0,5],4]
] as const){
 test(hero+' weapon contact matches actual tip, four independently timed beats, mirrored and reduced motion',()=>{
  for(const face of [1,-1] as const){
   const m=practice(hero),p=m.player,e=m.enemy,fx=new Effects()
   p.face=face;e.face=face===1?-1:1;e.x=p.x+range*face
   assert.equal(m.step(tap('special'))[0].kind,'special')
   assert.deepEqual(run(m,m.superStop),[])
   let count=0
   for(let t=1;t<=frames[3];t++){
    const all=m.step(idle),hit=all.find(x=>x.kind==='hit')
    if(t!==frames[count]){assert.ok(!hit);continue}
    assert.ok(hit)
    assert.deepEqual([hit.superHero,hit.weapon,hit.phase,hit.damage,hit.dir,m.freeze],[hero,hero,count,damage[count],face,stops[count]])
    const point=strikePoint(p,e,0,0)!
    assert.ok(Math.abs(point.x-hit.x)<1&&Math.abs(point.y-hit.y)<1)
    fx.emit(hit);assert.ok(fx.focus(false)>1);assert.equal(fx.focus(true),1)
    assert.deepEqual(run(m,m.freeze),[])
    count++
   }
   assert.equal(count,4)
   assert.equal(p.meter,0);assert.equal(e.hp,86-damage.reduce((a,b)=>a+b,0))
   run(m,70);assert.ok(p.free)
  }
  const a=effectFor('hit','special',hero,{phase:0}),b=effectFor('hit','special',hero,{phase:1})
  assert.equal(a?.index,index);assert.equal(b?.index,index);assert.notEqual(a?.rate,b?.rate)
 })
 test(hero+' guard, first-hit KO and second-beat miss do not fake a finish',()=>{
  for(const drill of ['guard','lowGuard'] as const){
   const m=new Match({hero,gear:'none',rival:0,practice:true,drill})
   m.step(tap('special'));const all=run(m,200)
   const hit=hero==='blade'&&drill==='lowGuard'
   assert.equal(m.enemy.hp,hit?56:86)
   assert.equal(all.filter(e=>e.superHero).length,hit?4:0)
   if(!hit)assert.equal(all.filter(e=>e.kind==='guard').length,1)
  }
  const m=practice(hero);m.enemy.hp=damage[0];m.step(tap('special'))
  assert.deepEqual(run(m,100).filter(e=>e.kind==='hit'||e.kind==='ko').map(e=>[e.kind,e.superHero]),[['hit',hero],['ko',undefined]])
  const miss=practice(hero);miss.step(tap('special'));assert.ok(run(miss,miss.superStop+frames[0]).some(e=>e.superHero===hero))
  miss.enemy.x=891;const all=run(miss,100)
  assert.ok(all.some(e=>e.kind==='whiff'));assert.ok(all.every(e=>!e.superHero));assert.equal(miss.enemy.hp,86-damage[0])
 })
}
