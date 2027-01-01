// Test normal touch navigation and fights against every boss in a disposable
// veteran profile generated through settlement. No live combat-state injection.
import assert from 'node:assert/strict'
import {launch,phone,key,save} from './phone.mjs'
import {fresh,settle} from '../src/progress.ts'
import {rivals,isBoss,roundCount,actIndex} from '../src/story.ts'
import {bossCostume} from '../src/boss-art.ts'
const bosses=rivals.map((_,i)=>i).filter(isBoss)
const state=fresh()
for(let i=0;i<67;i++)for(let j=0;j<roundCount(i);j++)settle(state,i,true,false,j)
state.presented=state.cleared
state.cinematics=false;state.sound=state.music=false
const browser=await launch()
try{
 for(const [width,height] of [[844,390],[568,320]]){
   if(process.env.INK_WIDTH&&width!==Number(process.env.INK_WIDTH))continue
   const {page,open,tap,press,lift,calibrate,profile:read,shot,end}=await phone(browser,width,height,1)
   const time=new Date('2027-01-02T04:00:00+09:00')
   await page.clock.install({time});await page.clock.pauseAt(new Date(+time+1000))
   const run=ms=>page.clock.runFor(ms)
   await page.addInitScript(([k,data])=>{if(!localStorage.getItem(k))localStorage.setItem(k,data)},[key,JSON.stringify({...state,reduced:width===568})])
   await open();await run(128)
   const saved=await read(),records=[]
   const canvas=()=>page.locator('#scene').evaluate(c=>c.toDataURL())
   for(const id of bosses){
     await tap('campaign');await tap('contents');await tap('act-'+actIndex(id));await run(96)
     assert.match(await page.locator('.intro h2').textContent(),new RegExp(rivals[id].name))
     await shot(width+'-menu-'+String(id).padStart(2,'0'))
     const still=await canvas()
     await tap('start');await calibrate();await run(1120)
     assert.equal(await page.locator('#ui').getAttribute('data-state'),'live')
     await shot(width+'-arena-'+String(id).padStart(2,'0'))
     assert.notEqual(await canvas(),still)
     await press('right',1);await run(144);await press('heavy',2);await run(48);await lift(2);await lift(1);await run(224)
     await shot(width+'-strike-'+String(id).padStart(2,'0'))
     await tap('pause');await tap('home');await run(96)
     assert.deepEqual(await read(),saved,'quitting an unfinished fight must preserve the veteran save')
     records.push({id,name:rivals[id].name,costume:bossCostume(id).name})
   }
   const touches=await page.evaluate(()=>window.events.filter(e=>e.trusted&&e.type==='touchstart').length)
   assert(touches>=bosses.length*5)
   save('bosses-'+width,{width,height,reduced:saved.reduced,records,touches})
   await end()
   console.log('PASS',width,height,records.length,'boss portraits and active fights, trusted touches',touches)
 }
}finally{await browser.close()}
