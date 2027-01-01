// Test normal touch navigation and fights against every boss in a disposable
// veteran profile generated through settlement. No live combat-state injection.
import assert from 'node:assert/strict'
import {launch,phone,key,save} from './phone.mjs'
import {audit} from './audit.mjs'
import {bossSign} from '../src/boss-cues.ts'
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
   if(process.env.INK_INSETS==='1')await page.addStyleTag({
     content:'#ui,#overlay{--left:59px!important;--right:59px!important;--bottom:21px!important}'
   })
   // Observe the crest anchor at chest height on the real production
   // canvas. Project its 170-unit half width through every intro frame.
   await page.evaluate(()=>{
     const ctx=document.querySelector('#scene').getContext('2d'),translate=ctx.translate
     ctx.translate=function(x,y){
       translate.call(this,x,y)
       // Only world-space boss coordinates. The mirror pose also has
       // a hand at local (-90,-86) inside the reflected fighter rig.
       if(x>480&&y===-86&&window.crestEdges){
         const {a,e}=this.getTransform()
         window.crestEdges.push(e+170*Math.abs(a))
       }
     }
   })
   const saved=await read(),records=[]
   const canvas=()=>page.locator('#scene').evaluate(c=>c.toDataURL())
   for(const id of bosses){
     await tap('campaign');await tap('contents');await tap('act-'+actIndex(id));await run(96)
     assert.match(await page.locator('.intro h2').textContent(),new RegExp(rivals[id].name))
     await shot(width+'-menu-'+String(id).padStart(2,'0'))
     const still=await canvas()
     await page.evaluate(()=>window.crestEdges=[])
     await tap('start')
     const targets=await calibrate()
     await run(544)
     await audit(page,'intro-'+id)
     await shot(width+'-intro-'+id)
     const checkCallout=async text=>{
       const label=page.locator('#callout')
       assert.equal(await label.textContent(),text)
       const box=await label.boundingBox(),move=await page.locator('.move').boundingBox()
       const actions=await page.locator('.actions').boundingBox()
       const gap=Math.min(box.x-move.x-move.width,actions.x-box.x-box.width)
       assert.ok(gap>=4,`${width}px ${text} clearance ${gap}px`)
       return gap
     }
     const readyGap=await checkCallout('READY')
     await run(336)
     const fightGap=await checkCallout('FIGHT')
     await run(240)
     const edges=await page.evaluate(()=>{const edges=window.crestEdges;delete window.crestEdges;return edges})
     let clearance
     if(bossSign(id)){
       assert.ok(edges.length>=60,'missing crest frames '+id)
       const grab=await page.locator('.grab').boundingBox()
       clearance=grab.x-Math.max(...edges)
       assert.ok(clearance>=4,'crest overlaps grab '+id+' gap '+clearance)
     }
     assert.deepEqual(await calibrate(),targets,'touch centres moved on FIGHT')
     assert.equal(await page.locator('#ui').getAttribute('data-state'),'live')
     await shot(width+'-arena-'+String(id).padStart(2,'0'))
     assert.notEqual(await canvas(),still)
     await press('right',1);await run(144);await press('heavy',2);await run(48);await lift(2);await lift(1);await run(224)
     await shot(width+'-strike-'+String(id).padStart(2,'0'))
     await tap('pause');await tap('home');await run(96)
     assert.deepEqual(await read(),saved,'quitting an unfinished fight must preserve the veteran save')
     records.push({id,name:rivals[id].name,costume:bossCostume(id).name,clearance,readyGap,fightGap})
   }
   const touches=await page.evaluate(()=>window.events.filter(e=>e.trusted&&e.type==='touchstart').length)
   assert(touches>=bosses.length*5)
   save('bosses-'+width,{width,height,reduced:saved.reduced,records,touches})
   await end()
   console.log('PASS',width,height,records.length,'boss portraits and active fights, trusted touches',touches)
 }
}finally{await browser.close()}
