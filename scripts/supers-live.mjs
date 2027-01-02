// Normal-entry production replay. Only observe the canvas lettering and
// Web Audio sample offsets. Actions, ownership, damage and KO come from play.
import assert from 'node:assert/strict'
import {launch,phone,save} from './phone.mjs'
import {audit} from './audit.mjs'
import {heroes} from '../src/roster.ts'
import {SUPER_STOP_TICKS} from '../src/combat.ts'
import {supers} from '../src/supers.ts'
import {cuts} from '../src/sound.ts'

const browser=await launch()
async function replay(w,h,stick){
  const {page,open,tap,press,pressAt,calibrate,lift,shot,profile,end}=await phone(browser,w,h,1)
  const time=new Date('2027-01-01T04:00:00Z'),run=ms=>page.clock.runFor(ms)
  await page.clock.install({time})
  await page.clock.pauseAt(new Date(+time+1000))
  await page.addInitScript(()=>{
    window.titles=[]
    window.samples=[]
    const draw=CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText=function(...args){
      window.titles.push(args[0])
      return draw.apply(this,args)
    }
    const start=AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start=function(...args){
      if(Math.abs(this.buffer?.duration-10.038625)<.002)window.samples.push(args[1])
      return start.apply(this,args)
    }
  })
  const capture=async label=>{await audit(page,label);await shot(w+'-'+label)}
  const button=async key=>{await press(key);await run(32);await lift()}
  const walk=async (dir,ms)=>{
    if(stick){
      const r=await page.locator('.joystick').boundingBox()
      await pressAt({x:r.x+r.width*(dir==='left'?.15:.85),y:r.y+r.height*.5})
    }else await press(dir)
    await run(ms);await lift();await run(64)
  }
  const hp=async()=>parseInt(await page.locator('.enemy em').textContent())
  const untilHP=async value=>{
    for(let i=0;i<165;i++){
      if(await hp()===value)return
      await run(16)
      if(i%10===9)await page.waitForTimeout(90)
    }
    assert.equal(await hp(),value)
  }
  const ready=async()=>{await calibrate();await run(1120);assert.equal(await hp(),86)}
  const retry=async()=>{await tap('pause');await tap('retry');await ready()}
  await open();await run(96)
  if(stick){await tap('settings');await tap('joystick');await tap('close')}
  await tap('roster');await tap('see-titan');await tap('find-throw')
  await tap('attempt');await ready();await button('grab');await run(1552)
  assert.equal(await page.locator('.result strong').textContent({timeout:1000}),'SUCCESS')
  await capture('free-unlock')
  await tap('home')
  assert((await profile()).ownedHeroes.includes('titan'))
  const report=[]
  for(const [hero,damage,windup,expected] of [
    ['ink',31,144,['super']],['swift',36,64,['punch','punch','super']],['titan',36,256,['slam']]
  ]){
    const title=heroes[hero].ultimate
    await tap('roster');await tap('see-'+hero);await run(112)
    await capture(hero+'-roster')
    if((await profile()).hero!==hero)await tap('select-hero')
    await tap('home')
    assert.equal((await profile()).hero,hero)
    const begin=async drill=>{
      await tap('practice')
      for(const key of ['infiniteHealth','stationary']){
        if(await page.locator('[data-go="training-'+key+'"]').getAttribute('aria-pressed')==='true')await tap('training-'+key)
      }
      if(drill==='idle')await tap('training-stationary')
      else {await tap('drills');await tap('drill-'+drill)}
      await tap('practice-go');await ready()
      await page.waitForTimeout(160)
    }
    const exit=async()=>{await tap('pause');await tap('home');await run(64)}
    const shotCase=async (label,amount)=>{
      const name=hero+'-'+label
      const before=await hp()
      await page.evaluate(()=>{window.titles=[];window.samples=[]})
      await button('special');await run(windup+SUPER_STOP_TICKS*1000/60)
      if(label==='hit')await capture(name+'-load')
      assert.equal(await hp(),before)
      if(amount){
        if(hero==='swift'){
          for(const count of [1,2]){
            await untilHP(before-count*12)
            if(label==='hit')await capture(name+'-'+count)
          }
        }
        await untilHP(before-amount);await run(48)
      }else await run(144)
      await capture(name)
      await run(896)
      assert.equal(await hp(),before-amount,name)
      const data=await page.evaluate(title=>({
        letters:window.titles.filter(t=>t===title).length,offsets:window.samples,
        coach:document.querySelector('#coach').offsetWidth?document.querySelector('#coach').textContent:''
      }),title)
      const samples=data.offsets.map(x=>Object.keys(cuts).find(key=>cuts[key].some(([start])=>Math.abs(start-x)<.001)))
      console.log(w,name,before,await hp(),samples,data.letters,data.coach)
      assert.equal(data.letters>0,amount>0,name)
      if(label!=='ko'){
        await page.evaluate(()=>{window.titles=[]})
        await run(48)
        assert.ok(await page.evaluate(title=>!window.titles.includes(title),title))
      }
      let remaining=amount
      const hits=supers[hero].filter(b=>{const active=remaining>0;remaining-=b.damage;return active}).length
      const takes=Array.from({length:hits},(_,i)=>expected[i]??expected[0]).filter(Boolean)
      assert.deepEqual(samples,amount?takes:label==='guard'||label==='lowGuard'?['guard']:[],name)
      if(label==='miss')assert.match(data.coach,/닿지 않았어요/)
      if(label==='ko')assert.equal(await page.locator('#callout').textContent(),'K.O.')
      report.push({name,before,after:await hp(),samples,...data})
    }
    await begin('guard');await shotCase('guard',0);await exit()
    await begin('lowGuard');await shotCase('lowGuard',hero==='titan'?36:0);await exit()
    await begin('idle');await walk('left',1250);await shotCase('miss',0)
    await retry();await shotCase('hit',damage)
    await retry()
    await page.emulateMedia({reducedMotion:'reduce'})
    await shotCase('reduced',damage)
    await page.emulateMedia({reducedMotion:'no-preference'})
    await retry()
    for(let round=0;round<2;round++){
      for(let i=0;i<3;i++){
        const old=await hp()
        await button('light')
        for(let n=0;n<28&&await hp()===old;n++)await run(16)
        assert.ok(await hp()<old)
      }
      await run(688);await walk('right',545)
    }
    assert.ok(await hp()<=damage)
    await shotCase('ko',await hp())
    await run(752);await capture(hero+'-win')
    await tap('home')
    const saved=await profile()
    assert.equal(saved.receipts.length,0)
    assert.equal(saved.coins,55)
    const inputs=await page.evaluate(()=>window.events.filter(e=>e.type==='pointerdown'))
    assert(inputs.every(e=>e.trusted&&e.source==='touch'))
    assert.equal(inputs.filter(e=>e.action==='special').length,6)
    const nav=await page.reload();await run(128)
    if(process.env.INK_OFFLINE==='1')assert(nav.fromServiceWorker())
    assert.deepEqual(await profile(),saved)
  }
  save('super-'+w,{browser:browser.version(),stick,report,profile:await profile()})
  await end()
}
try{
  await replay(568,320,false)
  await replay(844,390,true)
}finally{await browser.close()}
