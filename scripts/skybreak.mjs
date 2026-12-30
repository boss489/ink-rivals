// Wall clock, isolated browser profiles and trusted touches. Observe only
// the actual production HUD. No injected game state or seed.
import assert from 'node:assert/strict'
import {launch,phone,save,wait,base} from './phone.mjs'
import {audit} from './audit.mjs'
const browser=await launch()
const report={base,chrome:browser.version(),runs:[]}
try{
  for(const [w,h,mode] of [[568,320,'dpad'],[844,390,'joystick']]){
    const {page,open,tap,shot,end,press,pressAt,lift,cancel,calibrate,profile}=await phone(browser,w,h,2)
    const data={w,h,mode,checks:{}}
    report.runs.push(data)
    const mark=async(...keys)=>{for(const k of keys)await tap(k)}
    const read=()=>page.evaluate(()=>({
      hp:[...document.querySelectorAll('.names em')].map(n=>parseInt(n.textContent)),
      meter:Number(document.querySelector('.player .power').getAttribute('aria-valuenow')),
      chain:document.querySelector('#chain').textContent, label:document.querySelector('.special span').textContent,
      notice:document.querySelector('#notice').textContent, coach:document.querySelector('#coach')?.textContent,
      ...document.querySelector('#ui').dataset, at:Math.round(performance.now())
    }))
    const capture=async(name,image=true)=>{
      const result=data.checks[name]=await read()
      if(image)await shot('sky/'+mode+'-'+name)
      console.log(mode,name,result.hp,result.meter,result.chain,result.zone)
      return result
    }
    let stick
    const ready=async()=>{
      await calibrate()
      stick=mode==='joystick'?await page.locator('.joystick').boundingBox():null
      await page.locator('[data-state=live]').waitFor({timeout:4000})
    }
    const practice=async(drill,arena=0)=>{
      await mark('practice','drills','arena-'+arena,'drill-'+drill,'practice-go')
      await ready()
    }
    const retry=async()=>{await mark('pause','retry');await ready()}
    const leave=()=>mark('pause','home')
    const aim=k=>stick?pressAt({x:stick.x+stick.width*.5,y:stick.y+stick.height*(k==='up'?.18:.82)}):press(k)
    const button=async k=>{await press(k,2);await lift(2)}
    const hit=async k=>{
      const hp=(await read()).hp[1]
      await button(k)
      await page.waitForFunction(v=>parseInt(document.querySelector('.enemy em').textContent)<v,hp,{timeout:1700})
    }
    const combo=async last=>{
      await aim('down');await hit('heavy');await lift()
      await aim('up');await hit('tech');await lift()
      await hit('light')
      const sky=await read()
      assert.equal(sky.stance,'air')
      assert.equal(sky.label,'초필살')
      await hit(last)
      const result=await capture('high-'+last)
      assert.equal(result.chain,'4 HIT')
      assert.equal(result.meter,last==='special'?0:100)
      return result
    }
    const zone=async z=>page.locator('[data-zone="'+z+'"]').waitFor({timeout:2400})
    const charging=()=>page.locator('.special.charging').waitFor({timeout:1100})
    const stopped=async()=>{
      await wait(100)
      const p=await read()
      await wait(180)
      assert.equal((await read()).meter,p.meter)
      assert.equal(p.label,'기 충전')
    }
    await open()
    if(mode==='joystick')await mark('settings','joystick','close')
    const before=await profile()
    await practice('power')
    assert.equal((await read()).meter,0)
    await button('special');await wait(320)
    assert.equal((await read()).meter,0)
    await press('special');await charging();await wait(580)
    const partial=await capture('charge')
    assert(partial.meter>15&&partial.meter<90)
    await cancel();await stopped()
    await press('special');await charging();await press('guard',2);await stopped()
    await lift(2);await lift();await wait(120)
    await press('special');await charging()
    await tap('pause');await lift()
    await tap('resume');await stopped()
    await press('special');await charging()
    await page.setViewportSize({width:h,height:w})
    await page.locator('#portrait').waitFor()
    await cancel()
    await page.setViewportSize({width:w,height:h})
    await page.locator('.pause.panel').waitFor()
    await tap('resume');await stopped()
    await retry()
    assert.equal((await read()).meter,0)
    await press('special')
    await page.locator('.special.ready').waitFor({timeout:4000})
    await wait(220)
    const full=await capture('ready')
    assert.deepEqual([full.meter,full.hp[1]],[100,86])
    await lift()
    await hit('special')
    const burst=await capture('super')
    assert.deepEqual([burst.meter,burst.hp[1]],[0,55])
    await leave()
    await practice('idle')
    await combo('heavy')
    await page.waitForFunction(()=>document.querySelector('#coach').textContent.includes('지면 강타'),null,{timeout:1500})
    await capture('crash')
    await wait(450)
    assert.equal((await read()).stance,'standing')
    await retry()
    await combo('special')
    await wait(650)
    assert.equal((await read()).zone,'start')
    await retry()
    const kicked=await combo('tech')
    await zone('crossing')
    await capture('split')
    await zone('annex')
    assert.deepEqual((await capture('garden')).hp,kicked.hp)
    await audit(page,'annex-'+mode)
    await retry()
    assert.equal((await read()).zone,'start')
    await leave()
    for(const stage of [1,2]){
      await practice('wall',stage)
      await hit('special')
      await zone('crossing')
      await wait(320)
      await capture('travel'+stage)
      await zone('annex')
      assert.equal((await capture('annex'+stage)).hp[1],55)
      // Continue the same fight, with normal ground controls.
      await wait(500)
      await hit('heavy')
      assert((await read()).hp[1]<55)
      await leave()
    }
    await practice('guard')
    await button('special');await wait(440)
    const blocked=await capture('guard',false)
    assert.equal(blocked.zone,'start')
    assert.equal(blocked.notice,'막힘')
    await leave()
    await practice('free')
    await button('heavy');await wait(500)
    const missed=await capture('miss',false)
    assert.deepEqual([missed.hp[1],missed.zone],[86,'start'])
    await leave()
    assert.deepEqual(await profile(),before)
    const events=await page.evaluate(()=>window.events)
    assert(events.every(e=>e.trusted))
    data.trusted=events.length
    data.multi=events.filter(e=>e.type==='touchstart'&&e.touches>1).length
    assert(data.multi>=6)
    await end()
    save('sky/live',report)
  }
}finally{await browser.close()}
