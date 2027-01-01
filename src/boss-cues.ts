import {moveData,PARRY_TICKS,stepFrames,weaponStrike,type Match} from './combat'
import {isThrow} from './direction'
import type {Fighter} from './types'

export const INTRO_TICKS=66
const SHIFT_TICKS=84
const signs={3:'eclipse',7:'wings',11:'void',19:'tide',27:'mirror'} as const
export type BossSign=typeof signs[keyof typeof signs]
export const bossSign=(id:number):BossSign|undefined=>signs[id as keyof typeof signs]
export type BossCue={
  sign:BossSign, text:string, shift:boolean, age:number, remaining:number,
  progress?:number, urgent?:boolean, diving?:boolean
}

function entrance(sign:BossSign,e:Fighter){
  switch(sign){
    case 'eclipse':return '적월  ·  파쇄격 직전에 가드'
    case 'wings':return '백야  ·  공중 공격은 서서 가드'
    case 'void':return '흑연  ·  파동장을 막고 접근'
    case 'tide':return e.hero==='lock'?'해일  ·  잡기는 점프로 피하기':'해일  ·  봉이 낮아지면 ↓가드'
    case 'mirror':return e.hero==='blade'?'은록  ·  교차 베기는 서서 가드':'은록  ·  회전각은 서서 가드'
  }
}
const shifts={
  eclipse:'월식  ·  돌진과 연타 주의',wings:'낙성  ·  급강하와 내려차기 주의',
  void:'흑류  ·  파쇄격과 잡기 주의',tide:'밀물  ·  맞으면 멀리 밀림',mirror:'반사  ·  은록이 막으면 기 충전'
}

// The second impression changes school. A signature can be a low staff
// sweep, a two-kick overhead or neither. Never infer it from the chapter.
function threat(sign:BossSign,e:Fighter){
  const {hero,move,hitIndex}=e
  if(sign==='eclipse')return
  if(sign==='wings'){
    if(move==='airKick')return '공중킥  ·  서서 가드'
    if(move==='advanceKick')return '내려차기  ·  서서 가드'
    if(move==='dive')return '급강하  ·  서서 가드'
    return
  }
  if((isThrow(move)&&move!=='airGrab')||(hero==='lock'&&move==='special'))return '잡기  ·  점프로 피하기'
  if(move==='sweep'||move==='slide')return '하단 쓸기  ·  ↓가드'
  if(move==='dive')return '급강하  ·  서서 가드'
  if(move==='advanceKick')return (hero==='staff'?'벼락봉':'내려차기')+'  ·  서서 가드'
  if(sign==='void'&&move==='palm')return '파동장  ·  가드 후 접근'
  if(sign==='tide'&&hero==='staff'){
    if(move==='signature')return '발목 쓸기  ·  ↓가드'
    if(move==='heavy')return '봉 내리치기  ·  서서 가드'
    if(move==='retreatKick')return '턱찌르기  ·  앉아서 피하기'
  }
  if(sign==='mirror'){
    if(move==='wheel')return (hitIndex?'회전각 2타':'회전각 1타')+'  ·  서서 가드'
    if(hero==='crane'&&move==='signature')return (hitIndex?'감아차기 2타':'감아차기 1타')+'  ·  서서 가드'
    if(hero==='blade'&&move==='heavy')return (hitIndex?'교차 베기 2타':'교차 베기 1타')+'  ·  서서 가드'
  }
}

// A stationary player can stand just beyond the ferryman's first sweep.
// Count only travel still ahead of the planted foot, never a second step
// on a returning kick. Re-evaluate if the player walks into the arc.
export function beyondReach(m:Match){
  const e=m.enemy
  if(e.mode!=='attack'||e.height||e.move==='dive'||e.move==='airKick')return false
  const data=moveData(e)
  const step=e.hitIndex?0:Math.max(0,data.step)
  const frames=stepFrames(data,step)
  const travel=step*Math.min(1,Math.max(0,data.startup-e.frame)/frames)
  return Math.abs(e.x-m.player.x)>(weaponStrike(e)?.reach??e.reach)+travel+1e-7
}

// Read the committed action, never the next AI intention. Hitstop freezes
// both clocks. A stagger, interrupted jump or KO clears the attack prompt.
export function bossCue(m:Match,sign:BossSign,intro:number,shiftTick?:number):BossCue|undefined{
  if(m.winner!==null)return
  const e=m.enemy,p=m.player
  const age=intro?INTRO_TICKS-intro:shiftTick===undefined?SHIFT_TICKS:m.tick-shiftTick
  const shift=!intro&&age<SHIFT_TICKS
  const base={sign,shift,age,remaining:intro||Math.max(0,SHIFT_TICKS-age)}
  if(intro)return {...base,text:entrance(sign,e)}
  if(sign==='wings'&&e.mode==='jump'&&!e.airStrike)return {...base,text:'도약  ·  서서 가드'}
  if(e.mode==='attack'&&!e.connected&&!e.avoided&&!beyondReach(m)){
    const {startup,active}=moveData(e)
    const left=startup-e.frame
    if((sign==='eclipse'||sign==='void')&&e.move==='smash'&&left>0){
      // Guard starts on the next step. Holding a stale guard will break it.
      const urgent=left<=PARRY_TICKS&&p.free&&p.parryCooldown<=1
      const advice=urgent?(p.mode==='guard'?'가드 다시 누르기':'지금 가드!')
        :p.parry>left?'가드 유지'
        :p.parryCooldown>left?(p.free&&!p.dodgeCooldown?'뒤로 두 번':'가드 파괴')
        :'직전에 가드'
      return {...base,text:'파쇄격  ·  '+advice,progress:e.frame/startup,urgent}
    }
    const text=threat(sign,e)
    if(text&&e.frame<startup+active)return {...base,text,diving:e.move==='dive',progress:Math.min(1,e.frame/startup)}
  }
  if(shift)return {...base,text:shifts[sign]}
}
