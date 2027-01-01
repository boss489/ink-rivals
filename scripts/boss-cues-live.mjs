// Replay through production touch controls. Only seed a disposable chapter
// save and random seed. Health, timing, transitions and loot belong to the game.
import assert from 'node:assert/strict'
import {launch,phone,key,save} from './phone.mjs'
import {audit} from './audit.mjs'
import {replayClock} from './chapters.mjs'
import {winningRecord} from './story-record.mjs'
import {fresh,settle,SEAL_BONUS} from '../src/progress.ts'
import {isBoss,rivals,roundCount} from '../src/story.ts'

// Frames in the seed-1 recordings, including impact freezes. Check the
// actual HUD before recovery, on the switch, and during a committed attack.
const checks={
  3:{sign:'eclipse',phase:/월식/,opening:[40,/파쇄격/,46],rounds:[[425,456,465,/파쇄격/]]},
  7:{sign:'wings',phase:/낙성/,opening:[40,/도약/,31],rounds:[[513,539,553,/급강하/]]},
  11:{sign:'void',phase:/흑류/,opening:[36,/파동장.*가드/,31],rounds:[[516,570,604,/파쇄격/]]},
  19:{sign:'tide',phase:/밀물/,echo:/해일.*잡기/,opening:[75,/발목 쓸기.*↓가드/,31],
    rounds:[[760,829],[447,493,657,/잡기.*점프/],[701,743,916,/발목 쓸기/]]},
  27:{sign:'mirror',phase:/반사/,echo:/은록.*교차 베기/,opening:[56,/회전각 1타.*서서 가드/,42],
    rounds:[[303,357,379,/회전각/],[633,687,842,/회전각/],[558,589,818,/감아차기/]]},
  35:{sign:'kiln',phase:/주철/,echo:/무쇠손.*지맥파/,opening:[43,/파쇄격.*직전에/,46],
    rounds:[[552,582,681,/파쇄격/],[637,740,958,/지맥파.*↓가드/,680],[650,680,794,/파쇄격/]]},
  43:{sign:'bell',phase:/공명/,echo:/까마귀.*파동장/,opening:[42,/낙성각.*서서 가드/,31],
    rounds:[[640,696,680,/급강하/,666],[664,724,710,/급강하/,694],[818,848,938,/급강하/]]},
  51:{sign:'root',phase:/뿌리/,echo:/큰뿌리.*봉/,opening:[61,/잡기.*점프/,20],
    rounds:[[390,433,522,/당김손/],[556,606,589,/당김손/,582],[556,606,589,/당김손/,582]]},
  59:{sign:'verdict',phase:/판결/,echo:/주심.*감아차기/,opening:[42,/당김손.*가드/,31],
    rounds:[[632,675,712,/흑류 돌진.*지금 가드/],[637,683,695,/반격 자세/],[464,511,535,/반격 자세/]]},
  67:{sign:'flood',phase:/범람/,echo:/연지.*잡기/,opening:[43,/철산격.*직전에/,46],
    rounds:[[442,502,675,/교차 베기 1타/],[666,725,791,/하단 쓸기.*↓가드/],[595,669,663,/교차 베기 2타/,638]]}
}
assert.deepEqual(Object.keys(checks).map(Number),[...rivals.keys()].filter(isBoss))
for(const [id,check] of Object.entries(checks))assert.equal(check.rounds.length,roundCount(+id))
const browser=await launch()
async function verify(w,h,id){
  const {sign,phase,opening,rounds}=checks[id],stick=w===568
  let prefix=w+'-'+sign+'-'
  const {page,open,tap,press,pressAt,lift,calibrate,shot,profile,end}=await phone(browser,w,h,1)
  const time=new Date('2027-01-02T05:00:00+09:00'),run=ms=>page.clock.runFor(ms)
  await page.clock.install({time});await page.clock.pauseAt(new Date(+time+1000))
  const p=fresh()
  for(let i=0;i<id;i++)for(let j=0;j<roundCount(i);j++)settle(p,i,true,false,j)
  p.presented=id-1;p.music=false;p.reduced=stick;p.controls=stick?'joystick':'dpad'
  await page.addInitScript(([k,v])=>{if(!localStorage.getItem(k))localStorage.setItem(k,v)},[key,JSON.stringify(p)])
  // Observe signature filter sweeps without altering their scheduling.
  await page.addInitScript(()=>{
    window.sweeps=[]
    const starts=new WeakMap(),param=AudioParam.prototype
    const set=param.setValueAtTime,ramp=param.exponentialRampToValueAtTime
    param.setValueAtTime=function(value,t){starts.set(this,value);return set.call(this,value,t)}
    param.exponentialRampToValueAtTime=function(value,t){
      if(starts.get(this)===1350&&value===145)window.sweeps.push('eclipse')
      if(starts.get(this)===760&&value===6300)window.sweeps.push('wings')
      if(starts.get(this)===2350&&value===320)window.sweeps.push('void')
      if(starts.get(this)===310&&value===1850)window.sweeps.push('tide')
      if(starts.get(this)===6150&&value===2940)window.sweeps.push('mirror')
      if(starts.get(this)===480&&value===2680)window.sweeps.push('kiln')
      if(starts.get(this)===5200&&value===1680)window.sweeps.push('bell')
      if(starts.get(this)===980&&value===178)window.sweeps.push('root')
      if(starts.get(this)===1720&&value===285)window.sweeps.push('verdict')
      if(starts.get(this)===425&&value===3820)window.sweeps.push('flood')
      return ramp.call(this,value,t)
    }
  })
  await open();await run(128)
  const bundle=()=>page.locator('script[type=module]').getAttribute('src')
  const script=await bundle()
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
  const begin=async(action,round=0)=>{
    await page.evaluate(()=>{Math.random=()=>1/0xffffffff})
    await tap(action);await calibrate();await run(544)
    assert.equal(await page.locator('.enemy.enraged').count(),0)
    await capture(action,round===1?checks[id].echo:new RegExp(rivals[id].name))
    await run(576)
    assert.equal(await page.locator('#ui').getAttribute('data-state'),'live')
    return replayClock()
  }
  const interval=await begin('start')
  const pad=k=>['left','right','up','down'].includes(k)?1:2
  const box=stick?await page.locator('.joystick').boundingBox():null
  const down=async k=>{
    if(!box||pad(k)!==1)return press(k,pad(k))
    const [x,y]={left:[.15,.5],right:[.85,.5],up:[.5,.15],down:[.5,.85]}[k]
    await pressAt({x:box.x+x*box.width,y:box.y+y*box.height},1)
  }
  const [frame,warning,meter]=opening
  if(id===19){
    await run(interval(40))
    assert.equal(await cue.getAttribute('data-sign'),null,'first staff sweep falls short')
    assert.doesNotMatch(await page.locator('#notice').textContent(),/가드/)
    await capture('out-of-range');await run(interval(frame-40))
  }else await run(interval(frame))
  await capture('warning',warning)
  if(id===3||id===35||id===67){await run(interval(id===67?15:35));await capture('timing',/지금 가드/)}
  if(id===19)await down('down')
  if(id===51)await down('up')
  else await press('guard',2)
  if(id===7){await run(interval(14));await capture('air',/공중킥/)}
  if(id===27){await run(interval(19));await capture('return',/회전각 2타/)}
  await run(interval([11,19,43,51,59].includes(id)?20:8));await lift(id===51?1:2)
  if(id===19)await lift(1)
  const max=rounds.length===1?100:152
  assert.equal(await hp(),max+' / '+max)
  assert.equal(await page.locator('.player .power').getAttribute('aria-valuenow'),String(meter))
  await capture('defended')
  assert.equal(await cue.getAttribute('data-sign'),null)
  await run(rounds.length===1?11360:22656)
  assert.equal(await page.locator('.result strong').textContent({timeout:1200}),'DEFEAT')
  await shot(prefix+'loss')
  assert.deepEqual(await profile(),{...initial,losses:rounds.length===1?0:1})

  const health=[]
  for(const [round,[below,caption,attack,pattern,shift=caption]] of rounds.entries()){
    if(round)prefix=w+'-'+sign+'-r'+(round+1)+'-'
    const next=await begin(round?'start':'retry',round),plan=winningRecord(id,'ink',1,undefined,round)
    // A committed attack takes priority over the phase caption. Check the
    // actual phase badge immediately, then the caption when the hit ends.
    const marks=[[below,'below-half'],[caption,'shift',phase]]
    if(shift!==caption)marks.push([shift,'transition'])
    if(attack)marks.push([attack,'second',pattern])
    if(id===59&&round===1)marks.push([705,'triggered',/반월반격 발동/])
    if(id===67&&round===1)marks.push([740,'overhead',/어깨받기.*서서 가드/])
    if(id===67&&round===2)marks.push([650,'first',/교차 베기 1타/],[700,'low',/하단 쓸기.*↓가드/])
    marks.sort((a,b)=>a[0]-b[0])
    let prev=[],frames=0
    for(const s of plan.segments){
      for(const k of prev)if(!s.buttons.includes(k))await lift(pad(k))
      for(const k of s.buttons)if(!prev.includes(k))await down(k)
      const until=frames+s.ticks
      while(marks.length&&marks[0][0]<=until){
        const [at,name,text]=marks.shift()
        await run(next(at-frames));frames=at
        assert.equal(await page.locator('.enemy.enraged').count(),at===below?0:1)
        if(at===shift)assert.match(await page.locator('.enemy .names b').evaluate(
          n=>getComputedStyle(n,'::before').content),phase)
        await capture(name,text)
        if(name==='triggered')assert.doesNotMatch(await page.locator('#notice').textContent(),/잡기/)
      }
      if(frames<until)await run(next(until-frames))
      frames=until;prev=s.buttons
    }
    for(const k of prev)await lift(pad(k))
    assert.equal(marks.length,0)
    await run(96);await shot(prefix+'ko')
    assert.equal(await cue.getAttribute('data-sign'),null)
    await run(1472)
    if(round+1===rounds.length){
      assert.equal(await page.locator('#cinema').getAttribute('data-kind'),'ending')
      await tap('film-skip')
    }else{
      const checkpoint=await profile()
      assert.deepEqual([checkpoint.cleared,checkpoint.checkpoint,checkpoint.losses,checkpoint.coins],
        [id,round+1,0,initial.coins])
    }
    await shot(prefix+'win')
    assert.equal(await page.locator('.result strong').textContent(),'VICTORY')
    const assist=rounds.length>1&&!round?30:0
    assert.equal(await hp(),(plan.hp+assist)+' / '+(max+assist))
    health.push(await hp())
  }
  prefix=w+'-'+sign+'-'
  const done=await profile()
  const bonus=done.seals.includes(id)?SEAL_BONUS:0
  assert.deepEqual([done.cleared,done.checkpoint,done.coins,done.crystals,done.receipts.length],
    [id+1,0,initial.coins+rivals[id].reward+bonus,initial.crystals+rivals[id].gems,0])
  const touches=await page.evaluate(()=>window.events.filter(e=>e.trusted&&e.type==='touchstart').length)
  assert.ok(touches>20)
  const sweeps=await page.evaluate(()=>window.sweeps)
  assert.deepEqual(sweeps,Array(1+rounds.length*2).fill(sign),'one entry per fight and one shift per win')
  const reload=await page.reload()
  if(process.env.INK_OFFLINE==='1')assert.ok(reload.fromServiceWorker())
  await run(128);assert.deepEqual(await profile(),done)
  assert.equal(await bundle(),script)
  await shot(prefix+'reload')
  save(prefix+'report',{chrome:browser.version(),script,offline:process.env.INK_OFFLINE==='1',w,h,id,touches,sweeps,health,initial,done})
  await end()
  console.log('PASS',w,sign,p.controls,'reduced',p.reduced,touches,'touches, defense, loss, retry, shift, victory, reload',health)
}
try{
  for(const [w,h] of [[568,320],[844,390]]){
    if(process.env.INK_WIDTH&&Number(process.env.INK_WIDTH)!==w)continue
    for(const id of Object.keys(checks).map(Number)){
      if(!process.env.INK_BOSS||process.env.INK_BOSS.split(',').includes(String(id)))await verify(w,h,id)
    }
  }
}finally{await browser.close()}
