import {normalName} from './normals'
import {sealRange,sealCooldown} from './seals'
import {Match} from './combat'
import {directionInfo} from './direction'
import {heroes,styleGuide,type Hero} from './roster'
import {weaponLabel} from './weapons'
import {supers} from './supers'
import type {Action,HitEvent,Move} from './types'

// One chip is one input. Automatic hits belong to the same chip, including
// unarmed attacks whose HitEvent does not carry a weapon phase.
const buttons={
  '약':['light'],'강':['heavy'],'잡기':['grab'],'필살':['special'],'기술':['tech'],'기 모으기':['special'],
  '앞+기술':['forward','tech'],'뒤+기술':['back','tech'],
  '앞+약':['forward','light'],'뒤+약':['back','light'],'뒤+강':['back','heavy'],'↓+약':['down','light'],
  '↓+강':['down','heavy'],'↑':['up'],'↑+약':['up','light'],'↑+기술':['up','tech']
} as const
type Command=keyof typeof buttons
export function controlsFor(key:Command,face:1|-1):Action[]{
  return buttons[key].map(k=>k==='forward'?(face===1?'right':'left'):k==='back'?(face===1?'left':'right'):k)
}
type Step=[command:Command,move:Move|'jump'|'charge',hits?:number]
type SuperGoal='hit'|'guard'|'whiff'
export type Recipe={
  name:string, gap:number, steps:Step[], hint:string,
  shotGoal?:SuperGoal, guard?:'guard'|'lowGuard', afterRecovery?:string, minRange?:number, superGoal?:SuperGoal
}
const jab:Step=['약','jab'],cross:Step=['약','cross'],kick:Step=['약','kick']
const forward:Step=['앞+약','advancePalm'],back:Step=['뒤+약','retreatHook']
const signature:Step=['강','signature'],double:Step=['강','signature',2]
const lift:Step=['↓+강','uppercut'],chase:Step=['↑+약','airKick'],soar:Step=['↑+기술','soar']
const palm:Step=['약','skyPalm'],slam:Step=['강','skyFall'],eject:Step=['기술','eject']
const commonNames:Partial<Record<Move,string>>={
  clinch:'연계 메치기',uppercut:'어퍼컷',sweep:'쓸기',soar:'고공 추격',eject:'벽차기',skyFall:'내려찍기',airKick:'공중킥'
}

export const handbook:Record<Hero,[Recipe,Recipe]>={
  seal:[
    {name:'매듭장으로 밀어내기',gap:80,steps:[jab,signature],
      hint:'잎부적이 닿을 때 강을 누르면 매듭장이 밀어냅니다. 기가 없어도 약은 거리 186, 단독 강은 242까지 닿아요.'},
    {name:'발밑으로 물인',gap:260,guard:'guard',steps:[['뒤+기술','sealLow']],
      hint:'상대 반대쪽을 누른 채 기술을 탭하세요. 물인은 서서 막는 상대의 발목을 노립니다.'}
  ],
  ink:[
    {name:'어깨 밀기 4연타',gap:80,steps:[jab,signature,cross,kick],
      hint:'어깨가 닿을 때 약을 누르면 몸통을 칩니다. 한 번 더 눌러 돌려차기로 끝내세요.'},
    {name:'회전 반격과 벽차기',gap:68,steps:[back,jab,lift,soar,eject],
      hint:'뒤로 빠지며 친 뒤 약으로 붙으세요. 띄우면 ↓를 떼고 ↑+기술, 공중에서 기술을 한 번 더 누르세요.'}
  ],
  swift:[
    {name:'파고들어 쌍연각',gap:139,steps:[forward,double],
      hint:'짧은 잽 대신 앞+약으로 거리를 좁히세요. 앞손이 닿을 때 강을 한 번 누르면 두 번 찹니다.'},
    {name:'발목 쓸고 삼연권',gap:81,steps:[jab,['↓+약','sweep'],['필살','special',3]],
      hint:'첫 약은 서서, 두 번째는 ↓를 누르고 쓸어야 해요. 발목에 맞으면 필살 한 번으로 세 타가 나갑니다. 기 100이 필요해요.'}
  ],
  titan:[
    {name:'돌아서 망치권',gap:72,steps:[back,signature],
      hint:'가까이서 뒤+약을 맞힌 뒤 강으로 내리치세요. 너무 멀리 물러나면 짧은 망치권이 닿지 않아요.'},
    {name:'가드를 뚫는 메치기',gap:106,guard:'guard',steps:[['잡기','grab']],
      hint:'서서 막는 상대도 이 거리에서 잡힙니다. 방향을 떼고 잡기를 누르세요. 앞을 누르면 밀치기가 나가요.'}
  ],
  reed:[
    {name:'먼 거리에서 세 타',gap:148,steps:[forward,cross,kick],
      hint:'잽이 닿지 않는 거리예요. 앞+약으로 들어간 뒤 약을 두 번 더 눌러 앞차기로 밀어내세요.'},
    {name:'물러서며 긴 앞차기',gap:84,steps:[back,jab,signature],
      hint:'뒤+약이 맞으면 뒤를 떼고 약을 이으세요. 잽이 닿자마자 강을 눌러 상대와 거리를 벌리세요.'}
  ],
  kite:[
    {name:'세 번째 약으로 띄우기',gap:85,steps:[jab,cross,kick,chase,slam],
      hint:'약 세 번째에 무릎이 올라가면 ↑+약으로 따라가세요. 공중에서 발이 닿을 때 강을 눌러 찍으세요.'},
    {name:'무릎에서 고공 강타',gap:122,steps:[forward,signature,soar,palm,slam],
      hint:'돌진 후 강으로 띄우고 바로 ↑+기술을 누르세요. 고공에서 한 대 맞힌 뒤 약, 다시 맞으면 강을 누르세요.'}
  ],
  crane:[
    {name:'앞차기부터 옆차기까지',gap:118,steps:[jab,cross,kick],
      hint:'방향을 떼고 앞차기, 뒤차기, 옆차기를 한 타씩 이으세요. 첫 발은 앉은 상대의 머리 위로 지나갑니다.'},
    {name:'두 번 감아차기',gap:116,steps:[jab,double],
      hint:'앞차기가 닿을 때 강을 한 번만 누르세요. 이어지는 두 발은 앉은 가드를 뚫지만 서서 막을 수 있어요.'}
  ],
  lock:[
    {name:'끌어와서 연계 메치기',gap:110,steps:[jab,cross,kick,['잡기','clinch']],
      hint:'세 번째 약으로 당긴 순간 잡기를 누르세요. 가까우면 약 → 약이나 약 → 강이 맞을 때도 잡을 수 있어요.'},
    {name:'띄워서 공중 메치기',gap:85,steps:[lift,['↑','jump'],['잡기','airGrab']],
      hint:'띄운 순간 ↓를 떼고 ↑로 뛰세요. 두 발이 뜨자마자 잡기! 가까우면 띄운 순간 잡기만 눌러도 뛰어올라요.'}
  ],
  staff:[
    {name:'장봉 끝으로 내리치기',gap:122,minRange:180,steps:[['뒤+강','retreatKick'],['강','heavy']],afterRecovery:'뒤를 떼고 상대가 밀려날 때까지 기다리세요',
      hint:'뒤+강으로 찌른 뒤 방향을 떼세요. 상대가 밀려나고 자세가 돌아오면 강으로 내리치세요. 맞는 순간 거리가 180 이상이어야 해요.'},
    {name:'돌진봉에서 고공 밀기',gap:128,steps:[forward,lift,soar,eject],
      hint:'봉 끝이 닿으면 ↓+강으로 올려치세요. 바로 ↑+기술로 따라가 맞힌 뒤 기술을 다시 눌러 밀어내세요.'}
  ],
  blade:[
    {name:'가드 위로 교차 베기',gap:111,guard:'lowGuard',steps:[['강','heavy',2]],
      hint:'앉아 막는 상대에게 방향 없이 강을 한 번 누르세요. 칼이 돌아오는 두 번째 타격까지 닿아야 합니다. 서서 막으면 둘 다 막혀요.'},
    {name:'올려 베고 공중 연격',gap:100,steps:[jab,signature,chase,palm,slam],
      hint:'찌르기가 맞으면 강으로 올려 베세요. ↑+약으로 쫓아가 공중에서 약으로 한 번 더 벤 뒤 강으로 찍으세요.'}
  ]
}


// One character's signature is taught from an empty meter, then demonstrated
// against a real defense and at an honest distance outside the attack window.
// These are session-local practices, not unlocks or rewards.
const signatureLesson:Record<Hero,{gap:number,idea:string,counter:string}>={
  seal:{gap:380,idea:'부적 네 장을 높낮이를 바꿔 발사',counter:'서거나 앉아 막으세요. 뛰어넘거나 대시로 피한 뒤 빈틈을 노리세요.'},
  ink:{gap:192,idea:'돌진 후 몸통과 턱을 치고 추격',counter:'서거나 앉아 막고, 먼 거리에서는 뛰어 피하세요.'},
  swift:{gap:168,idea:'몸통을 친 뒤 띄우고 직선 마무리',counter:'첫 타를 막으면 나머지 두 타가 끊겨요.'},
  titan:{gap:140,idea:'띄운 뒤 두 주먹으로 내려찍기',counter:'서서 막거나 준비 동작 중 반격하세요.'},
  reed:{gap:218,idea:'높낮이가 다른 네 번의 파동',counter:'막거나 준비가 긴 틈에 파고드세요.'},
  kite:{gap:188,idea:'네 번 튀어 올라 내려찍기',counter:'서서 막거나 착지 전에 거리를 벌리세요.'},
  crane:{gap:190,idea:'하단부터 양발로 네 번 돌려차기',counter:'첫 타는 앉아서 막으면 두 번째 발도 멈춰요.'},
  lock:{gap:145,idea:'붙잡아 달린 뒤 뛰어올라 메치기',counter:'점프·회피로 피하거나 붙잡힌 뒤 약 0.25초 안에 잡기로 푸세요.'},
  staff:{gap:230,idea:'찌르고 내리친 뒤 봉으로 띄우기',counter:'첫 찌르기를 막으면 내려치기도 취소돼요.'},
  blade:{gap:205,idea:'교차 베기에서 회전 베기까지',counter:'서서 막으면 두 번째 칼날까지 끊겨요.'}
}
export const superLessons=Object.fromEntries(Object.entries(signatureLesson).map(([id,d])=>{
  const hero=id as Hero,beats=supers[hero]
  const steps=():Step[]=>[['기 모으기','charge'],['필살','special',beats.length]]
  const lock=hero==='lock',guard=hero==='crane'?'lowGuard':'guard'
  const lesson:[Recipe,Recipe,Recipe]=[
    {name:'적중 연습',gap:d.gap,steps:steps(),superGoal:'hit',hint:d.idea+' · 기를 100까지 모아 손을 뗀 뒤 다시 탭하세요.'},
    {name:lock?'가드 잡기':'막기 확인',gap:d.gap,steps:steps(),guard,superGoal:lock?'hit':'guard',hint:lock?'서서 막는 상대를 실제로 붙잡아 메치세요. 포획만으로는 성공이 아니에요.':(guard==='lowGuard'?'앉아 막는':'서서 막는')+' 상대에게 쓰면 피해 없이 막혀요.'},
    {name:'거리 밖 확인',gap:hero==='seal'?610:415,steps:steps(),superGoal:'whiff',hint:'거리 밖에서는 필살이 빗나가요. 기 100을 써도 적중 연출이 없으니 빈틈에 주의하세요.'}
  ]
  return [hero,lesson]
})) as Record<Hero,[Recipe,Recipe,Recipe]>
export function superGuide(hero:Hero){
  const d=signatureLesson[hero]
  return {idea:d.idea,counter:d.counter,damage:supers[hero].map(b=>b.damage).join(' + '),hits:supers[hero].length,gap:d.gap}
}

export const shotLessons:Recipe[]=[
  {name:'직선으로 꽃인',shotGoal:'hit',gap:330,steps:[['앞+기술','sealShot']],
    hint:'상대 쪽을 누른 채 기술을 탭하세요. 꽃인이 손을 떠나 상대에게 닿는 순간을 보세요.'},
  {name:'하단 방어',shotGoal:'guard',guard:'lowGuard',gap:250,steps:[['뒤+기술','sealLow']],
    hint:'뒤로 물러나며 물인을 쏘세요. 앉아서 막는 상대에게는 피해를 주지 못해요.'},
  {name:'사거리 확인',shotGoal:'whiff',gap:520,steps:[['앞+기술','sealShot']],
    hint:'걷지 말고 바로 쏘세요. 꽃인은 거리 '+sealRange('sealShot')+'까지 닿아요. 두 부적 모두 '+sealCooldown/60+'초 뒤에 다시 쓸 수 있어요.'}
]

export class ComboCoach {
  count=0
  phase=0
  failure=''
  private lastHit=0
  private committed=false
  constructor(readonly hero:Hero,readonly recipe:Recipe,readonly mirror=false){}
  createMatch(){
    const {guard,gap}=this.recipe
    const m=new Match({hero:this.hero,rival:0,gear:'none',skill:'standard',arts:[null,null],practice:true,
      drill:guard??'idle',training:{stationary:!guard,infiniteHealth:true}})
    if(this.hero==='seal')m.player.x=(960-gap)/2
    m.enemy.x=m.player.x+gap
    if(this.mirror){
      m.player.x=960-m.player.x
      m.enemy.x=960-m.enemy.x
      m.player.face=-1
      m.enemy.face=1
    }
    if(this.recipe.superGoal)m.player.meter=0
    return m
  }
  get step(){return this.recipe.steps[this.count]}
  get done(){return this.count===this.recipe.steps.length}
  get ended(){return this.done||!!this.failure}
  get recovery(){return this.count===this.recipe.steps.length-1?this.recipe.afterRecovery:undefined}
  ready(m:Match){
    if(this.ended||this.phase||this.committed||m.player.mode==='throw')return false
    const p=m.player
    if(p.mode==='attack'&&this.step[1]===p.move&&(p.move==='clinch'||p.move==='airGrab'))return false
    return !this.recovery||p.free
  }

  update(m:Match,events:HitEvent[]){
    if(this.ended)return
    if(this.recipe.shotGoal){
      for(const e of events){
        if(e.seal==='launch'){this.committed=true;continue}
        if(!['whiff','guard','hit','break','parry'].includes(e.kind))continue
        const valid=e.move===this.step[1]&&this.committed&&this.recipe.shotGoal===e.kind&&
          (e.kind==='whiff'?e.seal==='fade':e.seal==='contact'&&!e.armor)
        if(valid)this.count++
        else this.failure='다른 결과예요 · 방향과 거리를 확인하세요'
        return
      }
      return
    }
    if(this.recipe.superGoal){this.updateSuper(m,events);return}
    const p=m.player
    for(const e of events){
      const [,move,hits=1]=this.step
      if(!e.target&&e.kind==='whiff'){
        this.failure=e.move==='airGrab'?'뛰자마자 가까이서 잡으세요':'빗나갔어요 · 거리를 확인하세요'
        return
      }
      if(e.target&&(e.kind==='guard'||e.kind==='break'||e.kind==='parry')){
        this.failure='막혔어요 · 방향을 확인하세요'
        return
      }
      if(move==='jump'&&!e.target&&e.kind==='jump'&&(p.launched||p.move==='airGrab')){
        this.count++
        continue
      }
      if(!e.target||e.kind!=='hit')continue
      if(e.move!==move||e.armor||(e.phase??p.hitIndex)!==this.phase){
        this.failure='순서가 달라요 · '+this.step[0]+' 차례'
        return
      }
      if(this.count===this.recipe.steps.length-1&&this.recipe.minRange&&Math.abs(p.x-m.enemy.x)<this.recipe.minRange){
        this.failure='너무 가까워요 · 거리 '+this.recipe.minRange+' 이상'
        return
      }
      this.lastHit=m.tick
      if(++this.phase===hits){
        this.phase=0
        this.count++
        if(this.done)return
      }
    }
    if(!this.count&&!this.phase)return
    // A spacing drill can have a deliberate gap before its final action.
    // A catch alone never passes. Wait for the actual slam.
    if(this.recovery){
      if(m.tick-this.lastHit>120&&p.mode!=='throw')this.failure='자세가 돌아오면 바로 '+this.step[0]+'!'
    }else if(!p.combo&&p.mode!=='throw'){
      this.failure=this.step[1]==='airGrab'?'점프 직후 잡기를 누르세요':'연계가 끊겼어요 · 적중할 때 누르세요'
    }
  }
  private updateSuper(m:Match,events:HitEvent[]){
    const goal=this.recipe.superGoal!
    for(const e of events){
      if(this.done||this.failure)return
      if(!this.count){
        if(e.kind==='full'&&!e.target&&m.player.meter===100){this.count=1;continue}
        if(e.kind==='special'&&!e.target||e.kind==='whiff'&&!e.target||e.kind==='hit'&&e.target){
          this.failure='아직 기를 모으는 차례예요 · 버튼을 길게 누르세요'
        }
        continue
      }
      if(e.kind==='special'&&!e.target&&e.move==='special'&&m.player.meter===0){
        this.committed=true;continue
      }
      if(!e.target&&e.kind==='whiff'){
        if(goal==='whiff'&&this.committed&&e.move==='special'&&!this.phase){this.count=2}
        else this.failure='빗나갔어요 · 다시 연습하거나 거리를 확인하세요'
        continue
      }
      if(e.target&&(e.kind==='guard'||e.kind==='break'||e.kind==='parry')){
        if(goal==='guard'&&this.committed&&e.move==='special'&&e.kind==='guard'&&!e.damage&&!this.phase)this.count=2
        else this.failure='방어에 막혔어요 · 이번 예시에서 맞는 결과를 확인하세요'
        continue
      }
      if(e.target&&e.kind==='hit'){
        if(!this.committed||goal!=='hit'||e.move!=='special'||e.superHero!==this.hero||e.armor||e.phase!==this.phase||e.damage<=0){
          this.failure='목표와 다른 타격이에요 · 필살을 다시 연습하세요';return
        }
        if(++this.phase===supers[this.hero].length){this.phase=0;this.count=2}
      }
    }
    // A failed or interrupted finisher cannot linger as an active lesson.
    if(this.committed&&!this.ended&&m.player.free){
      this.failure='필살이 끝났어요 · 목표를 다시 확인하세요'
    }
  }

  hint(m:Match){
    if(this.done&&this.recipe.shotGoal)return '성공! · '+({hit:'꽃인 적중',guard:'물인 방어',whiff:'사거리 밖에서 소멸'})[this.recipe.shotGoal]
    if(this.done)return this.recipe.superGoal==='guard'?'성공! · 막히면 적중 없음':this.recipe.superGoal==='whiff'?'성공! · 사거리 밖에서는 적중 없음':this.recipe.superGoal==='hit'?'성공! · '+heroes[this.hero].ultimate+' '+supers[this.hero].length+'타 적중':'성공! · '+this.recipe.name
    if(this.failure)return this.failure
    if(this.recipe.superGoal){
      if(!this.count)return '기 모으기 · '+m.player.meter+' / 100 (길게 누르기)'
      if(m.player.mode==='throw')return '붙잡음 · 메치기까지 기다리세요'
      if(this.phase)return '자동 연타 · '+this.phase+' / '+supers[this.hero].length+'타'
      if(this.committed)return heroes[this.hero].ultimate+' · 결과 확인 중'
      return '손을 뗀 뒤 필살 탭 · '+heroes[this.hero].ultimate
    }
    if(this.committed)return '부적이 날아가는 중'
    if(m.player.mode==='throw')return '메치는 중…'
    const [key,move,hits]=this.step
    if(this.phase)return '자동 연타 · '+this.phase+' / '+hits+'타'
    if(this.recovery&&!m.player.free&&m.player.move!==move)return this.recovery
    if(move==='clinch')return m.player.move==='clinch'?'허리를 잡는 중':'지금 잡기! · 연계 메치기'
    if(move==='airGrab')return m.player.move==='airGrab'?'공중잡기 시도 중':'지금 잡기!'
    if(this.recipe.minRange&&this.count)return '거리 '+Math.floor(Math.abs(m.player.x-m.enemy.x))+' · '+this.recipe.minRange+' 이상에서 강'
    const name=this.moveName(move)
    return name?key+' · '+name:(this.count+1)+'단계 · '+key
  }
  private moveName(move:Step[1]){
    const h=heroes[this.hero]
    switch(move){
      case 'jump':return '따라 뛰기'
      case 'charge':return '기 모으기'
      case 'sealShot':return '꽃인'
      case 'sealLow':return '물인'
      case 'signature':return h.unique.split(' · ')[0]
      case 'heavy':return styleGuide[this.hero].heavy.split(' · ')[0]
      case 'grab':return h.throwName
      case 'special':return h.ultimate
      default:return normalName(this.hero,move)??weaponLabel(this.hero,move)??directionInfo(move)?.name??commonNames[move]
    }
  }
}
