// Trusted touches against the production entry. Only the clock, story seed and a
// nine-slot v3 save are fixtures. Observe the HUD and canvas, never Match.
import assert from 'node:assert/strict'
import {launch,phone,key,save} from './phone.mjs'
import {winningRecord} from './story-record.mjs'
import {replayClock} from './chapters.mjs'
import {audit} from './audit.mjs'
import {fresh,settle} from '../src/progress.ts'

async function verify(browser,w,h,stick){
  const {page,open,tap,press,pressAt,lift,cancel,calibrate,profile,shot,end}=await phone(browser,w,h,1)
  const name=w+'-'+(stick?'stick':'pad'),report=[],run=ms=>page.clock.runFor(ms)
  const time=new Date('2027-01-02T05:07:00Z')
  await page.clock.install({time})
  await page.clock.pauseAt(new Date(+time+1000))
  const expected=fresh()
  if(stick){
    settle(expected,0,true,false)
    expected.heroWins[0]=257
    expected.hero='blade'
    expected.controls='joystick'
    expected.ownedArts.push('palm')
    expected.arts=['palm','rise']
    expected.ownedSkins.push('frost')
    expected.skin='frost'
    expected.gauntlet.trial.blade=2
    expected.rematches[1][8]=3
    const old=structuredClone(expected)
    old.ownedHeroes.pop()
    for(const row of old.rematches)row.pop()
    for(const mode of Object.values(old.gauntlet))delete mode.seal
    await page.addInitScript(([k,v])=>{if(!localStorage.getItem(k))localStorage.setItem(k,v)},[key,JSON.stringify(old)])
  }
  await page.addInitScript(()=>{
    window.words=[]
    const draw=CanvasRenderingContext2D.prototype.fillText
    CanvasRenderingContext2D.prototype.fillText=function(...args){window.words.push(args[0]);return draw.apply(this,args)}
    window.samples=[]
    const start=AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start=function(...args){
      window.samples.push([this.buffer?.duration,args[1],this.playbackRate.value])
      return start.apply(this,args)
    }
  })
  const state=()=>page.evaluate(()=>({
    face:document.querySelector('#ui').dataset.facing,
    status:document.querySelector('#ui').dataset.combo,
    coach:document.querySelector('#coach')?.textContent,
    notice:document.querySelector('#notice')?.textContent,
    dash:document.querySelector('#ui').dataset.dash,
    held:document.querySelectorAll('.held').length,stick:document.querySelector('.joystick')?.dataset.direction,
    hp:[...document.querySelectorAll('.names em')].map(n=>n.textContent),
    meter:document.querySelector('.player .power')?.getAttribute('aria-valuenow')
  }))
  const capture=async id=>{
    await shot(name+'-'+id)
    const layout=(await state()).status==='done'?{inert:await page.locator('.actions').evaluate(n=>n.inert)}:await audit(page,id)
    if('inert' in layout)assert.ok(layout.inert)
    report.push({id,...await state(),layout})
    console.log(name,id)
  }
  const released=async()=>{
    const s=await state()
    assert.equal(s.held,0)
    if(stick)assert.equal(s.stick,'neutral')
  }
  const direction=async side=>{
    if(!stick)return press(side)
    const r=await page.locator('.joystick').boundingBox()
    await pressAt({x:r.x+r.width*(side==='left'?.15:side==='right'?.85:.5),y:r.y+r.height*(side==='up'?.15:.5)})
  }
  const button=async action=>{await press(action,2);await run(48);await lift(2)}
  const waitFor=async(check,limit=90)=>{
    for(let i=0;i<limit;i++){
      const s=await state()
      if(check(s))return s
      await run(16)
    }
    throw Error(JSON.stringify(await state()))
  }
  try{
    await open();await run(96)
    if(!stick)assert.equal(await profile(),null)
    await tap('roster');await tap('see-seal');await run(96)
    assert.equal(await page.locator('.portraits button').count(),10)
    await capture('card')
    await tap('select-hero');await run(128)
    expected.hero='seal'
    assert.deepEqual(await profile(),expected)
    await page.reload();await page.evaluate(()=>document.fonts.ready);await run(128)
    assert.deepEqual(await profile(),expected)
    // Play the selected fighter via Story and reload the resulting record.
    await tap('campaign')
    if(!stick)await tap('film-skip')
    await run(96)
    const rival=expected.cleared,plan=winningRecord(rival,'seal')
    await capture('story')
    assert.equal(await page.locator('.hero-win-row span').count(),10)
    await page.evaluate(seed=>{window.restoreRandom=Math.random;Math.random=()=>seed/0xffffffff},plan.seed)
    await tap('start')
    await page.evaluate(()=>{Math.random=window.restoreRandom})
    await calibrate();await run(1120)
    const interval=replayClock()
    const finger=k=>['right','left','up','down'].includes(k)?1:2
    let prev=[]
    for(const {buttons,ticks} of plan.segments){
      for(const k of prev)if(!buttons.includes(k))await lift(finger(k))
      for(const k of buttons)if(!prev.includes(k)){
        if(finger(k)===2)await press(k,2)
        else if(k==='down'&&stick){
          const r=await page.locator('.joystick').boundingBox()
          await pressAt({x:r.x+r.width*.5,y:r.y+r.height*.85})
        }else await direction(k)
      }
      await run(interval(ticks))
      prev=buttons
    }
    for(const k of prev)await lift(finger(k))
    await run(1584);await capture('win')
    const won=await profile()
    assert.equal(won.cleared,rival+1)
    assert.equal(won.heroWins[rival],512)
    assert.equal(won.hero,'seal')
    assert.equal(won.receipts.length,0)
    assert.deepEqual(won.arts,expected.arts)
    const response=await page.reload();await run(128)
    if(process.env.INK_OFFLINE==='1')assert.ok(response.fromServiceWorker())
    assert.deepEqual(await profile(),won)
    await tap('guide');await tap('direction-guide');await capture('chart');await tap('close')
    await tap('rematches');await tap('loan-seal');await capture('rematch');await tap('home')
    await tap('practice');await tap('handbook');await tap('book-shots')
    for(const book of ['shot','super']){
      if(book==='super')await tap('book-switch')
      await capture(book+'-book')
      assert.ok(await page.locator('.handbook').evaluate(n=>[n,...n.querySelectorAll('section,.commands')].every(e=>e.scrollHeight<=e.clientHeight+1&&e.scrollWidth<=e.clientWidth+1)))
      for(const face of ['right','left'])for(let i=0;i<3;i++){
        const label=face+'-'+book+'-'+['hit','guard','miss'][i]
        await tap(book+'-'+i)
        if(face==='left')await tap('combo-mirror')
        if(await page.locator('[data-go=combo-speed]').textContent()==='0.5배속')await tap('combo-speed')
        await run(96);await calibrate()
        assert.equal((await state()).face,face)
        await page.evaluate(()=>window.words=[])
        if(book==='shot'){
          await direction(i===1?(face==='right'?'left':'right'):face)
          await run(32)
          assert.equal(await page.locator('.tech span').textContent(),i===1?'물인':'꽃인')
          await button('tech');await lift()
          await run(i===1?400:288)
          await capture(label+'-flight')
          if(!i){
            await tap('pause');await run(1200);assert.equal((await state()).status,'active')
            await tap('resume')
          }
        }else{
          await press('special');await run(2016);await lift();await run(64)
          assert.equal((await state()).meter,'100')
          await button('special')
          assert.equal((await state()).meter,'0')
          if(!i)await capture(label+'-stop')
          await run(640);await capture(label+'-flight')
        }
        assert.equal((await state()).status,'active')
        const outcome=await waitFor(s=>s.status!=='active',book==='super'?170:90)
        assert.equal(outcome.status,'done',label+JSON.stringify(outcome))
        await run(48);await capture(label);await released()
        const words=await page.evaluate(()=>window.words)
        assert.equal(words.includes('천화인'),book==='super'&&!i)
        assert.equal(words.includes('GUARD'),i===1)
        await tap('combo-book')
      }
    }
    await tap('close');await tap('home');await tap('practice');await tap('drills')
    await capture('drills');await tap('drill-seal');await tap('practice-go');await calibrate()
    const restart=async()=>{await tap('pause');await tap('retry');await calibrate()}
    const warning=()=>waitFor(s=>s.notice?.startsWith('꽃인!'),150)
    await warning()
    await direction('right');await button('tech');await lift()
    await waitFor(s=>s.coach.includes('상쇄'));await capture('clash')
    await released()
    await restart();await warning()
    await direction('right');await run(48);await lift();await run(96);await direction('right');await run(48);await lift()
    await waitFor(s=>s.coach.includes('회피 성공')||s.dash==='dashDrive'&&s.notice==='')
    await run(64);assert.equal((await state()).dash,'dashDrive');await capture('dodge')
    await button('light')
    await waitFor(s=>s.hp[1]!=='86 / 86')
    assert.equal((await state()).hp[0],'90 / 90')
    await capture('punish');await run(800);await released()
    await restart();await waitFor(s=>s.notice?.startsWith('꽃인!'),150)
    await direction('up');await run(64);await lift();await run(384)
    await capture('jump');assert.equal((await state()).hp[0],'90 / 90')
    await restart();await run(1152);await direction('right');await run(496);await lift()
    await warning();await button('light');await run(192);await capture('interrupt')
    assert.equal((await state()).hp[0],'90 / 90')
    assert.notEqual((await state()).hp[1],'86 / 86')
    await direction('left');await cancel();await run(288);await released()
    assert.deepEqual(await profile(),won)
    const data=await page.evaluate(()=>({touches:window.events.filter(e=>e.type==='pointerdown'),multi:window.events.some(e=>e.trusted&&e.touches===2),samples:window.samples.filter(s=>s[0]>1)}))
    assert.ok(data.multi&&data.touches.every(e=>e.trusted&&e.source==='touch'))
    assert.ok(data.samples.some(([duration,offset,rate])=>duration===2.56&&offset===.96&&rate>1.25))
    assert.ok(data.samples.some(([duration,offset,rate])=>duration===2.56&&offset===.96&&rate<.85))
    assert.ok(data.samples.some(([duration])=>duration===10.038625))
    save(name,{version:browser.version(),offline:process.env.INK_OFFLINE==='1',report,...data})
    await end()
  }catch(e){await shot(name+'-error');console.log(await state());throw e}
}
const browser=await launch()
try{
  for(const [w,h] of [[568,320],[844,390]])await Promise.all([false,true].map(stick=>verify(browser,w,h,stick)))
}finally{await browser.close()}
