// Replay a deterministic input recording through real touch targets, with a
// controlled browser clock. No saved chapter fixture or game-state injection.
import assert from 'node:assert/strict'
import {Match,MOVES} from '../src/combat.ts'
import {launch,phone,save,pads} from './phone.mjs'

function record(rival,seed,cadence,delay){
  const m=new Match({rival,seed,gear:'none'})
  const p=m.player,e=m.enemy
  const segments=[]
  let prev=new Set(),guards=0,hits=0
  for(let frame=0;!Number.isInteger(m.winner)&&frame<3000;frame++){
    const keys=new Set()
    const gap=e.x-p.x
    if(e.mode==='attack'&&e.frame>=delay&&e.frame<MOVES[e.move].startup)keys.add('guard')
    else{
      if(gap>110) keys.add('right')
      if(frame%cadence===0)keys.add(p.meter>=100?'special':gap>108?'heavy':'light')
    }
    const events=m.step({held:keys,pressed:new Set([...keys].filter(k=>!prev.has(k)))})
    if(events.some(e=>e.target===0&&['guard','parry'].includes(e.kind)))guards++
    if(events.some(e=>e.target===1&&e.kind==='hit'))hits++
    if(!segments.length||[...prev].join()!==[...keys].join())segments.push({buttons:[...keys],ticks:0})
    segments.at(-1).ticks++
    prev=keys
  }
  return {rival,seed,cadence,delay,segments,hp:p.hp,guards,hits,won:m.winner===0}
}
const runs=[0,1,2,3].map(i=>{
  for(const cadence of [14,12,16,10,18,20]){
    for(const delay of [9,7,11,5,13]){
      const plan=record(i,1,cadence,delay)
      if(plan.won)return plan
    }
  }
  throw Error('no winning recording')
})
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
  await tap('campaign')
  for(const plan of runs){
    if(plan.rival) await tap('next')
    await run(112)
    await page.evaluate(seed=>{Math.random=()=>seed/0xffffffff},plan.seed)
    await tap('start')
    const centers=await calibrate()
    assert.deepEqual(Object.keys(centers).sort(),[...pads].sort())
    await run(1120)
    assert.equal(await page.locator('#ui').getAttribute('data-state'),'live')
    // Playwright's controlled requestAnimationFrame interval is 16 ms.
    // The game integrates 60 ticks per second and discards the first interval.
    const dt=1000/60
    let balance=1104
    for(let j=0;j<66;j++) balance-=dt
    let prev=[]
    for(const s of plan.segments){
      const id=k=>k==='right'?1:2
      for(const k of prev)if(!s.buttons.includes(k))await lift(id(k))
      for(const k of s.buttons)if(!prev.includes(k))await press(k,id(k))
      let ms=0
      for(let j=0;j<s.ticks;j++){
        while(balance<dt){ms+=16;balance+=16}
        balance-=dt
      }
      await run(ms)
      prev=s.buttons
    }
    for(const k of prev) await lift(k==='right'?1:2)
    await run(48)
    await shot('finish-'+(plan.rival+1))
    await run(1488)
    const hp=await page.locator('.player em').textContent()
    console.log('chapter',plan.rival+1,'expected',plan.hp,'got',hp,await page.locator('.enemy em').textContent())
    await shot('clear-'+(plan.rival+1))
    assert.equal(hp,plan.hp+' / 100')
    assert.equal(await page.locator('.result strong').textContent({timeout:1000}),'VICTORY')
    assert.equal((await profile()).cleared,plan.rival+1)
  }
  const done=await profile()
  assert.deepEqual([done.coins,done.crystals,done.wins,done.receipts.length],[510,50,4,0])
  await tap('gear')
  await tap('skills')
  await tap('equip-finisher')
  await run(2450)
  await shot('skill')
  await tap('skins')
  await tap('equip-frost')
  await page.reload()
  assert.equal((await profile()).skin,'frost')
  assert.equal((await profile()).skill,'finisher')
  assert.equal((await profile()).coins,370)
  assert.equal((await profile()).crystals,0)
  save('campaign-replay',{runs,done})
  await end()
  console.log('PASS 4 chapters from new profile, zero purchases, earned skin')
} finally {await browser.close()}
