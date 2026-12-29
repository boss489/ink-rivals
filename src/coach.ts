import type {Match} from './combat'
import {MOVES} from './combat'
import type {HitEvent} from './types'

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
    const distance=e.x-p.x
    const tell=(text:string,frames=78)=>{
      this.feedback=text
      this.until=tick+frames
    }
    for(const event of events){
      const hero=event.target===0
      if(hero&&event.kind==='whiff'){
        if(event.move==='sweep'&&e.height)tell('상대가 뛰면 ↓ + 강으로 받아치세요.')
        else if(event.move==='jab'&&e.low)tell('앉은 상대에게는 강공격을 쓰세요.')
        else tell('닿지 않았어요. 한 걸음 더 가까이!',65)
      }
      if(hero&&event.kind==='jump')tell('공중에서 약은 킥, 강은 급강하!',32)
      if(!hero&&event.kind==='whiff'&&p.height)tell('점프로 피했어요! 공중에서 약을 누르세요.',40)
      if(!hero&&event.kind==='whiff'&&p.low&&event.move==='jab')tell('잽을 피했어요. ↓ + 강으로 반격하세요.')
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
        if(event.move==='uppercut'&&e.vy>0)tell('띄우기 성공! 지금 ↑ + 약으로 추격!',26)
        else if(event.move==='airKick'||event.move==='dive')tell(p.combo>1?'공중 연계 성공! 착지 후 다시 공격하세요.':'공중 타격 성공! 착지할 때 가드를 준비하세요.')
        else if(event.move==='sweep')tell('하단 적중! 다음엔 ↓ + 강으로 띄워 보세요.')
        else if(event.move==='special'){
          this.launched=true
          tell('필살기 적중! 공격과 방어로 다시 충전하세요.')
        } else if(p.combo>=3){
          this.linked=true
          tell('3연타 성공! 필살기도 이어 보세요.')
        } else if(!this.linked)tell('약공격을 한 번 더 누르세요.',34)
      }
      if(!hero&&event.kind==='guard')tell('강공격 두 번으로 가드를 깨 보세요.')
    }
    if(e.mode==='attack'&&e.move==='sweep'&&e.frame<MOVES.sweep.startup)return '하단 공격! ↑로 뛰거나 ↓ + 가드'
    if(e.height>15&&e.mode!=='hurt')return '서서 막거나 ↓ + 강으로 받아치세요.'
    if(p.mode==='guard'&&p.low)return '하단 방어 중 · 공중킥은 서서 방어'
    if(p.mode==='attack'&&p.move==='special'&&p.frame<MOVES.special.startup)return '필살기 · 돌진'
    if(p.mode==='crouch')return '↓ + 약은 쓸기, ↓ + 강은 어퍼컷'
    if(tick<this.until)return this.feedback
    if(p.height>0&&p.mode==='jump')return '공중에서 약은 킥, 강은 급강하!'
    if(tick>=260&&tick<355&&!this.linked)return '↓ + 강으로 띄우고 ↑ + 약으로 추격!'
    if(e.meter>=100)return '상대 필살기가 옵니다. 가드하세요!'
    if(!this.defended&&tick<260)return '첫 발차기를 가드로 막아 보세요.'
    if(distance>MOVES.heavy.reach)return '오른쪽을 두 번 눌러 거리를 좁히세요.'
    if(!this.linked&&tick<520)return distance>MOVES.jab.reach?'약공격은 더 가까이에서 쓰세요.':'가까이에서 약 → 약 → 약'
    if(p.meter>=100&&!this.launched)return '노란 게이지가 찼어요. 필살기를 누르세요.'
    return p.pressure>=55?'빨간 게이지가 차면 가드가 깨집니다.':'맞기 직전에 가드로 튕겨 내세요.'
  }
}
