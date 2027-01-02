// Use the verified previous four-chapter actual-play save, not invented
// unlocks. This also checks migration and selection through normal menus.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {launch,phone,save,wait} from './phone.mjs'
const old=JSON.parse(readFileSync(process.env.PRIOR_SAVE,'utf8')).done
assert.equal(old.cleared,4);assert.equal(old.coins,510);assert.equal(old.receipts.length,0)
const browser=await launch(),results=[]
try{
 for(const [w,h,mode] of [[568,320,'dpad'],[844,390,'joystick']]){
  const {page,open,tap,press,pressAt,lift,calibrate,profile,shot,end}=await phone(browser,w,h,1)
  await page.addInitScript(({k,p})=>{if(!localStorage.getItem(k))localStorage.setItem(k,JSON.stringify(p))},{k:'ink-rivals:profile:v'+old.version,p:old})
  await open()
  await tap('settings');if(mode==='joystick')await tap('joystick');await tap('sound');await tap('close')
  const capture=async()=>page.evaluate(()=>({hp:parseInt(document.querySelector('.enemy em').textContent),chain:document.querySelector('#chain').textContent,route:document.querySelector('#route').textContent,stance:document.querySelector('#ui').dataset.stance}))
  const hit=async k=>{
   const hp=(await capture()).hp
   await press(k,2);await lift(2)
   await page.waitForFunction(v=>parseInt(document.querySelector('.enemy em').textContent)<v,hp,{timeout:1300})
   return capture()
  }
  const practice=async()=>{
   await tap('practice');await tap('drills');await tap('drill-idle');await tap('practice-go');await calibrate()
   await page.locator('[data-state=live]').waitFor({timeout:5000})
  }
  const leave=async()=>{await tap('pause');await tap('home')}
  const data=[]
  for(const hero of ['ink','swift','titan','reed','kite','crane','lock','staff','blade','seal'].filter(h=>!process.env.HERO_ONLY||process.env.HERO_ONLY===h)){
   await tap('roster');await tap('see-'+hero)
   assert.ok(await page.locator('.style-note').first().isVisible())
   if(hero!=='ink')await tap('select-hero')
   await shot(mode+'-'+hero+'-roster')
   await tap('home');await practice()
   const heavy=await hit('heavy')
   await shot(mode+'-'+hero+'-heavy')
   const oldHp=heavy.hp
   if(hero==='swift'){
    await page.waitForFunction(v=>parseInt(document.querySelector('.enemy em').textContent)<v,oldHp,{timeout:800})
    assert.equal((await capture()).chain,'2 HIT')
    await shot(mode+'-'+hero+'-heavy2')
   }
   const after=await capture()
   await leave();await practice()
   const jab=await hit('light'),cross=await hit('light'),kick=await hit('light')
   if(hero==='kite'){
    const r=mode==='joystick'?await page.locator('.joystick').boundingBox():null
    if(r)await pressAt({x:r.x+r.width*.5,y:r.y+r.height*.18})
    else await press('up')
    const pursuit=await hit('light');await lift()
    assert.equal(pursuit.chain,'4 HIT');assert.equal(pursuit.stance,'air')
    await shot(mode+'-'+hero+'-ground-to-air')
   }else await shot(mode+'-'+hero+'-third')
   await leave();data.push({hero,heavy,after,jab,cross,kick})
   console.log('PASS',mode,hero,'heavy damage',86-after.hp,'third chain',kick.chain)
  }
  const p=await profile();assert.equal(p.cleared,4);assert.equal(p.mastery.length,68)
  if(!process.env.HERO_ONLY){assert.equal(p.coins,70);assert.equal(p.ownedHeroes.length,10)}assert.equal(p.receipts.length,0)
  results.push({mode,data,profile:p});await end()
 }
 save('hero-motion-live',results)
}finally{await browser.close()}
