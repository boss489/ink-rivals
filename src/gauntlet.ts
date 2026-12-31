// Replay mode: no clock/calendar penalties and no purchases required.
// Opponents are sampled without replacement from Act I plus unlocked rounds.
// HP and meter carry between bouts; only personal-best progress grants coins.
import {heroIds, type Hero, type ArtId} from './roster'
import type {Gear, Skill} from './types'
import {rivals} from './story'
export const gauntletRules={
 trial:{name:'연승 3전',rounds:3,heal:24,bonus:15,description:'세 상대 · 승리 후 체력 24% 회복'},
 marathon:{name:'극한 5전',rounds:5,heal:14,bonus:20,description:'다섯 상대 · 승리 후 체력 14% 회복'}
} as const
export type GauntletMode=keyof typeof gauntletRules
export type GauntletRecords=Record<GauntletMode,Record<Hero,number>>
export function blankGauntlet():GauntletRecords{
 const map=()=>Object.fromEntries(heroIds.map(h=>[h,0])) as Record<Hero,number>
 return {trial:map(),marathon:map()}
}
export function validGauntlet(records:GauntletRecords){
 return records&&Object.keys(gauntletRules).every(k=>{
  const key=k as GauntletMode
  return records[key]&&heroIds.every(h=>Number.isInteger(records[key][h])&&records[key][h]>=0&&records[key][h]<=gauntletRules[key].rounds)
 })
}
export type GauntletKit={hero:Hero,gear:Gear,skill:Skill,arts:[ArtId|null,ArtId|null]}
export function gauntletOrder(mode:GauntletMode,cleared:number,seed:number){
 const size=Math.min(rivals.length,Math.max(4,cleared+1)),pool=Array.from({length:size},(_,i)=>i)
 let random=seed>>>0
 // Explicitly deterministic shuffle lets an exact run be tested/replayed.
 for(let i=pool.length-1;i>0;i--){
  random=(Math.imul(random,1664525)+1013904223)>>>0
  const j=random%(i+1);[pool[i],pool[j]]=[pool[j],pool[i]]
 }
 return pool.slice(0,gauntletRules[mode].rounds)
}
export class GauntletRun{
 readonly order:number[]
 readonly kit:GauntletKit
 wins=0
 hp:number|null=null
 meter=0
 reward=0
 finished=false
 lastBonus=0
 constructor(readonly mode:GauntletMode,cleared:number,readonly seed:number,kit:GauntletKit){
  if(mode==='marathon'&&cleared<4)throw Error('Act I is required')
  this.order=gauntletOrder(mode,cleared,seed)
  this.kit={...kit,arts:[...kit.arts]}
 }
 get rival(){return this.order[Math.min(this.wins,this.order.length-1)]}
 get fightSeed(){return (this.seed+Math.imul(this.wins+1,2654435761))>>>0}
 get rounds(){return this.order.length}
 resolve(won:boolean,hp:number,maxHp:number,meter:number){
  if(this.finished)return
  if(!won){this.finished=true;this.hp=0;return}
  this.wins++
  this.finished=this.wins>=this.rounds
  this.hp=this.finished?hp:Math.min(maxHp,hp+Math.ceil(maxHp*gauntletRules[this.mode].heal/100))
  this.meter=Math.min(100,Math.max(0,meter))
 }
}
export function grantGauntletRecord(records:GauntletRecords,mode:GauntletMode,hero:Hero,wins:number){
 if(!Number.isInteger(wins)||wins<1||wins>gauntletRules[mode].rounds)return 0
 const past=records[mode][hero]
 if(wins<=past)return 0
 records[mode][hero]=wins
 return (wins-past)*gauntletRules[mode].bonus
}
