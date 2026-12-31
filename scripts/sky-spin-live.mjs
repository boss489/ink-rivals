import assert from 'node:assert/strict'
import {launch,phone,save,wait} from './phone.mjs'
import {audit} from './audit.mjs'
const browser=await launch(),runs=[]
try{
 for(const [w,h,mode] of [[568,320,'dpad'],[844,390,'joystick']]){
  const {page,open,tap,press,pressAt,lift,calibrate,shot,end}=await phone(browser,w,h,1)
  await open()
  if(mode==='joystick'){await tap('settings');await tap('joystick');await tap('close')}
  const mark=async(...a)=>{for(const x of a)await tap(x)}
  await mark('practice','drills')
  assert.match(await page.locator('[data-go=drill-sky]').textContent(),/고공 연계/)
  await audit(page,'sky drill menu')
  await shot(mode+'-sky-drill')
  await mark('drill-sky','practice-go')
  const ready=async()=>{await calibrate();await page.locator('[data-state=live]').waitFor({timeout:5000})}
  await ready()
  const read=()=>page.evaluate(()=>({
   hp:parseInt(document.querySelector('.enemy em').textContent),
   face:document.querySelector('#ui').dataset.facing,
   stance:document.querySelector('#ui').dataset.stance,
   labelLight:document.querySelector('.light span').textContent,
   labelHeavy:document.querySelector('.heavy span').textContent,
   labelTech:document.querySelector('.tech span').textContent,
   labelGrab:document.querySelector('.grab span').textContent,
   chain:document.querySelector('#chain').textContent,
   coach:document.querySelector('#coach').textContent,notice:document.querySelector('#notice').textContent,
   sky:!document.querySelector('#sky-hud').hidden,
   phase:document.querySelector('#sky-hud').dataset.phase,
   height:Number(document.querySelector('#sky-hud').dataset.height||0),
   next:document.querySelector('#sky-next').textContent
  }))
  const aim=async key=>{
   if(mode==='dpad')return press(key)
   const r=await page.locator('.joystick').boundingBox();assert(r)
   return pressAt({x:r.x+r.width*(key==='left'?.18:key==='right'?.82:.5),y:r.y+r.height*(key==='up'?.18:key==='down'?.82:.5)})
  }
  const btn=async k=>{await press(k,2);await lift(2)}
  const hit=async k=>{
   const before=(await read()).hp
   await btn(k)
   try{await page.waitForFunction(n=>parseInt(document.querySelector('.enemy em').textContent)<n,before,{timeout:1700})}catch(e){console.error('miss while expecting',k,await read());throw e}
   return read()
  }
  const combo=async face=>{
   await aim('down');await wait(24);const liftHit=await hit('heavy');await lift()
   await aim('up');await wait(24);const pursuit=await hit('tech');await lift()
   assert.equal(pursuit.face,face)
   assert.equal(pursuit.labelLight,'고공타')
   assert.ok(pursuit.sky&&pursuit.phase==='고공 2타')
   const palm=await hit('light')
   assert.equal(palm.chain,'3 HIT');assert.ok(palm.height>200)
   assert.equal(palm.phase,'고공 3타')
   assert.equal(palm.labelHeavy,'찍기')
   const slam=await hit('heavy')
   assert.equal(slam.chain,'4 HIT');assert.ok(slam.height>300)
   assert.equal(slam.phase,'급강하')
   await shot(mode+'-'+face+'-high-finish')
   await page.waitForFunction(()=>document.querySelector('#ui').dataset.stance==='standing'&&document.querySelector('#sky-hud').hidden,null,{timeout:2200})
   return {liftHit,pursuit,palm,slam}
  }
  const spin=async face=>{
   await aim(face==='right'?'left':'right')
   await page.waitForFunction(()=>document.querySelector('.light span').textContent==='백스핀',null,{timeout:800})
   const result=await hit('light');await lift()
   assert.equal(result.face,face)
   assert.match(result.coach,/백스핀 블로 적중/)
   await shot(mode+'-'+face+'-spin')
   await wait(720)
   return result
  }
  const reset=async()=>{await mark('pause','retry');await ready()}
  const reverse=async()=>{
   await aim('left');await hit('grab');await lift()
   assert.equal((await read()).face,'left')
   await wait(1500)
   await aim('left');await wait(400);await lift();await wait(100)
  }
  const right=await combo('right')
  await reset();const rightSpin=await spin('right')
  await reset();await reverse();const left=await combo('left')
  await reset();await reverse();const leftSpin=await spin('left')
  // Ordinary launcher + up/light remains a low aerial, not a high pursuit.
  await reset();await aim('down');await hit('heavy');await lift();await aim('up');const ordinary=await hit('light');await lift()
  assert.ok(!ordinary.sky,'ordinary air kick should not announce a high route')
  assert.notEqual(ordinary.labelLight,'고공타')
  // A clean miss or guard cannot advertise high success.
  await wait(900);await mark('pause','home','practice','drills','drill-guard','practice-go');await ready()
  await aim('down');await btn('heavy');await lift()
  await page.waitForFunction(()=>document.querySelector('#notice').textContent==='막힘',null,{timeout:1200})
  assert.equal((await read()).sky,false)
  await aim('up');await btn('tech');await lift()
  await wait(400);assert.equal((await read()).sky,false)
  await mark('pause','home','practice')
  const stationary=page.locator('[data-go=training-stationary]')
  if((await stationary.getAttribute('aria-pressed'))!=='true')await tap('training-stationary')
  await tap('practice-go');await ready()
  await aim('left');await wait(690);await lift();await wait(100)
  const beforeWhiff=(await read()).hp
  await aim('down');await btn('heavy');await lift()
  await page.waitForFunction(()=>document.querySelector('#coach').textContent.includes('닿지 않았어요'),null,{timeout:1400})
  assert.equal((await read()).hp,beforeWhiff);assert.equal((await read()).sky,false)
  await aim('up');await btn('tech');await lift();await wait(400)
  assert.equal((await read()).sky,false)
  const events=await page.evaluate(()=>window.events)
  assert.ok(events.some(e=>e.trusted&&e.touches===2))
  runs.push({w,h,mode,right,rightSpin,left,leftSpin,ordinary,twoThumb:events.filter(e=>e.trusted&&e.touches===2).length})
  await end();console.log('PASS normal-clock',w,mode,'both high routes/spins/ordinary air/blocked/whiff',right.slam.height,left.slam.height)
 }
 save('sky-spin-normal-clock',runs)
}finally{await browser.close()}
