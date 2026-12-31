import type {Fighter, HitEvent, Move} from './types'

export const LEFT=69, RIGHT=891, MIN_DISTANCE=67
const CRACK=9, CROSS=35, WIDTH=700
const impulses: Partial<Record<Move, number>> = {
  advanceKick:18, retreatKick:18, heavy:20, special:43, smash:43, nova:34, skyFall:34, eject:30
}
export const destinations=['연화 정원','자광 고가교','별무덤']

// Coordinates are local to the moving fighting area. Keep the simulation
// bounded even while the stage origin moves 700 world units past the gate.
export class Boundary {
  private pending?:{victim:0|1, move:Move, ttl:number, side:1|-1}
  private crossingVictim:0|1=1
  private elapsed=0
  private move:Move='heavy'
  side:1|-1=1
  height=0
  travel=0
  get fracture(){return Math.min(1,this.elapsed/CRACK)}
  get origin(){return this.side*WIDTH*this.travel}

  // Only a damaging last hit can arm the gate. Force is dissipated by
  // normal knockback friction, so a strike in open space cannot break it.
  hit(victim:Fighter,move:Move,damage:number){
    this.pending=undefined
    if(this.elapsed||damage<=0||damage>=victim.hp)return
    const side=victim.face===1?-1:1
    const distance=side===1?RIGHT-victim.x:victim.x-LEFT
    if(move==='skyFall' && !victim.high)return
    const power=impulses[move]
    if(!power||distance>(move==='eject'?600:power*4.5))return
    this.pending={victim:victim.id,move,ttl:24,side}
    victim.velocity=side*Math.max(power,Math.abs(victim.velocity))
  }

  // Called once per non-frozen simulation tick after movement. Never alter
  // HP, meter, combo, recovery duration, input buffers or the mission clock.
  advance(p:Fighter,e:Fighter):HitEvent|undefined{
    if(this.travel===1)return
    if(!this.elapsed){
      if(!this.pending)return
      const hit=this.pending
      const d=hit.victim?e:p
      if(--hit.ttl<0 || (d.mode!=='hurt'&&d.mode!=='down') || !p.hp || !e.hp){
        this.pending=undefined
        return
      }
      const side=hit.side
      if(d.x!==(side===1?RIGHT:LEFT)||d.velocity*side<2.5)return
      this.side=side
      this.crossingVictim=d.id
      this.elapsed=1
      this.height=d.height+(d.mode==='down'?32:80)
      this.move=hit.move
      this.pending=undefined
      d.velocity=0
      return {kind:'wall',target:d.id,x:d.x,y:-this.height,damage:0,move:this.move,dir:side}
    }
    this.elapsed++
    if(this.elapsed<=CRACK)return
    const side=this.side
    const victim=this.crossingVictim===1?e:p
    const progress=(this.elapsed-CRACK)/CROSS
    const previous=this.origin
    this.travel=progress*progress*(3-2*progress)
    const shift=this.origin-previous
    // The defender is carried farther than the attacker. Subtract the
    // advancing origin from each world displacement; walking still works.
    for(const f of [p,e]){
      const forward = f===victim ? .62 : .45
      f.x=Math.max(LEFT,Math.min(RIGHT,f.x+forward*shift-shift))
    }
    if(this.elapsed===CRACK+1)
      return {kind:'breach',target:victim.id,x:victim.x,y:-this.height,damage:0,move:this.move,dir:side}
  }
}
