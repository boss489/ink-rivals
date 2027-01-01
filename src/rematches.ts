import {Match} from './combat'
import {isThrow} from './direction'
import type {Profile} from './progress'
import {heroIds,type Hero} from './roster'
import type {HitEvent,MatchOptions,Move} from './types'

type Contract={
  rival:number, rule:'mix'|'throw'|'chase'|'retreat'|'air'|'answer',
  title:string, goal:string, target:number, hint:string,
  rematch:NonNullable<MatchOptions['rematch']>
}

// Rows are permanent save slots. Each rival changes tactics at half health.
// Every loaner has the standard pair of free arts and their own normal moves.
export const contracts:readonly Contract[]=[
  {rival:0,rule:'mix',title:'박자 바꾸기',goal:'서로 다른 공격',target:3,
    hint:'단풍이 발을 내리면 약을 세 번 눌러 보세요. 연속기의 세 동작도 하나씩 셉니다.',
    rematch:{shift:'하단 돌진',opening:['advanceKick','wait','pair','back','wait'],phase:['slide','wait','heavy','rush','pair','wait']}},
  {rival:2,rule:'throw',title:'방패 너머',goal:'잡기 성공',target:1,
    hint:'철벽이 막을 때 바짝 붙어 잡으세요. 후반에는 반격 자세도 잡기로 꺾을 수 있어요.',
    rematch:{shift:'반격 자세',opening:['cover','retreatHook','wait','cover','advanceKick'],phase:['counter','wait','pushThrow','cover','pierce','back']}},
  {rival:5,rule:'chase',title:'파동 추격',goal:'앞+약 또는 앞+강',target:2,
    hint:'해무의 파동을 막고 앞+약으로 따라붙으세요. 후반에는 하단을 조심하세요.',
    rematch:{shift:'지맥파',opening:['palm','back','wait','signature','retreatKick'],phase:['back','quake','wait','slide','back','palm','wait']}},
  {rival:6,rule:'retreat',title:'한 발 뒤로',goal:'뒤+약 또는 뒤+강',target:2,
    hint:'무쇠가 잡으러 들어올 때 뒤+강으로 끊으세요. 뛰어넘으면 공중에서 잡힐 수 있어요.',
    rematch:{shift:'당긴 뒤 잡기',opening:['rush','grab','wait','signature','back'],phase:['reel','grab','wait','rush','tripThrow','heavy','wait']}},
  {rival:7,rule:'air',title:'공중 봉쇄',goal:'떠 있는 상대 타격',target:1,
    hint:'백야가 뛰면 ↓강으로 요격하세요. 직접 띄우고 ↑약으로 쫓아가도 됩니다.',
    rematch:{shift:'연속 도약',opening:['airKick','back','wait','dive','wait','rise'],phase:['meteor','wait','airKick','dive','back','advanceKick','wait']}},
  {rival:11,rule:'answer',title:'돌려주기',goal:'방어 후 1.5초 내 반격',target:2,
    hint:'흑연의 공격을 막거나 튕기고 약으로 반격하세요. 한 번 막을 때 한 번만 셉니다.',
    rematch:{shift:'파쇄격',opening:['palm','wait','advanceKick','wait','heavy','back'],phase:['smash','wait','grab','wait','dive','wait','quake','back']}}
]
export const ranks=['미달성','동','은','금']
export const rankCoins=10
export const blankRematches=()=>contracts.map(()=>heroIds.map(()=>0))
export function validRematches(rows:number[][]){
  return Array.isArray(rows)&&rows.length===contracts.length&&rows.every(row=>
    Array.isArray(row)&&row.length===heroIds.length&&row.every(n=>Number.isInteger(n)&&n>=0&&n<ranks.length))
}

export class Rematch {
  readonly match:Match
  readonly spec:Contract
  private moves=new Set<Move>()
  private until=0
  count=0
  constructor(readonly index:number,readonly hero:Hero){
    if(!Number.isInteger(index)||!contracts[index]||!heroIds.includes(hero))throw new RangeError('Invalid rematch')
    this.spec=contracts[index]
    this.match=new Match({rival:this.spec.rival,hero,gear:'none',skill:'standard',arts:['rush','rise'],
      rematch:this.spec.rematch,seed:73})
  }
  get achieved(){return this.count>=this.spec.target}
  get healthy(){return this.match.player.hp*2>=this.match.player.maxHp}
  get rank(){
    if(this.match.winner!==0)return 0
    if(!this.achieved)return 1
    return !this.match.decision&&this.healthy?3:2
  }
  get responseTicks(){return Math.max(0,this.until-this.match.tick)}
  get status(){
    const remaining=this.responseTicks
    const goal=this.achieved?(this.healthy?'✓ 금 도전 · 체력 50% 유지 + KO':'✓ 은 도전 · 승리'):
      (remaining>0?'반격 '+(Math.ceil(remaining/6)/10).toFixed(1)+'초':this.spec.goal)+' '+this.count+'/'+this.spec.target
    return (this.match.enraged?'Ⅱ':'Ⅰ')+' · '+goal
  }
  update(events:HitEvent[]){
    for(const e of events){
      if(this.achieved)return
      if(this.spec.rule==='answer'&&!e.target&&(e.kind==='guard'||e.kind==='parry'))this.until=this.match.tick+90
      if(!e.target||e.kind!=='hit'||e.armor)continue
      switch(this.spec.rule){
        case 'mix':this.moves.add(e.move);this.count=this.moves.size;break
        case 'throw':if(isThrow(e.move))this.count++;break
        case 'chase':if(e.move==='advancePalm'||e.move==='advanceKick')this.count++;break
        case 'retreat':if(e.move==='retreatHook'||e.move==='retreatKick')this.count++;break
        case 'air':if(this.match.enemy.height>0||e.move==='airGrab')this.count++;break
        case 'answer':
          if(this.until&&this.match.tick<=this.until){this.count++;this.until=0}
          break
      }
    }
  }
}

// The best rank across all heroes is the receipt. Raising it pays only the
// difference, in the same profile write as the personal record.
export function recordRematch(p:Profile,run:Rematch){
  const row=p.rematches[run.index],slot=heroIds.indexOf(run.hero),rank=run.rank
  if(rank<=row[slot])return 0
  const coins=Math.max(0,rank-Math.max(...row))*rankCoins
  if(!Number.isSafeInteger(p.coins+coins))return 0
  row[slot]=rank
  p.coins+=coins
  return coins
}

// Finish the current fighter's card first. Suggest unplayed opponents before
// returning to improve a medal, then offer another fighter for free.
export function nextRematch(p:Profile,hero:Hero,after=-1){
  for(let h=0;h<heroIds.length;h++){
    const slot=(heroIds.indexOf(hero)+h)%heroIds.length
    const lowest=Math.min(...p.rematches.map(row=>row[slot]))
    if(lowest===3)continue
    for(let n=1;n<=contracts.length;n++){
      const index=(after+n)%contracts.length
      if(p.rematches[index][slot]===lowest)return {index,hero:heroIds[slot]}
    }
  }
}
