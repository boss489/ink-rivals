import assert from 'node:assert/strict'
import {launch,phone,wait,save,base,pads} from './phone.mjs'
const browser=await launch()
try {
  const {page,open,tap,calibrate,profile,press,lift,shot,end}=await phone(browser)
  await open()
  await wait(400)
  await shot('home')
  await tap('campaign');await tap('film-skip')
  await shot('campaign')
  await tap('start')
  const centers=await calibrate()
  assert.deepEqual(Object.keys(centers).sort(),[...pads].sort())
  await page.locator('[data-state=live]').waitFor()
  const start=Date.now()
  await press('right')
  await wait(400)
  let captured=false
  const hp=()=>page.locator('.names em').allTextContents()
  const history=[]
  for(let i=0;i<120;i++){
    const state=await page.evaluate(()=>({
      state:document.querySelector('#ui').dataset.state,
      ready:document.querySelector('.special').classList.contains('ready'),
      health:[...document.querySelectorAll('.names em')].map(b=>b.textContent)
    }))
    if(state.state==='ko') break
    if(history.at(-1)?.health.join()!==state.health.join()){
      const row={time:Date.now()-start,health:state.health}
      history.push(row)
      console.log(row)
    }
    const strike=state.ready?'special':i%5===3?'heavy':'light'
    await press(strike,2)
    if(i===0) await shot('two-thumbs')
    await wait(56)
    await lift(2)
    if(!captured && (await hp())[1]!=='86 / 86'){
      await shot('first-hit-live')
      captured=true
    }
    await wait(132)
  }
  await lift()
  await page.locator('.result strong').first().waitFor({timeout:6000})
  const outcome=await page.locator('.result strong').textContent()
  console.log(outcome,await hp(),await profile())
  const events=await page.evaluate(()=>window.events)
  assert(events.every(e=>e.trusted))
  assert(events.some(e=>e.touches===2))
  assert(events.some(e=>e.action==='light'&&e.source==='touch'))
  save('touch-events',{base,chrome:browser.version(),size:[844,390],dpr:3,centers,outcome,elapsedMs:Date.now()-start,history,events})
  await shot(outcome==='VICTORY'?'victory':'defeat')
  assert.equal(outcome,'VICTORY')
  assert.equal((await profile()).coins,90)
  await tap('gear')
  await tap('equip-wraps')
  assert.equal((await profile()).coins,10)
  assert.equal((await profile()).gear,'wraps')
  await page.reload()
  await page.evaluate(()=>document.fonts.ready)
  assert.equal((await profile()).gear,'wraps')
  await tap('gear')
  assert.match(await page.locator('.equipped').textContent(),/강철 붕대/)
  await shot('equipment')
  await tap('home')
  await tap('campaign')
  assert.match(await page.locator('.intro').textContent(),/제비/)
  await tap('chapter-0')
  await tap('start')
  await page.locator('.result strong').first().waitFor({timeout:32000})
  assert.equal(await page.locator('.result strong').textContent(),'DEFEAT')
  await shot('defeat')
  assert.equal((await profile()).coins,10)
  await tap('retry')
  await page.locator('[data-state=live]').waitFor()
  assert.deepEqual(await hp(),['100 / 100','86 / 86'])
  await tap('pause')
  await tap('home')
  await end()
  console.log('PASS live victory, equipment, reload, defeat, retry')
} finally {await browser.close()}
