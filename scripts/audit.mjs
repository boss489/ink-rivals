import assert from 'node:assert/strict'
export async function audit(page,name){
  const data=await page.evaluate(()=>{
    const nodes=[...document.querySelectorAll('#cinema button,#overlay:not([inert]) button,#ui:not([inert]) button')]
    const visible=nodes.filter(n=>n.offsetWidth>0)
    // All 68 rivals live in one scrolling list. Check every row at its
    // reachable position, then restore the scroll offset for touch replays.
    const rects=visible.map(n=>n.getBoundingClientRect())
    const errors=[]
    const id=i=>visible[i].dataset.action||visible[i].dataset.go
    rects.forEach((a,i)=>{
      const list=visible[i].closest('.story-medals')
      const original=list?.scrollTop
      if(list){
        const bounds=list.getBoundingClientRect()
        list.scrollTop+=a.y+a.height/2-bounds.y-bounds.height/2
        a=visible[i].getBoundingClientRect()
        if(a.top<bounds.top-1||a.bottom>bounds.bottom+1)errors.push(id(i)+' outside scroll area')
      }
      if(a.x<-.1||a.right>innerWidth+.1||a.top<-.1||a.bottom>innerHeight+.1)errors.push(id(i)+' offscreen')
      if(visible[i].scrollWidth>visible[i].clientWidth+2||visible[i].scrollHeight>visible[i].clientHeight+2)errors.push(id(i)+' clips')
      if(visible[i].dataset.action||visible[i].closest('#cinema')){
        if(Math.min(a.width,a.height)<43.99)errors.push(id(i)+' touch target under 44px')
        if(!visible[i].getAttribute('aria-label'))errors.push(id(i)+' missing label')
      }
      const b=document.elementFromPoint(a.x+a.width/2,a.y+a.height/2)
      if(!visible[i].contains(b)) errors.push(id(i)+' blocked')
      for(let j=0;j<i;j++){
        const b=list?visible[j].getBoundingClientRect():visible[j].closest('.story-medals')?.getBoundingClientRect()??rects[j]
        if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1)errors.push(id(i)+' over '+id(j))
      }
      if(list)list.scrollTop=original
    })
    for(const n of document.querySelectorAll('.lab,.page,.brief,.recipe,.hero-info,.choices,.opponents')){
      const r=n.getBoundingClientRect()
      if(r.top<0||r.bottom>innerHeight+.5||n.scrollWidth>n.clientWidth+2||n.scrollHeight>n.clientHeight+2)errors.push(n.className+' clips')
    }
    const canvas=document.querySelector('canvas')
    const landscape=innerWidth>innerHeight
    if(landscape!==!!canvas.offsetWidth || landscape===!!document.querySelector('#portrait').offsetWidth)errors.push('orientation')
    if(landscape&&Math.abs(canvas.width/innerWidth-Math.min(2,devicePixelRatio))>.001)errors.push('DPR')
    if(landscape&&Math.abs(canvas.height/innerHeight-Math.min(2,devicePixelRatio))>.002)errors.push('canvas height')
    if(!landscape&&document.querySelector('#portrait').scrollWidth>innerWidth)errors.push('portrait clips')
    return {errors,controls:visible.length,canvas:[canvas.width,canvas.height],dpr:devicePixelRatio,minTarget:rects.length?Math.round(Math.min(...rects.flatMap(r=>[r.width,r.height]))):null}
  })
  if(data.errors.length) console.log(name,data)
  assert.deepEqual(data.errors,[],name)
  return {name,...data}
}
