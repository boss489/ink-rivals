import {Match} from './combat'
import {isThrow} from './direction'
import type {Profile} from './progress'
import {heroes,type Hero} from './roster'
import {rivals,type Intent} from './story'
import type {HitEvent} from './types'

type Rule='range'|'crosscut'|'guard'|'reverse'|'parry'|'escape'|'counter'|'air'|'gate'|'dodge'|'finish'|'boss'
type Trial={
  rule:Rule, name:string, hero:Hero, rival:number, plan?:Intent[],
  goal:string, hint:string, seconds:number, fast:number, hp?:number
}

// Index is the permanent save slot. A plan replaces only the opening intent
// cycle. Combat still decides range, startup, recovery, reactions and phase 2.
export const trials:readonly Trial[]=[
  {rule:'range',name:'한 뼘 밖',hero:'staff',rival:0,seconds:18,fast:3,
    goal:'거리 150 이상에서 장봉 강공격 2회 적중',
    hint:'상대가 다가오면 거리 220쯤에 방향을 떼고 강을 누르세요.'},
  {rule:'crosscut',name:'두 겹의 칼날',hero:'blade',rival:4,seconds:22,fast:4,plan:['advanceKick','wait','slide','back'],
    goal:'교차 베기 2타 적중 후 올려 베기로 띄우기',
    hint:'방향 없이 강을 눌러 두 번 베고, 다가가 약 → 강을 이으세요.'},
  {rule:'guard',name:'세 번의 파도',hero:'ink',rival:9,seconds:25,fast:6,plan:['quake','wait','advanceKick','wait','quake','back'],
    goal:'하단 → 중단 → 하단 순서로 방어 · 피격 시 초기화',
    hint:'지맥파는 ↓가드, 내려차기는 서서 가드하세요. 막은 뒤엔 손을 떼세요.'},
  {rule:'reverse',name:'등 뒤의 문',hero:'lock',rival:2,seconds:25,fast:4,plan:['cover','heavy','wait','cover','sweep'],
    goal:'뒤집기로 자리를 바꾼 뒤 밀치기',
    hint:'붙어서 뒤+잡기 → 바뀐 앞 방향으로 쫓아가 앞+잡기.'},
  {rule:'parry',name:'찰나의 틈',hero:'crane',rival:5,seconds:24,fast:3,plan:['palm','wait','heavy','back'],
    goal:'직전 가드로 튕긴 뒤 0.5초 안에 반격 적중',
    hint:'파동이 닿기 직전에 가드를 누르고 바로 기술 A로 파고드세요.'},
  {rule:'escape',name:'풀린 사슬',hero:'lock',rival:6,seconds:24,fast:5,plan:['grab','wait','wait','signature','grab'],
    goal:'상대 잡기를 풀고 지상에서 되던지기',
    hint:'잡히면 바로 잡기를 누르세요. 풀린 뒤 다가가 다시 잡으세요.'},
  {rule:'counter',name:'한 수 먼저',hero:'swift',rival:8,seconds:25,fast:4,plan:['advanceKick','wait','heavy','back','slide'],
    goal:'카운터 2회 적중 · 피격 시 초기화',
    hint:'상대가 발을 들면 앞+약으로 공격을 끊으세요. 튕긴 뒤 반격해도 됩니다.'},
  {rule:'air',name:'구름 위 씨름',hero:'lock',rival:7,seconds:24,fast:4,plan:['wait','wait','advanceKick','airKick','wait','rise'],
    goal:'상대를 공중에서 잡아 바닥에 메치기',
    hint:'가까이서 ↓강으로 띄운 뒤 ↑로 따라가 잡기를 누르세요.'},
  {rule:'gate',name:'성문 너머',hero:'ink',rival:10,seconds:30,fast:4,plan:['wait','wait','sweep','back','signature','wait'],
    goal:'고공 벽차기로 상대를 벽 너머로 보내기',
    hint:'↓강 → ↑기술 → 기술로 날리세요. 다른 공격으로 벽이 깨지면 실패합니다.'},
  {rule:'dodge',name:'붉은 잔상',hero:'crane',rival:3,seconds:28,fast:3,plan:['smash','wait','heavy','back'],
    goal:'파쇄격을 회피하고 0.6초 안에 반격 적중',
    hint:'적월이 돌진할 때 앞을 두 번 눌러 피하고 바로 약으로 반격하세요.'},
  {rule:'finish',name:'끝을 가르는 빛',hero:'blade',rival:1,seconds:35,fast:8,
    goal:'필살기 또는 고공 초필살로 KO',
    hint:'약과 강으로 기를 모으세요. 상대 체력이 25 이하일 때 필살을 노리세요.'},
  {rule:'boss',name:'마지막 숨',hero:'ink',rival:11,hp:45,seconds:40,fast:13,
    goal:'체력 45로 시작해 흑연을 KO',
    hint:'첫 파동을 막고 접근하세요. 체력 절반부터 파쇄격과 잡기를 조심하세요.'}
]
export const tiers=['입문','응용','극한']
export type TrialRecord={ticks:number,hp:number,claimed:number}
export const blankTrials=():TrialRecord[]=>trials.map(()=>({ticks:0,hp:0,claimed:0}))
export const tierCount=(p:Profile,tier:number)=>p.trials.slice(tier*4,tier*4+4).filter(r=>r.ticks).length
export const trialOpen=(p:Profile,i:number)=>Number.isInteger(i)&&!!trials[i]&&(i<4||tierCount(p,Math.floor(i/4)-1)>=2)
export const initialHp=(t:Trial)=>t.hp??heroes[t.hero].hp
export function starGoals(r:TrialRecord,i:number){
  return [r.ticks>0,r.ticks>0&&r.ticks<=trials[i].fast*60,r.hp===initialHp(trials[i])]
}
export const stars=(r:TrialRecord,i:number)=>starGoals(r,i).filter(Boolean).length
export function validTrials(p:Profile){
  return Array.isArray(p.trials)&&p.trials.length===trials.length&&p.trials.every((r,i)=>
    r&&Number.isInteger(r.ticks)&&r.ticks>=0&&r.ticks<=trials[i].seconds*60&&
    Number.isInteger(r.hp)&&r.hp>=0&&r.hp<=initialHp(trials[i])&&
    // Even the fastest route must close the initial gap and complete its attacks.
    (r.ticks===0?r.hp===0:r.ticks>=30&&r.hp>0&&trialOpen(p,i))&&
    Number.isInteger(r.claimed)&&r.claimed>=0&&r.claimed<=stars(r,i))
}
export const starCoins=10
export const trialBonus=(p:Profile)=>p.trials.reduce((n,r,i)=>n+starCoins*(stars(r,i)-r.claimed),0)
export function claimTrials(p:Profile){
  const bonus=trialBonus(p)
  if(!bonus||!Number.isSafeInteger(p.coins+bonus))return 0
  p.trials.forEach((r,i)=>r.claimed=stars(r,i))
  p.coins+=bonus
  return bonus
}

export class TrialRun {
  readonly spec:Trial
  readonly match:Match
  count=0
  won=false
  failure=''
  private until=0
  private firstCut=false
  constructor(readonly index:number){
    const t=trials[index]
    if(!Number.isInteger(index)||!t)throw new RangeError('Invalid trial')
    this.spec=t
    this.match=new Match({hero:t.hero,rival:t.rival,gear:'none',skill:'standard',arts:['rush','rise'],seed:73,
      trialPlan:t.plan??rivals[t.rival].plan})
    this.match.player.hp=initialHp(t)
  }
  get ended(){return this.won||!!this.failure}
  get gap(){return Math.floor(Math.abs(this.match.enemy.x-this.match.player.x))}
  get status(){
    const m=this.match,n=this.count
    switch(this.spec.rule){
      case 'range':return '거리 '+this.gap+' · 150 이상 강 '+n+'/2'
      case 'crosscut':return n?'1/2 · 약 → 강으로 띄우기':'0/2 · 강으로 두 타 적중'
      case 'guard':return '방어 '+n+'/3 · 다음 '+(n===1?'중단':'하단')
      case 'reverse':return n?'1/2 · 앞+잡기':'0/2 · 뒤+잡기'
      case 'escape':return n?'1/2 · 지상 잡기':'0/2 · 잡기 풀기'
      case 'counter':return '카운터 '+n+'/2 · 피격 주의'
      case 'parry':case 'dodge':return this.until?'반격! '+((this.until-m.tick)/60).toFixed(1)+'초':
        this.spec.rule==='parry'?'직전 가드 → 반격':'파쇄격 회피 → 반격'
      case 'air':return m.player.mode==='throw'&&m.player.move==='airGrab'?'메치기 중':'공중잡기 · ↑ 후 잡기'
      case 'gate':return m.boundary.fracture?'벽 돌파 중':m.player.high?'기술 · 벽차기':'↓강 → ↑기술 → 기술'
      case 'finish':return '필살 KO · 기 '+m.player.meter+'/100'
      case 'boss':return (m.enraged?'2단계 · 파쇄격 주의':'1단계 · 파동 주의')+' · KO'
    }
  }
  update(events:HitEvent[]){
    if(this.ended)return
    const m=this.match,t=this.spec
    if(m.winner===1){this.failure='내 체력이 바닥났습니다.';return}
    if(m.tick>t.seconds*60){this.failure='제한 시간 '+t.seconds+'초가 지났습니다.';return}
    if(m.tick>this.until)this.until=0
    for(const e of events){
      const hit=e.target===1&&e.kind==='hit'&&!e.armor
      const hurt=e.target===0&&(e.kind==='hit'||e.kind==='break')
      switch(t.rule){
        case 'range':
          if(hit&&e.move==='heavy'&&this.gap>=150)this.won=++this.count===2
          break
        case 'crosscut':
          if(e.kind==='swing'&&!e.target&&e.phase===0)this.firstCut=false
          if(hit&&e.move==='heavy'){
            if(e.phase===0)this.firstCut=true
            if(e.phase===1&&this.firstCut)this.count=1
          }
          if(hit&&this.count&&e.move==='signature'&&m.player.launched)this.won=true
          break
        case 'guard':
          if(hurt)this.count=0
          if(!e.target&&(e.kind==='guard'||e.kind==='parry')&&e.move===(this.count===1?'advanceKick':'quake'))
            this.won=++this.count===3
          break
        case 'reverse':
          if(hit&&e.move==='reverseThrow')this.count=1
          if(hit&&e.move==='pushThrow'&&this.count)this.won=true
          break
        case 'parry':case 'dodge':
          if(!e.target&&(t.rule==='parry'?e.kind==='parry':e.kind==='dodge'&&e.move==='smash'))
            this.until=m.tick+(t.rule==='parry'?30:36)
          if(hit&&this.until)this.won=true
          break
        case 'escape':
          if(e.kind==='tech'&&!e.target)this.count=1
          if(hit&&this.count&&isThrow(e.move)&&e.move!=='airGrab')this.won=true
          break
        case 'counter':
          if(hurt)this.count=0
          if(hit&&e.counter)this.won=++this.count===2
          break
        case 'air':if(hit&&e.move==='airGrab')this.won=true;break
        case 'gate':
          if(e.kind==='wall'&&(!e.target||e.move!=='eject'))this.failure='다른 충격으로 벽이 깨졌습니다.'
          if(e.kind==='breach'&&e.target&&e.move==='eject')this.count=1
          break
        case 'finish':
          if(e.kind==='ko'&&e.target&&(e.move==='special'||e.move==='nova'))this.won=true
          break
        case 'boss':this.won=m.winner===0;break
      }
    }
    // The breach event starts the crossing. Let both fighters reach the annex.
    if(t.rule==='gate'&&this.count&&m.boundary.travel===1)this.won=true
    if(!this.ended&&m.winner===0)this.failure='목표를 달성하기 전에 상대를 쓰러뜨렸습니다.'
    if(!this.ended&&m.tick>=t.seconds*60)this.failure='제한 시간 '+t.seconds+'초가 지났습니다.'
  }
}

export function recordTrial(p:Profile,run:TrialRun){
  if(!run.won||run.failure||!trialOpen(p,run.index))return false
  const r=p.trials[run.index],m=run.match
  const improved=!r.ticks||m.tick<r.ticks||m.player.hp>r.hp
  r.ticks=Math.min(r.ticks||Infinity,m.tick)
  r.hp=Math.max(r.hp,m.player.hp)
  return improved
}
