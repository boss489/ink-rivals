import assert from 'node:assert/strict'
import {launch,phone,save} from './phone.mjs'
import {audit} from './audit.mjs'
import {runs,replayClock} from './chapters.mjs'
const browser=await launch()
const report=[]
try{
  for(const [w,h] of [[568,320],[844,390]]){
    const {page,open,tap,press,lift,calibrate,profile,shot,end}=await phone(browser,w,h,1)
    const now=new Date('2026-12-31T10:00:00Z')
    await page.clock.install({time:now});await page.clock.pauseAt(new Date(+now+1000))
    const run=ms=>page.clock.runFor(ms)
    await open();await run(100)
    const checks=[await audit(page,'first-home')]
    await shot(w+'-recommended')
    await tap('recommended');await run(1120)
    assert.equal(await page.locator('#route').textContent(),'첫 주먹  0 / 1')
    assert.equal(await page.locator('#round-time').count(),0)
    await calibrate();await press('light');await run(34);await lift()
    await run(1100)
    assert.equal(await page.locator('.result strong').textContent(),'SUCCESS')
    assert.equal((await profile()).coins,30)
    assert.deepEqual((await profile()).completed,['jab'])
    await shot(w+'-first-lesson')
    await tap('home');await run(64)
    assert.match(await page.locator('.recommendation').textContent(),/한 박자 더/)
    await tap('campaign');await tap('film-skip');await run(64)
    checks.push(await audit(page,'campaign'))
    await tap('mastery');await run(64)
    checks.push(await audit(page,'empty mastery'))
    await shot(w+'-empty-mastery')
    await tap('mastery-3');await run(64)
    assert.match(await page.locator('#toast').textContent(),/이전 챕터/)
    await tap('close');await run(80)

    // Exact campaign replay from clean player state, not injecting save or
    // combat results. Seed only fixes rival choices for reproducibility.
    await page.evaluate(seed=>{Math.random=()=>seed/0xffffffff},runs[0].seed)
    await tap('start');await calibrate();await run(1120)
    assert.equal(await page.locator('#round-time').textContent(),'99')
    await run(1250)
    assert.equal(await page.locator('#round-time').textContent(),'98')
    await tap('pause');await run(2500)
    assert.equal(await page.locator('#round-time').textContent(),'98')
    await tap('retry');await calibrate();await run(1120)
    const interval=replayClock()
    let prev=[]
    for(const s of runs[0].segments){
      const id=k=>k==='right'?1:2
      for(const k of prev)if(!s.buttons.includes(k))await lift(id(k))
      for(const k of s.buttons)if(!prev.includes(k))await press(k,id(k))
      await run(interval(s.ticks))
      prev=s.buttons
    }
    for(const k of prev)await lift(k==='right'?1:2)
    await run(1536)
    assert.equal(await page.locator('.result strong').textContent(),'VICTORY')
    const won=await profile()
    assert.equal(won.wins,1);assert.equal(won.cleared,1);assert.equal(won.coins,120)
    assert.ok(won.mastery[0].ticks!==null&&won.mastery[0].ticks<1201)
    assert.equal(won.mastery[0].claimed,0)
    await shot(w+'-victory')
    await tap('home');await run(64)
    assert.match(await page.locator('.recommendation').textContent(),/도전 기록/)
    await tap('mastery');await run(64)
    checks.push(await audit(page,'earned mastery'))
    await shot(w+'-earned-mastery')
    const amount=Number((await page.locator('[data-go=claim-mastery]').textContent()).match(/\+(\d+)/)[1])
    await tap('claim-mastery');await run(100)
    // Navigator lock callback can be async outside the installed clock.
    await page.waitForFunction(n=>JSON.parse(localStorage.getItem('ink-rivals:profile:v3')).coins===n,won.coins+amount)
    assert.equal((await profile()).coins,120+amount)
    await tap('claim-mastery');await run(100)
    await page.reload();await page.evaluate(()=>document.fonts.ready)
    assert.equal((await profile()).coins,120+amount)
    await tap('campaign');await tap('mastery');await run(64)
    assert.match(await page.locator('[data-go=claim-mastery]').textContent(),/없음/)
    await tap('claim-mastery');await run(80)
    assert.equal((await profile()).coins,120+amount)
    assert.equal((await profile()).receipts.length,0)
    const touches=await page.evaluate(()=>window.events.filter(e=>e.trusted&&e.source==='touch').length)
    assert.ok(touches>=5)
    report.push({size:[w,h],checks,match:won.mastery[0],coinsBeforeClaim:120,bonus:amount,coinsAfterClaim:120+amount,touchesAfterReload:touches})
    await end();console.log('PASS launch UX, first lesson, time pause, actual campaign victory, one-time claim',w,h,amount)
  }
  save('release-live',report)
}finally{await browser.close()}
