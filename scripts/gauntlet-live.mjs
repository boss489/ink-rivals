import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gauntletReplay} from './gauntlet-record.mjs'
import {rivals} from '../src/story.ts'
import {replayClock} from './chapters.mjs'
import {launch,phone,save,key} from './phone.mjs'
const browser=await launch()
const marathon=!!process.env.STORY_SAVE
const mode=marathon?'marathon':'trial',cleared=marathon?4:0
const plan=gauntletReplay(mode,cleared)
try{
 const {page,open,tap,press,lift,calibrate,profile,shot,end}=await phone(browser,568,320,1)
 if(marathon){
  const actual=JSON.parse(readFileSync(process.env.STORY_SAVE,'utf8')).records[3].p
  assert.equal(actual.cleared,4)
  await page.addInitScript(({k,p})=>{if(!localStorage.getItem(k))localStorage.setItem(k,JSON.stringify(p))},{k:actual.version===1?'ink-rivals:profile:v1':key,p:actual})
 }
 const time=new Date('2026-12-31T12:00:00Z')
 await page.clock.install({time});await page.clock.pauseAt(new Date(+time+1000))
 await open();const run=ms=>page.clock.runFor(ms);await run(128)
 await tap('settings');await tap('sound');await tap('close')
 const before=await profile()
 await tap('gauntlet')
 assert.equal(await page.locator('.gauntlet-options section').count(),2)
 if(!marathon)assert.equal(await page.locator('.gauntlet-options section').last().locator('button').isDisabled(),true)
 await shot(mode+'-menu')
 await page.evaluate(seed=>{Math.random=()=>seed/0xffffffff},plan.seed)
 await tap('gauntlet-'+mode)
 const records=[]
 for(const [i,p] of plan.plans.entries()){
  if(i)await tap('gauntlet-next')
  await calibrate();await run(1120)
  assert.equal(await page.locator('#ui').getAttribute('data-state'),'live')
  assert.equal(await page.locator('.enemy b').textContent(),rivals[p.rival].name)
  assert.equal(await page.locator('.player em').textContent(),(p.start.hp??100)+' / 100')
  assert.equal(Number(await page.locator('.player .power').getAttribute('aria-valuenow')),p.start.meter)
  const interval=replayClock();let prev=[]
  const id=k=>['left','right','up','down'].includes(k)?1:2
  for(const s of p.segments){
   for(const k of prev)if(!s.buttons.includes(k))await lift(id(k))
   for(const k of s.buttons)if(!prev.includes(k))await press(k,id(k))
   await run(interval(s.ticks));prev=s.buttons
  }
  for(const k of prev)await lift(id(k))
  await run(48);await shot(mode+'-finish-'+(i+1));await run(1488)
  assert.equal(await page.locator('.player em').textContent(),p.hp+' / 100')
  assert.equal(await page.locator('.gauntlet-verdict strong').textContent(),i===plan.plans.length-1?'ALL CLEAR':'VICTORY')
  const after=await profile();assert.equal(after.gauntlet[mode].ink,i+1)
  assert.equal(after.cleared,before.cleared);assert.equal(after.wins,before.wins)
  assert.deepEqual(after.mastery,before.mastery);assert.deepEqual(after.heroWins,before.heroWins);assert.deepEqual(after.receipts,before.receipts)
  await shot(mode+'-clear-'+(i+1));records.push({rival:p.rival,start:p.start,remaining:p.hp,next:p.carry,p:after})
  console.log('PASS',mode,i+1,p.hp,p.carry.hp,p.carry.meter)
 }
 await tap('gauntlet-exit');await page.reload()
 const done=await profile()
 assert.equal(done.gauntlet[mode].ink,plan.plans.length)
 assert.equal(done.coins-before.coins,(mode==='trial'?15:20)*plan.plans.length)
 save(mode+'-replay',{records,done});await end();console.log('PASS',mode,'end-to-end, carryover, records and distinct campaign')
}finally{await browser.close()}
