import {chromium} from 'playwright'
import {mkdirSync,writeFileSync} from 'node:fs'
import {dirname,resolve} from 'node:path'
import assert from 'node:assert/strict'

export const base=process.env.BASE_URL||'http://127.0.0.1:5196/ink-rivals/'
export const key='ink-rivals:profile:v3'
export const output=process.env.INK_EVIDENCE||'artifacts/skybreak/regression'
export const pads=['left','right','up','down','light','heavy','guard','special','grab','tech']
const artifact=name=>{
  const path=output+'/'+name
  mkdirSync(dirname(path),{recursive:true})
  return path
}
export const save=(name,data)=>writeFileSync(artifact(name+'.json'),JSON.stringify(data,null,2)+'\n')
export const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms))
export const launch=async()=>{
  process.env.TMPDIR=resolve('.cache/browser')
  mkdirSync(process.env.TMPDIR,{recursive:true})
  mkdirSync(output,{recursive:true})
  return chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'chrome'}),headless:true,args:['--disable-background-networking','--disable-dev-shm-usage','--no-sandbox']})
}

export async function phone(browser,width=844,height=390,deviceScaleFactor=3) {
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor,isMobile:true,hasTouch:true,locale:'ko-KR'})
  const offline=process.env.INK_OFFLINE==='1'
  if(offline){
    // Prepare before any fixture, clock or audio probe. Start the replay cold.
    await page.goto(base)
    await page.locator('[data-go=offline]').tap()
    await page.locator('[data-go=prepare]').tap()
    await page.locator('.offline-entry[data-state=ready]').waitFor({state:'attached'})
    await page.goto('about:blank')
    await page.context().setOffline(true)
  }
  const cdp=await page.context().newCDPSession(page)
  const errors=[]
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('response',r=>{if(r.status()>=400) errors.push(r.status()+' '+r.url())})
  page.on('request',r=>{if(!r.url().startsWith(base)) errors.push(r.url())})
  await page.addInitScript(()=>{
    window.events=[]
    for (const type of ['pointerdown','pointerup','pointercancel','touchstart','touchend','touchcancel']){
      document.addEventListener(type,e=>{
        const b=e.target.closest('button')
        window.events.push({ms:Math.round(performance.now()),type:e.type,trusted:e.isTrusted,
          action:b?.dataset.action||b?.dataset.go||(e.target.closest('.joystick')?'joystick':undefined),touches:e.touches?.length,source:e.pointerType,id:e.pointerId})
      },true)
    }
  })
  const open=async()=>{
    const response=await page.goto(base)
    if(offline)assert(response.fromServiceWorker())
    await page.evaluate(()=>document.fonts.ready)
    await page.waitForFunction(()=>document.querySelector('#ui.home'))
  }
  const action=k=>'[data-action="'+k+'"]'
  const go=k=>'[data-go="'+k+'"]'
  const tap=async k=>{
    const b=await page.locator(go(k)).last().boundingBox()
    assert(b,'no target '+k)
    await page.touchscreen.tap(b.x+b.width/2,b.y+b.height/2)
  }
  const shot=async name=>page.screenshot({path:artifact(name+'.png'),scale:'css'})
  const profile=async()=>page.evaluate(k=>JSON.parse(localStorage.getItem(k)),key)
  const touches=new Map()
  let coords={}
  const calibrate=async()=>coords=await page.locator('[data-action]').evaluateAll(nodes=>Object.fromEntries(nodes.map(b=>{
    const {x,y,width,height}=b.getBoundingClientRect()
    return [b.dataset.action,{x:Math.round(x+width/2),y:Math.round(y+height/2)}]
  })))
  const contact=async(type,point,id)=>{
    touches.set(id,{...point,id})
    await cdp.send('Input.dispatchTouchEvent',{type,touchPoints:[touches.get(id)]})
  }
  const pressAt=(point,id=1)=>contact('touchStart',point,id)
  const moveTo=(point,id=1)=>contact('touchMove',point,id)
  const press=async(k,id=1)=>{
    assert(coords[k],k)
    await pressAt(coords[k],id)
  }
  const lift=async(id=1)=>{
    const ended=touches.get(id)
    touches.delete(id)
    await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:touches.size?[ended]:[]})
  }
  const cancel=async()=>{
    touches.clear()
    await cdp.send('Input.dispatchTouchEvent',{type:'touchCancel',touchPoints:[]})
  }
  const end=async()=>{
    await page.close()
    assert.deepEqual(errors,[])
  }
  return {page,cdp,open,tap,go,action,calibrate,profile,press,pressAt,moveTo,lift,cancel,shot,end}
}
