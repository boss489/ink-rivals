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

export class TouchState {
  private pointers=new Map<number,readonly Action[]>()
  held=new Set<Action>()
  private pressed=new Set<Action>()

  set(id:number,action?:Action|readonly Action[]){
    const before=this.pointers.get(id)??[]
    const next=typeof action==='string'?[action]:action??[]
    if(next.length===before.length&&next.every(k=>before.includes(k)))return
    if(next.length)this.pointers.set(id,next)
    else this.pointers.delete(id)
    for(const k of before){
      if(!Array.from(this.pointers.values()).some(a=>a.includes(k)))this.held.delete(k)
    }
    for(const k of next)if(!this.held.has(k)){
      this.pressed.add(k)
      this.held.add(k)
    }
  }
  read():Input {
    const pressed=this.pressed
    this.pressed=new Set()
    return {held:this.held,pressed}
  }
  reset(){
    this.pointers.clear()
    this.held.clear()
    this.pressed.clear()
  }
}

export function attachControls(root:HTMLElement,input:TouchState,active:()=>boolean,cancel:()=>void){
  const highlight=()=>root.querySelectorAll<HTMLElement>('[data-action]').forEach(b=>{
    b.classList.toggle('held',input.held.has(b.dataset.action as Action))
  })
  const sticks=new Map<number,DOMRect>()
  const aim=(e:PointerEvent,r:DOMRect)=>input.set(e.pointerId,directionsAt(
    2*(e.clientX-r.left)/r.width-1,2*(e.clientY-r.top)/r.height-1))
  root.addEventListener('pointerdown',e=>{
    const target=e.target as Element
    const b=target.closest<HTMLElement>('[data-action]')
    const pad=target.closest<HTMLElement>('.move')
    if(!active()||e.button!==0||(!b&&!pad))return
    e.preventDefault()
    const handle=b??pad!
    handle.setPointerCapture(e.pointerId)
    if(pad)sticks.set(e.pointerId,pad.getBoundingClientRect())
    if(b)input.set(e.pointerId,b.dataset.action as Action)
    else aim(e,sticks.get(e.pointerId)!)
    highlight()
  })
  root.addEventListener('pointermove',e=>{
    const rect=sticks.get(e.pointerId)
    if(rect&&active()){
      aim(e,rect)
      highlight()
    }
  })
  const release=(e:PointerEvent)=>{
    sticks.delete(e.pointerId)
    input.set(e.pointerId)
    highlight()
  }
  root.addEventListener('pointerup',release)
  root.addEventListener('lostpointercapture',release)
  const reset=()=>{
    sticks.clear()
    input.reset()
    highlight()
  }
  root.addEventListener('pointercancel',()=>{
    reset()
    cancel()
  })
  root.addEventListener('contextmenu',e=>e.preventDefault())
  return reset
}
