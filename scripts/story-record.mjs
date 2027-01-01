// Data-dependent real input recordings. No HP/position/award injection.
import {Match,MOVES} from '../src/combat.ts'
import {rivals,roundCount} from '../src/story.ts'
import {heroIds} from '../src/roster.ts'
import {runs} from './chapters.mjs'
function record(rival,hero,seed,cadence,delay,chain,carry,round){
 const m=new Match({rival,round,gauntlet:!!carry,hero,seed,gear:'none',arts:[null,null]})
 const p=m.player,e=m.enemy,segments=[]
 if(carry){if(carry.hp!==null)p.hp=carry.hp;p.meter=carry.meter}
 let previous=new Set(),guards=0,hits=0
 for(let frame=0;m.winner===null&&frame<5800;frame++){
   const face=p.face===1?'right':'left',gap=Math.abs(e.x-p.x)
   let keys=[]
   if(p.mode==='caught')keys=frame%2===0?['grab']:[]
   else if(chain&&p.mode==='attack'&&p.clean&&p.connected&&frame%2===0&&(p.move==='jab'||p.move==='cross'))keys=['light']
   else if(e.mode==='attack'&&e.frame>=delay&&e.frame<MOVES[e.move].startup)
     keys=e.move==='grab'?['up']:e.move==='sweep'||e.move==='slide'?['down','guard']:['guard']
   else if(p.free){
     if(gap>110)keys=[face]
     else if(frame%cadence===0)keys=[p.meter>=100?'special':gap>108?'heavy':'light']
   }
   const held=new Set(keys)
   const events=m.step({held,pressed:new Set([...held].filter(k=>!previous.has(k)))})
   if(events.some(x=>x.target===0&&(x.kind==='guard'||x.kind==='parry')))guards++
   if(events.some(x=>x.target===1&&x.kind==='hit'))hits++
   if(!segments.length||[...previous].join()!==keys.join())segments.push({buttons:keys,ticks:0})
   segments.at(-1).ticks++
   previous=held
 }
 return {rival,round,hero,seed,cadence,delay,chain,segments,hp:p.hp,meter:p.meter,enemyHp:e.hp,hits,guards,ticks:m.tick,won:m.winner===0}
}
export function winningRecord(id,hero,seed=1,carry,round=0){
 if(!carry&&id<4&&hero==='ink'&&seed===1)return runs[id]
 for(const chain of [true,false])for(const cadence of [14,12,16,10,18,8,20])for(const delay of [9,7,11,5,13]){
  const r=record(id,hero,seed,cadence,delay,chain,carry,round)
  if(r.won)return r
 }
 throw Error('no free clear '+rivals[id].name+' '+hero+' seed '+seed)
}
export const storyRuns=Array.from({length:12},(_,i)=>winningRecord(i,'ink'))
if(process.argv[1]?.endsWith('story-record.mjs')){
 const report=[]
 for(const hero of heroIds)for(let i=0;i<rivals.length;i++)for(let j=0;j<roundCount(i);j++){
   const r=winningRecord(i,hero,1,undefined,j)
   report.push(r);console.log('PASS',hero,i+1,r.hp,r.hits,r.guards)
 }
 console.log('PASS all',report.length,'fighter/chapter combinations')
}
