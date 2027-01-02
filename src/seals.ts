import type {Fighter} from './types'

export type SealMove='sealShot'|'sealLow'|'special'
export const sealCooldown=84
export const sealFlight={
  sealShot:{name:'꽃인',height:70,speed:17,steps:20},
  sealLow:{name:'물인',height:22,speed:12,steps:23},
  special:{name:'천화인',height:72,speed:20,steps:24}
} as const
export const palmOffset=56, bodyRadius=18
export function sealRange(move:SealMove){
  const {steps,speed}=sealFlight[move]
  return palmOffset+steps*speed+bodyRadius
}
export function casting(f:Fighter):f is Fighter & {move:SealMove}{
  return f.hero==='seal'&&f.mode==='attack'&&(f.move==='sealShot'||f.move==='sealLow'||f.move==='special')
}
export type Seal={
  move:SealMove,height:number,dir:1|-1,x:number,previous:number,age:number
}
