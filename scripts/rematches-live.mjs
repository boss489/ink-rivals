// Production entry, trusted touch events. Only the browser clock and the
// larger phone's pre-rematch v3 inventory are fixtures.
import assert from 'node:assert/strict'
import {launch,phone,key,save,base} from './phone.mjs'
import {replayClock} from './chapters.mjs'
import {audit} from './audit.mjs'
import {fresh,settle} from '../src/progress.ts'
import {contracts,rankCoins} from '../src/rematches.ts'
import {heroIds,heroes} from '../src/roster.ts'
import {rivals} from '../src/story.ts'
import {rematchPlay} from '../tests/rematch-play.ts'

const browser=await launch()
async function verify(w,h,stick){
  const {page,open,tap,press,pressAt,lift,calibrate,profile,shot,end}=await phone(browser,w,h,1)
  const time=new Date('2027-01-01T06:00:00Z'),run=ms=>page.clock.runFor(ms)
  await page.clock.install({time});await page.clock.pauseAt(new Date(+time+1000))
  const saved=fresh()
  if(stick){
    for(let i=0;i<4;i++)settle(saved,i,true,false)
    saved.controls='joystick';saved.hero='swift';saved.ownedGear.push('charm');saved.gear='charm'
    saved.training={infiniteHealth:true,stationary:true};saved.arts=[null,null]
    saved.mastery[0]={ticks:700,hp:80,combo:4,claimed:7};saved.heroWins[0]=1
    saved.trials[0]={ticks:110,hp:92,claimed:3};saved.gauntlet.trial.ink=3
    saved.music=false;saved.sound=false
    const {rematches,...legacy}=saved
    await page.addInitScript(([k,v])=>{
      if(!localStorage.getItem(k))localStorage.setItem(k,v)
    },[key,JSON.stringify(legacy)])
  }
  const checks=[],wins=[]
  const check=async label=>{
    await shot(w+'-'+label)
    checks.push(await audit(page,label))
  }
  await open();await run(128);await check('home')
  const initial=await profile()
  if(!stick)assert.equal(initial,null)
  await tap('rematches');await run(80);await check('board')
  await tap('rival-5');await tap('loan-staff');await run(64);await check('boss')
  await tap('rematch-go');await run(1232);await tap('pause');await check('pause')
  await run(1104);assert.equal(await page.locator('#round-time').textContent(),'99')
  await tap('rematches')
  assert.deepEqual(await profile(),initial)
  const fight=async(i,hero,retry=false)=>{
    const {run:sim,segments}=rematchPlay(i,hero)
    assert.equal(sim.rank,3)
    if(!retry){
      await tap('rival-'+i);await tap('loan-'+hero);await run(64)
      await check('pair-'+i+'-'+hero)
    }
    await tap(retry?'retry':'rematch-go');await calibrate();await run(1120)
    assert.equal(await page.locator('.player b').textContent(),heroes[hero].name)
    assert.equal(await page.locator('.enemy b').textContent(),rivals[contracts[i].rival].name)
    assert.match(await page.locator('#route').textContent(),/^Ⅰ/)
    const pad=stick?await page.locator('.joystick').boundingBox():null
    const axes={left:[-.36,0],right:[.36,0],up:[0,-.36],down:[0,.36]}
    const id=k=>axes[k]?1:2,interval=replayClock()
    let prev=[],phase=false,frames=0
    for(const {buttons,ticks} of segments){
      for(const k of prev)if(!buttons.includes(k))await lift(id(k))
      for(const k of buttons)if(!prev.includes(k)){
        if(pad&&axes[k]){
          const [x,y]=axes[k]
          await pressAt({x:pad.x+pad.width*(.5+x),y:pad.y+pad.height*(.5+y)},1)
        }else await press(k,id(k))
      }
      await run(interval(ticks));frames+=ticks;prev=buttons
      if(!phase&&(await page.locator('#route').textContent()).startsWith('Ⅱ')){
        phase=true
        await check('fight-'+i+'-'+hero)
      }
    }
    for(const k of prev)await lift(id(k))
    await run(1584)
    await check('result-'+i+'-'+hero+(retry?'-retry':''))
    assert.equal(await page.locator('.result strong').textContent({timeout:1500}),'GOLD')
    assert.ok(phase)
    assert.equal(parseInt(await page.locator('.player em').textContent()),sim.match.player.hp)
    const bonus=Math.max(...saved.rematches[i])===0?3*rankCoins:0
    saved.coins+=bonus
    saved.rematches[i][heroIds.indexOf(hero)]=3
    assert.deepEqual(await profile(),saved)
    assert.equal((await page.locator('.result h3').textContent()).includes('+30코인'),!!bonus)
    wins.push({i,hero,frames,bonus,coins:saved.coins})
    console.log(w,wins.at(-1))
  }
  await fight(0,'ink')
  await fight(0,'ink',true)
  await tap('rematch-next')
  assert.equal(await page.locator('[data-go=rival-1]').getAttribute('class'),'selected')
  await fight(0,'titan')
  await tap('rematches')
  await fight(0,'seal')
  await tap('rematches')
  for(const i of stick?[2,4]:[1,2,3,4,5]){
    await fight(i,['ink','lock','staff','blade','kite','ink'][i])
    await tap('rematches')
  }
  const touch=await page.evaluate(()=>window.events.filter(e=>e.type==='touchstart'&&e.trusted&&e.touches===2).length)
  assert.ok(touch>0)
  const response=await page.reload();await run(128)
  if(process.env.INK_OFFLINE==='1')assert(response.fromServiceWorker())
  assert.deepEqual(await profile(),saved)
  await tap('rematches');await run(64);await check('restored')
  await tap('home');await tap('practice');await tap('drills');await tap('drill-idle');await tap('practice-go')
  await calibrate();await run(1120)
  assert.equal(await page.locator('.player b').textContent(),heroes[saved.hero].name)
  await press('light');await run(240);await lift();await check('dojo')
  assert.equal(await page.locator('#coach').count(),1)
  if(!stick)assert.ok(parseInt(await page.locator('.enemy em').textContent())<86)
  await tap('pause');await tap('home')
  assert.deepEqual(await profile(),saved)
  assert.ok(await page.evaluate(()=>window.events.some(e=>e.trusted&&e.action==='rematches'&&e.type==='touchstart')))
  save('replay-'+w,{base,chrome:browser.version(),offline:process.env.INK_OFFLINE==='1',w,h,stick,touch,checks,wins})
  await end()
}
try{
  await verify(568,320,false)
  await verify(844,390,true)
}finally{await browser.close()}
