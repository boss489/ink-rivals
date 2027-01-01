import assert from 'node:assert/strict'
import {launch,phone,save,wait,pads} from './phone.mjs'

const browser=await launch()
try{
  const {page,open,tap,press,lift,calibrate,shot,end}=await phone(browser)
  // Observe the game's output bus. No microphone, recording or OS volume change.
  await page.addInitScript(()=>{
    const original=AudioNode.prototype.connect
    const meters=new Map()
    const samples=new Float32Array(4096)
    const stats=window.probe={peak:0,connections:0,intervals:[],measuring:false}
    AudioNode.prototype.connect=function(dest,...args){
      if(dest===this.context.destination){
        stats.connections++
        if(!meters.has(this.context)){
          const meter=this.context.createAnalyser()
          meter.fftSize=samples.length
          meters.set(this.context,meter)
        }
        original.call(this,meters.get(this.context))
      }
      return original.call(this,dest,...args)
    }
    let last=0
    function sample(now){
      if(stats.measuring&&last)stats.intervals.push(now-last)
      last=stats.measuring?now:0
      for(const meter of meters.values()){
        meter.getFloatTimeDomainData(samples)
        for(const v of samples)stats.peak=Math.max(stats.peak,Math.abs(v))
      }
      requestAnimationFrame(sample)
    }
    requestAnimationFrame(sample)
  })
  await open()
  await page.addStyleTag({content:'#ui,#overlay{--left:59px;--right:59px;--bottom:21px}'})
  await tap('practice')
  await tap('practice-go')
  await page.locator('[data-state=live]').waitFor()
  const centers=await calibrate()
  assert.deepEqual(Object.keys(centers).sort(),[...pads].sort())
  await shot('screens/simulated-insets')
  assert(await page.locator('[data-action]').evaluateAll(nodes=>nodes.every(n=>{
    const r=n.getBoundingClientRect()
    return r.left>=58&&r.right<=innerWidth-58&&r.bottom<=innerHeight-20
  })))
  await page.evaluate(()=>{window.probe.measuring=true;window.probe.peak=0})
  await press('guard')
  await wait(1650)
  await lift()
  await press('special')
  await wait(100)
  await lift()
  await wait(1750)
  const stats=await page.evaluate(()=>{
    const p=window.probe
    p.measuring=false
    const sorted=[...p.intervals].sort((a,b)=>a-b)
    return {samples:sorted.length,medianMs:sorted[Math.floor(sorted.length/2)],p95Ms:sorted[Math.floor(sorted.length*.95)],
      maxMs:sorted.at(-1),peak:p.peak,connections:p.connections}
  })
  assert(stats.peak>0.001)
  assert(stats.samples>10)
  await tap('pause')
  await tap('home')
  // Include the frame which allocates the destination scenery. No screen
  // capture during sampling, and no changes to the browser or game clock.
  const practice=async drill=>{
    for(const k of ['practice','drills','drill-'+drill,'practice-go'])await tap(k)
    await calibrate()
    await page.locator('[data-state=live]').waitFor()
  }
  const strike=async k=>{
    const hp=parseInt(await page.locator('.enemy em').textContent())
    await press(k,2)
    await lift(2)
    await page.waitForFunction(v=>parseInt(document.querySelector('.enemy em').textContent)<v,hp,{timeout:1500})
  }
  await practice('idle')
  await page.evaluate(()=>{window.probe.intervals=[];window.probe.measuring=true})
  await press('down')
  await strike('heavy')
  await lift()
  await press('up')
  await strike('tech')
  await lift()
  await strike('light')
  await strike('tech')
  await page.locator('[data-zone=annex]').waitFor({timeout:2500})
  const sky=await page.evaluate(()=>{
    window.probe.measuring=false
    const times=window.probe.intervals.sort((a,b)=>a-b)
    return {samples:times.length,medianMs:times[Math.floor(times.length*.5)],
      p95Ms:times[Math.floor(times.length*.95)],maxMs:times.at(-1)}
  })
  assert(sky.samples>20)
  assert.equal(parseInt(await page.locator('.enemy em').textContent()),45)
  await tap('pause')
  await tap('home')
  await practice('wall')
  await press('right')
  await wait(800)
  await lift()
  await strike('heavy')
  await page.locator('[data-zone=crossing]').waitFor({timeout:1800})
  await tap('pause')
  await wait(900)
  assert.equal(await page.locator('#ui').getAttribute('data-zone'),'crossing')
  await tap('resume')
  await page.locator('[data-zone=annex]').waitFor({timeout:2000})
  const heavyHP=parseInt(await page.locator('.enemy em').textContent())
  assert.equal(heavyHP,69)
  await tap('pause')
  await tap('home')
  await tap('settings')
  await tap('sound')
  await wait(300)
  const count=await page.evaluate(()=>{
    window.probe.peak=0
    return window.probe.connections
  })
  await tap('close')
  await tap('campaign');await tap('film-skip')
  await tap('start')
  await page.locator('[data-state=live]').waitFor()
  await wait(1900)
  assert.equal(await page.evaluate(()=>window.probe.connections),count)
  const mutedPeak=await page.evaluate(()=>window.probe.peak)
  assert(mutedPeak<.0001)
  await tap('pause')
  await tap('home')
  await tap('settings')
  await tap('sound')
  await tap('close')
  await practice('power')
  await page.evaluate(()=>{window.probe.peak=0})
  await press('special')
  await page.locator('.special.charging').waitFor({timeout:2000})
  await wait(350)
  const chargePeak=await page.evaluate(()=>window.probe.peak)
  assert(chargePeak>.001)
  await tap('pause')
  await lift()
  await wait(220)
  await page.evaluate(()=>{window.probe.peak=0})
  await wait(280)
  const pausePeak=await page.evaluate(()=>window.probe.peak)
  assert(pausePeak<.0001)
  const result={mutedPeak,chargePeak,pausePeak,chrome:browser.version(),viewport:[844,390],measurement:'requestAnimationFrame intervals in emulation, not on hardware',...stats,sky,heavyHP,mutedConnectionsAdded:0,simulatedInsets:[59,59,21],centers}
  console.log(result)
  save('runtime',result)
  await end()
}finally{await browser.close()}
