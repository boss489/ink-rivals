import assert from 'node:assert/strict'
import {test} from 'node:test'
import {ComboCoach,controlsFor,handbook,superLessons,superGuide} from '../src/handbook'
import {heroIds,type Hero} from '../src/roster'
import {supers} from '../src/supers'
import {TouchState} from '../src/input'
import type {Action,HitEvent} from '../src/types'
const empty={held:new Set<Action>(),pressed:new Set<Action>()}
function setup(hero:Hero,index:number,mirror=false){
 const recipe=superLessons[hero][index],c=new ComboCoach(hero,recipe),m=c.createMatch()
 if(mirror){m.player.x=960-m.player.x;m.enemy.x=960-m.enemy.x;m.player.face=-1;m.enemy.face=1}
 const input=new TouchState(),events:HitEvent[]=[]
 function run(n:number){
   for(let i=0;i<n;i++){const ev=m.step(input.read());c.update(m,ev);events.push(...ev)}
 }
 function charge(){
   assert.equal(c.count,0);assert.equal(m.player.meter,0)
   input.set(1,controlsFor('기 모으기',m.player.face));run(111)
   assert.equal(c.count,0);assert.ok(m.player.meter<100)
   run(3)
   assert.equal(c.count,1);assert.equal(m.player.meter,100)
   assert.equal(events.filter(e=>e.kind==='full').length,1)
   run(10);assert.equal(c.count,1);assert.equal(m.player.meter,100)
   input.set(1);run(2)
 }
 function fire(){
   input.set(2,controlsFor('필살',m.player.face));run(2);input.set(2);run(210)
 }
 return {c,m,input,events,run,charge,fire}
}
for(const hero of heroIds)test(hero+' · three dedicated outcomes require real charge and actual contacts in either facing',()=>{
 assert.equal(handbook[hero].length,2)
 assert.equal(superLessons[hero].length,3)
 assert.equal(superGuide(hero).hits,supers[hero].length)
 for(const mirror of [false,true])for(const index of [0,1,2]){
   const {c,m,events,charge,fire}=setup(hero,index,mirror)
   charge();fire()
   assert.ok(c.done,hero+index+mirror+c.failure)
   assert.equal(c.count,2);assert.equal(m.winner,null)
   assert.equal(m.options.gear,'none');assert.deepEqual(m.options.arts,[null,null])
   assert.equal(m.enemy.hp,m.enemy.maxHp)
   const clean=events.filter(e=>e.superHero===hero)
   const hit=index===0||index===1&&hero==='lock'
   assert.deepEqual(clean.map(e=>e.damage),hit?supers[hero].map(b=>b.damage):[])
   assert.equal(events.filter(e=>e.kind==='guard').length,index===1&&hero!=='lock'?1:0)
   assert.equal(events.filter(e=>e.kind==='whiff').length,index===2?1:0)
   assert.equal(m.player.meter,index===1&&hero!=='lock'?4:0)
 }
})
test('charging is not a free meter or auto-cast, and a bad attack cannot score',()=>{
 const {c,m,input,run}=setup('ink',0)
 input.set(1,['special']);run(2);input.set(1);run(20)
 assert.equal(m.player.meter,0);assert.equal(c.count,0)
 input.set(2,['heavy']);run(85)
 assert.ok(c.failure);assert.equal(c.done,false)
 const n=new ComboCoach('ink',c.recipe)
 assert.equal(n.createMatch().player.meter,0);assert.equal(n.count,0)
})
test('a first contact is only a phase, and the second is checked again',()=>{
 const {c,m,input,charge,run,events}=setup('staff',0)
 charge();input.set(1,['special']);run(2);input.set(1)
 while(!events.some(e=>e.kind==='hit'))run(1)
 assert.equal(c.count,1);assert.equal(c.phase,1);assert.ok(!c.done)
 m.enemy.x=891;run(100);assert.ok(c.failure);assert.ok(!c.done)
})
test('catch alone never passes the Lock lesson, false events cannot bypass charge or hit outcome',()=>{
 const {c,m,input,charge,run,events}=setup('lock',1)
 charge();input.set(1,['special']);run(2);input.set(1)
 while(!events.some(e=>e.kind==='catch'))run(1)
 assert.ok(!c.done);assert.equal(c.phase,0);assert.equal(c.count,1)
 run(103);assert.ok(!c.done);run(1);assert.ok(c.done)
 const miss=setup('ink',2);miss.charge()
 const evt:HitEvent={kind:'hit',target:1,x:0,y:0,move:'special',damage:31,superHero:'ink',phase:0}
 miss.c.update(miss.m,[evt]);assert.ok(miss.c.failure);assert.equal(miss.c.done,false)
})
