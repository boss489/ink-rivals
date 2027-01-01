// Exact production bundles at one isolated browser origin, switched on
// reload. No existing user browser profile / localStorage is touched.
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {runs,replayClock} from './chapters.mjs'
import {storyRuns} from './story-record.mjs'
import {launch,phone,base,key,save} from './phone.mjs'
import {rivals} from '../src/story.ts'
const legacyKey='ink-rivals:profile:v1'
const browser=await launch()
try{
 const {page,open,tap,press,lift,calibrate,profile,shot,end}=await phone(browser,568,320,1)
 let dist=resolve('../ink-compat-v1/dist')
 await page.route('**/*',route=>{
  const url=route.request().url()
  if(!url.startsWith(base))return route.abort()
  return route.fulfill({path:resolve(dist,url.slice(base.length).split('?')[0]||'index.html')})
 })
 const time=new Date('2026-12-31T12:00:00Z')
 await page.clock.install({time});await page.clock.pauseAt(new Date(+time+1000))
 await open();const run=ms=>page.clock.runFor(ms);await run(128)
 const readRaw=k=>page.evaluate(k=>localStorage.getItem(k),k)
 const readOld=async()=>JSON.parse(await readRaw(legacyKey))
 const newStore=async()=>JSON.parse(await readRaw(key))
 const oldRecords=[]
 const mask=m=>(m.ticks!==null&&m.ticks<=1200?1:0)|(m.hp>=60?2:0)|(m.combo>=4?4:0)
 const count=n=>Number(!!(n&1))+Number(!!(n&2))+Number(!!(n&4))
 const bonus=p=>p.mastery.reduce((n,m)=>n+25*count(mask(m)&~m.claimed),0)
 const fight=async plan=>{
  await run(112);await page.evaluate(seed=>{Math.random=()=>seed/0xffffffff},plan.seed)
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
  await run(48);await run(1488)
  assert.equal(await page.locator('.result strong').textContent(),'VICTORY')
  assert.equal(await page.locator('.player em').textContent(),plan.hp+' / 100')
 }
 await tap('settings');await tap('sound');await tap('close');await tap('campaign')
 for(const plan of runs){
  if(plan.rival>1)await tap('next')
  await fight(plan)
  const p=await readOld()
  assert.equal(p.version,1);assert.equal(p.cleared,plan.rival+1);assert.equal(p.mastery.length,4)
  oldRecords.push(p);console.log('PASS actual pre-update v1 clear',p.cleared,p.coins,bonus(p))
  if(plan.rival===0){
   const pending=bonus(p);assert.ok(pending>0)
   await tap('home');await tap('mastery');await tap('claim-mastery');await run(128)
   assert.equal((await readOld()).coins,p.coins+pending);assert.equal(bonus(await readOld()),0)
   await tap('close');await tap('campaign')
  }
 }
 await tap('home')
 await tap('arts');await tap('art-wheel');await tap('buy-art');await tap('slot-0');await tap('home')
 await tap('shop');await tap('buy-0');await tap('success');await run(128);await tap('home')
 await tap('settings')
 for(const [name,want] of [['musicLevel',35],['soundLevel',75]]){
  const box=await page.locator('[data-volume="'+name+'"]').boundingBox()
  await page.touchscreen.tap(box.x+7+(box.width-14)*want*.01,box.y+box.height/2);await run(128)
 }
 await shot('v1-nondefault-audio');await tap('close')
 const oldRaw=await readRaw(legacyKey),old=JSON.parse(oldRaw)
 assert.equal(old.cleared,4);assert.equal(old.mastery.length,4)
 assert.ok(old.mastery.some(m=>m.claimed!==0));assert.ok(bonus(old)>0)
 assert.ok(old.ownedArts.includes('wheel'));assert.equal(old.arts[0],'wheel')
 assert.equal(old.receipts.length,1);assert.notEqual(old.musicLevel,60);assert.notEqual(old.soundLevel,100)
 assert.equal(await readRaw(key),null)
 await shot('v1-old-home')
 // Upgrade on same origin. The new key is created once from exact legacy.
 dist=resolve('dist');await page.reload();await run(128);await page.locator('#ui.home').waitFor()
 const imported=await newStore()
 assert.equal(imported.version,3);assert.equal(imported.cleared,4)
 assert.deepEqual(imported.mastery.slice(0,4),old.mastery)
 assert.equal(imported.mastery.length,68)
 assert.ok(old.ownedHeroes.every(h=>imported.ownedHeroes.includes(h)))
 for(const k of ['coins','crystals','wins','hero','ownedArts','arts','gear','skill','skin','ownedGear','ownedSkins','completed','receipts','sound','music','soundLevel','musicLevel','controls','training','reduced'])assert.deepEqual(imported[k],old[k],k)
 assert.equal(await readRaw(legacyKey),oldRaw)
 await tap('mastery');const pending=bonus(old)
 await tap('claim-mastery');await run(128)
 assert.equal((await newStore()).coins,old.coins+pending)
 assert.equal(bonus(await newStore()),0)
 assert.ok(await page.locator('[data-go=claim-mastery]').isDisabled())
 await tap('close');await tap('shop');assert.match(await page.locator('[data-go=buy-0]').textContent(),/지급 완료/)
 await tap('buy-0');await run(80);assert.equal((await newStore()).receipts.length,1)
 assert.equal((await newStore()).coins,old.coins+pending)
 await tap('home');await tap('campaign');assert.match(await page.locator('.story-chapter .intro h2').textContent(),/유리/)
 assert.equal(await page.locator('[data-go=start]').isDisabled(),false)
 await shot('v3-next-chapter-5')
 await fight(storyRuns[4]);const chapter5=await newStore()
 assert.equal(chapter5.cleared,5);assert.equal(chapter5.coins,old.coins+pending+rivals[4].reward);assert.equal(chapter5.crystals,old.crystals+rivals[4].gems)
 assert.equal(chapter5.heroWins[4],1);assert.equal(chapter5.arts[0],'wheel')
 await tap('next');await fight(storyRuns[5]);const expanded=await newStore()
 assert.equal(expanded.cleared,6);assert.equal(expanded.coins,chapter5.coins+rivals[5].reward)
 await tap('home');await page.reload();await run(128);assert.deepEqual(await newStore(),expanded)
 assert.equal(await readRaw(legacyKey),oldRaw)
 await tap('campaign');assert.match(await page.locator('.story-chapter .intro h2').textContent(),/무쇠/);await shot('v3-chapter-7-after-reload')
 const v3Raw=await readRaw(key)
 // Roll back: old app must read its own genuine four-chapter snapshot.
 dist=resolve('../ink-compat-v1/dist');await page.reload();await run(128)
 assert.equal(await readRaw(legacyKey),oldRaw)
 await tap('settings');assert.equal(Number(await page.locator('[data-volume=musicLevel]').inputValue()),old.musicLevel)
 assert.equal(Number(await page.locator('[data-volume=soundLevel]').inputValue()),old.soundLevel)
 await shot('rollback-v1-audio')
 // A real setting update in rolled-back build demonstrates its writable
 // compatible old profile rather than the fresh temporary fallback.
 await tap('reduced');await run(128);await tap('close')
 const rollback=await readOld();assert.equal(rollback.cleared,4);assert.equal(rollback.reduced,!old.reduced)
 assert.equal(rollback.coins,old.coins);assert.deepEqual(rollback.mastery,old.mastery)
 assert.equal(await readRaw(key),v3Raw)
 await tap('campaign');assert.equal(await page.locator('.stops button').count(),4);await shot('rollback-v1-four-chapters')
 // Upgrade again: old-session edits don't merge or duplicate any reward.
 dist=resolve('dist');await page.reload();await run(128)
 assert.equal(await readRaw(key),v3Raw);assert.deepEqual(await newStore(),expanded)
 await tap('campaign');assert.match(await page.locator('.story-chapter .intro h2').textContent(),/무쇠/)
 await shot('reupgrade-v3-chapter-7')
 assert.equal((await readOld()).reduced,!old.reduced)
 save('save-rollback-live',{oldRecords,old,imported,chapter5,expanded,rollback,reupgraded:await newStore()})
 await end();console.log('PASS genuine v1 upgrade, chapter 5/6, no duplicate claims, reload, rollback and re-upgrade')
}finally{await browser.close()}
