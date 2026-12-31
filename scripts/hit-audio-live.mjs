// Production JS, trusted mobile touches, instrument browser audio APIs only.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
const root=process.env.INK_HIT_EVIDENCE||'../hit-live'
const base='http://127.0.0.1:49877/ink-rivals/'
await mkdir(root,{recursive:true})
const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'chrome'}),args:['--no-sandbox','--disable-dev-shm-usage']})
const report={chrome:browser.version(),runs:[]}
try{
  for(const [width,height] of [[568,320],[844,390]]){
    const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,isMobile:true,hasTouch:true})
    await context.route('**/*',r=>{
      const url=r.request().url()
      if(!url.startsWith(base))return r.abort()
      return r.fulfill({path:resolve('dist',url.slice(base.length).split('?')[0]||'index.html')})
    })
    await context.addInitScript(()=>{
      const monitor=window.__impact={cores:[],touches:[],contexts:0}
      const C=window.AudioContext
      window.AudioContext=new Proxy(C,{construct(t,a,n){monitor.contexts++;const c=Reflect.construct(t,a,n);monitor.context=c;return c}})
      const original=AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start=function(...args){
        const duration=this.buffer?.duration??0
        if(duration>.08&&duration<.4){
          const data=this.buffer.getChannelData(0)
          let peak=0
          for(const n of data)peak=Math.max(peak,Math.abs(n))
          monitor.cores.push({duration,peak,rate:this.playbackRate.value,ms:performance.now(),audioDelay:(args[0]??0)-this.context.currentTime})
        }
        return original.apply(this,args)
      }
      document.addEventListener('pointerdown',e=>monitor.touches.push({trusted:e.isTrusted,pointer:e.pointerType,action:e.target.closest('[data-action]')?.dataset.action}),true)
      const originalConnect=AudioNode.prototype.connect
      AudioNode.prototype.connect=function(target,...args){
        if(target instanceof AudioDestinationNode && this instanceof WaveShaperNode){
          const meter=this.context.createAnalyser();meter.fftSize=2048
          originalConnect.call(this,meter)
          monitor.meter=meter
        }
        return originalConnect.call(this,target,...args)
      }
    })
    const page=await context.newPage(),errors=[]
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
    page.on('pageerror',e=>errors.push(String(e)))
    const tap=go=>page.locator('[data-go="'+go+'"]').first().tap()
    const read=()=>page.evaluate(()=>({cores:window.__impact.cores,touches:window.__impact.touches,contexts:window.__impact.contexts,hp:parseInt(document.querySelector('.enemy em')?.textContent||'100')}))
    const live=()=>page.locator('[data-state=live]').waitFor()
    const fight=async(action,expected)=>{
      const before=await read()
      await page.locator('[data-action="'+action+'"]').tap()
      await page.waitForFunction(n=>window.__impact.cores.length>n,before.cores.length)
      const after=await read(),core=after.cores.at(-1)
      assert(Math.abs(core.duration-expected)<.001,action+JSON.stringify(core))
      assert(core.peak>.9&&core.peak<.92&&core.audioDelay<.02)
      assert(after.hp<before.hp,action+' landed')
      let peak=0
      for(let j=0;j<5;j++){
        peak=Math.max(peak,await page.evaluate(()=>{
          const meter=window.__impact.meter,pcm=new Float32Array(meter.fftSize)
          meter.getFloatTimeDomainData(pcm)
          return Math.max(...pcm.map(Math.abs))
        }))
        await page.waitForTimeout(12)
      }
      assert(peak>.02&&peak<.99,action+' output '+peak)
      return {action,core,peak,damage:before.hp-after.hp}
    }
    await page.goto(base)
    assert.equal((await read()).contexts,0)
    await tap('settings');await tap('music');await tap('close')
    await tap('practice');await tap('training-stationary');await tap('practice-go');await live()
    const hits=[await fight('light',.112)]
    await tap('pause');await tap('retry');await live()
    hits.push(await fight('heavy',.184))
    await tap('pause');await tap('retry');await live()
    hits.push(await fight('special',.184))
    await tap('pause');await tap('home')
    await tap('settings');await tap('sound');await tap('close')
    await tap('practice');await tap('practice-go');await live()
    const before=await read()
    await page.locator('[data-action=light]').tap()
    await page.waitForFunction(h=>parseInt(document.querySelector('.enemy em').textContent)<h,before.hp)
    await page.waitForTimeout(150)
    assert.equal((await read()).cores.length,before.cores.length,'disabled sound must not start an impact')
    assert((await read()).touches.filter(t=>t.action).every(t=>t.trusted&&t.pointer==='touch'))
    assert.deepEqual(errors,[])
    report.runs.push({width,height,hits,muted:true,errors})
    console.log('PASS live actual touch, hit sound and mute',width,height,hits)
    await context.close()
  }
}finally{await writeFile(root+'/report.json',JSON.stringify(report,null,2));await browser.close()}
