import {moveData,PARRY_TICKS,stepFrames,weaponStrike,type Match} from './combat'
import {isThrow} from './direction'
import type {Fighter} from './types'

export const INTRO_TICKS=66
const SHIFT_TICKS=84
const signs={3:'eclipse',7:'wings',11:'void',19:'tide',27:'mirror',35:'kiln',43:'bell',51:'root',
  59:'verdict',67:'flood'} as const
export type BossSign=typeof signs[keyof typeof signs]
export const bossSign=(id:number):BossSign|undefined=>signs[id as keyof typeof signs]
export type BossCue={
  sign:BossSign, text:string, shift:boolean, age:number, remaining:number,
  progress?:number, urgent?:boolean, diving?:boolean
}

function entrance(sign:BossSign,e:Fighter,round=0){
  switch(sign){
    case 'eclipse':return '적월  ·  파쇄격 직전에 가드'
    case 'wings':return '백야  ·  공중 공격은 서서 가드'
    case 'void':return '흑연  ·  파동장을 막고 접근'
    case 'tide':return e.hero==='lock'?'해일  ·  잡기는 점프로 피하기':'해일  ·  봉이 낮아지면 ↓가드'
    case 'mirror':return e.hero==='blade'?'은록  ·  교차 베기는 서서 가드':'은록  ·  회전각은 서서 가드'
    case 'kiln':return e.hero==='ink'?'무쇠손  ·  지맥파는 ↓가드':
      round===2?'무쇠손  ·  철산격 직전에 가드':'무쇠손  ·  파쇄격 직전에 가드'
    case 'bell':return e.hero==='reed'?'까마귀  ·  파동장을 막고 접근':
      round===2?'까마귀  ·  무릎 띄우기는 가드':'까마귀  ·  낙성각은 서서 가드'
    case 'root':return e.hero==='staff'?'큰뿌리  ·  봉을 들면 서서 가드':'큰뿌리  ·  잡기는 점프로 피하기'
    case 'verdict':return e.hero==='crane'?'주심  ·  감아차기는 서서 가드':
      round===2?'주심  ·  하단 쓸기는 ↓가드':'주심  ·  당김손은 가드'
    case 'flood':return e.hero==='lock'?'연지  ·  잡기는 점프로 피하기':
      round===2?'연지  ·  교차 베기는 서서 가드':'연지  ·  철산격 직전에 가드'
  }
}
const shifts={
  eclipse:'월식  ·  돌진과 연타 주의',wings:'낙성  ·  급강하와 내려차기 주의',
  void:'흑류  ·  파쇄격과 잡기 주의',tide:'밀물  ·  맞으면 멀리 밀림',mirror:'반사  ·  은록이 막으면 기 충전',
  kiln:'주철  ·  강공격 준비 중 버팀',bell:'공명  ·  공중 공격에 맞으면 기 감소',root:'뿌리  ·  잡히면 큰뿌리 체력 회복',
  verdict:'판결  ·  가드 부담 1.5배',flood:'범람  ·  강공격 뒤 하단 주의'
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
  if((sign==='void'||sign==='bell')&&move==='palm')return '파동장  ·  가드 후 접근'
  if((sign==='kiln'||sign==='verdict')&&move==='quake')return '지맥파  ·  ↓가드'
  if(sign==='kiln'){
    if(move==='signature'&&hero==='titan')return '망치권  ·  서서 가드'
    if(move==='heavy')return '강공격  ·  막고 반격'
  }
  if(sign==='bell'){
    if(move==='meteor')return '낙성각  ·  서서 가드'
    if(move==='airKick')return '공중킥  ·  서서 가드'
    if(move==='signature'&&hero==='kite')return '무릎 띄우기  ·  가드'
  }
  if((sign==='root'||sign==='verdict')&&move==='reel')return '당김손  ·  가드로 버티기'
  if((sign==='tide'||sign==='root')&&hero==='staff'){
    if(move==='signature')return '발목 쓸기  ·  ↓가드'
    if(move==='heavy')return '봉 내리치기  ·  서서 가드'
    if(move==='retreatKick')return '턱찌르기  ·  앉아서 피하기'
  }
  if(sign==='mirror'&&move==='wheel')return (hitIndex?'회전각 2타':'회전각 1타')+'  ·  서서 가드'
  if(hero==='crane'&&move==='signature')return (hitIndex?'감아차기 2타':'감아차기 1타')+'  ·  서서 가드'
  if(hero==='blade'&&move==='heavy')return (hitIndex?'교차 베기 2타':'교차 베기 1타')+'  ·  서서 가드'
  if(sign==='verdict'&&move==='special'&&hero==='crane')return hitIndex?'풍차 뒤축 2타  ·  서서 가드':'풍차 뒤축 1타  ·  ↓가드'
  if(sign==='flood'){
    if(move==='heavy')return '어깨받기  ·  서서 가드'
    if(move==='special')return '반달 가르기  ·  서서 가드'
    if(move==='signature')return hero==='blade'?'올려 베기  ·  가드':'빗장치기  ·  가드'
  }
}

// A stationary player can stand just beyond the ferryman's first sweep.
// Only supers step again on later contacts. Re-evaluate if the player
// walks into the arc.
export function beyondReach(m:Match){
  const e=m.enemy
  if(e.mode!=='attack'||e.height||e.move==='dive'||e.move==='airKick')return false
  const data=moveData(e)
  const step=e.hitIndex&&e.move!=='special'?0:Math.max(0,data.step)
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
  if(intro)return {...base,text:entrance(sign,e,m.options.round)}
  if((sign==='wings'||sign==='bell')&&e.mode==='jump'&&!e.airStrike)return {...base,text:'도약  ·  서서 가드'}
  if(e.mode==='attack'&&!e.connected&&!e.avoided&&!beyondReach(m)){
    const {startup,active}=moveData(e)
    const left=startup-e.frame
    // A counter is a stance until struck. Once triggered the attacker is
    // stunned, so the generic advice to grab is already too late.
    if(left>0&&(sign==='verdict'||sign==='flood')&&e.move==='counter'){
      return {...base,text:e.armed?'반월반격 발동':'반격 자세  ·  타격 멈추기',progress:e.frame/startup}
    }
    // Verdict increases the ink rush's 85 pressure past the break point.
    const rush=sign==='verdict'&&m.power==='verdict'&&e.hero==='ink'&&e.move==='special'
    if(left>0&&(e.move==='smash'||e.move==='pierce'||rush)){
      // Guard starts on the next step. Holding a stale guard will break it.
      const urgent=left<=PARRY_TICKS&&p.free&&p.parryCooldown<=1
      const advice=urgent?(p.mode==='guard'?'가드 다시 누르기':'지금 가드!')
        :p.parry>left?'가드 유지'
        :p.parryCooldown>left?(p.free&&!p.dodgeCooldown?'뒤로 두 번':'가드 파괴')
        :'직전에 가드'
      const name=rush?'흑류 돌진':e.move==='pierce'?'철산격':'파쇄격'
      return {...base,text:name+'  ·  '+advice,progress:e.frame/startup,urgent}
    }
    const text=threat(sign,e)
    if(text&&e.frame<startup+active)return {...base,text,diving:e.move==='dive',progress:Math.min(1,e.frame/startup)}
  }
  if(shift)return {...base,text:shifts[sign]}
}
