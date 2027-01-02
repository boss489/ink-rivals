// A reproducible, fallible first pass. No best-of search: every loss costs
// time, and retry assistance is read from exactly the same ledger as the UI.
import assert from 'node:assert/strict'
import {Match,MOVES} from '../src/combat'
import {rivals,roundCount} from '../src/story'
import {isThrow} from '../src/direction'
import {fresh,selectHero,currentRound,decode,settle,recordHeroWin,recordMastery,awardSeal,type Profile} from '../src/progress'
import type {Action} from '../src/types'

function play(profile:Profile,attempt:number,seed:number){
 const {cleared:rival,hero,gear,arts,losses:assist}=profile
 const round=currentRound(profile,rival)
 const m=new Match({rival,round,assist,hero,gear,arts,seed})
 const p=m.player,e=m.enemy
 let previous=new Set<Action>(),hits=0,guards=0,frames=0,best=0
 const cadence=[18,16,20,14,17,12][attempt%6]
 const reaction=[13,12,11,10,9,8][attempt%6]
 for(;m.winner===null&&frames<8000;frames++){
   const gap=Math.abs(e.x-p.x),face=p.face===1?'right':'left'
   let keys:Action[]=[]
   if(p.mode==='caught')keys=p.frame>=reaction-3?['grab']:[]
   else if(p.mode==='attack'&&p.clean&&p.connected&&(p.move==='jab'||p.move==='cross')&&p.frame>=MOVES[p.move].startup+5)keys=['light']
   else if(e.mode==='attack'&&e.frame>=reaction&&e.frame<MOVES[e.move].startup)
     keys=isThrow(e.move)?['up']:['sweep','slide','quake'].includes(e.move)?['down','guard']:['guard']
   else if(p.free){
     if(hero==='seal'&&gap>205&&!p.sealWait&&attempt%2===0)keys=[face,'tech']
     else if(gap>(hero==='seal'?99:110))keys=[face]
     else if(frames%cadence===0)keys=[p.meter>=100?'special':gap>107?'heavy':'light']
   }
   const held=new Set(keys)
   const events=m.step({held,pressed:new Set([...held].filter(k=>!previous.has(k)))})
   m.judgeRound()
   if(events.some(x=>x.target===0&&(x.kind==='guard'||x.kind==='parry')))guards++
   if(events.some(x=>x.target===1&&x.kind==='hit'))hits++
   best=Math.max(best,p.combo)
   previous=held
 }
 assert.notEqual(m.winner,null)
 const won=m.winner===0
 const loot=settle(profile,rival,won,false,round)
 assert.equal(loot.first,won&&round+1===roundCount(rival))
 if(loot.first){
   recordHeroWin(profile,rival,hero,true,false)
   recordMastery(profile,rival,true,false,m.tick,p.hp/p.maxHp*100,best,m.decision)
   awardSeal(profile,rival,m.achieved)
 }
 return {rival,round,attempt,assist,hero,seed,cadence,reaction,hp:p.hp,enemyHp:e.hp,hits,guards,ticks:m.tick,frames,won,decision:m.decision}
}
export function campaignRun(seed=71,hero:Profile['hero']='ink'){
 let p=fresh()
 selectHero(p,hero)
 const fights:ReturnType<typeof play>[]=[]
 let attempt=0
 while(p.cleared<rivals.length){
   const round=currentRound(p,p.cleared)
   const r=play(p,attempt,seed+p.cleared*19+round*5+attempt)
   fights.push(r)
   p=decode(JSON.stringify(p))
   attempt=r.won?0:attempt+1
   assert.ok(attempt<12,'stuck at '+rivals[r.rival].name+' round '+round)
 }
 const sum=(field:'frames'|'ticks',won=false)=>fights.reduce((n,r)=>n+(!won||r.won?r[field]:0),0)
 const wins=fights.filter(r=>r.won).length
 const summary={seed,wins,losses:fights.length-wins,decisions:fights.filter(r=>r.decision).length,
   maxAttempts:1+Math.max(...fights.map(r=>r.attempt)),winFrames:sum('frames',true),
   totalFrames:sum('frames'),combatTicks:sum('ticks'),winMinutes:sum('frames',true)/3600,
   activeMinutes:sum('frames')/3600,withRoundTransitions:(sum('frames')+149*fights.length)/3600}
 return {summary,fights,profile:p}
}
