import type { Match } from './combat'
import type { Profile } from './progress'
import type { ArtId, Hero } from './roster'
import type { HitEvent, MatchOptions, Move } from './types'

type Drill = NonNullable<MatchOptions['drill']>
type Goal = Move | 'jump' | 'block' | 'parry' | 'dodge' | 'guardBreak' | 'tech' | 'win'
  | 'antiAir' | 'fourHits' | 'threeHits' | 'longKick' | 'blockedHeavy' | 'guardPunish' | 'land'
type Step = [label:string, goal:Goal]
type Group = '기초'|'연계'|'대응'|'기술'|'도전'|'격투가'|'심화'|'추적'|'성채'

export type Mission = {
  id:string
  group:Group
  name:string
  hint:string
  steps:string[]
  goals:Goal[]
  rival:number
  drill?:Drill
  hero?:Hero
  art?:ArtId
  coins:number
  crystals:number
  unlock?:Hero
  noGear?:boolean
  timeLimit?:number
  minHp?:number
  chain?:boolean
}
type Rules = Partial<Pick<Mission,'hero'|'art'|'unlock'|'noGear'|'timeLimit'|'minHp'|'chain'|'crystals'|'rival'>>

// Each displayed step has exactly one condition checked on simulation events.
// A drill may finish mid-round. A challenge always ends with an actual win.
function task(group:Group,id:string,name:string,drill:Drill|undefined,hint:string,steps:Step[],coins:number,rules:Rules={}):Mission {
  if(!drill)steps.push(['승리','win'])
  return {id,group,name,hint,steps:steps.map(s=>s[0]),goals:steps.map(s=>s[1]),
    rival:0,drill,coins,crystals:0,...rules}
}

const jab:Step=['약','jab'], body:Step=['약','cross'], sweep:Step=['↓약','sweep']
const hook:Step=['약','lowHook'], lift:Step=['↓강','uppercut'], chase:Step=['↑약','airKick']
const palm:Step=['약','skyPalm'], smash:Step=['강','skyFall'], special:Step=['필살','special']
const unique:Step=['강','signature'], grab:Step=['잡기','grab']

export const missions:Mission[]=[
  task('기초','jab','첫 주먹','idle','가까운 상대에게 약공격을 한 번 맞히세요.',[jab],30),
  task('기초','body','한 박자 더','idle','잽이 닿는 순간 다시 약을 눌러 몸통을 치세요.',[jab,body],35,{chain:true}),
  task('기초','triple','돌려차기','idle','두 번째 주먹이 닿으면 약으로 다리를 뻗으세요.',[jab,body,['약','kick']],55,{chain:true,unlock:'reed'}),
  task('기초','sweep','발목 노리기','idle','아래를 누른 채 약으로 상대의 발목을 차세요.',[sweep],30),
  task('기초','jump','공중 진입','idle','점프 직후 약으로 차고 바닥에 착지하세요.',[['↑','jump'],['약','airKick'],['착지','land']],35),
  task('기초','burst','기 해방','idle','도장에서는 기가 가득 찹니다. 지상에서 필살을 쓰세요.',[special],35,{crystals:5}),

  task('연계','unique','나만의 수','idle','잽이 닿을 때 강으로 격투가의 고유기를 이으세요.',[jab,unique],40,{chain:true}),
  task('연계','low','발끝에서 위로','idle','아래를 유지하고 약을 세 번 이어 내려찍으세요.',[sweep,hook,['약','heel']],50,{chain:true}),
  task('연계','air','공중 추격','idle','어퍼컷이 맞으면 아래를 떼고 위와 약을 누르세요.',[lift,chase],55,{chain:true,unlock:'kite'}),
  task('연계','finish','필살로 마무리','idle','몸통 주먹이 닿을 때 필살로 파고드세요.',[jab,body,special],45,{chain:true,crystals:5}),
  task('연계','low-air','착지 추격','idle','앉아 약·약·강으로 띄우세요. ↑약 다음 약·약으로 착지하며 칩니다.',
    [sweep,hook,['강','uppercut'],chase,palm,['약','jab']],60,{chain:true}),
  task('연계','six','여섯 번의 파동','idle','두 번째 주먹에서 어퍼컷, 공중에서 약·약·강으로 찍으세요.',
    [jab,body,lift,chase,palm,smash],80,{chain:true,crystals:10}),

  task('대응','guard','막고 밀기','strike','처음부터 가드를 유지하다 막은 직후 강으로 반격하세요.',
    [['가드','block'],['강','guardPunish']],40),
  task('대응','parry','정확한 순간','strike','후려차기가 닿기 직전에 가드를 눌러 튕기세요.',[['직전 가드','parry']],45,{crystals:5}),
  task('대응','evade','빈틈 통과','strike','상대가 다리를 들어 올리면 앞을 두 번 눌러 통과하세요.',[['→→','dodge']],40),
  task('대응','throw','방어를 넘어','guard','상대에게 바짝 붙어서 잡기로 가드를 무시하세요.',[grab],55,{unlock:'titan'}),
  task('대응','escape','잡기 탈출','grab','상대에게 잡히는 순간 잡기를 눌러 풀어내세요.',[['풀기','tech']],60,{crystals:5}),
  task('대응','crush','철옹성 붕괴','guard','첫 강을 막히고 다시 전진해 강으로 가드를 깨세요.',
    [['강','blockedHeavy'],['강','guardBreak']],60),

  task('기술','rush','기습 연계','idle','질풍권이 닿을 때 약으로 재빨리 이으세요.',[['질풍권','rush'],jab],40,{art:'rush',chain:true}),
  task('기술','rise','솟구치는 일격','idle','승천권이 닿으면 위와 약으로 공중 추격하세요.',
    [['승천권','rise'],chase],50,{art:'rise',chain:true,crystals:5}),
  task('기술','quake','발밑의 균열','guard','상대가 서서 막을 때 지맥파를 맞히세요.',[['지맥파','quake']],50,{art:'quake'}),
  task('기술','counter','공수 전환','strike','상대가 발을 들면 반월반격으로 받아치세요.',[['반월반격','counter']],55,{art:'counter'}),
  task('기술','reel','끌어당기기','idle','당김손을 맞힌 다음 약으로 받아내세요.',
    [['당김손','reel'],jab],50,{art:'reel',chain:true}),
  task('기술','flurry','몰아치는 주먹','idle','연타권의 세 타를 끊김 없이 모두 맞히세요.',
    [['첫 타','flurry'],['둘째','flurry'],['셋째','flurry']],60,{art:'flurry',chain:true,crystals:5}),

  task('도전','bare','맨손의 승부',undefined,'장비를 맨손으로 바꾸고 단풍을 이기세요.',[],50,{noGear:true}),
  task('도전','speed','시간과의 싸움',undefined,'전투 시간 20초 안에 단풍을 쓰러뜨리세요.',[],60,{timeLimit:20,crystals:5}),
  task('도전','hunt','속도를 잡아라',undefined,'제비에게 한 번에 세 타 이상 맞히고 승리하세요.',
    [['3연타','threeHits']],60,{rival:1}),
  task('도전','healthy','여유 있는 승리',undefined,'제비를 이길 때 체력을 절반 이상 남기세요.',[],70,{rival:1,minHp:.5}),
  task('도전','wall','성벽을 열어라',undefined,'철벽의 가드를 한 번 이상 깨고 승리하세요.',[['가드 붕괴','guardBreak']],80,{rival:2}),
  task('도전','eclipse','월식 반전',undefined,'적월의 공격을 한 번 이상 튕기고 승리하세요.',[['직전 가드','parry']],100,{rival:3,crystals:10}),

  task('격투가','ink','묵영의 돌파',undefined,'묵영으로 필살기를 맞히고 단풍을 이기세요.',[special],60,{hero:'ink'}),
  task('격투가','swift','비연의 두 발','idle','약에 강을 이어 비연의 쌍연각 두 타를 모두 적중시키세요.',
    [jab,unique,['둘째','signature']],55,{hero:'swift',chain:true}),
  task('격투가','titan','석갑의 완력',undefined,'석갑으로 바닥 메치기를 성공시키고 단풍을 이기세요.',
    [grab],60,{hero:'titan',crystals:5}),
  task('격투가','reed','장우의 간격','idle','거리 180까지 물러난 뒤 강을 누르세요. 맞는 순간 거리가 126 이상이어야 합니다.',
    [['먼 거리 강','longKick']],55,{hero:'reed'}),
  task('격투가','kite','하늘의 추격','idle','무릎으로 띄운 뒤 점프해 공중에서 약을 두 번 이으세요.',
    [jab,unique,chase,palm],65,{hero:'kite',chain:true}),
  task('격투가','intercept','공중 봉쇄','jump','상대가 지면에서 뜨면 어퍼컷으로 요격하세요.',[['대공 ↓강','antiAir']],60,{crystals:5}),
  task('심화','overhead','앉은 방어 공략','lowGuard','상대 쪽으로 방향을 누른 채 강을 눌러 중단 공격을 맞혀 보세요.',[['앞+강','advanceKick']],45),
  task('심화','reverse','반신 전환','idle','뒤+잡기로 위치를 바꾼 뒤 새로운 뒤쪽 방향과 약으로 회전 타격하세요.',[['뒤+잡기','reverseThrow'],['뒤+약','retreatHook']],60),
  task('심화','skyfour','하늘의 네 타','sky','어퍼컷이 맞으면 ↓를 떼고 ↑기술, 약, 강을 차례로 누르세요.',[lift,['↑기술','soar'],palm,smash],75,{chain:true,crystals:5}),
  task('심화','skywall','공중 벽돌파','sky','고공 추격 이후 약, 기술을 누르면 벽차기가 나갑니다.',[lift,['↑기술','soar'],palm,['기술','eject']],75,{chain:true}),
  task('추적','glass','속공 차단',undefined,'유리와의 싸움에서 한 번 이상 가드하고 이기세요.',[['가드','block']],90,{rival:4}),
  task('추적','mist','안갯길 돌파',undefined,'해무에게 돌진장을 맞히고 승리하세요.',[['앞+약','advancePalm']],95,{rival:5}),
  task('추적','iron','사슬 돌파',undefined,'무쇠를 상대로 잡기를 한 번 성공시키고 승리하세요.',[grab],100,{rival:6}),
  task('추적','white-night','백야의 역풍',undefined,'백야에게 4연타 이상 맞히고 승리하세요.',[['4연타','fourHits']],120,{rival:7,crystals:10}),
  task('성채','moon','달빛의 기술',undefined,'월영을 상대로 백스핀 블로를 맞히고 승리하세요.',[['뒤+약','retreatHook']],100,{rival:8}),
  task('성채','cloud','운각의 빈틈',undefined,'운각에게 하단 쓸기를 맞히고 승리하세요.',[sweep],110,{rival:9}),
  task('성채','mountain','맨손의 신념',undefined,'맨손으로 태산을 이기세요. 구매 장비가 필요하지 않습니다.',[],120,{rival:10,noGear:true}),
  task('성채','seal','마지막 인장',undefined,'흑연을 이길 때 체력 35% 이상을 지키세요.',[],180,{rival:11,minHp:.35,crystals:15})

]

function matches(goal:Goal,m:Match,e:HitEvent) {
  const hit=e.kind==='hit'&&e.target===1
  switch(goal){
    case 'jump':case 'land':case 'tech':case 'dodge':
      return e.kind===goal&&e.target===0
    // Counter arts also emit 'parry', but the guard timing lesson needs a real guard.
    case 'parry':return e.kind==='parry'&&e.target===0&&m.player.mode==='guard'
    case 'block':return e.kind==='guard'&&e.target===0
    case 'guardPunish':return hit&&e.move==='heavy'
    case 'blockedHeavy':return e.kind==='guard'&&e.target===1&&e.move==='heavy'
    case 'guardBreak':return e.kind==='break'&&e.target===1
    case 'antiAir':return hit&&e.move==='uppercut'&&m.enemy.height>0
    case 'threeHits':return hit&&m.player.combo>=3
    case 'fourHits':return hit&&m.player.combo>=4
    case 'longKick':return hit&&e.move==='heavy'&&Math.abs(m.enemy.x-m.player.x)>=126
    case 'win':return false
    default:return hit&&e.move===goal
  }
}

export class MissionRun {
  count=0
  done=false
  failed=false
  feedback=''
  private until=0
  private lastStep=0

  constructor(readonly mission:Mission){}

  update(m:Match,events:HitEvent[]){
    if(this.done||this.failed)return
    const q=this.mission
    if(m.options.rival!==q.rival || m.options.drill!==q.drill || !!m.options.practice!==!!q.drill ||
      (q.hero&&q.hero!==m.player.hero) || (q.art&&!m.options.arts?.includes(q.art)) ||
      (q.noGear&&m.options.gear!=='none')){
      this.feedback='미션 조건을 확인하세요'
      this.failed=true
      return
    }
    const tell=(text:string)=>{
      this.feedback=text
      this.until=m.tick+55
    }
    const reset=(text:string)=>{
      this.count=0
      tell(text)
    }
    if(m.tick>=this.until)this.feedback=''
    // One chain cannot span separate strings, even if the target never hit back.
    if(q.chain&&this.count&&m.player.combo===0)reset('연계가 늦었어요')
    if(q.id==='guard'&&this.count&&m.tick-this.lastStep>48)reset('막은 뒤 바로 강!')
    for(const event of events){
      // Finish the whole confirmed technique before a dojo result can
      // interrupt it. Keep the current chain step through the early hits.
      if(q.goals[this.count]==='special'&&event.target===1&&event.superHits&&
        m.winner===null&&(event.phase??0)+1<event.superHits)continue
      if(event.kind==='land'&&event.target===0&&q.id==='jump'&&this.count===1)reset('점프 직후 약!')
      if(event.kind==='hit'&&event.target===0&&q.drill)reset('다시 시도하세요')
      if(event.kind==='whiff'&&event.target===0){
        if(q.id==='overhead'&&m.player.hero==='staff'&&event.move==='retreatKick'&&m.enemy.low)
          tell('앉은 상대에게는 벼락봉!')
        else tell(event.move==='counter'?'상대의 발을 보세요':'거리를 좁혀 보세요')
      }
      if(event.kind==='guard'&&event.target===1&&q.chain)reset('막혔어요')
      if(q.chain&&event.kind==='hit'&&event.target===1&&
        (this.count&&m.player.combo===1||!matches(q.goals[this.count],m,event)))reset('순서를 다시 확인하세요')
      if(q.id==='crush'&&event.target===1&&event.move!=='heavy'&&
        (event.kind==='hit'||event.kind==='guard'||event.kind==='break')){
        reset('강으로 깨세요')
        continue
      }
      if(matches(q.goals[this.count],m,event)){
        this.count++
        this.lastStep=m.tick
        tell('성공! '+this.count+' / '+q.steps.length)
        if(this.count===q.steps.length)break
      }
    }
    const late=q.timeLimit!==undefined&&m.tick>q.timeLimit*60
    const wounded=q.minHp!==undefined&&m.player.hp<m.player.maxHp*q.minHp
    if(late||wounded){
      this.feedback=late?'시간 초과':'체력 조건 미달'
      this.failed=true
      return
    }
    if(m.winner===0&&q.goals[this.count]==='win')this.count++
    this.done=this.count===q.steps.length
    this.failed=!this.done&&m.winner!==null
    if(this.done)this.feedback='미션 성공!'
    else if(this.failed)this.feedback='미션 실패 · 재도전'
    else if(!this.feedback&&q.id==='reed')this.feedback='거리 '+Math.round(Math.abs(m.enemy.x-m.player.x))+' / 180'
  }
}

export function claim(p:Profile,run:MissionRun):boolean {
  const q=run.mission
  if(!run.done||run.failed||!missions.includes(q)||p.completed.includes(q.id))return false
  p.completed.push(q.id)
  p.coins+=q.coins
  p.crystals+=q.crystals
  if(q.unlock&&!p.ownedHeroes.includes(q.unlock))p.ownedHeroes.push(q.unlock)
  return true
}
