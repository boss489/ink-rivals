import assert from 'node:assert/strict'
import {base,launch,phone,save} from './phone.mjs'

const stick='.move.joystick'
const browser=await launch()
const report={base,browser:browser.version(),screens:[]}

// Check visible siblings, not sub-elements deliberately nested in a control.
async function layout(page,name,playing=false){
  const state=await page.evaluate(playing=>{
    const errors=[],boxes={}
    const elements=[...document.querySelectorAll(playing
      ? '.move.joystick,.actions .pad,#coach,.hud'
      : '.panel button')]
    const panel=document.querySelector('.panel')
    if(panel){
      const r=panel.getBoundingClientRect()
      if(r.x<0||r.y<0||r.right>innerWidth||r.bottom>innerHeight)errors.push('panel offscreen')
      if(panel.scrollHeight>panel.clientHeight+2||panel.scrollWidth>panel.clientWidth+2)errors.push('panel clips')
    }
    for(const el of elements){
      const id=el.dataset.go||el.dataset.action||el.id||(el.matches('.hud')?'hud':'stick')
      const r=el.getBoundingClientRect()
      const style=getComputedStyle(el)
      const min=id==='stick'?110:el.matches('.actions .pad')?44:el.matches('.control-choice button')?40:1
      if(Math.min(r.width,r.height)<min-.01||style.visibility!=='visible'||+style.opacity===0)errors.push(id+' hidden or too small')
      if(r.x<-.1||r.y<-.1||r.right>innerWidth+.1||r.bottom>innerHeight+.1)errors.push(id+' offscreen')
      if(el.matches('button,#coach')&&(el.scrollHeight>el.clientHeight+2||el.scrollWidth>el.clientWidth+2))errors.push(id+' clips')
      if(el.matches('button,.joystick')&&!el.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)))errors.push(id+' blocked')
      for(const [other,b] of Object.entries(boxes)){
        if(Math.min(r.right,b.x+b.w)-Math.max(r.x,b.x)>.5&&Math.min(r.bottom,b.y+b.h)-Math.max(r.y,b.y)>.5)errors.push(id+' overlaps '+other)
      }
      boxes[id]={x:r.x,y:r.y,w:r.width,h:r.height}
    }
    return {boxes,errors}
  },playing)
  if(playing)assert.deepEqual(Object.keys(state.boxes).sort(),['coach','grab','guard','heavy','hud','light','special','stick','tech'])
  assert.deepEqual(state.errors,[],name)
  return {name,...state}
}

async function exercise(w,h,d){
  const {page,cdp,open,tap,shot,profile,end}=await phone(browser,w,h,d)
  const path='sizes/'+w+'x'+h+'-'
  const checks=[],positions=[]
  const selected=async mode=>{
    for(const choice of ['joystick','dpad']){
      const button=page.locator('.panel.settings .control-choice [data-go="'+choice+'"]')
      assert.equal(await button.getAttribute('aria-pressed'),String(mode===choice))
    }
  }
  await open()
  await tap('settings')
  await selected('dpad')
  checks.push(await layout(page,'default'))
  await tap('joystick')
  await selected('joystick')
  assert.equal((await profile()).controls,'joystick')
  checks.push(await layout(page,'selected'))
  await shot(path+'settings')
  await tap('close')
  await tap('practice')
  checks.push(await layout(page,'guide'))
  await shot(path+'guide')
  await tap('practice-go')
  await page.locator('[data-state=live]').waitFor({timeout:4000})
  const initial=await layout(page,'idle',true)
  checks.push(initial)
  const {x,y,w:width,h:height}=initial.boxes.stick
  assert(Math.abs(width-height)<1)
  const finger=(type,dx=0,dy=0)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[
    {id:1,x:x+width*(.5+dx),y:y+height*(.5+dy)}
  ]})
  const position=async(direction,stance)=>{
    await page.locator(stick+'[data-direction="'+direction+'"]').waitFor({timeout:1200})
    if(stance)await page.locator('[data-stance="'+stance+'"]').waitFor({timeout:1200})
    const knob=await page.locator(stick+' .knob').boundingBox()
    assert(knob&&knob.width>0&&knob.height>0)
    const dx=knob.x+knob.width/2-x-width/2,dy=knob.y+knob.height/2-y-height/2
    if(direction==='neutral')assert(Math.hypot(dx,dy)<1,'knob not centered')
    if(direction==='down')assert(dy>height*.1&&Math.abs(dx)<1)
    if(direction==='right')assert(dx>width*.1&&Math.abs(dy)<1)
    assert(Math.hypot(dx,dy)+knob.width/2<=width/2+1,'knob outside base')
    positions.push({direction,dx,dy})
  }
  await position('neutral','standing')
  await shot(path+'idle')
  await finger('touchStart')
  await finger('touchMove',0,.36)
  await position('down','low')
  checks.push(await layout(page,'crouch',true))
  await shot(path+'crouch')
  await finger('touchEnd')
  await position('neutral','standing')
  await finger('touchStart')
  await finger('touchMove',.36)
  await position('right','standing')
  await page.setViewportSize({width:h,height:w})
  await page.locator('#portrait').waitFor({timeout:2000})
  await shot(path+'portrait')
  await finger('touchEnd')
  await page.setViewportSize({width:w,height:h})
  await page.locator('.panel.pause').waitFor({timeout:2000})
  checks.push(await layout(page,'rotation-pause'))
  await position('neutral')
  assert.equal(await page.locator('.held').count(),0)
  await tap('resume')
  await position('neutral','standing')
  checks.push(await layout(page,'resume',true))
  const inset=w<844?34:59
  await page.addStyleTag({content:'#ui,#overlay{--left:'+inset+'px;--right:'+inset+'px;--bottom:21px}'})
  await tap('pause')
  await tap('retry')
  await page.locator('[data-state=live]').waitFor({timeout:4000})
  const safe=await layout(page,'insets',true)
  assert(safe.boxes.stick.x>=inset-.1)
  assert(safe.boxes.guard.x+safe.boxes.guard.w<=w-inset+.1)
  checks.push(safe)
  await shot(path+'safe')
  const events=await page.evaluate(()=>window.events)
  assert(events.length&&events.every(e=>e.trusted))
  report.screens.push({size:[w,h],dpr:d,checks,positions,events})
  await end()
  console.log('PASS joystick',w,h,'DPR',d,'base',width,'screens',checks.length)
}

try{
  for(const size of [[568,320,2],[667,375,2],[844,390,3],[932,430,3]])await exercise(...size)
  save('sizes/report',report)
}finally{await browser.close()}
