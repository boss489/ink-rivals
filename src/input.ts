import type { Action, Input } from './types'

// dx/dy are normalized to a half pad. The four diagonal sectors let either
// thumb hold two directions without generating an extra left/right tap.
export function directionsAt(dx:number,dy:number):Action[]{
  const x=Math.abs(dx),y=Math.abs(dy)
  if(Math.max(x,y)<.19)return []
  const result:Action[]=[]
  if(x>=y*.52)result.push(dx<0?'left':'right')
  if(y>=x*.52)result.push(dy<0?'up':'down')
  return result
}

// A fixed centre makes the two taps for a dodge land on the same target.
// Use different entry and exit thresholds for both radius and sector edges.
// A small upward drift while walking must not queue a jump.
export function stickAt(dx:number,dy:number,previous:readonly Action[]=[]){
  const radius=Math.hypot(dx,dy)
  const actions:Action[]=[]
  const x=Math.abs(dx), y=Math.abs(dy)
  const h=dx<0?'left':'right', v=dy<0?'up':'down'
  if(radius>=(previous.length ? .16 : .24)){
    const vertical=previous.includes(v)
    if(y>=x*(vertical ? .39 : .64) && (v==='down'||y>=(vertical ? .15 : .26))) actions.push(v)
    if(x>=y*(previous.includes(h) ? .39 : .56)) actions.push(h)
  }
  // The knob occupies 40% of the base. Keep its outer edge inside the ring.
  const scale=radius>.55 ? .55/radius : 1
  return {actions,x:dx*scale,y:dy*scale}
}

export class TouchState {
  private pointers=new Map<number,readonly Action[]>()
  held=new Set<Action>()
  private pressed=new Set<Action>()
  private jumpAxis?:number
  private doubleTap?:Input['doubleTap']

  set(id:number,action?:Action|readonly Action[],source:'stick'|'button'='button'){
    const before=this.pointers.get(id)??[]
    const next=typeof action==='string'?[action]:action??[]
    if(next.length===before.length&&next.every(k=>before.includes(k)))return
    if(next.length)this.pointers.set(id,next)
    else this.pointers.delete(id)
    for(const k of before){
      if(!Array.from(this.pointers.values()).some(a=>a.includes(k)))this.held.delete(k)
    }
    for(const k of next)if(!this.held.has(k)){
      this.held.add(k)
      if(source==='stick'){
        // A turn around the rim is one drag. A second tap requires a return
        // to neutral, and a diagonal is never a horizontal dodge request.
        if((k==='left'||k==='right')&&(before.length||next.length>1))continue
        // Preserve a diagonal flick even if it ends between simulation ticks.
        if(k==='up')this.jumpAxis=Number(next.includes('right'))-Number(next.includes('left'))
      }
      // Both taps can arrive between frames, especially in half-speed practice.
      if((k==='left'||k==='right')&&this.pressed.has(k))this.doubleTap=k
      this.pressed.add(k)
    }
  }
  read():Input {
    const frame={held:this.held,pressed:this.pressed,jumpAxis:this.jumpAxis,doubleTap:this.doubleTap}
    this.pressed=new Set()
    this.jumpAxis=undefined
    this.doubleTap=undefined
    return frame
  }
  reset(){
    this.pointers.clear()
    this.held.clear()
    this.pressed.clear()
    this.jumpAxis=undefined
    this.doubleTap=undefined
  }
}

export function attachControls(root:HTMLElement,input:TouchState,active:()=>boolean,cancel:()=>void){
  const highlight=()=>root.querySelectorAll<HTMLElement>('[data-action]').forEach(b=>{
    b.classList.toggle('held',input.held.has(b.dataset.action as Action))
  })
  const pads=new Map<number,DOMRect>()
  let stick:{id:number,base:HTMLElement,knob:HTMLElement,rect:DOMRect,actions:Action[]}|null=null
  const center=()=>{
    if(!stick)return
    stick.base.dataset.direction='neutral'
    stick.knob.style.removeProperty('transform')
    stick=null
  }
  const drag=(e:PointerEvent)=>{
    if(!stick||stick.id!==e.pointerId)return
    const {base,knob,rect}=stick
    const radius=rect.width/2
    const pos=stickAt((e.clientX-rect.left)/radius-1,(e.clientY-rect.top)/radius-1,stick.actions)
    const direction=pos.actions.join('-')||'neutral'
    if(base.dataset.direction!==direction){
      base.dataset.direction=direction
      input.set(e.pointerId,pos.actions,'stick')
      stick.actions=pos.actions
    }
    knob.style.transform='translate3d('+pos.x*radius+'px,'+pos.y*radius+'px,0)'
  }
  const aim=(e:PointerEvent,r:DOMRect)=>input.set(e.pointerId,directionsAt(
    2*(e.clientX-r.left)/r.width-1,2*(e.clientY-r.top)/r.height-1))
  root.addEventListener('pointerdown',e=>{
    const target=e.target as Element
    const b=target.closest<HTMLElement>('[data-action]')
    const pad=target.closest<HTMLElement>('.move')
    if(!active()||e.button!==0||(!b&&!pad))return
    e.preventDefault()
    if(pad?.classList.contains('joystick')){
      if(stick)return
      const rect=pad.getBoundingClientRect()
      if(!rect.width)return
      pad.setPointerCapture(e.pointerId)
      stick={id:e.pointerId,base:pad,knob:pad.querySelector<HTMLElement>('.knob')!,rect,actions:[]}
      drag(e)
      return
    }
    const handle=b??pad!
    handle.setPointerCapture(e.pointerId)
    if(pad)pads.set(e.pointerId,pad.getBoundingClientRect())
    if(b)input.set(e.pointerId,b.dataset.action as Action)
    else aim(e,pads.get(e.pointerId)!)
    highlight()
  })
  root.addEventListener('pointermove',e=>{
    if(!active())return
    if(stick?.id===e.pointerId)return drag(e)
    const rect=pads.get(e.pointerId)
    if(rect){
      aim(e,rect)
      highlight()
    }
  })
  const release=(e:PointerEvent)=>{
    if(stick?.id===e.pointerId)center()
    pads.delete(e.pointerId)
    input.set(e.pointerId)
    highlight()
  }
  root.addEventListener('pointerup',release)
  root.addEventListener('lostpointercapture',release)
  const reset=()=>{
    center()
    pads.clear()
    input.reset()
    highlight()
  }
  const interrupt=()=>{
    reset()
    cancel()
  }
  root.addEventListener('pointercancel',interrupt)
  // A browser toolbar resize invalidates the origin recorded on contact.
  window.addEventListener('resize',()=>{if(stick)interrupt()})
  root.addEventListener('contextmenu',e=>e.preventDefault())
  return reset
}
