import type { Action, Input } from './types'

export class TouchState {
  private pointers=new Map<number,Action>()
  held=new Set<Action>()
  private pressed=new Set<Action>()

  set(id:number,action?:Action){
    const before=this.pointers.get(id)
    if(before===action) return
    if(action) this.pointers.set(id,action)
    else this.pointers.delete(id)
    if(before && !Array.from(this.pointers.values()).includes(before)) this.held.delete(before)
    if(action && !this.held.has(action)){
      this.pressed.add(action)
      this.held.add(action)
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
  const get=(e:EventTarget|null)=>(e as Element|null)?.closest<HTMLElement>('[data-action]')
  const highlight=()=>root.querySelectorAll<HTMLElement>('[data-action]').forEach(b=>{
    b.classList.toggle('held',input.held.has(b.dataset.action as Action))
  })
  root.addEventListener('pointerdown',e=>{
    const b=get(e.target)
    if(!b || !active() || e.button!==0) return
    e.preventDefault()
    b.setPointerCapture(e.pointerId)
    input.set(e.pointerId,b.dataset.action as Action)
    highlight()
  })
  root.addEventListener('pointermove',e=>{
    const b=get(e.target)
    if(!b?.hasPointerCapture(e.pointerId) || !active()) return
    if(b.dataset.action==='right' || b.dataset.action==='left'){
      const side=get(document.elementFromPoint(e.clientX,e.clientY))?.dataset.action
      if(side==='right'||side==='left') {
        input.set(e.pointerId,side)
        highlight()
      }
    }
  })
  const release=(e:PointerEvent)=>{
    if(!get(e.target)) return
    input.set(e.pointerId)
    highlight()
  }
  root.addEventListener('pointerup',release)
  root.addEventListener('lostpointercapture',release)
  root.addEventListener('pointercancel',()=>{
    input.reset()
    cancel()
    highlight()
  })
  root.addEventListener('contextmenu',e=>e.preventDefault())
}
