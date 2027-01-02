import {isThrow} from './direction'
import type {Hero} from './roster'
import type {Fighter, Move} from './types'

export type Weapon='staff'|'blade'
export function armed(hero:Hero):hero is Weapon{return hero==='staff'||hero==='blade'}
export function usesWeapon(f:Pick<Fighter,'hero'|'move'>){return armed(f.hero)&&!isThrow(f.move)}

// Final centre distances. As with the other extended staff attacks,
// weaponRecovery adds three ticks when returning to the ready stance.
const staffHeavies={
  advanceKick:{name:'벼락봉',level:'overhead',bottom:44,top:153,startup:24,active:6,recovery:28,reach:177,damage:18,push:52,stun:24,pressure:55,step:36,stepFrames:9},
  retreatKick:{name:'턱찌르기',level:'high',bottom:104,top:134,startup:12,active:4,recovery:24,reach:190,damage:12,push:43,stun:19,pressure:30,step:-25,stepFrames:5}
} as const
export function staffHeavy(hero:Hero,move:Move){
  return hero==='staff'&&(move==='advanceKick'||move==='retreatKick')?staffHeavies[move]:undefined
}

type Stroke='drop'|'poke'|'thrust'|'sweep'|'lift'|'slam'|'slice'|'return'|'draw'|'point'
type Sequence=Stroke|readonly Stroke[]
// Slots and mission move IDs stay shared. Each column describes the actual
// contact for every phase. Optional offsets trade range against recovery.
type Strike=Exclude<Move,'sealShot'|'sealLow'|'clinch'|'grab'|'airGrab'|'tripThrow'|'reverseThrow'|'pushThrow'>
const patterns:Record<Strike,[Sequence,Sequence,number?,number?]>={
  dashDrive:['thrust','point',9,4],dashCheck:['lift','return',5,-3],
  jab:['thrust','point'],cross:['lift','slice'],kick:['sweep','draw'],
  heavy:['slam',['slice','return']],signature:['sweep','return'],
  advancePalm:['thrust','point',13,6],advanceKick:['drop','slice'],
  retreatHook:['sweep','return',6,-4],retreatKick:['poke','draw',0,-5],
  sweep:['sweep','draw',10,3],lowHook:['thrust','return',4,0],heel:['slam','slice'],
  uppercut:['lift','return',3,7],airKick:['sweep','slice',7,3],dive:['slam','point',3,0],
  skyPalm:['thrust','return'],skyFall:['slam','slice'],soar:['lift','return'],
  eject:['thrust','draw'],nova:['slam','slice'],special:[['thrust','drop','lift','slam'],['slice','return','draw','slice']],smash:['slam','slice'],
  rush:['thrust','draw',4,0],rise:['lift','return'],quake:['slam','slice'],
  reel:['sweep','draw'],wheel:[['sweep','slam'],['return','slice'],6,0],
  palm:['thrust','draw'],counter:['sweep','return'],vault:['slam','slice',4,0],
  pierce:['thrust','point'],slide:['sweep','draw',5,0],
  flurry:[['thrust','lift','thrust'],['slice','return','draw']],meteor:['slam','slice'],
  airTrio:[['thrust','sweep','slam'],['slice','return','draw']],
  airVault:[['sweep','lift'],['draw','return']],airMeteor:[['lift','slam'],['return','slice']],
  flurryEnd:['slam','draw'],slideEnd:['lift','return']
}

export function weaponReach(hero:Hero,move:Move,base:number){
  if(!armed(hero)||isThrow(move)||move==='sealShot'||move==='sealLow')return base
  return staffHeavy(hero,move)?.reach??base+(patterns[move][hero==='staff'?2:3]??0)
}
export function weaponRecovery(hero:Hero,move:Move){
  return hero==='staff'&&weaponReach(hero,move,0)>0?3:0
}

// Wind-up angle, attack direction in screen space and follow-through.
// A staff changes grip, a blade describes a fan or cuts back across it.
const axes:Record<Stroke,[number,number,number]>={
  drop:[-2.32,1.48,1.16],poke:[.08,-.15,-.04],
  thrust:[-.19,0,.05],sweep:[-.72,.23,.43],lift:[.92,-1.16,-.67],slam:[-1.51,1.29,.79],
  point:[-.56,-.1,.09],slice:[-1.95,.91,1.02],return:[1.02,-.96,-1.08],draw:[-2.6,-.17,-.64]
}
const clamp=(x:number,min:number,max:number)=>Math.max(min,Math.min(max,x))

// Sweep only the current portion of a move's vertical band. The lower
// rim of a rising strike passes first. A returning edge loses its reach.
// Overlap with the hurtbox selects the precise point along that sweep.
export function weaponFrame(f:Fighter,timing:{startup:number,active:number},zone:{top:number,bottom:number}){
  if(!armed(f.hero)||isThrow(f.move)||f.move==='sealShot'||f.move==='sealLow')return
  const staff=f.hero==='staff'
  const pattern=patterns[f.move][staff?0:1]
  const stroke=typeof pattern==='string'?pattern:pattern[f.hitIndex%pattern.length]
  const [wind,axis,finish]=axes[stroke]
  const t=clamp((f.frame-timing.startup)/(timing.active-1),0,1)
  const rising=stroke==='lift'||stroke==='return'
  const falling=stroke==='slam'||stroke==='slice'
  const linear=stroke==='poke'||stroke==='thrust'||stroke==='point'
  const span=zone.top-zone.bottom
  // The narrow tip drops through head height before reaching a low guard.
  const travel=span*(stroke==='drop' ? .78 : rising||falling ? .42 : .15)
  const shift=rising?t:1-t
  const bottom=zone.bottom+travel*shift
  const top=zone.top-travel*(1-shift)
  const reach=f.reach-Math.round(t*t*(linear?5:staff?14:19))
  const height=(top+bottom)/2
  return {staff,stroke,wind,axis,finish,linear,reach,bottom,top,height}
}

// Keep purchased names and slot IDs stable. Describe what the weapon does
// in the pad, directional guide, coaching and the equipment preview.
const labels:Partial<Record<Move,[string,string]>>={
  dashDrive:['쇄도봉','쇄도참'],dashCheck:['받아치기','받아베기'],
  advancePalm:['돌진봉','찌르기'],advanceKick:[staffHeavies.advanceKick.name,'내려베기'],
  retreatHook:['되치기','되베기'],retreatKick:[staffHeavies.retreatKick.name,'회전베기'],
  uppercut:['올려치기','올려베기'],airKick:['공중봉','공중베기'],
  airTrio:['삼연봉','삼연참'],airVault:['쌍봉격','쌍월참'],airMeteor:['낙성봉','낙성참'],
  slideEnd:['올려치기','올려베기'],flurryEnd:['내리치기','가로베기'],eject:['밀어내기','날려베기']
}
export function weaponLabel(hero:Hero,move:Move){
  return armed(hero)?labels[move]?.[hero==='staff'?0:1]:undefined
}
