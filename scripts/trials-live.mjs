// Production /ink-rivals/ entry. Browser clock and (on the larger phone only)
// an existing pre-trials v3 profile are the only fixtures. No match injection.
import assert from 'node:assert/strict'
import {launch,phone,save,key} from './phone.mjs'
import {replayClock} from './chapters.mjs'
import {audit} from './audit.mjs'
import {fresh,settle} from '../src/progress.ts'
import {rivals,roundCount} from '../src/story.ts'
import {heroIds,heroes} from '../src/roster.ts'
import {trials,starCoins} from '../src/trials.ts'
import {trialPlay,slowRange} from '../tests/trial-play.ts'

function olderProfile(){
  const p=fresh()
  for(let i=0;i<rivals.length;i++)for(let j=0;j<roundCount(i);j++)settle(p,i,true,false,j)
  p.ownedHeroes=[...heroIds];p.hero='swift';p.controls='joystick';p.ownedGear.push('charm');p.gear='charm'
  p.arts=[null,null];p.training={infiniteHealth:true,stationary:true}
  p.mastery[0]={ticks:900,hp:87,combo:6,claimed:7}
  p.heroWins[1]=3;p.seals=[12];p.gauntlet.trial.ink=3
  p.completed=['jab'];p.sound=false;p.music=false
  delete p.trials
  return p
}
const browser=await launch()
async function verify(w,h){
  const {page,open,tap,press,pressAt,lift,calibrate,profile,shot,end}=await phone(browser,w,h,1)
  const time=new Date('2027-01-01T06:00:00Z'),run=ms=>page.clock.runFor(ms)
  await page.clock.install({time});await page.clock.pauseAt(new Date(+time+1000))
  const old=w===844,initial=old?olderProfile():fresh()
  if(old)await page.addInitScript(([k,p])=>{if(!localStorage.getItem(k))localStorage.setItem(k,JSON.stringify(p))},[key,initial])
  const capture=name=>shot(w+'-'+name)
  const report=[],checks=[]
  const check=async label=>checks.push(await audit(page,label))
  const result=()=>page.locator('.result strong').textContent({timeout:1500})
  const claim=async()=>{
    await tap('trial-claim')
    await page.locator('[data-go=trial-claim]').waitFor({state:'detached',timeout:2000})
  }
  await open();await run(144);await check('home');await capture('home')
  await tap('trials');await run(64);await check('board');await capture('board')
  await tap('tier-2');await tap('trial-11');await run(64);await check('locked')
  assert.equal(await page.locator('[data-go=trial-go]').count(),0)
  await capture('locked');await tap('tier-0')
  await tap('trial-go');await run(1120);await check('fight')
  assert.equal(await page.locator('#round-time').textContent(),'18')
  await tap('pause');await check('pause');await capture('pause')
  await run(528);assert.equal(await page.locator('#round-time').textContent(),'18')
  await tap('resume');await run(20500)
  await capture('loss');assert.equal(await result(),'FAILED')
  assert.match(await page.locator('.result h3').textContent(),/체력|제한 시간/)
  assert.deepEqual(await profile(),old?initial:null)
  async function play(i,route,again=false){
    const {run:sim,segments}=trialPlay(i,route)
    assert.ok(sim.won)
    await tap(again?'retry':'trial-go')
    await calibrate();await run(1120)
    const stick=old?await page.locator('.joystick').boundingBox():null
    assert.equal(await page.locator('.joystick').count(),old?1:0)
    const axes={left:[-.36,0],right:[.36,0],up:[0,-.36],down:[0,.36]}
    const id=k=>axes[k]?1:2
    const interval=replayClock()
    let prev=[],frames=0,seen=false
    for(const {buttons,ticks} of segments){
      for(const k of prev)if(!buttons.includes(k))await lift(id(k))
      for(const k of buttons)if(!prev.includes(k)){
        if(stick&&axes[k]){
          const [x,y]=axes[k]
          await pressAt({x:stick.x+stick.width*(.5+x),y:stick.y+stick.height*(.5+y)},1)
        }else await press(k,id(k))
      }
      const at=route?156:i===7?110:i===8?101:75
      const cut=!seen&&frames+ticks>=at?at-frames:ticks
      await run(interval(cut));frames+=cut;prev=buttons
      if(!seen&&frames>=at){
        seen=true
        if(!i)assert.match(await page.locator('#route').textContent(),/1\/2/)
        if([0,2,7,8,11].includes(i))await capture('fight-'+i)
      }
      if(cut<ticks){await run(interval(ticks-cut));frames+=ticks-cut}
    }
    for(const k of prev)await lift(id(k))
    await run(880)
    await capture('result-'+(route?'slow':i))
    assert.equal(await result(),'CLEAR',w+' '+i)
    assert.equal(parseInt(await page.locator('.player em').textContent()),sim.match.player.hp)
    const saved=(await profile()).trials[i]
    assert.equal(saved.ticks,sim.match.tick)
    assert.equal(saved.hp,sim.match.player.hp)
    report.push({i,frames,...saved})
    console.log(w,i,'clear',saved)
  }
  await play(0,slowRange,true)
  await check('clear');await claim()
  assert.equal((await profile()).coins,initial.coins+2*starCoins)
  await play(0,undefined,true)
  await tap('trials');await check('unclaimed');await capture('unclaimed')
  await page.reload();await run(144);await tap('trials')
  assert.ok((await page.locator('.trial-record').textContent()).includes((trialPlay(0).run.match.tick/60).toFixed(2)+'초'))
  await claim()
  assert.equal((await profile()).coins,initial.coins+3*starCoins)
  await play(0)
  assert.equal(await page.locator('[data-go=trial-claim]').count(),0)
  await tap('trials')
  for(let i=1;i<trials.length;i++){
    await tap('tier-'+Math.floor(i/4));await tap('trial-'+i);await run(64)
    await check('trial-'+i)
    await play(i)
    await tap('trials')
  }
  await check('all stars');await capture('all-stars')
  await claim()
  const after=await profile()
  assert.equal(after.coins,initial.coins+trials.length*3*starCoins)
  assert.ok(after.trials.every(r=>r.claimed===3))
  assert.deepEqual({...after,trials:undefined,coins:0},{...initial,trials:undefined,coins:0})
  await page.reload();await run(144);await tap('trials');await tap('tier-2');await tap('trial-11')
  await run(64);await capture('reloaded')
  assert.deepEqual(await profile(),after)
  assert.equal(await page.locator('[data-go=trial-claim]').count(),0)
  assert.ok((await page.locator('.trial-record').textContent()).includes((trialPlay(11).run.match.tick/60).toFixed(2)+'초'))
  await tap('home');await tap('campaign')
  if(!old)await tap('film-skip')
  await tap('start');await run(1120)
  assert.equal(await page.locator('#round-time').textContent(),'99')
  assert.equal(await page.locator('.player b').textContent(),old?'비연':'묵영')
  assert.ok(await page.evaluate(()=>window.events.some(e=>e.type==='touchstart'&&e.trusted)))
  const fighters=[]
  if(old){
    await tap('pause');await tap('home')
    await tap('practice');await tap('training-infiniteHealth');await tap('close')
    for(const hero of heroIds){
      await tap('roster');await tap('see-'+hero);await tap('select-hero');await tap('home')
      await tap('practice');await tap('drills');await tap('drill-idle');await tap('practice-go')
      await calibrate();await run(1120)
      assert.equal(await page.locator('.player b').textContent(),heroes[hero].name)
      await press('heavy');await run(48);await lift();await run(480)
      const hp=parseInt(await page.locator('.enemy em').textContent())
      assert.ok(hp<86,hero)
      fighters.push({hero,hp})
      await capture('practice-'+hero)
      await tap('pause');await tap('home')
    }
    assert.deepEqual((await profile()).trials,after.trials)
    console.log('Practice hits',fighters)
  }
  save(w+'-report',{chrome:browser.version(),old,report,checks,after,fighters})
  await end()
}
try{
  for(const [w,h] of [[568,320],[844,390]])if(!process.env.INK_WIDTH||Number(process.env.INK_WIDTH)===w)await verify(w,h)
}finally{await browser.close()}
