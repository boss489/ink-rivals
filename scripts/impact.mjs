// Chrome executes the shipped subpath and the normal input loop. Only
// the clock is controlled so freeze-frame comparisons line up to the tick.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {replayClock} from './chapters.mjs'
import {audit} from './audit.mjs'
const version=process.argv[2]||'after'
assert.match(version,/^(before|after|review)$/)
process.env.INK_EVIDENCE='artifacts/impact/'+version
const {launch,phone,save,base}=await import('./phone.mjs')
const browser=await launch()
const report={base,chrome:browser.version(),frames:[]}
try{
  for(const reduced of [false,true]){
    const {page,open,press,lift,tap,calibrate,shot,end}=await phone(browser,568,320,2)
    const time=new Date('2026-12-30T12:00:00Z')
    await page.clock.install({time})
    await page.clock.pauseAt(new Date(+time+1000))
    const run=ms=>page.clock.runFor(ms)
    await open()
    await run(128)
    const mark=async(...keys)=>{for(const k of keys)await tap(k)}
    if(reduced)await mark('settings','reduced','close')
    let tick,delta,active=false
    const start=async (drill='idle')=>{
      if(active)await mark('pause','home')
      await mark('practice','drills','drill-'+drill,'practice-go')
      await calibrate()
      await run(1120)
      assert.equal(await page.locator('#ui').getAttribute('data-state'),'live')
      active=true
      tick=0
      delta=replayClock()
    }
    const at=async n=>{
      assert(n>=tick)
      if(n>tick)await run(delta(n-tick))
      tick=n
    }
    const tapAt=async(n,...keys)=>{
      await at(n)
      for(const [i,k] of keys.entries())await press(k,i+1)
      for(let i=keys.length;i>0;i--)await lift(i)
    }
    const frame=async (n,name)=>{
      await at(n)
      await audit(page,name)
      const state=await page.evaluate(()=>({
        hp:[...document.querySelectorAll('.names em')].map(el=>parseInt(el.textContent)),
        chain:document.querySelector('#chain').textContent,
        coach:document.querySelector('#coach').textContent,
        ...document.querySelector('#ui').dataset
      }))
      console.log(n,name,state.hp,state.coach)
      await shot(name)
      report.frames.push({tick,name,...state})
      save('frames',report)
      return state
    }
    await start()
    if(reduced){
      await tapAt(0,'heavy')
      await frame(23,'reduced')
    }else{
      await tapAt(0,'light')
      await frame(9,'jab')
      await tapAt(12,'light')
      await frame(22,'body')
      await start()
      await tapAt(0,'heavy')
      await frame(17,'windup')
      await frame(23,'heavy')
      await frame(31,'recoil')
      await start('strike')
      await press('guard')
      await frame(56,'guard')
      await lift()
      await start('strike')
      await at(52);await press('guard')
      await frame(57,'parry')
      await lift()
      await start('strike')
      await tapAt(24,'heavy')
      await frame(46,'counter')
      await start()
      await tapAt(0,'grab')
      assert.equal((await frame(41,'throw')).hp[1],70)
      await start()
      await tapAt(0,'special')
      await frame(19,'super')
      const chase=async n=>{
        await tapAt(n,'down','heavy')
        await tapAt(n+19,'up','tech')
        await tapAt(n+37,'light')
      }
      await start()
      await tapAt(0,'down','heavy')
      await frame(15,'launch')
      await tapAt(19,'up','tech')
      await tapAt(37,'light')
      await tapAt(62,'tech')
      await frame(75,'eject')
      await frame(91,'wall')
      await frame(109,'breach')
      await start()
      await chase(0)
      await tapAt(62,'special')
      await frame(78,'nova')
      await frame(98,'slam')
      await chase(170)
      await tapAt(232,'heavy')
      await frame(245,'ko')
    }
    const events=await page.evaluate(()=>window.events)
    assert(events.every(e=>e.trusted))
    await end()
  }
  if(version!=='before'){
    const before=JSON.parse(readFileSync('artifacts/impact/before/frames.json'))
    assert.deepEqual(report.frames,before.frames)
  }
}finally{await browser.close()}
