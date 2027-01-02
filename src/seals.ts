import type {Fighter,Move} from './types'

export const sealCooldown=84
// Ordinary papers are short, interruptible casts. Heights are relative to
// the caster's feet at release, then fixed to the arena (including during a dive).
export const papers={
  jab:        {name:'잎부적',height:111,speed:14,steps:8,dy:0},
  cross:      {name:'겹부적',height:79,speed:19,steps:7,dy:0},
  kick:       {name:'밀물인',height:86,speed:20,steps:8,dy:0},
  signature:  {name:'매듭장',height:74,speed:20,steps:7,dy:0},
  heavy:      {name:'낙화인',height:88,speed:12,steps:14,dy:-1},
  advancePalm:{name:'가는비',height:80,speed:16,steps:8,dy:0},
  advanceKick:{name:'소나기',height:94,speed:12,steps:12,dy:-2},
  retreatHook:{name:'되감기',height:82,speed:15,steps:9,dy:0},
  retreatKick:{name:'물결인',height:62,speed:13,steps:13,dy:1},
  sweep:      {name:'물수제비',height:21,speed:14,steps:8,dy:0},
  uppercut:   {name:'솟는 먹',height:96,speed:12,steps:6,dy:7},
  lowHook:    {name:'잔물결',height:60,speed:20,steps:7,dy:1},
  heel:       {name:'벼락인',height:89,speed:19,steps:9,dy:-2},
  airKick:    {name:'비낀 비',height:48,speed:14,steps:8,dy:-4},
  dive:       {name:'빗줄기',height:16,speed:14,steps:10,dy:-7}
} as const
export function paper(move:Move){return Object.hasOwn(papers,move)?papers[move as keyof typeof papers]:undefined}
export const sealFlight={
  ...papers,
  sealShot:{name:'꽃인',height:70,speed:17,steps:20,dy:0},
  sealLow:{name:'물인',height:22,speed:12,steps:23,dy:0},
  special:{name:'천화인',height:72,speed:20,steps:24,dy:0}
} as const
export type SealMove=keyof typeof sealFlight
export const palmOffset=56, bodyRadius=18
export function sealRange(move:SealMove){
  const {steps,speed}=sealFlight[move]
  return palmOffset+steps*speed+bodyRadius
}
export function casting(f:Fighter):f is Fighter & {move:SealMove}{
  return f.hero==='seal'&&f.mode==='attack'&&Object.hasOwn(sealFlight,f.move)
}
export type Seal={
  move:SealMove,height:number,dir:1|-1,x:number,previous:number,age:number
}
