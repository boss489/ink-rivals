import assert from 'node:assert/strict'
import {test} from 'node:test'
import {skyFrame} from '../src/sky-camera'
import {Match,MOVES} from '../src/combat'
import {directionInfo} from '../src/direction'
import {heroIds} from '../src/roster'
import type {Action,HitEvent,Input} from '../src/types'
const input=(...a:Action[]):Input=>({held:new Set(a),pressed:new Set(a)})
const idle=input()
const run=(m:Match,n:number)=>{const ev:HitEvent[]=[];for(let i=0;i<n;i++)ev.push(...m.step(idle));return ev}
const hit=(ev:HitEvent[])=>ev.find(e=>e.kind==='hit'&&e.target===1)
function dummy(face:1|-1=1){
 const m=new Match({rival:0,gear:'none',practice:true,drill:'sky',training:{stationary:true,infiniteHealth:true}})
 m.player.face=face;m.enemy.face=face===1?-1:1
 m.player.x=480-face*40;m.enemy.x=480+face*40
 return m
}
test('high framing shows a genuine screen-space rise while keeping heads clear of HUD in all mobile sizes',()=>{
 for(const [w,pxh] of [[568,320],[667,375],[844,390],[932,430]]){
  const h=960*pxh/w, floor=.74*h
  for(const head of [168,182]){
   let v=0
   for(let n=0;n<70;n++){
    const high=Math.min(340,Math.max(0,n*9))
    const f=skyFrame(h,high,high+12,v,true,0,head);v=f.vertical
    const scale=Math.min(1.4,h/375,h/452,f.limit)
    const highest=floor+(v-high-12-head)*scale
    assert.ok(highest>=.192*h-1e-8,'HUD clipping')
    assert.ok(floor+(v-high)*scale<=floor+6*scale)
   }
   const f=skyFrame(h,340,352,v,true,0,head), scale=Math.min(1.4,h/375,h/452,f.limit)
   const screenRise=(340-f.vertical)*scale/h
   assert.ok(screenRise>.18,'high feet should visibly rise by at least 18% of the viewport')
   const oldVertical=340-38,oldLimit=h*.548/(head+352-oldVertical)
   const oldScale=Math.min(1.4,h/375,h/486,oldLimit)
   assert.ok(screenRise>2*(340-oldVertical)*oldScale/h,'improvement over previous camera framing')
   // Separate during the slam, then reset at ground. No lower actor is
   // driven below the combat lane and the high actor stays in-view.
   const split=skyFrame(h,50,320,v,true,0,head)
   const splitScale=Math.min(1.4,h/375,h/452,split.limit)
   assert.ok(floor+(split.vertical-320-head)*splitScale>=.192*h-1e-8)
   assert.ok(skyFrame(h,0,0,split.vertical,false,0,head).vertical<=6)
  }
 }
})
test('backspin remains an original mid back-opener, with readable startup, no free invulnerability and neutral follow-up',()=>{
 assert.equal(directionInfo('retreatHook')?.name,'백스핀 블로')
 assert.ok(MOVES.retreatHook.startup>=14&&MOVES.retreatHook.damage===11)
 for(const face of [1,-1] as const)for(const guarded of [false,true]){
  const m=dummy(face)
  if(guarded){m.enemy.enter('block',80);m.enemy.low=true}
  const back=face===1?'left':'right'
  m.step(input(back,'light'))
  assert.equal(m.player.move,'retreatHook')
  assert.equal(m.player.invuln,0)
  const e=run(m,16)
  assert.equal(!!hit(e),!guarded)
  if(!guarded){
   assert.equal(hit(e)?.dir,face)
   m.step(input('light'));assert.equal(hit(run(m,42))?.move,'jab')
  }else assert.ok(e.some(x=>x.kind==='guard'&&x.move==='retreatHook'))
 }
})
test('high practice route retains the physically high 4-hit chain and lands without rearming on either facing side',()=>{
 for(const face of [1,-1] as const)for(const hero of heroIds){
  const m=dummy(face);m.player.hero=hero
  const events:HitEvent[]=[]
  const tapHit=(...a:Action[])=>{
   let e=m.step(input(...a));events.push(...e)
   for(let i=0;!hit(e)&&i<80;i++){e=m.step(idle);events.push(...e)}
   assert.ok(hit(e),hero+' '+face+' '+a)
   return {h:m.player.height,e:m.enemy.height}
  }
  tapHit('down','heavy')
  const start=tapHit('up','tech'),peak=tapHit('light'),last=tapHit('heavy')
  assert.deepEqual(events.filter(e=>e.kind==='hit'&&e.target===1).map(e=>e.move),['uppercut','soar','skyPalm','skyFall'])
  assert.ok(start.h<peak.h&&peak.h<last.h)
  assert.ok(last.e>300&&last.h<415)
  assert.ok(m.player.high&&m.enemy.high)
  const settle=run(m,125)
  assert.equal(settle.filter(e=>e.kind==='crash').length,1)
  assert.equal(m.player.height,0);assert.equal(m.enemy.height,0)
  assert.ok(!m.player.high&&!m.enemy.high)
 }
})

test('high link is advertised during actual buffered hitstop only, and disappears after timeout/guard/whiff',()=>{
 const m=dummy()
 m.step(input('down','heavy'));let events=run(m,15);assert.ok(hit(events))
 m.step(input('up','tech'));events=[]
 for(let n=0;n<80&&!hit(events);n++)events.push(...m.step(idle))
 assert.equal(hit(events)?.move,'soar')
 assert.equal(m.highLink,'soar')
 run(m,29)
 assert.equal(m.highLink,null)
 const miss=dummy();miss.enemy.x=830
 miss.step(input('down','heavy'));run(miss,30);miss.step(input('up','tech'));run(miss,50)
 assert.equal(miss.highLink,null)
 const blocked=dummy();blocked.enemy.enter('block',70);blocked.enemy.low=false
 blocked.step(input('down','heavy'));run(blocked,30);blocked.step(input('up','tech'));run(blocked,50)
 assert.equal(blocked.highLink,null)
})

test('non-stationary dojo dummies approach rather than flee after a reverse throw',()=>{
 for(const drill of ['idle','sky','power','wall'] as const)
   for(const face of [1,-1] as const){
    const m=new Match({rival:0,gear:'none',practice:true,drill})
    m.player.x=480-face*125;m.enemy.x=480+face*125
    m.player.face=face;m.enemy.face=face===1?-1:1
    run(m,60)
    assert.ok(Math.abs(m.player.x-m.enemy.x)<180,drill+' '+face)
   }
})
