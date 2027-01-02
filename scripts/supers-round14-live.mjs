// Production only: a disposable checkpoint is built from legit first-clear
// settlements. Unlocks, controls, hits, miss, guard and KO use touch inputs.
import assert from 'node:assert/strict'
import {launch,phone,key,save} from './phone.mjs'
import {audit} from './audit.mjs'
import {heroes} from '../src/roster.ts'
import {SUPER_STOP_TICKS} from '../src/combat.ts'
import {fresh,settle,PREVIOUS_SAVE_KEY} from '../src/progress.ts'
import {cuts} from '../src/sound.ts'

const browser=await launch()
function fixture(legacy){
 const p=fresh()
 for(let id=0;id<4;id++)settle(p,id,true,false)
 if(legacy){
  p.version=2;p.mastery.length=p.heroWins.length=12;p.ownedHeroes=['ink','swift']
  for(const board of Object.values(p.gauntlet))for(const h of ['staff','blade','lock','crane'])delete board[h]
  delete p.checkpoint;delete p.losses;delete p.seals
 }
 return JSON.stringify(p)
}
async function replay(w,h,stick){
 const {page,open,tap,press,pressAt,calibrate,lift,shot,profile,end}=await phone(browser,w,h,1)
 const time=new Date('2027-01-02T04:41:00+09:00'),run=ms=>page.clock.runFor(ms)
 await page.clock.install({time});await page.clock.pauseAt(new Date(+time+1000))
 const raw=fixture(stick)
 await page.addInitScript(([k,data])=>{if(!localStorage.getItem(k))localStorage.setItem(k,data)},[stick?PREVIOUS_SAVE_KEY:key,raw])
 await page.addInitScript(()=>{
   window.titles=[];window.samples=[];window.kicks=[];window.weaponTakes=[]
   const draw=CanvasRenderingContext2D.prototype.fillText
   CanvasRenderingContext2D.prototype.fillText=function(...args){window.titles.push(args[0]);return draw.apply(this,args)}
   const start=AudioBufferSourceNode.prototype.start
   AudioBufferSourceNode.prototype.start=function(...args){
     if(Math.abs(this.buffer?.duration-10.038625)<.002)window.samples.push(args[1])
     if(Math.abs(this.buffer?.duration-2.56)<.002){window.weaponTakes.push({index:Math.round(args[1]/.32),pitch:this.playbackRate.value})}
     return start.apply(this,args)
   }
 })
 const capture=async label=>{await audit(page,label);await shot(w+'-'+label)}
 const button=async key=>{await press(key);await run(32);await lift()}
 const walk=async(dir,ms)=>{
   if(stick){
     const r=await page.locator('.joystick').boundingBox()
     await pressAt({x:r.x+r.width*(dir==='left'?.15:.85),y:r.y+r.height*.5})
   }else await press(dir)
   await run(ms);await lift();await run(64)
 }
 const hp=async()=>parseInt(await page.locator('.enemy em').textContent())
 const untilHP=async value=>{
   for(let i=0;i<165;i++){if(await hp()===value)return;await run(16);if(i%10===9)await page.waitForTimeout(90)}
   assert.equal(await hp(),value)
 }
 const ready=async()=>{await calibrate();await run(1120);assert.equal(await hp(),86)}
 const retry=async()=>{await tap('pause');await tap('retry');await ready()}
 await open();await run(96);assert.equal((await profile()).version,3)
 if(stick){await tap('settings');await tap('joystick');await tap('close')}
 const report=[]
 for(const [hero,damage,first,windup,expected,guardAmount,lowAmount] of [
   ['lock',35,35,240,[],35,35],
   ['staff',27,11,176,[],0,0],
   ['blade',30,14,160,[],0,30]
 ]){
   await tap('roster');await tap('see-'+hero);await run(112);await capture(hero+'-roster')
   if((await profile()).hero!==hero)await tap('select-hero')
   await tap('home');assert.equal((await profile()).hero,hero)
   const title=heroes[hero].ultimate
   const begin=async drill=>{
     await tap('practice')
     for(const key of ['infiniteHealth','stationary']){
       if(await page.locator('[data-go="training-'+key+'"]').getAttribute('aria-pressed')==='true')await tap('training-'+key)
     }
     if(drill==='idle')await tap('training-stationary')
     else{await tap('drills');await tap('drill-'+drill)}
     await tap('practice-go');await ready()
     await page.waitForTimeout(250)
   }
   const exit=async()=>{await tap('pause');await tap('home');await run(64)}
   const shotCase=async(label,amount)=>{
     const name=hero+'-'+label,before=await hp()
     await page.evaluate(()=>{window.titles=[];window.samples=[];window.kicks=[];window.weaponTakes=[]})
     await button('special');await run(windup+SUPER_STOP_TICKS*1000/60)
     if(label==='hit')await capture(name+'-load')
     assert.equal(await hp(),before)
     if(amount){
       if(hero==='lock'){await run(160);assert.equal(await hp(),before);if(label==='hit')await capture(name+'-hold')}
       if(hero!=='lock'&&amount===damage){await untilHP(before-first);if(label==='hit')await capture(name+'-1')}
       await untilHP(before-amount);await run(48)
     }else await run(330)
     await capture(name);await run(896)
     assert.equal(await hp(),before-amount,name)
     const data=await page.evaluate(title=>({letters:window.titles.filter(t=>t===title).length,offsets:window.samples,
       takes:window.weaponTakes,coach:document.querySelector('#coach').offsetWidth?document.querySelector('#coach').textContent:''}),title)
     const samples=data.offsets.map(x=>Object.keys(cuts).find(key=>cuts[key].some(([start])=>Math.abs(start-x)<.001)))
     console.log(w,name,before,await hp(),samples,data.letters,data.takes)
     assert.equal(data.letters>0,amount>0,name)
     assert.deepEqual(samples,expected,name)
     const takeIds=data.takes.map(x=>x.index)
     const base=hero==='staff'?0:3
     const expect=hero==='lock'?(amount?[7]:[]):amount?(Array(label==='ko'?1:4).fill([base,base+1]).flat()):label==='miss'?[base]:[base,base+2]
     assert.deepEqual(takeIds,expect,name)
     if(hero!=='lock'&&amount===damage)assert.notEqual(data.takes[1].pitch,data.takes[3].pitch)
     if(label==='ko')assert.equal(await page.locator('#callout').textContent(),'K.O.')
     report.push({name,before,after:await hp(),samples,...data})
   }
   await begin('guard');await shotCase('guard',guardAmount);await exit()
   await begin('lowGuard');await shotCase('lowGuard',lowAmount);await exit()
   await begin('idle');await walk('left',1250);await shotCase('miss',0)
   await retry();await shotCase('hit',damage)
   await retry();await page.emulateMedia({reducedMotion:'reduce'})
   await shotCase('reduced',damage);await page.emulateMedia({reducedMotion:'no-preference'})
   await retry()
   // Single isolated jabs avoid combo scaling. Earn the final blow through
   // real attacks; no debug health setter or animation substitution.
   for(let i=0;i<18&&await hp()>first;i++){
     const old=await hp()
     await button('light')
     await untilHP(old-(hero==='lock'?8:hero==='staff'?6:7))
     await run(420);await walk('right',240)
   }
   assert(await hp()>0&&await hp()<=first)
   await shotCase('ko',await hp());await run(752);await capture(hero+'-win')
   await tap('home')
   const saved=await profile()
   assert.equal(saved.receipts.length,0);assert.equal(saved.coins,510)
   const inputs=await page.evaluate(()=>window.events.filter(e=>e.type==='pointerdown'))
   assert(inputs.every(e=>e.trusted&&e.source==='touch'))
   assert.equal(inputs.filter(e=>e.action==='special').length,6)
   const nav=await page.reload();await run(128)
   if(process.env.INK_OFFLINE==='1')assert(nav.fromServiceWorker())
   assert.deepEqual(await profile(),saved)
   if(stick)assert.equal(await page.evaluate(k=>localStorage.getItem(k),PREVIOUS_SAVE_KEY),raw)
 }
 save('supers14-'+w,{browser:browser.version(),stick,report,profile:await profile()});await end()
}
try{
 if(!process.env.INK_WIDTH||process.env.INK_WIDTH==='568')await replay(568,320,false)
 if(!process.env.INK_WIDTH||process.env.INK_WIDTH==='844')await replay(844,390,true)
}finally{await browser.close()}
