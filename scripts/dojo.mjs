// Reproduce the whole dojo at the public entry point. Only the clock and
// initial random seed are controlled. No injected save, inventory or fight.
import assert from 'node:assert/strict'
import {launch,phone,save,base} from './phone.mjs'
import {missions} from '../src/missions.ts'
import {arts,heroIds,artIds} from '../src/roster.ts'
import {play,drills,challenge} from '../tests/mission-play.ts'
import {replayClock} from './chapters.mjs'
import {storyRuns as runs} from './story-record.mjs'
import {groups} from '../src/dojo.ts'
import {audit} from './audit.mjs'

const browser=await launch()
const report={browser:browser.version(),base,chapters:[],missions:[],purchases:[],heroes:{},casts:{}}
const {page,open,tap,press,lift,calibrate,profile,shot,end}=await phone(browser,568,320,2)
const run=ms=>page.clock.runFor(ms)
const snap=name=>shot('dojo/'+name)
const status=()=>page.evaluate(()=>Object.fromEntries(['.player em','.enemy em','#chain','#route','#coach','#notice','.result strong'].map(s=>[s,document.querySelector(s)?.textContent])))
const text=s=>page.locator(s).textContent({timeout:1000})
const mark=async(...taps)=>{for(const t of taps)await tap(t)}
const fresh=async button=>{
  await page.evaluate(()=>{Math.random=()=>1/0xffffffff})
  await tap(button)
  await calibrate()
  await run(1120)
  assert.equal(await page.locator('#ui').getAttribute('data-state'),'live')
}
async function replay(button,segments,shots={}){
  await fresh(button)
  const interval=replayClock()
  let frame=0
  let prev=[]
  const id=k=>['right','left','down','up'].includes(k)?1:2
  for(const {buttons,ticks} of segments){
    // Stop if the result is already visible. Never replay the rest of a
    // recording onto another menu, even if combat timing regresses.
    const phase=await page.evaluate(()=>({
      playing:!!document.querySelector('#ui.fight:not([inert])'),
      finished:document.querySelector('#coach')?.textContent==='미션 성공!'
    }))
    if(phase.finished)break
    assert(phase.playing,'early finish at '+frame)
    for(const k of prev)if(!buttons.includes(k))await lift(id(k))
    for(const k of buttons)if(!prev.includes(k))await press(k,id(k))
    const held=await page.locator('.held').evaluateAll(nodes=>nodes.map(n=>n.dataset.action).sort())
    assert.deepEqual(held,[...buttons].sort(),'held keys on frame '+frame)
    let ms=0
    for(let j=0;j<ticks;j++){
      ms+=interval()
      if(shots[++frame]){
        await run(ms);ms=0
        await snap(shots[frame])
      }
    }
    if(ms)await run(ms)
    prev=buttons
  }
  for(const k of prev)await lift(id(k))
  return frame
}
async function readyArt(id,slot=0){
  const p=await profile()
  if(p.arts[slot]===id)return
  await mark('arts','art-'+id)
  if(!p.ownedArts.includes(id)){
    await tap('buy-art')
    const after=await profile(), key=arts[id].gems?'crystals':'coins'
    assert(after.ownedArts.includes(id),id)
    assert.equal(after[key],p[key]-arts[id].cost)
    report.purchases.push({id,key,before:p[key],after:after[key]})
  }
  await mark('slot-'+slot,'home')
  assert.equal((await profile()).arts[slot],id)
}
async function select(hero){
  if((await profile()).hero!==hero)await mark('roster','see-'+hero,'select-hero','home')
  assert.equal((await profile()).hero,hero)
}
const shots={throw:{27:'shoulder'},escape:{52:'caught'},six:{62:'chase'},'low-air':{32:'hook'}}
async function mission(q,index){
  await select(q.hero||'ink')
  if(q.art)await readyArt(q.art,q.art==='rise'?1:0)
  const before=await profile()
  await mark('missions','group-'+groups.indexOf(q.group),'mission-'+q.id)
  await audit(page,q.id)
  const segments=[]
  const {run:trial,match}=play(q,q.drill?drills[q.id]():challenge,{},undefined,buttons=>{
    if(String(segments.at(-1)?.buttons)===String(buttons))segments.at(-1).ticks++
    else segments.push({buttons,ticks:1})
  })
  assert(trial.done,q.id)
  const frames=await replay('attempt',segments,shots[q.id])
  await run(48)
  const state=await status()
  if(['six','low','escape','throw','flurry','finish','kite','parry'].includes(q.id))await snap(q.id)
  await run(768)
  assert.equal((await status())['.result strong'],'SUCCESS',q.id+' '+JSON.stringify(await status()))
  assert.equal(parseInt(state['.enemy em']),match.enemy.hp)
  assert.equal(parseInt(state['.player em']),match.player.hp,q.id+' player HP')
  const after=await profile()
  assert.equal(after.coins,before.coins+q.coins)
  assert.equal(after.crystals,before.crystals+q.crystals)
  assert.equal(after.completed.length,index+1)
  assert(after.completed.includes(q.id))
  if(q.unlock)assert(after.ownedHeroes.includes(q.unlock))
  if(q.id==='triple'){
    await snap('reward')
    await audit(page,'reward')
    await replay('retry',segments)
    await run(800)
    assert.equal(await text('.result strong'),'SUCCESS')
    assert.deepEqual(await profile(),after)
    report.repeatPaid=false
  }
  report.missions.push({id:q.id,frames,recording:segments.reduce((n,s)=>n+s.ticks,0),state,steps:trial.count,coins:after.coins,crystals:after.crystals})
  await tap('home')
  console.log('PASS',index+1,q.id,state['#route'])
}
async function exercise(buttons,name,delay){
  await mark('practice','drills','drill-'+(name==='counter'?'strike':'idle'))
  await fresh('practice-go')
  if(delay)await run(delay)
  for(const k of buttons){
    await press(k);await lift()
    await run(144)
  }
  if(buttons[0]==='special'){
    await run(2100)
    await snap('ultimate-'+name)
    await run(512)
  }else await run(592)
  const state=await status()
  assert(parseInt(state['.enemy em'])<86,name+JSON.stringify(state))
  await mark('pause','home')
  return state
}
try{
  const time=new Date('2026-11-01T08:00:00Z')
  await page.clock.install({time})
  await page.clock.pauseAt(new Date(time.getTime()+1000))
  await open()
  await run(128)
  await mark('settings','sound','cinematics','close','campaign')
  for(const plan of runs){
    if(plan.rival)await tap('next')
    await replay('start',plan.segments)
    await run(1600)
    assert.equal(await text('.result strong'),'VICTORY')
    const outcome=await status()
    assert.equal(parseInt(outcome['.player em']),plan.hp)
    report.chapters.push(outcome)
    console.log('PASS campaign',plan.rival+1)
  }
  await tap('home')
  for(const [i,q] of missions.entries())await mission(q,i)
  save('dojo/missions',report)
  await mark('missions','group-4','mission-speed')
  await fresh('attempt')
  await run(26000)
  assert.equal(await text('.result strong'),'RETRY')
  await snap('failed')
  report.failed=await status()
  await tap('home')
  for(const h of heroIds){
    await select(h)
    const signature=await exercise(['light','heavy'],h)
    assert.match(signature['#chain'],/^[23] HIT/)
    const ultimate=await exercise(['special'],h)
    const grab=await exercise(['grab'],h)
    report.heroes[h]={signature,ultimate,grab}
    console.log('PASS hero',h)
  }
  for(const id of artIds){
    await readyArt(id)
    report.casts[id]=await exercise(['tech'],id,id==='counter'?768:0)
    console.log('PASS cast',id)
  }
  await mark('arts','art-meteor','slot-0')
  assert.equal((await profile()).arts[0],null)
  await mark('slot-1','home')
  const final=await profile()
  assert.deepEqual(final.arts,[null,'meteor'])
  assert.equal(final.receipts.length,0)
  assert.equal(final.ownedHeroes.length,heroIds.length)
  assert.equal(final.ownedArts.length,12)
  assert.equal(final.completed.length,missions.length)
  report.final=final
  const events=await page.evaluate(()=>window.events)
  assert(events.every(e=>e.trusted))
  report.trusted=events.length
  report.multi=events.filter(e=>e.type==='touchstart'&&e.touches>1).length
  await page.reload()
  await run(128)
  assert.deepEqual(await profile(),final)
  await mark('missions','group-5')
  await snap('all')
  await end()
  save('dojo/completion',report)
  console.log('PASS all missions, skills, heroes and reload',final.coins,final.crystals)
}catch(error){
  console.error(await status(),await page.evaluate(()=>window.events.slice(-6)))
  await snap('debug')
  throw error
}finally{await browser.close()}
