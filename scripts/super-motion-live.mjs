// Observe only the production HUD, canvas and actual Web Audio playback.
// A four-win save pays normal roster prices. All game actions use touch.
import assert from 'node:assert/strict'
import {launch,phone,save,key} from './phone.mjs'
import {fresh,settle} from '../src/progress.ts'
import {heroIds,heroes} from '../src/roster.ts'
import {supers} from '../src/supers.ts'

const browser=await launch()
try{
  const {page,open,tap,press,lift,shot,profile,calibrate,end}=await phone(browser,844,390,1)
  const time=new Date('2027-01-02T04:41:00Z'),run=ms=>page.clock.runFor(ms)
  await page.clock.install({time})
  await page.clock.pauseAt(new Date(+time+1000))
  const p=fresh()
  for(let i=0;i<4;i++)settle(p,i,true,false)
  p.training={stationary:true,infiniteHealth:false}
  await page.addInitScript(([k,v])=>{
    if(!localStorage.getItem(k))localStorage.setItem(k,v)
    window.samples=[]
    const start=AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start=function(...args){
      if(this.context.state==='running'&&[2.56,10.038625].some(d=>Math.abs(d-this.buffer?.duration)<.002))
        window.samples.push({at:performance.now(),offset:args[1],pitch:this.playbackRate.value})
      return start.apply(this,args)
    }
  },[key,JSON.stringify(p)])
  await open();await run(96)
  const read=()=>page.evaluate(()=>({
    now:performance.now(),hp:parseInt(document.querySelector('.enemy em').textContent),
    meter:Number(document.querySelector('.player .power').getAttribute('aria-valuenow')),
    combo:document.querySelector('#chain').textContent
  }))
  const report=[]
  for(const hero of heroIds){
    await tap('roster');await tap('see-'+hero)
    if((await profile()).hero!==hero)await tap('select-hero')
    await tap('home');await tap('practice');await tap('practice-go')
    await calibrate();await run(1200)
    assert.equal(await page.locator('.player b').textContent(),heroes[hero].name)
    await page.waitForTimeout(180)
    const initial=await read()
    assert.equal(initial.meter,100);assert.equal(initial.hp,86)
    await page.evaluate(()=>window.samples=[])
    const log=[],frames=[]
    await press('special');await run(32);await lift()
    let hp=86,paused=0
    const mark=async label=>{
      await shot(hero+'-'+label)
      const pixels=await page.evaluate(()=>document.querySelector('canvas').toDataURL('image/png').length)
      frames.push({label,pixels})
    }
    for(let i=0;i<96&&log.length<supers[hero].length;i++){
      await run(32)
      const s=await read()
      const ms=s.now-initial.now-paused
      assert.equal(s.meter,0)
      if(s.hp!==hp){
        const damage=hp-s.hp
        assert.equal(damage,supers[hero][log.length].damage,hero)
        if(log.length)assert.ok(ms-log.at(-1).ms>300)
        log.push({ms,damage,hp:s.hp,combo:s.combo})
        hp=s.hp
        await mark('hit-'+log.length)
      }
      if([13,24,35,46,57,68].includes(i))await mark('motion-'+i)
      if(hero==='lock'&&i===48){
        await tap('pause');await run(1280);paused+=1280
        assert.equal((await read()).hp,86)
        await tap('resume')
      }
    }
    assert.equal(log.length,supers[hero].length)
    assert.ok(log.at(-1).ms>=2050&&log.at(-1).ms<=3100)
    assert.ok(new Set(frames.map(f=>f.pixels)).size>=6)
    const audio=await page.evaluate(()=>window.samples)
    for(const hit of log)assert.ok(audio.some(a=>Math.abs(a.at-initial.now-paused-hit.ms)<48),hero+JSON.stringify({audio,log}))
    await run(1456)
    assert.equal((await read()).hp,hp)
    await press('left');await run(1680);await lift();await run(64)
    await press('special');await run(2096);await lift();await run(64)
    assert.equal((await read()).meter,100,'regained control '+hero)
    await mark('recovery')
    await tap('pause');await tap('home')
    assert.deepEqual((await profile()).receipts,[])
    report.push({hero,log,frames,audio})
    console.log(hero,log.map(e=>e.ms),audio.length)
    save('motion',{version:browser.version(),report})
  }
  const touches=await page.evaluate(()=>window.events.filter(e=>e.type==='pointerdown'))
  assert.equal(touches.filter(e=>e.action==='special').length,20)
  assert.ok(touches.every(e=>e.trusted&&e.source==='touch'))
  save('touches',touches)
  await end()
}finally{await browser.close()}
