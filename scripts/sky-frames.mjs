// Exact input and screenshot ticks. The clock is controlled, combat and
// rendering still execute normally through the touch UI of the Pages build.
import assert from 'node:assert/strict'
import {phone,launch,save,base} from './phone.mjs'
import {replayClock} from './chapters.mjs'
import {audit} from './audit.mjs'
const browser=await launch()
const report={base,chrome:browser.version(),frames:[]}
try{
  for(const [w,h,reduced] of [[568,320,false],[844,390,false],[667,375,true],[932,430,true]]){
    const {page,open,tap,calibrate,press,lift,shot,end}=await phone(browser,w,h)
    const time=new Date('2026-12-30T12:00:00Z')
    await page.clock.install({time})
    await page.clock.pauseAt(new Date(+time+1000))
    const run=ms=>page.clock.runFor(ms)
    const mark=async(...keys)=>{for(const key of keys)await tap(key)}
    await open()
    await run(128)
    if(reduced)await mark('settings','reduced','close')
    await mark('practice','drills','arena-0','drill-idle')
    let tick,delta
    const start=async button=>{
      await tap(button)
      await calibrate()
      await run(1120)
      assert.equal(await page.locator('#ui').getAttribute('data-state'),'live')
      tick=0
      delta=replayClock()
    }
    const at=async n=>{
      assert(n>=tick)
      if(n>tick)await run(delta(n-tick))
      tick=n
    }
    const edge=async(...keys)=>{
      for(const [i,k] of keys.entries())await press(k,i+1)
      for(let j=keys.length;j>0;j--)await lift(j)
    }
    const capture=async(name,photo=true)=>{
      const state=await page.evaluate(()=>{
        const coach=document.querySelector('#coach').getBoundingClientRect()
        const overlap=[...document.querySelectorAll('.pad')].filter(el=>{
          const b=el.getBoundingClientRect()
          return b.left<coach.right&&b.right>coach.left&&b.top<coach.bottom&&b.bottom>coach.top
        })
        return {...document.querySelector('#ui').dataset,overlap:overlap.length,
          chain:document.querySelector('#chain').textContent,coach:document.querySelector('#coach').textContent,
          hp:parseInt(document.querySelector('.enemy em').textContent),
          meter:+document.querySelector('.player .power').getAttribute('aria-valuenow')}
      })
      assert.equal(state.overlap,0)
      await audit(page,w+'-'+name)
      if(photo)await shot('sky/'+w+'-'+name)
      console.log(w,tick,name,state.chain,state.hp,state.zone)
      report.frames.push({w,h,reduced,name,tick,...state})
      return state
    }
    const rise=async()=>{
      await edge('down','heavy')
      await at(19);await edge('up','tech')
      await at(37);await edge('light')
    }
    await start('practice-go')
    await rise()
    await at(59)
    assert.equal((await capture('palm')).chain,'3 HIT')
    await at(62);await edge('tech')
    await at(75)
    assert.equal((await capture('eject')).chain,'4 HIT')
    await at(97)
    assert.equal((await capture('wall')).zone,'crossing')
    await at(116)
    assert.equal((await capture('crossing')).zone,'crossing')
    await at(152)
    const annex=await capture('garden')
    assert.deepEqual([annex.hp,annex.zone],[45,'annex'])
    await tap('pause')
    await start('retry')
    await rise()
    await at(62);await edge('special')
    await at(78)
    const nova=await capture('nova')
    assert.deepEqual([nova.hp,nova.meter,nova.chain],[29,0,'4 HIT'])
    await at(102)
    assert.equal((await capture('floor')).hp,29)
    await at(170)
    // Land, wait for wake-up and finish the same fight in midair.
    await edge('down','heavy')
    await at(189);await edge('up','tech')
    await at(207);await edge('light')
    await at(232);await edge('heavy')
    await at(253)
    const ko=await capture('ko',false)
    assert.deepEqual([ko.hp,ko.state],[0,'ko'])
    await at(350)
    assert.equal(await page.locator('.result strong').textContent({timeout:1200}),'VICTORY')
    await end()
    save('sky/frames',report)
  }
}finally{await browser.close()}
