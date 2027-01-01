import assert from 'node:assert/strict'
import {rivals,storyLength} from '../src/story.ts'
import {storyRuns} from './story-record.mjs'
import {replayClock} from './chapters.mjs'
import {launch,phone,save} from './phone.mjs'
const browser=await launch()
try{
 const {page,open,tap,press,lift,calibrate,profile,shot,end}=await phone(browser,568,320,1)
 const time=new Date('2026-12-31T12:00:00Z')
 await page.clock.install({time});await page.clock.pauseAt(new Date(+time+1000))
 await open();const run=ms=>page.clock.runFor(ms);await run(128)
 await tap('settings');await tap('sound');await tap('close');await tap('campaign');await tap('film-skip')
 // Locked chapter browsing must not start an encounter or advance rewards.
 await tap('contents');await tap('act-2');assert.equal(await page.locator('.story-chapter .primary').isDisabled(),true)
 await shot('locked-act-3')
 await tap('contents');await tap('act-0');assert.equal(await page.locator('.story-chapter .primary').isDisabled(),false)
 const records=[]
 for(const plan of storyRuns){
   if(plan.rival)await tap('next')
   if(plan.rival&&(plan.rival%4===0||plan.rival%4===3))await tap('film-skip')
   await run(112)
   assert.match(await page.locator('.story-chapter .intro h2').textContent(),new RegExp(rivals[plan.rival].name))
   await shot('chapter-'+(plan.rival+1))
   await page.evaluate(seed=>{Math.random=()=>seed/0xffffffff},plan.seed)
   await tap('start');await calibrate();await run(1120)
   assert.equal(await page.locator('#ui').getAttribute('data-state'),'live')
   const interval=replayClock();let prev=[]
   const id=k=>['left','right','up','down'].includes(k)?1:2
   for(const s of plan.segments){
     for(const k of prev)if(!s.buttons.includes(k))await lift(id(k))
     for(const k of s.buttons)if(!prev.includes(k))await press(k,id(k))
     await run(interval(s.ticks));prev=s.buttons
   }
   for(const k of prev)await lift(id(k))
   await run(48);await shot('finish-'+(plan.rival+1));await run(1488)
   if(rivals[plan.rival].finale)await tap('film-skip')
   const hp=await page.locator('.player em').textContent()
   const p=await profile()
   assert.equal(hp,plan.hp+' / 100')
   assert.equal(await page.locator('.result strong').textContent(),'VICTORY')
   assert.equal(p.cleared,plan.rival+1);assert.equal(p.heroWins[plan.rival],1)
   if(rivals[plan.rival].finale)assert.ok(await page.locator('.story-ending').isVisible())
   await shot('clear-'+(plan.rival+1));records.push({rival:plan.rival+1,hp,p})
   console.log('PASS 568×320 trusted touch story chapter',plan.rival+1,hp)
 }
 const done=await profile();assert.equal(done.cleared,12);assert.equal(done.receipts.length,0)
 assert.equal(done.coins,rivals.slice(0,12).reduce((s,r)=>s+r.reward,0));assert.equal(done.crystals,rivals.slice(0,12).reduce((s,r)=>s+r.gems,0))
 await tap('home');await tap('campaign');await tap('film-skip');await tap('mastery')
 assert.equal(await page.locator('.medal-grid section').count(),storyLength)
 assert.match(await page.locator('.hero-win-caption').textContent(),/12\/612/)
 await shot('mastery');await page.reload()
 assert.deepEqual(await profile(),{...done,presented:12})
 save('story-replay',{records,done})
 await end();console.log('PASS all 12 chapters via touch UI, no purchases, reload persists original arc')
}finally{await browser.close()}
