import assert from 'node:assert/strict'
import {test} from 'node:test'
import {bossCostumes,bossCostume} from '../src/boss-art'
import {bossSign,bossCue,type BossCue} from '../src/boss-cues'
import {rivals,isBoss,roundCount} from '../src/story'
import {Match} from '../src/combat'
import {drawFighter,strikePoint} from '../src/fighter'
import type {Fighter,Mode,Move} from '../src/types'

const bosses=rivals.map((_,i)=>i).filter(isBoss)
const geometry=(parts:NonNullable<ReturnType<typeof bossCostume>>['head'])=>parts.map(s=>'points' in s?s.points:[s.x,s.y,s.r])
test('each of the ten story bosses has four unique geometry regions; normal rivals do not',()=>{
 assert.equal(bosses.length,10)
 assert.deepEqual(Object.keys(bossCostumes).map(Number),bosses)
 for(const id of rivals.keys())assert.equal(!!bossCostume(id),isBoss(id))
 const costumes=bosses.map(id=>bossCostume(id)!)
 assert.equal(new Set(costumes.map(x=>x.name)).size,10)
 for(const region of ['head','mantle','torso','shoulder'] as const){
   assert.equal(new Set(costumes.map(c=>JSON.stringify(geometry(c[region])))).size,10,region)
   for(const costume of costumes)for(const part of costume[region]){
     const coords='points' in part?part.points:[part.x,part.y,part.r]
     assert.ok(coords.every(Number.isFinite))
     assert.ok('points' in part?part.points.length>=6&&part.points.length%2===0:part.r>0)
   }
 }
})
function trace(f:Fighter,id:number,reduced:boolean,cue?:BossCue){
 const log:string[]=[]
 let stack=0
 const canvas=new Proxy({}, {
   get:(target,k)=>k in target?Reflect.get(target,k):(...args:unknown[])=>{
     for(const arg of args)if(typeof arg==='number')assert.ok(Number.isFinite(arg),String(k))
     if(k==='save')stack++
     if(k==='restore')stack--
     assert.ok(stack>=0)
     log.push(String(k)+args.join())
   },
   set:(target,k,value)=>{Reflect.set(target,k,value);return true}
 }) as CanvasRenderingContext2D
 canvas.globalAlpha=1
 drawFighter(canvas,f,id,'jade',0,'none',120,reduced,false,undefined,cue)
 assert.equal(stack,0)
 return log.join('|')
}
test('new entrances pose only the boss before combat and stay still in reduced motion',()=>{
 for(const id of [11,19,27,35,43,51,59,67])for(let round=0;round<roundCount(id);round++){
   const m=new Match({rival:id,round,gear:'none'}),sign=bossSign(id)!
   const start=bossCue(m,sign,60),open=bossCue(m,sign,32)
   const before=JSON.stringify(m.enemy)
   assert.notEqual(trace(m.enemy,id,false,start),trace(m.enemy,id,false,open))
   assert.equal(trace(m.enemy,id,true,start),trace(m.enemy,id,true,open))
   assert.notEqual(trace(m.enemy,id,true,open),trace(m.enemy,id,true))
   assert.equal(trace(m.player,id,false,open),trace(m.player,id,false))
   assert.equal(JSON.stringify(m.enemy),before)
   runToShift(m)
   const shift=bossCue(m,sign,0,m.tick)
   assert.ok(shift?.shift)
   assert.equal(trace(m.enemy,id,false,shift),trace(m.enemy,id,false))
 }
 function runToShift(m:Match){
   m.enemy.hp=m.enemy.maxHp/2
   m.step({pressed:new Set(),held:new Set()})
   assert.ok(m.enraged)
 }
})
test('costume render stays finite through every school, facing and combat pose, preserving state and contact',()=>{
 const poses:[Mode,Move,number][]=[
   ['idle','jab',0],['walk','jab',8],['crouch','jab',5],['guard','jab',3],['jump','airKick',10],
   ['attack','heavy',12],['attack','special',17],['hurt','jab',4],['down','jab',12],['ko','jab',25]
 ]
 for(const id of bosses)for(let round=0;round<roundCount(id);round++){
   const m=new Match({rival:id,round,gear:'none'})
   for(const [mode,move,frame] of poses)for(const face of [1,-1] as const){
     const f={...m.enemy,reach:m.enemy.reach,mode,move,frame,face,low:mode==='crouch',
       height:mode==='jump'?52:0,hp:mode==='ko'?0:m.enemy.maxHp/2}
     const before=JSON.stringify(f),contact=strikePoint(f,m.player,id,0)
     trace(f,id,false);trace(f,id,true)
     assert.equal(JSON.stringify(f),before)
     assert.deepEqual(strikePoint(f,m.player,id,0),contact)
   }
 }
})
test('the boss costume belongs to the enemy only',()=>{
 const m=new Match({rival:0,gear:'none'})
 const playerTrace=trace(m.player,0,false)
 for(const id of bosses)assert.equal(trace(m.player,id,false),playerTrace)
})
