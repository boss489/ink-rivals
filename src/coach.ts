import {paper} from './seals'
import {normalName} from './normals'
import {armed,staffHeavy,weaponLabel} from './weapons'
import {dashMoves,isDashMove,directionInfo,isThrow,swiftKick,swiftKicks} from './direction'
import type {Match} from './combat'
import {moveData,MOVES,THROW_ESCAPE_TICKS} from './combat'
import type {HitEvent} from './types'
import {heroes,arts,routeInfo,airRoute,type ArtId} from './roster'

// Short-lived feedback takes precedence over range hints. A stalled drill never
// prevents the learner from trying another move or winning a practice round.
export class Coach {
  private until=0
  private feedback=''
  private defended=false
  private linked=false
  private launched=false

  hint(m:Match,events:HitEvent[]){
    const {player:p,enemy:e,tick}=m
    const airHint=armed(p.hero)?'공중에서 약은 무기 공격, 강은 급강하!':'공중에서 약은 킥, 강은 급강하!'
    const wall=weaponLabel(p.hero,'eject')??'벽차기'
    const distance=Math.abs(e.x-p.x)
    const tell=(text:string,frames=78)=>{
      this.feedback=text
      this.until=tick+frames
    }
    for(const event of events){
      const hero=event.target===0
      const kick=swiftKick(p.hero,event.move)
      const staff=staffHeavy(p.hero,event.move)
      if(event.kind==='full')tell('완충! 손을 뗀 뒤 필살을 누르세요.')
      if(event.kind==='wall')tell('벽 충돌! 상대의 착지를 확인하세요.')
      if(event.kind==='breach')tell('벽 돌파! 다시 거리를 좁히세요.')
      if(!hero&&event.kind==='crash')tell('지면 강타! 일어날 때는 잠시 무적입니다.')
      if(hero&&event.kind==='whiff'){
        if(event.seal==='clash')tell('부적이 상쇄됐어요. 빈틈에 주의하세요.')
        else if(event.seal==='fade'&&event.move==='jab'&&e.low)tell('잎부적은 앉으면 빗나가요. 강으로 바꿔 보세요.')
        else if(event.seal==='fade')tell('부적이 사라졌어요. 거리를 좁히세요.')
        else if(staff?.level==='high'&&e.low)tell('상대가 숙였어요 · 앞+강으로 내려치세요')
        else if(kick?.level==='low'&&e.height)tell(kick.name+'를 뛰어넘었어요 · 다음엔 앞+강')
        else if(event.move==='sweep'&&e.height)tell('상대가 뛰면 ↓ + 강으로 받아치세요.')
        else if(event.move==='jab'&&e.low)tell('앉은 상대에게는 강공격을 쓰세요.')
        else tell('닿지 않았어요. 한 걸음 더 가까이!',65)
      }
      if(hero&&event.kind==='tech')tell('잡기 풀기 성공! 다시 거리를 재세요.')
      if(hero&&event.kind==='jump')tell(m.options.arts?.some(airRoute)?'공중에서 기술 A / ↓+기술 B로 구매 연계!':airHint,32)
      if(!hero&&event.kind==='whiff'&&p.height)tell('점프로 피했어요! 공중에서 약을 누르세요.',40)
      if(!hero&&event.kind==='whiff'&&p.low&&event.move==='jab')
        tell(p.mode==='attack'&&swiftKick(p.hero,p.move)?.level==='low'?'잽을 흘렸어요!':'잽을 피했어요. ↓ + 강으로 반격하세요.')
      if(hero&&event.kind==='guard'){
        this.defended=true
        tell('방어 성공! 강공격으로 반격하세요.')
      }
      if(hero&&event.kind==='parry'){
        this.defended=true
        tell('튕기기 성공! 지금 반격하세요.')
      }
      if(hero&&event.kind==='dodge')tell('회피 성공! 빈틈을 노리세요.')
      if(hero&&event.kind==='break')tell('가드가 깨졌어요. 뒤로 두 번 눌러 회피!')
      if(hero&&event.kind==='hit'&&!this.defended)tell('상대가 움직일 때 가드를 길게 누르세요.')
      if(!hero&&event.kind==='hit'){
        const route=routeInfo(event.move)
        const sheet=event.seal==='contact'&&paper(event.move)
        if(sheet&&!event.armor)tell(sheet.name+' 적중'+(event.move==='jab'?' · 약으로 잇거나 강으로 밀기':event.move==='uppercut'?' · ↑약으로 추격':''))
        else if(event.seal==='contact'&&!event.armor)tell(event.move==='special'?'천화인 적중!':(event.move==='sealShot'?'꽃인':'물인')+' 적중 · 다음 부적을 준비하세요.')
        else if(isDashMove(event.move)){
          tell((weaponLabel(p.hero,event.move)??dashMoves[event.move])+' 적중! 한 번 치고 나면 빈틈이 생겨요.')
        }else if(event.move==='clinch')tell(p.combo+'타 연계 메치기 성공!')
        else if(route){
          const phase=(event.phase??0)+1
          tell((weaponLabel(p.hero,event.move)??route.name)+' '+phase+'/'+route.hits+(event.move==='airVault'&&phase===2?' · 띄웠다면 강으로 찍기':event.move==='slideEnd'?' · ↑약 추격':' 적중'))
        }else if(staff){
          tell(staff.name+' 적중! '+(staff.level==='high'?'상단 · 앉으면 피할 수 있어요':'중단 · 서서 막을 수 있어요'))
        }else if(kick){
          tell(kick.name+' 적중! '+(kick.level==='low'?'하단 · 앉아 막을 수 있어요':'중단 · 서서 막을 수 있어요'))
        }else if(directionInfo(event.move)){
          tell((normalName(p.hero,event.move)??weaponLabel(p.hero,event.move)??directionInfo(event.move)!.name)+' 적중! '+(event.move==='reverseThrow'?'위치 교대 · 앞/뒤 반전':event.move==='pushThrow'?'거리를 벌렸어요':event.move==='tripThrow'?'상대 착지 후 접근':event.move==='advanceKick'?'중단 공격 · 서서 막을 수 있어요':event.move==='retreatKick'?'거리 유지 후 가드':event.move==='retreatHook'?'약 또는 강으로 연결':'약으로 연계하거나 가드하세요'))
        }else if(event.move==='flurry'&&p.hitIndex===2)tell('연타권 3타 적중 · 강으로 쇄연장')
        else if(event.move==='grab')tell('잡기 성공! 일어날 때는 잠시 무적입니다.')
        else if(event.move==='eject')tell(m.boundary.fracture?wall+'! 다시 거리를 좁히세요.':'벽까지 날려 보내면 새 전장이 열립니다.')
        else if(event.move==='nova')tell('초필살 적중! 착지 뒤 거리를 좁히세요.')
        else if(event.move==='skyFall'&&p.high)tell('급강하! 착지한 뒤 다시 접근하세요.')
        else if(event.move==='skyPalm')tell('강으로 찍거나 약으로 착지하세요.')
        else if(event.move==='lowHook')tell('약은 내려찍기, 강은 띄우기!')
        else if(e.vy>0&&['uppercut','rise','signature'].includes(event.move))tell('지금 ↑ + 약 추격 / ↑ + 기술 고공',26)
        else if(event.move==='airKick'||event.move==='dive')tell(p.combo>1&&event.move==='airKick'?'공중 연계 성공! 약 → 강으로 찍기':'공중 타격 성공! 착지할 때 가드를 준비하세요.')
        else if(event.move==='sweep')tell('하단 적중! 약 → 약 또는 강을 누르세요.')
        else if(event.move==='special'){
          if(event.armor)tell('경직을 버텼어요. 반격에 주의하세요.')
          else {
            this.launched=true
            tell(event.superHero==='lock'?'들소받기 성공! 가드를 잡아 메쳤어요.':
              heroes[p.hero].ultimate+' · '+((event.phase??0)+1)+'/'+event.superHits+'타 적중')
          }
        } else if(event.move==='flurry')tell('연타권 적중!')
        else if(p.combo>=3){
          this.linked=true
          tell(p.combo+'연타 성공! 약 → 약 → 필살도 시도하세요.')
        } else if(event.move==='rush'||event.move==='reel')tell('약이나 강으로 이어 가세요.',40)
        else if(event.move==='slide')tell('강으로 용솟음각 · 약 또는 ↓강도 가능',40)
        else if(event.move in arts)tell(arts[event.move as ArtId].name+' 적중! 다른 슬롯도 써 보세요.')
        else if(event.move==='signature')tell(p.hero==='ink'?'약을 눌러 몸통을 노리세요.':heroes[p.hero].name+' 고유기 적중!')
        else if(event.move==='cross')tell('약으로 마무리하거나 ↓강으로 띄우세요.',34)
        else if(event.move==='jab')tell('약으로 잇거나 강으로 고유기를 쓰세요.',34)
      }
      if(!hero&&event.kind==='guard'){
        if(event.seal==='contact')tell(event.move==='sealLow'?'하단이 막혔어요. 앞+강을 쓰세요.':'막혔어요. 서서 막을 때는 뒤+기술로 발목을 노리세요.')
        else if(event.move==='special'&&(p.hero==='ink'||p.hero==='swift'||p.hero==='titan'||p.hero==='reed'||p.hero==='kite'||p.hero==='crane'||p.hero==='staff'||p.hero==='blade'))tell((p.hero==='swift'||p.hero==='crane'||p.hero==='staff'||p.hero==='blade')?'첫 타가 막혀서 연타가 끊겼어요.':
          (p.hero==='titan'||p.hero==='kite')?'서서 막았어요. 앉은 가드를 노리세요.':'막혔어요. 약 → 약 적중 후 필살!')
        else if(staff)tell('서서 막았어요 · ↓+약으로 발목을 노리세요')
        else if(kick)tell(kick.level==='low'?'앉아 막았어요 · 앞+강으로 내려찍으세요':'서서 막았어요 · 뒤+강으로 발목을 노리세요')
        else tell('강공격 두 번으로 가드를 깨 보세요.')
      }
    }
    if(p.move==='clinch'&&e.mode==='caught')return '허리를 잡았어요. 메치면 한 타 더!'
    if(m.dashMove)return '대시 중 약 또는 강 · '+(weaponLabel(p.hero,m.dashMove)??dashMoves[m.dashMove])
    if(p.mode==='attack'&&isDashMove(p.move)&&!p.connected&&p.frame<moveData(p).startup)return '회피 종료 · 상대가 막으면 반격할 수 있어요.'
    if(m.grabLink==='clinch')return '지금 잡기를 눌러 메치세요!'
    if(m.grabLink==='airGrab')return '지금 잡기를 누르면 뛰어올라요!'
    if(p.mode==='charge')return '충전 중 · 맞기 전에 손을 떼고 가드!'
    if(p.high&&p.mode==='attack'){
      if(p.move==='nova')return '초필살 · 하늘 가르기'
      if(m.highLink==='soar')return '고공 추격 2타 · 약으로 3타!'
      if(m.highLink==='skyPalm')return '고공 3타 · 강으로 지면 찍기 / 기술 '+wall+(p.meter===100?' · 필살은 폭발':'')
      if(e.slamming&&p.move==='eject')return wall+' · 충돌 후 다시 접근하세요.'
      if(e.slamming&&p.move==='skyFall')return '급강하 · 착지 준비'
      if(p.clean&&!e.slamming&&p.connected&&!m.highLink)return '고공 연계 종료 · 착지 후 다시 시도'
    }
    if(p.mode==='caught')return p.frame<THROW_ESCAPE_TICKS?'지금 잡기를 눌러 풀기!':'잡기 풀기가 늦었어요.'
    if(e.mode==='attack'&&e.move==='airGrab')return '공중잡기! 먼저 치거나 잡히면 바로 잡기로 풀기'
    if(p.mode==='throw'&&p.move==='airGrab')return '공중잡기 성공!'
    if(p.mode==='throw'&&p.move==='special'&&p.hero==='lock'&&e.mode==='caught')return '들소받기 · 메치기 준비 중'
    if(e.mode==='attack'&&e.move==='special'&&e.hero==='lock'&&e.frame<moveData(e).startup)return '들소받기! 점프 또는 뒤로 피하세요.'
    if(p.hero==='lock'&&p.mode==='jump'&&e.height>0&&!p.airStrike)return '높이가 비슷할 때 가까이서 잡기!'
    if(p.hero==='lock'&&m.options.drill==='jump'&&p.free)return '상대와 나란히 점프한 뒤 잡기를 누르세요.'
    if(e.mode==='attack'&&isThrow(e.move))return '잡기! 점프로 피하거나 잡기로 풀기'
    if(e.mode==='attack'&&e.move==='sweep'&&e.frame<MOVES.sweep.startup)return '하단 공격! ↑로 뛰거나 ↓ + 가드'
    if(tick<this.until&&p.mode==='attack'&&p.move==='retreatKick'&&p.hero==='swift'&&p.frame>=swiftKicks.retreatKick.startup)return this.feedback
    if(e.height>15&&e.mode!=='hurt')return '서서 막거나 ↓ + 강으로 받아치세요.'
    if(p.mode==='guard'&&p.low)return '하단 방어 중 · 공중 타격은 서서 방어'
    if(p.mode==='attack'&&p.move==='special'&&!p.hitIndex&&p.frame<moveData(p).startup)return '필살기 · '+heroes[p.hero].ultimate
    if(p.mode==='crouch'&&p.hero==='seal')return '↓약은 하단 부적, ↓강은 띄우기'
    if(p.mode==='crouch')return '↓ + 약은 쓸기, ↓ + 강은 '+(normalName(p.hero,'uppercut')??weaponLabel(p.hero,'uppercut')??'어퍼컷')
    if(tick<this.until)return this.feedback
    if(p.height>0&&p.mode==='jump')return airHint
    if(p.hero==='seal'&&p.free&&distance<=242&&!m.options.drill)return distance<=186?'약 → 강으로 밀기 · 앉은 상대에게는 강':'강으로 낙화인 · 서서 막으면 뒤+기술'
    if(p.hero==='seal'&&p.free&&distance>242&&!m.options.drill)return p.sealWait?'부적 준비 중 · '+Math.ceil(p.sealWait/6)/10+'초':'앞+기술 꽃인 · 뒤+기술 물인(하단)'
    if(m.options.drill==='seal'&&!m.options.training?.stationary)return '꽃인은 점프나 대시로 피하세요. 가까우면 약으로 발사를 끊으세요.'
    if(m.options.drill==='power')return p.meter<100?'멈춰서 기 충전 버튼을 길게 누르세요.':'필살을 탭하거나 ↓강 → ↑기술 → 필살'
    if(m.options.drill==='wall'&&!m.boundary.fracture)return '벽에 몰아 필살 또는 ↓강 → ↑기술 → 기술'
    if(tick>=260&&tick<355&&!this.linked)return '↓ + 강으로 띄우고 ↑ + 약으로 추격!'
    if(m.options.drill==='sky')return '고공 연계: ↓강 → ↑기술 → 약 → 강'
    if(p.hero==='staff'&&(m.options.training?.stationary||m.options.drill==='idle'))return '앞+강 중단 · 뒤+강 상단'
    if(p.hero==='swift'){
      if(m.options.training?.stationary||m.options.drill==='idle')return '앞+강 중단 · 뒤+강 하단'
      if(m.options.drill==='guard')return '서서 가드 · 뒤+강으로 '+swiftKicks.retreatKick.name
      if(m.options.drill==='lowGuard')return '앉아 가드 · 앞+강으로 '+swiftKicks.advanceKick.name
    }
    if(m.options.training?.stationary&&p.hero==='lock')return '약 2~3타 적중 → 잡기 · ↓강 적중 → 잡기'
    if(m.options.training?.stationary&&tick<155)return '앞이나 뒤를 두 번 탭하고 대시 중 약 또는 강!'
    if(m.options.training?.stationary)return distance>moveData(p,'heavy').reach+moveData(p,'heavy').step?'정지 상대에게 가까이 이동하세요.':'정지 상대 · 앞/뒤 + 공격·잡기도 연습하세요.'
    if(e.meter>=100)return e.hero==='lock'?'상대 들소받기 주의! 점프 또는 뒤로 피하세요.':'상대 필살기가 옵니다. 가드하세요!'
    if(m.options.drill==='lowGuard')return '앉아 가드 · 앞+강('+(normalName(p.hero,'advanceKick')??weaponLabel(p.hero,'advanceKick')??'쇄풍각')+') 중단으로 공략하세요.'
    if(m.options.drill==='guard')return '가까이에서 잡기로 가드를 뚫으세요.'
    if(m.options.drill==='idle')return '↓강 → ↑기술 → 약 → 강으로 지면 강타'
    if(m.options.drill==='jump')return '점프하면 ↓ + 강으로 띄우세요.'
    if(m.options.drill==='grab')return '잡히는 순간 잡기를 누르세요.'
    if(!this.defended&&tick<260)return '첫 발차기를 가드로 막아 보세요.'
    if(distance>moveData(p,'heavy').reach+moveData(p,'heavy').step)return '상대 방향을 두 번 눌러 거리를 좁히세요.'
    if(!this.linked&&tick<520)return distance>moveData(p,'jab').reach+moveData(p,'jab').step?'약공격은 더 가까이에서 쓰세요.':'가까이에서 약 → 약 → 약'
    if(p.meter>=100&&!this.launched)return '노란 게이지가 찼어요. 필살기를 누르세요.'
    return p.pressure>=55?'빨간 게이지가 차면 가드가 깨집니다.':'맞기 직전에 가드로 튕겨 내세요.'
  }
}
