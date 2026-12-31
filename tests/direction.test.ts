import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Match,MOVES} from '../src/combat'
import {LEFT,RIGHT,MIN_DISTANCE} from '../src/boundary'
import {heroIds} from '../src/roster'
import {directionalMoves} from '../src/direction'
import type {Action,HitEvent,Input,MatchOptions} from '../src/types'
const input=(...actions:Action[]):Input=>({held:new Set(actions),pressed:new Set(actions)})
const idle=input()
const run=(m:Match,n:number)=>{const ev:HitEvent[]=[];for(let i=0;i<n;i++)ev.push(...m.step(idle));return ev}
const dummy=(face:1|-1=1,op:Partial<MatchOptions>={})=>{
 const m=new Match({rival:0,gear:'none',practice:true,training:{stationary:true,infiniteHealth:true},...op})
 m.player.face=face;m.enemy.face=face===1?-1:1
 m.player.x=480-face*40;m.enemy.x=480+face*40
 return m
}
const contact=(es:HitEvent[])=>es.find(e=>e.kind==='hit'&&e.target===1)
const side=(face:1|-1,forward:boolean):Action=>(face===1)===forward?'right':'left'
const moveCases=[
 [true,'light','advancePalm'],[true,'heavy','advanceKick'],[false,'light','retreatHook'],[false,'heavy','retreatKick'],
 [true,'grab','pushThrow'],[false,'grab','reverseThrow']
] as const
test('7 grounded direction openers hit in both directions for all five characters, equivalent facing and range',()=>{
 for(const hero of heroIds)for(const face of [1,-1] as const){
  for(const [forward,action,move] of moveCases){
   const m=dummy(face,{hero});m.step(input(side(face,forward),action))
   assert.equal(m.player.move,move,hero+' '+face+' '+move)
   const events=run(m,75), hit=contact(events)
   assert.equal(hit?.move,move,hero+' '+face+' '+move)
   assert.equal(m.player.face,move==='reverseThrow'?-face:face)
   assert.equal(m.enemy.face,-m.player.face)
   assert.equal(hit.dir,m.player.face)
   assert.ok(Math.abs(m.player.x-m.enemy.x)>=MIN_DISTANCE-1e-8)
   assert.ok(m.player.x>=LEFT&&m.player.x<=RIGHT&&m.enemy.x>=LEFT&&m.enemy.x<=RIGHT)
  }
  const m=dummy(face,{hero});m.step(input('down','grab'));assert.equal(m.player.move,'tripThrow')
  assert.equal(contact(run(m,56))?.move,'tripThrow')
  assert.equal(m.enemy.mode,'down')
  assert.equal(m.enemy.duration,42)
 }
})
test('actual side exchange toggles ahead/back, can throw again and reverses subsequent physical approach',()=>{
 const m=dummy()
 m.step(input('left','grab'));run(m,80)
 assert.equal(m.player.face,-1);assert.ok(m.player.x>m.enemy.x)
 const x=m.player.x
 m.step(input('left'));run(m,1)
 assert.ok(m.player.x<x)
 m.player.x=m.enemy.x+80
 m.step(input('right','grab'));run(m,80)
 assert.equal(m.player.face,1);assert.ok(m.player.x<m.enemy.x)
 m.enemy.x=m.player.x+80
 m.step(input('right','light'));assert.equal(m.player.move,'advancePalm')
 assert.equal(contact(run(m,35))?.dir,1)
})
test('forward heavy is a readable overhead: standing guard blocks, crouching guard takes hit; low inverse and mid both',()=>{
 for(const face of [1,-1] as const)for(const low of [false,true]){
  for(const [actions,blocked] of [
    [[side(face,true),'heavy'],!low],
    [['down','light'],low],
    [[side(face,false),'heavy'],true]
  ] as [Action[],boolean][]){
   const m=dummy(face)
   // Blockstun pose keeps the chosen guard height without AI replacing it.
   m.enemy.enter('block',80);m.enemy.low=low
   m.step(input(...actions))
   const events=run(m,45)
   assert.equal(events.some(e=>e.kind==='guard'&&e.target===1),blocked,face+' '+low+' '+actions)
   assert.equal(!!contact(events),!blocked)
  }
 }
 assert.ok(MOVES.advanceKick.startup>=19)
 assert.ok(MOVES.advanceKick.recovery>=25)
})
test('failed reverse does not swap: grounded throws miss distance, wake protection, jumps and simultaneous grab escape',()=>{
 for(const face of [1,-1] as const){
  for(const cause of ['far','jump','invuln'] as const){
   const m=dummy(face)
   if(cause==='far')m.enemy.x=m.player.x+face*270
   if(cause==='jump'){m.enemy.enter('jump');m.enemy.height=60;m.enemy.vy=4}
   if(cause==='invuln')m.enemy.invuln=40
   m.step(input(side(face,false),'grab'));const es=run(m,65)
   assert.ok(!es.some(e=>e.kind==='catch'||e.kind==='hit'));assert.equal(m.player.face,face)
  }
  const m=dummy(face);m.step(input('up','grab'));run(m,25)
  assert.ok(m.player.move==='jab');assert.equal(m.player.face,face)
  const a=dummy(face);a.step(input('up'));run(a,6);a.step(input(side(face,false),'grab'))
  assert.equal(a.player.move,'jab');assert.equal(a.player.face,face)
 }
})
test('three grounded throw outcomes preserve standard break and knockdown recovery',()=>{
 for(const face of [1,-1] as const){
  const m=dummy(face);m.step(input(side(face,true),'grab'))
  const a=run(m,43);assert.equal(contact(a)?.move,'pushThrow')
  const shove=Math.abs(m.enemy.velocity)
  const n=dummy(face);n.step(input('down','grab'));run(n,40)
  assert.equal(n.enemy.duration,42);assert.ok(shove>Math.abs(n.enemy.velocity))
  const e=dummy(face)
  e.enemy.enter('attack',60);e.enemy.move='grab';e.enemy.frame=1
  e.player.enter('attack',60);e.player.move='reverseThrow';e.player.frame=MOVES.reverseThrow.startup-1
  const ev=e.step(idle)
  assert.ok(ev.some(x=>x.kind==='tech'));assert.equal(e.player.face,face);assert.equal(e.player.mode,'stunned')
 }
})
test('vertical inputs and purchased slots keep priority over horizontal opener; existing combo still connects',()=>{
 for(const face of [1,-1] as const){
  const f=side(face,true),b=side(face,false)
  const a=dummy(face,{arts:['wheel','vault']});a.step(input(f,'down','tech'));assert.equal(a.player.move,'vault')
  const low=dummy(face);low.step(input(b,'down','light'));assert.equal(low.player.move,'sweep')
  const launch=dummy(face);launch.step(input(b,'down','heavy'));assert.equal(launch.player.move,'uppercut')
  const jump=dummy(face);jump.step(input(f,'up','light'));assert.equal(jump.player.move,'airKick')
  const combo=dummy(face);combo.step(input('light'));let es:HitEvent[]=[]
  while(!contact(es))es.push(...combo.step(idle))
  combo.step(input(b,'light'));es=run(combo,35);assert.equal(contact(es)?.move,'cross')
 }
 assert.equal(Object.keys(directionalMoves).length,7)
})
test('wall damage after reverse facing targets the actual left edge and keeps both bodies in arena',()=>{
 const m=dummy(-1)
 m.player.x=LEFT+80;m.enemy.x=LEFT
 m.step(input('left','heavy'))
 const ev=run(m,90)
 assert.ok(ev.some(e=>e.kind==='wall'&&e.dir===-1&&e.target===1))
 assert.ok(ev.some(e=>e.kind==='breach'&&e.dir===-1&&e.target===1))
 assert.equal(m.boundary.side,-1)
 assert.ok(m.player.x>m.enemy.x)
 assert.ok(m.player.x<=RIGHT&&m.enemy.x>=LEFT)
})
