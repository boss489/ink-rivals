// Production entry point. Freeze only the browser frame clock to capture
// contacts. Trusted touch input drives the UI, Web Audio runs in real time.
import assert from 'node:assert/strict'
import {launch,phone,save,wait} from './phone.mjs'
import {fresh,settle,PREVIOUS_SAVE_KEY} from '../src/progress.ts'

const browser=await launch()
try{
 for(const [width,height] of [[844,390],[568,320]]){
  const {page,open,tap,press,lift,calibrate,profile,shot,end}=await phone(browser,width,height,1)
  const migrated=width===568
  if(migrated){
    const old=fresh()
    for(let i=0;i<12;i++)settle(old,i,true,false)
    old.version=2
    old.mastery.length=old.heroWins.length=12
    old.ownedHeroes=['ink','swift']
    for(const board of Object.values(old.gauntlet))for(const h of ['staff','blade','lock','crane'])delete board[h]
    for(const k of ['checkpoint','seals','losses','cinematics','presented'])delete old[k]
    await page.addInitScript(([key,raw])=>localStorage.setItem(key,raw),[PREVIOUS_SAVE_KEY,JSON.stringify(old)])
  }
  const time=new Date('2027-01-01T10:00:00Z')
  await page.clock.install({time})
  await page.clock.pauseAt(new Date(+time+1000))
  await page.addInitScript(()=>{
    const probe=window.probe={sprites:[],peak:0,clips:0,frames:0}
    const connect=AudioNode.prototype.connect,start=AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start=function(...args){
      // An unexpected second bank on the same contact must fail the
      // exact slice sequence assertions below, even if duel.wav also fired.
      if(Math.abs(this.buffer?.duration-10.038625)<.002){
        probe.sprites.push({slice:'combat',offset:args[1],ms:performance.now()})
      }
      if(Math.abs(this.buffer?.duration-2.56)<.001){
        probe.sprites.push({slice:Math.round(args[1]/.32),rate:this.playbackRate.value,ms:performance.now()})
      }
      return start.apply(this,args)
    }
    AudioNode.prototype.connect=function(dest,...args){
      if(dest===this.context.destination&&this instanceof WaveShaperNode){
        const meter=this.context.createScriptProcessor(1024,1,1)
        meter.onaudioprocess=e=>{
          for(const x of e.inputBuffer.getChannelData(0)){
            if(Math.abs(x)>=1)probe.clips++
            probe.peak=Math.max(probe.peak,Math.abs(x))
            probe.frames++
          }
        }
        connect.call(this,meter)
        connect.call(meter,dest)
      }
      return connect.call(this,dest,...args)
    }
  })
  const run=n=>page.clock.runFor(n)
  const capture=k=>shot(width+'-'+k)
  const hp=async()=>parseInt(await page.locator('.enemy em').textContent())
  const read=()=>page.evaluate(()=>window.probe.sprites.map(s=>s.slice))
  const pulse=async(k,ms=34)=>{await press(k);await run(ms);await lift()}
  const select=async hero=>{
    await tap('roster');await tap('see-'+hero);await tap('select-hero')
    assert.equal((await profile()).hero,hero)
    await tap('home')
  }
  const start=async(drill='idle')=>{
    await tap('practice');await tap('drills');await tap('drill-'+drill)
    await tap('practice-go');await calibrate();await run(1120)
    assert.equal(await page.locator('#ui').getAttribute('data-state'),'live')
    await wait(160)
  }
  const home=async()=>{await tap('pause');await tap('home');await run(64)}
  const contact=async(name,expected,act)=>{
    const before=await hp(),count=(await read()).length
    await act()
    for(let i=0;i<55&&await hp()===before;i++)await run(16)
    const slices=(await read()).slice(count)
    console.log(width,name,before-await hp(),slices)
    await capture(name)
    assert.ok(await hp()<before,name)
    assert.deepEqual(slices,expected,name)
    await wait(150)
  }
  await open();await run(96)
  await tap('settings');await tap('music');await tap('close')
  if(migrated){
    assert.equal((await profile()).cleared,12)
    await tap('arts');await tap('art-wheel');await tap('buy-art');await tap('slot-0');await tap('home')
  }
  await page.reload();await run(160)
  assert.equal((await profile()).music,false)
  assert.equal((await profile()).arts[0],migrated?'wheel':'rush')
  await tap('guide');await tap('direction-guide');await run(64);await capture('guide');await tap('close')
  for(const hero of ['staff','blade']){
    const pair=hero==='staff'?[0,1]:[3,4]
    await select(hero)
    await tap('guide');await tap('direction-guide');await run(64);await capture(hero+'-guide');await tap('close')
    await start()
    await contact(hero+'-light',pair,()=>pulse('light'))
    await home();await start()
    await pulse('left',462);await run(32)
    await contact(hero+'-heavy',pair,async()=>{
      await pulse('heavy',219);await capture(hero+'-windup')
    })
    if(hero==='blade')await contact('blade-cross',pair,()=>run(48))
    await home();await start()
    await contact(hero+'-air',pair,async()=>{await pulse('up',65);await pulse('light')})
    await home();await start()
    await contact(hero+'-skill',pair,()=>pulse('tech'))
    if(migrated){
      await home();await start()
      await contact(hero+'-air-skill',pair,async()=>{await pulse('up',89);await pulse('tech')})
    }
    await home();await start()
    await contact(hero+'-super',pair,()=>pulse('special'))
    await home();await start('guard')
    const count=(await read()).length
    await pulse('light');await run(130)
    assert.deepEqual((await read()).slice(count),[pair[0],pair[1]+1])
    await capture(hero+'-guard')
    await home()
  }
  await select('lock');await start()
  await contact('ground-throw',[7],()=>pulse('grab'))
  await home();await start('jump')
  await run(600);await pulse('up',116)
  assert.equal(await page.locator('.grab span').textContent(),'공중잡기')
  await pulse('grab');await run(202)
  await capture('air-catch')
  assert.match(await page.locator('#coach').textContent(),/공중잡기/)
  await tap('pause');await run(592);await tap('resume')
  await run(144);await capture('air-hold')
  await contact('air-slam',[7],()=>run(40))
  await home()
  await select('crane');await start()
  await contact('kick',[6],()=>pulse('light'))
  const audio=await page.evaluate(()=>({probe:window.probe,presses:window.events.filter(e=>e.type==='pointerdown')}))
  assert.ok(audio.presses.length>30&&audio.presses.every(e=>e.trusted&&e.source==='touch'))
  assert.ok(audio.probe.frames>10000&&audio.probe.peak>.05&&audio.probe.peak<.99&&!audio.probe.clips)
  save('probe-'+width,{chrome:browser.version(),...audio})
  console.log(browser.version(),audio.probe.peak,audio.probe.clips,audio.probe.frames)
  await home();await tap('settings');await tap('sound');await tap('close')
  await page.reload();await run(160)
  assert.equal((await profile()).sound,false)
  await select('staff');await start()
  await contact('muted',[],()=>pulse('heavy'))
  const stats=await page.evaluate(()=>({probe:window.probe,presses:window.events.filter(e=>e.type==='pointerdown')}))
  assert.ok(stats.presses.every(e=>e.trusted&&e.source==='touch'))
  assert.equal(stats.probe.sprites.length,0)
  await end()
 }
}finally{await browser.close()}
