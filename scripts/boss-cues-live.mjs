// Replay through production touch controls. Only seed a disposable chapter
// save and random seed. Health, timing, transitions and loot belong to the game.
import assert from 'node:assert/strict'
import {launch,phone,key,save} from './phone.mjs'
import {audit} from './audit.mjs'
import {replayClock} from './chapters.mjs'
import {storyRuns} from './story-record.mjs'
import {fresh,settle} from '../src/progress.ts'
import {rivals} from '../src/story.ts'

const browser=await launch()
async function verify(w,h,id){
  const moon=id===3,stick=w===568,sign=moon?'eclipse':'wings',prefix=w+'-'+sign+'-'
  const {page,open,tap,press,pressAt,lift,calibrate,shot,profile,end}=await phone(browser,w,h,1)
  const time=new Date('2027-01-02T05:00:00+09:00'),run=ms=>page.clock.runFor(ms)
  await page.clock.install({time});await page.clock.pauseAt(new Date(+time+1000))
  const p=fresh()
  for(let i=0;i<id;i++)settle(p,i,true,false)
  p.presented=id-1;p.music=false;p.reduced=stick;p.controls=stick?'joystick':'dpad'
  await page.addInitScript(([k,v])=>{if(!localStorage.getItem(k))localStorage.setItem(k,v)},[key,JSON.stringify(p)])
  // Observe the two signature filter sweeps without altering their scheduling.
  await page.addInitScript(()=>{
    window.sweeps=[]
    const starts=new WeakMap(),param=AudioParam.prototype
    const set=param.setValueAtTime,ramp=param.exponentialRampToValueAtTime
    param.setValueAtTime=function(value,t){starts.set(this,value);return set.call(this,value,t)}
    param.exponentialRampToValueAtTime=function(value,t){
      if(starts.get(this)===1350&&value===145)window.sweeps.push('eclipse')
      if(starts.get(this)===760&&value===6300)window.sweeps.push('wings')
      return ramp.call(this,value,t)
    }
  })
  await open();await run(128)
  await tap('campaign')
  assert.equal(await page.locator('#cinema').getAttribute('data-kind'),'boss')
  await run(896);await shot(prefix+'film');await tap('film-skip');await run(96)
  const initial=await profile()
  assert.equal(initial.cleared,id)
  const cue=page.locator('#route'),hp=()=>page.locator('.player em').textContent()
  const capture=async(name,pattern)=>{
    await shot(prefix+name)
    await audit(page,name)
    if(!pattern)return
    assert.equal(await cue.getAttribute('data-sign'),sign)
    assert.match(await cue.textContent(),pattern)
    assert.ok(await cue.evaluate(n=>{
      const r=n.getBoundingClientRect(),timer=document.querySelector('.fight-center').getBoundingClientRect()
      return r.x>timer.right&&r.right<=innerWidth&&r.top>=document.querySelector('.enemy .meters').getBoundingClientRect().bottom
    }),name+' overlaps HUD')
  }
  const begin=async action=>{
    await page.evaluate(()=>{Math.random=()=>1/0xffffffff})
    await tap(action);await calibrate();await run(544)
    assert.equal(await page.locator('.enemy.enraged').count(),0)
    await capture(action,moon?/파쇄격 직전/:/서서 가드/)
    await run(576)
    assert.equal(await page.locator('#ui').getAttribute('data-state'),'live')
    return replayClock()
  }
  const interval=await begin('start')
  await run(interval(40));await capture('warning',moon?/파쇄격/:/도약/)
  if(moon){await run(interval(35));await capture('timing',/지금 가드/)}
  await press('guard',2)
  if(!moon){await run(interval(14));await capture('air',/공중킥/)}
  await run(interval(8));await lift(2)
  assert.equal(await hp(),'100 / 100')
  assert.equal(await page.locator('.player .power').getAttribute('aria-valuenow'),moon?'46':'31')
  await capture('defended')
  assert.equal(await cue.getAttribute('data-sign'),null)
  await run(10560)
  assert.equal(await page.locator('.result strong').textContent({timeout:1200}),'DEFEAT')
  await shot(prefix+'loss');assert.deepEqual(await profile(),initial)

  const next=await begin('retry'),plan=storyRuns[id]
  const pad=k=>['left','right','up','down'].includes(k)?1:2
  const box=stick?await page.locator('.joystick').boundingBox():null
  const down=async k=>{
    if(!box||pad(k)!==1)return press(k,pad(k))
    const [x,y]={left:[.15,.5],right:[.85,.5],up:[.5,.15],down:[.5,.85]}[k]
    await pressAt({x:box.x+x*box.width,y:box.y+y*box.height},1)
  }
  let prev=[],frames=0
  const marks=moon?[425,456,465]:[513,539,553]
  for(const s of plan.segments){
    for(const k of prev)if(!s.buttons.includes(k))await lift(pad(k))
    for(const k of s.buttons)if(!prev.includes(k))await down(k)
    const until=frames+s.ticks
    while(marks.length&&marks[0]<=until){
      const at=marks.shift()
      await run(next(at-frames));frames=at
      assert.equal(await page.locator('.enemy.enraged').count(),marks.length===2?0:1)
      if(marks.length===2)await capture('below-half')
      else if(marks.length===1)await capture('shift',moon?/월식/:/낙성/)
      else await capture('second',moon?/파쇄격/:/급강하/)
    }
    if(frames<until)await run(next(until-frames))
    frames=until;prev=s.buttons
  }
  for(const k of prev)await lift(pad(k))
  assert.equal(marks.length,0)
  await run(96);await shot(prefix+'ko')
  assert.equal(await cue.getAttribute('data-sign'),null)
  await run(1472)
  assert.equal(await page.locator('#cinema').getAttribute('data-kind'),'ending')
  await tap('film-skip');await shot(prefix+'win')
  assert.equal(await page.locator('.result strong').textContent(),'VICTORY')
  assert.equal(await hp(),plan.hp+' / 100')
  const done=await profile()
  assert.deepEqual([done.cleared,done.coins,done.crystals,done.receipts.length],
    [id+1,initial.coins+rivals[id].reward,initial.crystals+rivals[id].gems,0])
  const touches=await page.evaluate(()=>window.events.filter(e=>e.trusted&&e.type==='touchstart').length)
  assert.ok(touches>20)
  const sweeps=await page.evaluate(()=>window.sweeps)
  assert.deepEqual(sweeps,[sign,sign,sign],'entry, retry and exactly one phase change')
  await page.reload();await run(128);assert.deepEqual(await profile(),done)
  await shot(prefix+'reload')
  save(prefix+'report',{chrome:browser.version(),w,h,id,touches,sweeps,hp:plan.hp,initial,done})
  await end()
  console.log('PASS',w,sign,p.controls,'reduced',p.reduced,touches,'touches, defense, loss, retry, shift, victory, reload',plan.hp)
}
try{
  for(const [w,h] of [[568,320],[844,390]]){
    if(process.env.INK_WIDTH&&Number(process.env.INK_WIDTH)!==w)continue
    for(const id of [3,7])await verify(w,h,id)
  }
}finally{await browser.close()}
