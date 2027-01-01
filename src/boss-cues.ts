import {MOVES,PARRY_TICKS,type Match} from './combat'

export const INTRO_TICKS=66
const SHIFT_TICKS=84
export const bossSign=(id:number)=>id===3?'eclipse':id===7?'wings':undefined
type Sign=NonNullable<ReturnType<typeof bossSign>>
export type BossCue={
  sign:Sign, text:string, shift:boolean, age:number, remaining:number,
  progress?:number, urgent?:boolean, diving?:boolean
}

// Read the committed action, never the next AI intention. Hitstop freezes
// both clocks. A stagger, interrupted jump or KO clears the attack prompt.
export function bossCue(m:Match,sign:Sign,intro:number,shiftTick?:number):BossCue|undefined{
  if(m.winner!==null)return
  const e=m.enemy,p=m.player,moon=sign==='eclipse'
  const age=intro?INTRO_TICKS-intro:shiftTick===undefined?SHIFT_TICKS:m.tick-shiftTick
  const shift=!intro&&age<SHIFT_TICKS
  const base={sign,shift,age,remaining:intro||Math.max(0,SHIFT_TICKS-age)}
  if(intro)return {...base,text:moon?'적월  ·  파쇄격 직전에 가드':'백야  ·  공중 공격은 서서 가드'}
  if(moon&&e.mode==='attack'&&e.move==='smash'&&e.frame<MOVES.smash.startup){
    const left=MOVES.smash.startup-e.frame
    // Guard starts on the next step. Holding a stale guard will break it.
    const urgent=left<=PARRY_TICKS&&p.free&&p.parryCooldown<=1
    const advice=urgent?(p.mode==='guard'?'가드 다시 누르기':'지금 가드!')
      :p.parry>left?'가드 유지'
      :p.parryCooldown>left?(p.free&&!p.dodgeCooldown?'뒤로 두 번':'가드 파괴')
      :'직전에 가드'
    return {...base,text:'파쇄격  ·  '+advice,progress:e.frame/MOVES.smash.startup,urgent}
  }
  if(!moon){
    if(e.mode==='jump'&&!e.airStrike)return {...base,text:'도약  ·  서서 가드'}
    if(e.mode==='attack'&&!e.connected&&!e.avoided&&
        (e.move==='dive'||e.move==='airKick'||e.move==='advanceKick')){
      const move=MOVES[e.move]
      if(e.frame<move.startup+move.active){
        const name=e.move==='dive'?'급강하':e.move==='airKick'?'공중킥':'내려차기'
        return {...base,text:name+'  ·  서서 가드',diving:e.move==='dive',progress:Math.min(1,e.frame/move.startup)}
      }
    }
  }
  if(shift)return {...base,text:moon?'월식  ·  돌진과 연타 주의':'낙성  ·  급강하와 내려차기 주의'}
}
