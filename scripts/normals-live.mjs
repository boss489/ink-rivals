// A clean, isolated four-win profile pays normal unlock prices. All game
// actions, spacing and resets go through the published UI. Observe shadow
// centres before camera scaling to measure gaps independently of frame rate.
import assert from 'node:assert/strict'
import {launch,phone,save,key} from './phone.mjs'
import {audit} from './audit.mjs'
import {fresh,settle} from '../src/progress.ts'
import {heroIds,heroes} from '../src/roster.ts'
import {normals} from '../src/normals.ts'

const browser=await launch()
const {page,open,tap,press,lift,calibrate,profile,shot,end}=await phone(browser,844,390,1)
const run=ms=>page.clock.runFor(ms)
const state=()=>page.evaluate(()=>({
  hp:parseInt(document.querySelector('.enemy em').textContent),
  pressure:Number(document.querySelector('.enemy').style.getPropertyValue('--pressure')),
  meter:Number(document.querySelector('.player .power').getAttribute('aria-valuenow')),
  gap:Math.abs(window.feet[1]-window.feet[0]),
  notice:document.querySelector('#notice').textContent,coach:document.querySelector('#coach').textContent,
  held:document.querySelectorAll('.pad.held').length,now:performance.now()
}))
const cases=[],layouts=[],sparring=[]
try{
  const start=new Date('2027-01-02T05:00:00Z')
  await page.clock.install({time:start})
  await page.clock.pauseAt(new Date(+start+1000))
  const p=fresh()
  for(let i=0;i<4;i++)settle(p,i,true,false)
  p.training.stationary=true
  p.music=false
  await page.addInitScript(([k,v])=>{
    if(!localStorage.getItem(k))localStorage.setItem(k,v)
    window.feet=[];window.samples=[]
    const ellipse=CanvasRenderingContext2D.prototype.ellipse
    CanvasRenderingContext2D.prototype.ellipse=function(...args){
      if(args[1]===1&&args[2]>=35&&args[2]<=61&&args[3]>=4&&args[3]<=6){
        window.feet.push(args[0])
        if(window.feet.length>2)window.feet.shift()
      }
      return ellipse.apply(this,args)
    }
    const start=AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start=function(...args){
      if(this.context.state==='running'&&[2.56,10.038625].some(d=>Math.abs(this.buffer?.duration-d)<.002))
        window.samples.push({time:performance.now(),at:this.context.currentTime,duration:this.buffer.duration,offset:args[1],rate:this.playbackRate.value})
      return start.apply(this,args)
    }
  },[key,JSON.stringify(p)])
  await open();await run(96)
  const ready=async()=>{
    await calibrate();await run(1168)
    const s=await state()
    assert.equal(s.hp,86)
    assert.equal(s.gap,80)
    assert.equal(s.meter,0)
  }
  const reset=async()=>{await tap('pause');await tap('retry');await ready()}
  const home=async()=>{await tap('pause');await tap('home')}
  const startDrill=async name=>{
    for(const k of ['practice','drills','drill-'+name,'practice-go'])await tap(k)
    await ready()
  }
  for(const hero of process.env.ONLY?.split(',')??heroIds){
    const mark=label=>shot(hero+'-'+label)
    await tap('roster');await tap('see-'+hero);await run(48)
    layouts.push(await audit(page,hero+' roster'));await mark('roster')
    if((await profile()).hero!==hero)await tap('select-hero')
    await tap('home');await tap('guide');await tap('direction-guide')
    layouts.push(await audit(page,hero+' directions'));await mark('guide');await tap('close')
    await startDrill('power')
    assert.equal(await page.locator('.player b').textContent(),heroes[hero].name)
    layouts.push(await audit(page,hero+' pads'))
    await page.waitForTimeout(200)
    async function attack(label,button,dir,expected='hit',steps=0){
      if(steps){
        await press('left');await run(Math.round(steps*1000/60/16)*16);await lift();await run(48)
      }
      if(dir==='up'){await press('up');await run(64);await lift()}
      else if(dir)await press(dir)
      const before=await state()
      if(steps)assert.ok(before.gap>80)
      if(hero==='seal'&&steps){
        const range=normals.seal[button==='light'?'jab':'heavy'].reach
        assert.equal(before.gap<=range,expected==='hit')
      }
      await page.evaluate(()=>window.samples=[])
      await press(button,2);await run(32);await lift(2)
      if(dir&&dir!=='up')await lift()
      const flight=hero==='seal'&&steps&&steps<60
      if(flight){
        await run(button==='light'?208:464)
        assert.equal((await state()).hp,86)
        await mark(label+'-flight')
      }
      let s=await state()
      for(let i=0;i<25&&s.hp===86&&!s.pressure;i++){
        await run(32);s=await state()
        if(i===4&&label==='heavy')await mark('windup')
      }
      await mark(label)
      const audio=await page.evaluate(()=>window.samples)
      const outcome=s.hp<86?'hit':s.pressure?'guard':'miss'
      console.log(hero,label,before.gap.toFixed(2),outcome,s.hp,s.pressure,audio.length)
      assert.equal(outcome,expected,JSON.stringify({hero,label,s}))
      if(expected!=='miss')assert.ok(audio.length>0,hero+' '+label+' sound')
      if(expected!=='hit')assert.equal(s.hp,before.hp)
      if(expected==='miss')assert.match(s.coach,/빗나|닿지|사라|거리|가까이|발을|한 걸음/)
      assert.equal(s.held,0)
      cases.push({hero,label,button,dir,expected,before,first:s,audio})
    }
    await attack('light','light')
    for(const args of [['heavy','heavy'],['forward','light','right'],['forward-heavy','heavy','right'],
      ['back-light','light','left'],['back','heavy','left'],['low','light','down'],['lift','heavy','down'],
      ['air','light','up'],['dive','heavy','up'],['miss-light','light',null,'miss',69],['miss','heavy',null,'miss',69]]){
      await reset();await attack(...args)
    }
    await run(416);await press('special');await run(2160);await lift()
    assert.equal((await state()).meter,100,hero+' charge after miss')
    if(hero==='seal'){
      for(const [button,steps,expected] of [['light',28,'hit'],['light',33,'miss'],['heavy',45,'hit'],['heavy',50,'miss']]){
        await reset();await attack(button+'-'+steps,button,null,expected,steps)
      }
    }
    await home();await tap('practice');await tap('training-stationary');await tap('close')
    await tap('practice');await tap('drills');await tap('drill-guard');await tap('practice-go')
    await calibrate();await run(1168)
    await attack('guard','heavy',null,'guard')
    await tap('pause');await tap('retry');await calibrate();await run(1168)
    await attack('guard-light','light',null,'guard')
    await home()
    for(const k of ['practice','drills','drill-free','practice-go'])await tap(k)
    await calibrate();await run(1168)
    const initial=await state()
    await press('guard');await run(1632);await lift()
    const defended=await state()
    assert.ok(defended.gap<initial.gap)
    assert.match(defended.coach,/방어 성공/)
    assert.equal(parseInt(await page.locator('.player em').textContent()),heroes[hero].hp)
    sparring.push({hero,initial,defended})
    await mark('defence')
    await home();await tap('practice');await tap('training-stationary');await tap('close')
    assert.equal((await profile()).hero,hero)
    assert.deepEqual((await profile()).receipts,[])
    const touches=await page.evaluate(()=>window.events.filter(e=>e.type==='pointerdown'))
    assert.ok(touches.every(e=>e.trusted&&e.source==='touch'))
    save('touches',touches)
    save('normals',{version:browser.version(),layouts,cases,sparring})
  }
  await end()
}catch(error){
  if(!page.isClosed())await shot('failure')
  throw error
}finally{await browser.close()}
