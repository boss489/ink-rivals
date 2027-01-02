// Production entry point, real CDP fingers and the rendered HUD only.
import assert from 'node:assert/strict'
import {launch,phone,save,key} from './phone.mjs'
import {audit} from './audit.mjs'
import {fresh} from '../src/progress.ts'

const browser=await launch()
async function verify(w,h,stick){
  const {page,open,profile,tap,press,pressAt,calibrate,lift,cancel,shot,end}=await phone(browser,w,h,1)
  const time=new Date('2027-01-02T05:00:00+09:00'),run=ms=>page.clock.runFor(ms)
  await page.clock.install({time})
  await page.clock.pauseAt(new Date(+time+1000))
  const data=fresh()
  data.hero='lock'
  data.training={stationary:true,infiniteHealth:true}
  data.controls=stick?'joystick':'dpad'
  await page.addInitScript(([k,v])=>localStorage.setItem(k,v),[key,JSON.stringify(data)])
  const name=w+'-'+data.controls,results=[]
  const state=()=>page.evaluate(()=>({
    face:document.querySelector('#ui').dataset.facing,dash:document.querySelector('#ui').dataset.dash,
    coach:document.querySelector('#coach').textContent,chain:document.querySelector('#chain').textContent,
    grab:document.querySelector('.grab span').textContent,notice:document.querySelector('#notice').textContent,
    light:document.querySelector('.light span').textContent,heavy:document.querySelector('.heavy span').textContent,
    held:document.querySelectorAll('.held').length,stick:document.querySelector('.joystick')?.dataset.direction
  }))
  const until=async(check,label)=>{
    for(let i=0;i<100;i++){
      const s=await state()
      if(check(s))return s
      await run(16)
    }
    await shot(name+'-error')
    assert.fail(label+' '+JSON.stringify(await state()))
  }
  const capture=async id=>{
    await audit(page,id)
    await shot(name+'-'+id)
    results.push({id,...await state()})
    console.log(name,id)
  }
  const direction=async key=>{
    if(!stick)return press(key)
    const pad=await page.locator('.joystick').boundingBox()
    return pressAt({x:pad.x+pad.width*(key==='left'?.15:key==='right'?.85:.5),y:pad.y+pad.height*(key==='down'?.85:.5)})
  }
  const button=async key=>{await press(key,2);await run(32);await lift(2)}
  const released=async()=>{
    const s=await state()
    assert.equal(s.held,0)
    if(stick)assert.equal(s.stick,'neutral')
    assert.equal(s.dash,'')
  }
  const restart=async()=>{
    await tap('pause');await tap('retry');await run(1168);await calibrate()
    assert.equal((await state()).face,'right')
  }
  const swap=async()=>{
    await direction('left');await button('grab');await lift()
    await until(s=>s.face==='left','reverse')
    await run(1280)
    await direction('left');await run(600);await lift();await run(304)
  }
  await open();await run(96)
  const initial=await profile()
  await tap('guide');await run(48);await shot(name+'-controls')
  await tap('direction-guide');await run(48);await shot(name+'-guide')
  await tap('close');await tap('practice');await tap('practice-go');await run(1168);await calibrate()
  for(const face of ['right','left']){
    for(const forward of [true,false]){
      await restart()
      if(face==='left')await swap()
      const side=forward?face:face==='right'?'left':'right'
      const move=forward?'쇄도권':'밀어차기'
      const immediate=forward===stick
      const id=face+'-'+(forward?'drive':'check')
      await direction(side);await run(32);await lift();await run(48)
      await direction(side)
      if(!immediate){
        await run(64)
        const s=await state()
        assert.deepEqual([s.light,s.heavy],[move,move])
        await capture(id+'-dash')
      }
      await press(face==='right'?'light':'heavy',2)
      await run(64);await lift()
      assert.equal((await state()).notice,move)
      await capture(id+'-wind')
      const hit=await until(s=>s.coach.includes(move+' 적중'),move)
      assert.equal(hit.face,face)
      await capture(id+'-hit')
      await run(900);await lift(2);await run(48)
      assert.ok(!(await state()).chain.includes('HIT'))
      await released()
    }
    await restart()
    if(face==='left')await swap()
    await button('light')
    await until(s=>s.coach.includes('잇거나'),'jab')
    await button('light')
    await until(s=>s.grab==='메치기','cross')
    await button('light')
    await until(s=>s.chain==='3 HIT','pull')
    await capture(face+'-confirm')
    await button('grab')
    await until(s=>s.notice==='연계 메치기'&&s.grab==='잡기','cancel')
    await run(304);await capture(face+'-hold')
    await until(s=>s.chain==='4 HIT','slam')
    await capture(face+'-slam')
    await released()
    await restart()
    if(face==='left')await swap()
    await direction('down');await button('heavy');await lift()
    await until(s=>s.grab==='추격잡기','launch')
    await button('grab')
    await run(224);await capture(face+'-air')
    await until(s=>s.chain==='2 HIT','air slam')
    await released()
  }
  await restart()
  await direction('left');await button('light');await lift()
  await until(s=>s.coach.includes('백스핀 블로 적중'),'back light')
  await run(720)
  await direction('right');await run(32);await lift();await run(32);await direction('right')
  await run(48);await cancel();await run(480);await released()
  await button('light');await run(144);await released()
  assert.deepEqual(await profile(),initial)
  // A late retreat strike cannot pull the target into range.
  await restart()
  await direction('left');await run(560);await lift();await run(320)
  await direction('left');await run(32);await lift();await run(48)
  await direction('left');await button('heavy');await lift()
  assert.equal((await state()).notice,'밀어차기')
  await until(s=>s.coach.includes('닿지 않았어요'),'dash miss')
  await capture('miss')
  await released()
  // The dummy defends for real. Neither blocked jab can unlock the clinch.
  await tap('pause');await tap('home');await tap('practice')
  await tap('training-stationary');await tap('drills');await tap('drill-guard')
  await tap('practice-go');await calibrate();await run(1168)
  await direction('right');await run(32);await lift();await run(48)
  await direction('right');await button('light');await lift()
  assert.equal((await state()).notice,'쇄도권')
  await until(s=>s.notice==='막힘','dash block')
  await capture('guard')
  await restart()
  await button('light');await until(s=>s.notice==='막힘','jab block')
  await button('light');await run(192)
  assert.equal((await state()).grab,'잡기')
  await button('grab');await run(160)
  assert.equal((await state()).notice,'막힘')
  await capture('no-clinch')
  await run(672);await released()
  await tap('pause');await tap('home');await tap('practice')
  await tap('training-stationary');await tap('close')
  assert.deepEqual(await profile(),initial)
  const events=await page.evaluate(()=>window.events)
  assert.ok(events.some(e=>e.touches===2&&e.trusted))
  assert.ok(events.filter(e=>e.type==='pointerdown').every(e=>e.trusted&&e.source==='touch'))
  save(name,{version:browser.version(),results,touches:events.filter(e=>e.type==='pointerdown').length})
  await end()
}
try{
  for(const [w,h] of [[568,320],[844,390]])for(const stick of [true,false])await verify(w,h,stick)
}finally{await browser.close()}
