// Production path: a disposable fresh/legacy profile, normal roster/book
// entry, trusted touch charge/release and finisher, with no combat injection.
import assert from 'node:assert/strict'
import {launch,phone,key,save} from './phone.mjs'
import {audit} from './audit.mjs'
import {fresh,PREVIOUS_SAVE_KEY} from '../src/progress.ts'
import {heroes,heroIds} from '../src/roster.ts'
import {supers} from '../src/supers.ts'

const browser=await launch()
async function verify(w,h,stick){
 const {page,open,tap,press,pressAt,lift,calibrate,profile,shot,end}=await phone(browser,w,h,1)
 const time=new Date('2027-01-02T05:00:00+09:00'),run=ms=>page.clock.runFor(ms)
 await page.clock.install({time});await page.clock.pauseAt(new Date(+time+1000))
 let legacy
 if(stick){
   const p=fresh();p.version=2;p.hero='swift';p.controls='joystick';p.ownedArts.push('meteor');p.arts=['meteor',null]
   p.mastery.length=p.heroWins.length=12;p.ownedHeroes=['ink','swift']
   for(const g of Object.values(p.gauntlet))for(const hero of ['staff','blade','lock','crane'])delete g[hero]
   delete p.checkpoint;delete p.losses;delete p.seals
   legacy=JSON.stringify(p)
   await page.addInitScript(([k,v])=>{if(!localStorage.getItem(k))localStorage.setItem(k,v)},[PREVIOUS_SAVE_KEY,legacy])
 }else await page.addInitScript(([k,v])=>{if(!localStorage.getItem(k))localStorage.setItem(k,v)},[key,JSON.stringify(fresh())])
 await page.addInitScript(()=>{
   window.titles=[]
   const draw=CanvasRenderingContext2D.prototype.fillText
   CanvasRenderingContext2D.prototype.fillText=function(...args){window.titles.push(args[0]);return draw.apply(this,args)}
 })
 const state=()=>page.evaluate(()=>({status:document.querySelector('#ui').dataset.combo,coach:document.querySelector('#coach').textContent,
   count:document.querySelectorAll('#route .passed').length,meter:Number(document.querySelector('.player .power').getAttribute('aria-valuenow')),
   ready:document.querySelector('.special').classList.contains('prompt')}))
 const capture=async label=>{await audit(page,label);await shot(w+'-'+label)}
 await open();await run(96)
 const initial=await profile(),report=[]
 assert.equal(initial.version,3);assert.equal(initial.controls,stick?'joystick':'dpad')
 await tap('practice');await tap('handbook')
 assert.equal(await page.locator('.book-pages section').count(),2)
 await tap('close')
 for(const hero of heroIds){
   await tap('see-'+hero);await tap('handbook')
   await capture(hero+'-combos')
   assert.equal(await page.locator('.book-pages section').count(),2)
   await tap('book-switch')
   assert.equal(await page.locator('.super-pages section').count(),3)
   assert.match(await page.locator('.super-intro').textContent(),new RegExp(heroes[hero].ultimate))
   await capture(hero+'-superbook')
   assert.ok(await page.locator('.handbook').evaluate(n=>[n,...n.querySelectorAll('section,.commands')].every(e=>e.scrollHeight<=e.clientHeight+1&&e.scrollWidth<=e.clientWidth+1)),hero+' clipped')
   for(let i=0;i<3;i++){
     const id=hero+'-'+i
     await tap('super-'+i);await run(96);await calibrate()
     assert.equal(await page.locator('.player b').textContent(),heroes[hero].name)
     assert.equal((await state()).meter,0)
     assert.equal((await state()).count,0)
     assert.match((await state()).coach,/기 모으기/)
     await capture(id+'-start')
     if(hero==='ink'&&i===0){
       // A brief tap neither grants a meter nor completes the first step.
       await press('special');await run(64);await lift();await run(250)
       assert.equal((await state()).meter,0);assert.equal((await state()).count,0)
       // Verify 0.5× stays supported, then switch to full speed for the rest.
       assert.equal(await page.locator('[data-go=combo-speed]').textContent(),'0.5배속')
       await tap('combo-speed')
       await tap('pause');await audit(page,'pause');await tap('resume')
     }
     if(i===2){
       if(stick){const r=await page.locator('.joystick').boundingBox();await pressAt({x:r.x+r.width*.15,y:r.y+r.height*.5})}
       else await press('left')
       await run(64);await lift();await run(64)
     }
     await press('special');await run(960)
     const partial=await state();assert.ok(partial.meter>0&&partial.meter<100,id+JSON.stringify(partial));assert.equal(partial.count,0)
     if(hero==='ink'&&i===0)await capture('charge')
     await run(1056)
     let s=await state();assert.equal(s.meter,100,id+JSON.stringify(s));assert.equal(s.count,1);assert.equal(s.status,'active')
     await run(128);assert.equal((await state()).meter,100)
     await lift();await run(64)
     assert.match((await state()).coach,/손을 뗀 뒤 필살/)
     await page.evaluate(()=>window.titles=[])
     const slow=hero==='swift'&&i===0
     if(slow)await tap('combo-speed')
     if(hero==='blade'&&i===0)await page.emulateMedia({reducedMotion:'reduce'})
     await press('special');await run(48);await lift()
     // Activation text is deliberately distinct from the contact-only title.
     const seal=()=>page.evaluate(title=>window.titles.includes('필살 · '+title),heroes[hero].ultimate)
     assert.ok(await seal(),id+' activation missing')
     assert.equal((await state()).meter,0)
     assert.equal((await state()).status,'active')
     assert.equal(await page.locator('.panel.pause').count(),0)
     assert.equal(await page.locator('#chain').textContent(),'')
     if(!i){
       await run(64)
       await shot(w+'-'+hero+'-cast')
     }
     if(slow){
       await run(240);await page.evaluate(()=>window.titles=[])
       await run(48);assert.ok(await seal())
       await run(144);await page.evaluate(()=>window.titles=[])
       await run(48);assert.ok(!await seal())
       await tap('combo-speed')
     }
     if(hero==='ink'&&!i){
       await tap('pause');await run(800)
       assert.equal(await page.locator('.panel.pause').count(),1)
       await tap('resume');await page.evaluate(()=>window.titles=[])
       await run(64);assert.ok(await seal())
       await run(160);await page.evaluate(()=>window.titles=[])
       await run(32);assert.ok(!await seal())
     }
     for(let t=0;t<90;t++){
       s=await state()
       if(s.status!=='active')break
       if(hero==='lock'&&i===0&&s.coach.includes('붙잡음'))await shot(w+'-lock-hold')
       await run(32)
     }
     assert.equal(s.status,'done',id+JSON.stringify(s));assert.equal(s.count,2);assert.match(s.coach,/성공/)
     const hit=i===0||hero==='lock'&&i===1
     // Render the final frame separately; titles are emitted only by actual hits.
     await run(48)
     const titles=await page.evaluate(title=>window.titles.filter(t=>t===title).length,heroes[hero].ultimate)
     assert.equal(titles>0,hit,id)
     assert.equal(s.meter,i===1&&hero!=='lock'?4:0,id)
     if(i===1&&hero!=='lock')assert.match(s.coach,/막히면/)
     if(i===2)assert.match(s.coach,/사거리 밖/)
     assert.ok(await page.locator('.actions').evaluate(n=>n.inert))
     await shot(w+'-'+id+'-done')
     if(hero==='blade'&&!i)await page.emulateMedia({reducedMotion:'no-preference'})
     report.push({hero,i,hit,titles,activation:true,slow,charge:partial.meter,state:s})
     if(hero==='ink'&&i===0){
       await tap('combo-retry');await run(96)
       assert.equal((await state()).meter,0);assert.equal((await state()).count,0)
     }
     await tap('combo-book');assert.equal(await page.locator('.super-pages section').count(),3)
     assert.match(await page.locator('.super-pages h3').nth(i).textContent(),/성공/)
     assert.equal(await page.locator('.book-body h2 small').textContent(),'전체 '+report.length+' / 30')
     assert.deepEqual(await profile(),initial)
     console.log(w,hero,i,'PASS',hit,titles)
   }
   await tap('book-switch');assert.equal(await page.locator('.book-body h2 small').textContent(),'전체 0 / 20')
   await tap('close')
 }
 await tap('home');await tap('practice');await tap('practice-go');await run(1200)
 assert.equal(await page.locator('.player b').textContent(),stick?'비연':'묵영')
 assert.equal(await page.locator('.combo-bar').count(),0)
 assert.deepEqual(await profile(),initial)
 await tap('pause');await tap('home')
 const touches=await page.evaluate(()=>window.events.filter(e=>e.type==='pointerdown'))
 assert.ok(touches.length>=30*2&&touches.every(e=>e.trusted&&e.source==='touch'))
 assert.equal(touches.filter(e=>e.action==='special').length>=30*2,true)
 assert.ok(touches.some(e=>e.action===(stick?'joystick':'left')))
 const nav=await page.reload();await run(128)
 if(process.env.INK_OFFLINE==='1')assert(nav.fromServiceWorker())
 assert.deepEqual(await profile(),initial)
 if(stick)assert.equal(await page.evaluate(k=>localStorage.getItem(k),PREVIOUS_SAVE_KEY),legacy)
 save('super-lessons-'+w,{browser:browser.version(),stick,report,profile:initial,touches:touches.length})
 await end()
}
try{
 if(!process.env.INK_WIDTH||process.env.INK_WIDTH==='568')await verify(568,320,false)
 if(!process.env.INK_WIDTH||process.env.INK_WIDTH==='844')await verify(844,390,true)
}finally{await browser.close()}
