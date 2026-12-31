// Deterministic touch replay captures the original backspin wind-up and hit.
// No game-state hooks; the screenshot ticks follow the game clock.
import assert from 'node:assert/strict'
import {phone,launch,save} from './phone.mjs'
import {replayClock} from './chapters.mjs'
const browser=await launch(),report=[]
try{
 for(const [w,h] of [[568,320],[844,390]]){
  const {page,open,tap,press,lift,calibrate,shot,end}=await phone(browser,w,h)
  const time=new Date('2026-12-30T12:00:00Z')
  await page.clock.install({time});await page.clock.pauseAt(new Date(+time+1000))
  const run=ms=>page.clock.runFor(ms)
  await open();await run(128)
  await tap('practice');await tap('drills');await tap('drill-sky');await tap('practice-go')
  await calibrate();await run(1120)
  assert.equal(await page.locator('#ui').getAttribute('data-state'),'live')
  const delta=replayClock()
  await press('left');await press('light',2);await lift(2);await lift()
  let prev=0
  for(const [tick,name] of [[6,'load'],[12,'turn'],[15,'contact'],[22,'follow']]){
   await run(delta(tick-prev));prev=tick
   await shot('spin/'+w+'-'+name)
   const data=await page.evaluate(()=>({hp:document.querySelector('.enemy em').textContent,coach:document.querySelector('#coach').textContent}))
   report.push({w,h,tick,name,...data})
   if(name==='contact')assert.match(data.coach,/백스핀 블로 적중/)
  }
  await end()
 }
 save('spin-frames',report)
 console.log('PASS backspin motion frames',report.length)
}finally{await browser.close()}
