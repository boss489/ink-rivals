// Replay a deterministic input recording through real touch targets, with a
// controlled browser clock. No saved chapter fixture or game-state injection.
import assert from 'node:assert/strict'
import {runs,replayClock} from './chapters.mjs'
import {launch,phone,save,pads} from './phone.mjs'

const browser=await launch()
try{
  const {page,open,tap,press,lift,calibrate,profile,shot,end}=await phone(browser)
  const time=new Date('2026-11-01T08:00:00Z')
  await page.clock.install({time})
  await page.clock.pauseAt(new Date(time.getTime()+1000))
  await open()
  const run=ms=>page.clock.runFor(ms)
  await run(128)
  await tap('settings')
  await tap('sound')
  await tap('close')
  await tap('campaign');await tap('film-skip')
  for(const plan of runs){
    if(plan.rival) await tap('next')
    if(plan.rival===3){
      assert.equal(await page.locator('#cinema').getAttribute('data-kind'),'boss')
      await tap('film-skip')
    }
    await run(112)
    await page.evaluate(seed=>{Math.random=()=>seed/0xffffffff},plan.seed)
    await tap('start')
    const centers=await calibrate()
    assert.deepEqual(Object.keys(centers).sort(),[...pads].sort())
    await run(1120)
    assert.equal(await page.locator('#ui').getAttribute('data-state'),'live')
    const interval=replayClock()
    let prev=[]
    for(const s of plan.segments){
      const id=k=>k==='right'?1:2
      for(const k of prev)if(!s.buttons.includes(k))await lift(id(k))
      for(const k of s.buttons)if(!prev.includes(k))await press(k,id(k))
      await run(interval(s.ticks))
      prev=s.buttons
    }
    for(const k of prev) await lift(k==='right'?1:2)
    await run(48)
    await shot('finish-'+(plan.rival+1))
    await run(1488)
    const hp=await page.locator('.player em').textContent()
    console.log('chapter',plan.rival+1,'expected',plan.hp,'got',hp,await page.locator('.enemy em').textContent())
    if(plan.rival===3){
      const settled=await profile()
      assert.equal(await page.locator('#cinema').getAttribute('data-kind'),'ending')
      await run(8224)
      assert.equal(await page.locator('#cinema').count(),0)
      assert.deepEqual(await profile(),settled)
    }
    await shot('clear-'+(plan.rival+1))
    assert.equal(hp,plan.hp+' / 100')
    assert.equal(await page.locator('.result strong').textContent({timeout:1000}),'VICTORY')
    assert.equal((await profile()).cleared,plan.rival+1)
  }
  const done=await profile()
  assert.deepEqual([done.coins,done.crystals,done.wins,done.receipts.length],[510,50,4,0])
  await tap('next')
  assert.equal(await page.locator('#cinema').getAttribute('data-kind'),'opening')
  await tap('film-skip')
  await tap('home')
  await tap('gear')
  await tap('skills')
  await tap('equip-finisher')
  await run(2450)
  await shot('skill')
  await tap('skins')
  await tap('filter-dye');await tap('try-frost');await tap('wear-frost')
  await page.reload()
  assert.equal((await profile()).skin,'frost')
  assert.equal((await profile()).skill,'finisher')
  assert.equal((await profile()).coins,370)
  assert.equal((await profile()).crystals,0)
  await tap('gear');await tap('skins')
  await tap('try-outfit-bamboo')
  assert.equal((await profile()).coins,370)
  await tap('wear-outfit-bamboo')
  await tap('filter-head');await tap('try-head-lotus');await tap('wear-head-lotus')
  await shot('earned-wardrobe')
  await page.reload()
  const dressed=await profile()
  assert.equal(dressed.coins,340)
  assert.deepEqual(dressed.wardrobe.looks.ink,{dye:'frost',outfit:'bamboo',head:'lotus'})
  assert.deepEqual(dressed.receipts,[])
  save('campaign-replay',{runs,done})
  await end()
  console.log('PASS 4 chapters from new profile, zero purchases, earned skin')
} finally {await browser.close()}
