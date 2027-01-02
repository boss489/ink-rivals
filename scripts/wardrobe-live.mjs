// The only game fixture is an isolated nine-fighter profile. Read the
// production canvas, local save and HUD. Every choice is a native touch.
import assert from 'node:assert/strict'
import {launch,phone,save,key} from './phone.mjs'
import {audit} from './audit.mjs'
import {fresh,settle,selectHero} from '../src/progress.ts'
import {heroes} from '../src/roster.ts'
import {choices,slots,toolFor} from '../src/wardrobe.ts'

const browser=await launch()
const report={version:browser.version(),offline:process.env.INK_OFFLINE==='1',layouts:[],fighters:[],touches:[]}
async function layout(page,name){
  const check=await audit(page,name)
  assert.ok(check.minTarget>=44,name+' target '+check.minTarget)
  const clips=await page.evaluate(()=>[...document.querySelectorAll('.closet,.fit-hero,.fit-caption,.fit-grid span,header,.fit-grid small')]
    .filter(n=>n.scrollWidth>n.clientWidth+1||n.scrollHeight>n.clientHeight+1).map(n=>[n.outerHTML.slice(0,80),n.scrollHeight,n.clientHeight,n.scrollWidth,n.clientWidth]))
  assert.deepEqual(clips,[])
  report.layouts.push(check)
}
async function trusted(page){
  const touches=await page.evaluate(()=>window.events.filter(e=>e.type==='pointerdown'))
  assert.ok(touches.length&&touches.every(e=>e.trusted&&e.source==='touch'))
  report.touches.push(...touches)
}
async function sizes(){
  for(const [w,h,d] of [[568,320,2],[667,375,2],[844,390,3],[932,430,3]]){
    const {open,page,tap,shot,end,profile}=await phone(browser,w,h,d)
    await open()
    await tap('gear');await tap('skins')
    for(const slot of slots){
      await tap('filter-'+slot)
      const item=choices('ink',slot).at(-1)
      await tap('try-'+item.id)
      assert.ok(await page.locator('.fit-actions .primary').isDisabled())
      await layout(page,w+'-'+slot)
      await shot('layout/'+w+'-'+slot)
    }
    assert.equal(await profile(),null)
    await tap('filter-outfit');await tap('try-outfit-snow')
    assert.ok(await page.locator('.fit-actions .primary').isDisabled())
    await tap('try-outfit-sun');await tap('wear-outfit-sun')
    assert.equal((await profile()).wardrobe.looks.ink.outfit,'sun')
    await tap('try-default');await tap('wear-default')
    assert.deepEqual((await profile()).wardrobe.looks.ink,{dye:'jade'})
    await trusted(page);await end()
  }
}
async function wardrobe(){
  const {page,open,tap,press,lift,calibrate,shot,profile,end}=await phone(browser,844,390,2)
  const start=new Date('2027-01-02T05:30:00Z')
  await page.clock.install({time:start});await page.clock.pauseAt(new Date(+start+1000))
  const run=ms=>page.clock.runFor(ms)
  const p=fresh()
  for(let i=0;i<4;i++)settle(p,i,true,false)
  for(const hero of ['titan','reed','kite','ink'])selectHero(p,hero)
  p.training.stationary=true;p.music=false;p.reduced=true
  p.ownedSkins.push('frost');p.skin='frost';p.crystals-=50
  p.rematches[1][8]=2;p.gauntlet.trial.blade=2;p.heroWins[0]=257
  const old=structuredClone(p)
  old.ownedHeroes.splice(old.ownedHeroes.indexOf('seal'),1)
  for(const row of old.rematches)row.pop()
  for(const mode of Object.values(old.gauntlet))delete mode.seal
  await page.addInitScript(([k,v])=>{
    if(!localStorage.getItem(k))localStorage.setItem(k,v)
  },[key,JSON.stringify(old)])
  const pixels=(fighting=false)=>page.evaluate(async inBattle=>{
    const c=document.querySelector('#scene')
    const data=c.getContext('2d').getImageData(inBattle?Math.floor(c.width*.24):0,0,Math.floor(c.width*.38),c.height).data
    const bytes=await crypto.subtle.digest('SHA-256',data)
    return Array.from(new Uint8Array(bytes),b=>b.toString(16).padStart(2,'0')).join('')
  },fighting)
  const enter=async()=>{await tap('gear');await tap('skins')}
  const battle=async(hero,label)=>{
    await tap('practice');await tap('practice-go');await calibrate();await run(1200)
    const hud=()=>page.locator('.names em').allTextContents()
    const hp=await hud(),art=await pixels(true)
    assert.deepEqual(hp,[heroes[hero].hp+' / '+heroes[hero].hp,'86 / 86'])
    await shot(hero+'-'+label)
    await press('light');await run(32);await lift()
    await run(256)
    if(label==='dressed')await shot(hero+'-strike')
    await run(448)
    const after=await hud()
    assert.ok(parseInt(after[1])<86)
    await tap('pause');await tap('home')
    return {hp,after,art}
  }
  try{
    await open();await run(96)
    assert.deepEqual(await profile(),old)
    const roster=[...old.ownedHeroes,'seal']
    const looks={}
    for(const [i,hero] of roster.entries()){
      if(i){
        await enter();await tap('fit-next');await tap('home')
      }
      assert.equal((await profile()).hero,hero)
      const before=await battle(hero,'plain')
      await enter()
      await shot(hero+'-before')
      const grid={}
      for(const slot of slots){
        await tap('filter-'+slot)
        const original=await profile()
        const list=choices(hero,slot)
        grid[slot]={}
        for(const item of list){
          await tap('try-'+item.id)
          grid[slot][item.id]=await pixels()
        }
        assert.equal(new Set(Object.values(grid[slot])).size,list.length,hero+' '+slot+' distinct looks')
        assert.deepEqual(await profile(),original)
        const style=['wave','sun','lotus']
        const id=slot==='dye'?(i%2?'frost':'jade'):slot==='outfit'&&!i?'outfit-bamboo':
          (slot==='tool'?toolFor(hero):slot)+'-'+style[(i+slots.indexOf(slot))%3]
        await tap('try-'+id)
        if(await page.locator('.fit-actions .primary').isEnabled()){
          await tap('wear-'+id)
          assert.equal(await pixels(),grid[slot][id],hero+' preview / equipped '+slot)
        }
        assert.equal(await page.locator('.fit-grid .equipped').getAttribute('data-go'),'try-'+id)
        if(slot==='tool')await shot(hero+'-tool')
      }
      await layout(page,hero)
      const current=await profile()
      assert.equal(current.coins,40)
      assert.deepEqual(current.wardrobe.owned,['outfit-bamboo'])
      looks[hero]=current.wardrobe.looks[hero]
      assert.deepEqual(current.wardrobe.looks,looks)
      await tap('filter-outfit')
      await shot(hero+'-after')
      await tap('home')
      await tap('roster');await shot(hero+'-roster');await tap('home')
      const dressed=await battle(hero,'dressed')
      assert.notEqual(before.art,dressed.art)
      assert.deepEqual(before.after,dressed.after)
      report.fighters.push({hero,look:looks[hero],before,dressed,grid})
      console.log(hero,before.after,dressed.after)
      save('wardrobe',report)
    }
    const stored=await profile()
    assert.deepEqual(stored,{...p,hero:'seal',skin:'frost',ownedHeroes:roster,coins:40,
      wardrobe:{base:'frost',looks,owned:['outfit-bamboo']}})
    await trusted(page)
    const response=await page.reload()
    if(report.offline)assert.ok(response.fromServiceWorker())
    await page.evaluate(()=>document.fonts.ready)
    assert.deepEqual(await profile(),stored)
    await enter()
    await tap('fit-next')
    assert.equal((await profile()).hero,'ink')
    assert.equal(await pixels(),report.fighters[0].grid.dye.jade)
    await tap('fit-reset')
    const reset=await profile()
    assert.deepEqual(reset,{...stored,hero:'ink',skin:'jade',wardrobe:{...stored.wardrobe,looks:{...looks,ink:{dye:'jade'}}}})
    await shot('reset')
    await tap('try-outfit-bamboo');await tap('wear-outfit-bamboo')
    assert.equal((await profile()).coins,40)
    await tap('fit-prev')
    assert.deepEqual((await profile()).wardrobe.looks.seal,looks.seal)
    await shot('restored')
    await trusted(page);await end()
  }catch(e){await shot('failure');throw e}
}
try{
  if(!report.offline)await sizes()
  await wardrobe()
  save('wardrobe',report)
  console.log('PASS',report.fighters.length,report.layouts.length,report.touches.length)
}finally{await browser.close()}
