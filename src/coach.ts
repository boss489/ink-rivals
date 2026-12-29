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
      if(hero&&event.kind==='whiff')tell('닿지 않았어요. 한 걸음 더 가까이!',65)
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
        if(event.move==='special'){
          this.launched=true
          tell('필살기 적중! 공격과 방어로 다시 충전하세요.')
        } else if(p.combo>=3){
          this.linked=true
          tell('3연타 성공! 필살기도 이어 보세요.')
        } else if(!this.linked)tell('약공격을 한 번 더 누르세요.',34)
      }
      if(!hero&&event.kind==='guard')tell('강공격 두 번으로 가드를 깨 보세요.')
    }
    if(tick<this.until)return this.feedback
    if(e.meter>=100)return '상대 필살기가 옵니다. 가드하세요!'
    if(!this.defended&&tick<260)return '첫 발차기를 가드로 막아 보세요.'
    if(distance>MOVES.heavy.reach)return '오른쪽을 두 번 눌러 거리를 좁히세요.'
    if(!this.linked&&tick<520)return distance>MOVES.jab.reach?'약공격은 더 가까이에서 쓰세요.':'가까이에서 약 → 약 → 약'
    if(p.meter>=100&&!this.launched)return '노란 게이지가 찼어요. 필살기를 누르세요.'
    return p.pressure>=55?'빨간 게이지가 차면 가드가 깨집니다.':'맞기 직전에 가드로 튕겨 내세요.'
  }
}
