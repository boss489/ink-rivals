// Production build only. v2/late-game fixtures seed disposable browser storage.
// After navigation all combat, switching, unlocks and purchases use touch.
import assert from 'node:assert/strict'
import {audit} from './audit.mjs'
import {launch,phone,key} from './phone.mjs'
import {replayClock} from './chapters.mjs'
import {winningRecord} from './story-record.mjs'
import {fresh,settle,PREVIOUS_SAVE_KEY} from '../src/progress.ts'
import {rivals,roundCount} from '../src/story.ts'

function fixture(n){
 const p=fresh()
 for(let id=0;id<n;id++)for(let j=0;j<roundCount(id);j++)settle(p,id,true,false,j)
 if(n===67)p.seals=[12]
 delete p.presented;delete p.cinematics
 p.sound=p.music=false
 if(n===12){
   p.version=2;p.mastery.length=p.heroWins.length=12
   p.ownedHeroes=['ink','swift']
   for(const board of Object.values(p.gauntlet))for(const h of ['staff','blade','lock','crane'])delete board[h]
   delete p.checkpoint;delete p.losses;delete p.seals
 }
 return JSON.stringify(p)
}
const browser=await launch()
try{
 for(const [w,h] of [[568,320],[844,390]]){
   if(process.env.INK_WIDTH&&w!==Number(process.env.INK_WIDTH))continue
   const {page,open,tap,press,lift,calibrate,profile,shot,end}=await phone(browser,w,h,1)
   const time=new Date('2027-01-01T01:00:00Z'),run=ms=>page.clock.runFor(ms)
   await page.clock.install({time});await page.clock.pauseAt(new Date(+time+1000))
   const early=w===568,raw=fixture(early?12:67)
   await page.addInitScript(([k,data])=>{if(!localStorage.getItem(k))localStorage.setItem(k,data)},[early?PREVIOUS_SAVE_KEY:key,raw])
   await open();await run(128);await shot(w+'-home')
   assert.equal((await profile()).version,3)
   await tap('campaign');await run(96);await shot(w+'-story');await audit(page,'story')
   assert.equal(await page.locator('#cinema').count(),0,'older saves resume directly')
   await tap('contents');await shot(w+'-index');await audit(page,'index')
   assert.equal(await page.locator('.volume-grid button').count(),10)
   if(early){
     await tap('act-9');assert.ok(await page.locator('.story-chapter .primary').isDisabled())
     await tap('contents');await tap('campaign')
   }else{
     await tap('close');await tap('home')
     for(const [act,hero] of [[3,'blade'],[4,'lock'],[5,'crane'],[6,'staff'],[7,'blade'],[8,'lock'],[9,'staff']]){
       await tap('roster');await tap('see-'+hero);await tap('select-hero');await tap('home')
       await tap('campaign');await tap('contents');await tap('act-'+act);await run(96)
       await shot('844-boss-'+act);await audit(page,'boss-'+act)
       if(act===3){
         await tap('contents');await tap('journal');await shot('844-journal')
         await tap('close')
       }
       await tap('start');await calibrate();await run(1120)
       await audit(page,'battle')
       await run(496);await shot('844-arena-'+act)
       await press('heavy');await run(48);await lift();await run(288);await shot('844-strike-'+act)
       await tap('pause');await tap('home')
     }
     await tap('campaign')
   }
   const rival=early?12:67
   const initial=await profile()
   for(let j=0;j<3;j++){
     const plan=winningRecord(rival,initial.hero,1,undefined,j)
     await page.evaluate(()=>{Math.random=()=>1/0xffffffff})
     await tap('start');await calibrate();await run(1120)
     const interval=replayClock();let prev=[],ticks=0,taken=false
     const id=k=>['up','down','left','right'].includes(k)?1:2
     let phase=false
     for(const s of plan.segments){
       for(const k of prev)if(!s.buttons.includes(k))await lift(id(k))
       for(const k of s.buttons)if(!prev.includes(k))await press(k,id(k))
       await run(interval(s.ticks));prev=s.buttons;ticks+=s.ticks
       if(!early&&!phase&&j===2&&ticks>plan.ticks*.6){
         phase=true;await shot('844-last-stand')
       }
       if(!taken&&ticks>=65){taken=true;await shot(w+'-fight-'+j)}
     }
     for(const k of prev)await lift(id(k))
     await run(1568)
     if(!early&&j===2){
       const saved=await profile()
       assert.equal(await page.locator('#cinema').getAttribute('data-kind'),'ending')
       await run(1008);await shot('844-ending')
       await tap('film-skip')
       assert.deepEqual(await profile(),saved)
     }else assert.equal(await page.locator('#cinema').count(),0)
     await shot(w+'-result-'+j)
     const p=await profile()
     assert.equal(parseInt(await page.locator('.player em').textContent()),plan.hp)
     assert.equal(await page.locator('.result strong').textContent({timeout:1200}),'VICTORY')
     assert.equal(p.cleared,j===2?rival+1:rival)
     assert.equal(p.checkpoint,(j+1)%3)
     assert.equal(p.coins,initial.coins+(j===2?rivals[rival].reward:0))
     if(early)assert.equal(await page.evaluate(k=>localStorage.getItem(k),PREVIOUS_SAVE_KEY),raw)
     console.log('PASS chapter',rival+1,'round',j+1,'HP',plan.hp)
     if(j===0){
       await page.reload();await run(128)
       assert.deepEqual(await profile(),p)
       await tap('campaign');await run(96);await shot(w+'-resume')
       assert.match(await page.locator('[data-go=start]').textContent(),/이어 하기/)
     }
   }
   if(early){
     await tap('next');assert.match(await page.locator('.intro h2').textContent(),/등화/)
     await tap('home');await tap('arts');await tap('art-wheel');await tap('buy-art');await tap('slot-0')
     await shot('568-equipped');await page.reload();await run(128)
     assert.equal((await profile()).arts[0],'wheel')
     assert.equal((await profile()).cleared,13)
     await tap('roster')
     for(const hero of ['crane','lock','staff','blade']){
       await tap('see-'+hero);await run(96);await shot(w+'-roster-'+hero);await audit(page,'roster')
       await tap('select-hero');assert.equal((await profile()).hero,hero)
     }
   }else{
     assert.ok(await page.locator('.story-ending').isVisible())
     assert.match(await page.locator('.result small').textContent(),/ALL CLEAR/)
     const final=await profile()
     await page.reload();await run(128)
     assert.deepEqual(await profile(),final)
     await tap('campaign');await tap('mastery');await shot('844-complete')
     assert.equal(await page.locator('.medal-grid section').count(),68)
   }
   await end()
   console.log('PASS',w,h)
 }
}finally{await browser.close()}
