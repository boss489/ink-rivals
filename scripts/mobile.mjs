import {audit} from './audit.mjs'
import assert from 'node:assert/strict'
import {launch,phone,save,base,key,wait,pads} from './phone.mjs'

const browser=await launch()
const report={base,browser:browser.version(),screens:[],features:[],arenas:[]}
// Hit each rendered center, not prescribed locations. A press followed by OS
// cancellation must affect the intended pad only and must leave no input held.
async function centerTouches(page,calibrate,press,cancel){
  const centers=await calibrate()
  assert.deepEqual(Object.keys(centers).sort(),[...pads].sort())
  assert(centers.left.x<centers.up.x&&centers.up.x<centers.right.x)
  assert(centers.up.y<centers.left.y&&centers.left.y<centers.down.y)
  const start=await page.evaluate(()=>window.events.length)
  for(const pad of pads){
    await press(pad)
    const held=await page.locator('.held').evaluateAll(nodes=>nodes.map(n=>n.dataset.action))
    assert.deepEqual(held,[pad],pad+' center')
    await cancel()
    assert.equal(await page.locator('.held').count(),0,pad+' cancel')
  }
  const contacts=await page.evaluate(n=>window.events.slice(n).filter(e=>e.source==='touch'),start)
  assert(contacts.every(e=>e.trusted))
  assert.deepEqual(contacts.filter(e=>e.type==='pointerdown').map(e=>e.action),pads)
  const cancels=contacts.filter(e=>e.type==='pointercancel').map(e=>e.id)
  assert.deepEqual(cancels,contacts.filter(e=>e.type==='pointerdown').map(e=>e.id))
  return {centers,contacts}
}
async function sizes(){
  for(const [w,h,d] of [[320,568,2],[390,844,3],[568,320,2],[667,375,2],[844,390,3],[932,430,3]]){
    const {page,open,tap,press,lift,calibrate,cancel,shot,end}=await phone(browser,w,h,d)
    await open()
    await wait(160)
    const checks=[]
    let touch
    const test=async name=>checks.push(await audit(page,name))
    if(w<h){
      await test('rotate')
      await shot('screens/'+w+'x'+h+'-rotate')
      await page.setViewportSize({width:h,height:w})
      await wait(180)
      await test('rotated-home')
      await tap('practice')
      await test('practice-guide')
      await tap('practice-go')
      await page.locator('[data-state=live]').waitFor()
      await test('practice')
      await shot('screens/'+h+'x'+w+'-practice')
      touch=await centerTouches(page,calibrate,press,cancel)
      await press('guard')
      await page.setViewportSize({width:w,height:h})
      await wait(100)
      await lift()
      await page.setViewportSize({width:h,height:w})
      await page.locator('.panel.pause').waitFor({timeout:2000})
      await test('rotation-pause')
      assert.equal(await page.locator('.held').count(),0)
    } else {
      await test('home')
      await shot('screens/'+w+'x'+h+'-home')
      for(const button of ['settings','guide']){
        await tap(button)
        await test(button)
        await tap('close')
      }
      await tap('gear')
      await test('gear')
      await tap('skills')
      await test('skills')
      await tap('skins')
      await test('skins')
      await tap('home')
      await tap('shop')
      await test('shop')
      await tap('buy-0')
      await test('purchase')
      await tap('cancel')
      await page.locator('.panel').waitFor({state:'detached'})
      await tap('home')
      await tap('campaign');await tap('film-skip')
      await test('campaign')
      await tap('chapter-3')
      assert.match(await page.locator('#toast').textContent(),/이전 챕터/)
      await tap('start')
      await page.locator('[data-state=live]').waitFor()
      await test('fight')
      await shot('screens/'+w+'x'+h+'-fight')
      touch=await centerTouches(page,calibrate,press,cancel)
      await press('left')
      await press('guard',2)
      assert.equal(await page.locator('.held').count(),2)
      await cancel()
      await wait(50)
      assert.equal(await page.locator('.held').count(),0)
      await press('right')
      await lift()
      await press('right')
      await lift()
      for(const k of ['light','heavy','special']){
        await press(k)
        await lift()
      }
      const input=await page.evaluate(()=>window.events.filter(e=>e.source==='touch'))
      assert(input.some(e=>e.trusted&&e.type==='pointercancel'))
      assert.equal(new Set(input.filter(e=>e.type==='pointerdown'&&e.action).map(e=>e.action).filter(k=>pads.includes(k))).size,pads.length)
      await tap('pause')
      await test('paused')
      await tap('guide')
      await test('fight-guide')
      await tap('close')
      await tap('retry')
      await page.locator('[data-state=live]').waitFor()
      assert.equal(await page.locator('.player em').textContent(),'100 / 100')
      await press('right')
      await page.evaluate(()=>window.dispatchEvent(new Event('blur')))
      await lift()
      assert.equal(await page.locator('.held').count(),0)
      await tap('resume')
      await page.evaluate(()=>{
        Object.defineProperty(document,'hidden',{value:true,configurable:true})
        document.dispatchEvent(new Event('visibilitychange'))
        delete document.hidden
      })
      assert.equal(await page.locator('.panel.pause').count(),1)
      await tap('home')
    }
    report.screens.push({size:[w,h],checks,touch})
    console.log('PASS',w,h,checks.length)
    await end()
  }
}
async function commerce(){
  const {page,open,tap,shot,profile,end}=await phone(browser)
  await open()
  await tap('shop')
  await shot('shop')
  const buy=async(index,status)=>{
    await tap('buy-'+index)
    assert.match(await page.locator('.panel').textContent(),/모의 구매 \/ 실제 결제 없음/)
    if(status==='failure')await shot('purchase')
    await tap(status)
    await page.locator('.panel').waitFor({state:'detached'})
    return page.locator('#toast').textContent()
  }
  assert.match(await buy(0,'cancel'),/취소/)
  assert.equal((await profile()).coins,0)
  assert.match(await buy(0,'failure'),/실패/)
  assert.equal((await profile()).receipts.length,0)
  assert.match(await buy(0,'success'),/지급 완료/)
  assert.equal((await profile()).coins,150)
  await page.reload()
  await page.evaluate(()=>document.fonts.ready)
  await tap('shop')
  await tap('buy-0')
  assert.match(await page.locator('#toast').textContent(),/이미 지급/)
  assert.equal((await profile()).coins,150)
  assert.match(await buy(1,'success'),/지급 완료/)
  assert.equal((await profile()).crystals,70)
  await tap('skins')
  await tap('try-gold');await tap('wear-gold')
  assert.equal((await profile()).coins,30)
  await tap('try-frost');await tap('wear-frost')
  assert.equal((await profile()).crystals,20)
  await page.reload()
  assert.equal((await profile()).skin,'frost')
  assert.equal((await profile()).receipts.length,2)
  await tap('gear')
  await tap('skins')
  await shot('skin')
  await tap('home')
  await tap('settings')
  await tap('sound')
  await tap('reduced')
  await page.reload()
  assert.equal((await profile()).sound,false)
  assert.equal((await profile()).reduced,true)
  await end()
  console.log('PASS mock store + settings + skins')
  report.features.push('cancel','failure','success','duplicate after reload','two currencies','cosmetic equip','settings')
}
// Frozen v1 fields, not a fixture built from the current profile factory.
// Four first clears, six rematches and both mocks cover every unlock.
async function upgrade(){
  const {page,open,tap,profile,shot,end}=await phone(browser)
  const previous={
    version:1,cleared:4,wins:10,coins:50,crystals:70,sound:false,reduced:true,
    gear:'charm',ownedGear:['none','wraps','charm','boots'],
    skill:'finisher',ownedSkills:['standard','reversal','finisher'],
    skin:'frost',ownedSkins:['jade','gold','violet','frost'],
    receipts:[
      {sku:'inkrivals.starter.v1',transactionId:'local-inkrivals.starter.v1'},
      {sku:'inkrivals.crystals.v1',transactionId:'local-inkrivals.crystals.v1'}
    ]
  }
  const normalized=data=>({...data,version:3,cinematics:true,presented:data.cleared,checkpoint:0,seals:[],losses:0,skill:data.skill??'standard',ownedSkills:data.ownedSkills??['standard'],
    hero:'ink',ownedHeroes:['ink','swift','crane','lock','staff','blade','seal'],arts:['rush','rise'],ownedArts:['rush','rise'],completed:[],controls:'dpad',
    music:data.sound,musicLevel:60,soundLevel:100,training:{infiniteHealth:false,stationary:false},
    mastery:Array.from({length:68},()=>({ticks:null,hp:0,combo:0,claimed:0})),heroWins:Array(68).fill(0),
    trials:Array.from({length:12},()=>({ticks:0,hp:0,claimed:0})),
    rematches:Array.from({length:6},()=>Array(10).fill(0)),
    gauntlet:{trial:{ink:0,swift:0,titan:0,reed:0,kite:0,crane:0,lock:0,staff:0,blade:0,seal:0},marathon:{ink:0,swift:0,titan:0,reed:0,kite:0,crane:0,lock:0,staff:0,blade:0,seal:0}}})
  const load=async data=>{
    await page.evaluate(([k,p])=>{localStorage.removeItem(k);localStorage.setItem('ink-rivals:profile:v1',JSON.stringify(p))},[key,data])
    await page.reload()
    await page.locator('#ui.home').waitFor()
    await page.evaluate(()=>document.fonts.ready)
    assert.deepEqual(await profile(),normalized(data))
    assert.equal(await page.evaluate(()=>localStorage.getItem('ink-rivals:profile:v1')),JSON.stringify(data))
  }
  await open()
  await load(previous)
  assert.equal(await page.locator('.profile em').textContent(),'10승')
  assert.deepEqual(await page.locator('.balance span').allTextContents(),['50','70'])
  await tap('campaign')
  assert.equal(await page.locator('.stops .selected').getAttribute('data-go'),'chapter-4')
  await tap('contents');await tap('act-0')
  assert.equal(await page.locator('.stops .locked').count(),0)
  assert.equal(await page.locator('.stops .selected').getAttribute('data-go'),'chapter-3')
  await tap('start')
  await page.locator('[data-state=live]').waitFor()
  assert.deepEqual(await page.locator('.names em').allTextContents(),['115 / 115','136 / 136'])
  assert.equal(await page.locator('.move [data-action]').count(),4)
  await shot('v1-boss')
  await tap('pause')
  await tap('home')
  assert.deepEqual(await profile(),normalized(previous))

  // The first write to a deployed v1 profile can be the user's choice
  // of a joystick. Changing it must preserve every other stored field.
  await tap('settings')
  assert.equal(await page.locator('[data-go=dpad]').getAttribute('aria-pressed'),'true')
  await tap('joystick')
  await tap('close')
  await page.reload()
  await page.locator('#ui.home').waitFor()
  const expected={...normalized(previous),controls:'joystick'}
  assert.deepEqual(await profile(),expected)
  await tap('campaign')
  await tap('contents');await tap('act-0')
  await tap('start')
  await page.locator('[data-state=live]').waitFor()
  assert.equal(await page.locator('.move.joystick[data-direction=neutral]').count(),1)
  assert.deepEqual(await page.locator('.names em').allTextContents(),['115 / 115','136 / 136'])
  await shot('v1-joystick')
  await tap('pause')
  await tap('home')
  assert.deepEqual(await profile(),expected)
  report.features.push('deployed v1 D-pad to joystick on first write')
  for(const [tab,slot,choice] of [['gear','gear','boots'],['skills','skill','reversal'],['skins','skin','violet']]){
    await tap(tab)
    const dye=tab==='skins'
    if(dye)await tap('filter-dye')
    const equipped=()=>page.locator(dye?'.fit-grid .equipped':'.items .equipped').getAttribute('data-go')
    const prefix=dye?'try-':'equip-'
    assert.equal(await equipped(),prefix+previous[slot])
    await tap(prefix+choice)
    if(dye){
      assert.deepEqual(await profile(),expected)
      await tap('wear-'+choice)
      expected.wardrobe={base:'frost',owned:[],looks:{ink:{dye:choice}}}
    }
    expected[slot]=choice
    assert.equal(await equipped(),prefix+choice)
    assert.deepEqual(await profile(),expected)
  }
  await page.reload()
  await page.locator('#ui.home').waitFor()
  assert.deepEqual(await profile(),expected)
  await tap('shop')
  assert.equal(await page.locator('.offers .owned').count(),2)
  for(const i of [0,1]){
    await tap('buy-'+i)
    assert.match(await page.locator('#toast').textContent(),/이미 지급/)
    assert.equal(await page.locator('.panel.buy').count(),0)
    assert.deepEqual(await profile(),expected)
  }
  // Before the skill slot existed, both skill properties were absent.
  const {skill,ownedSkills,...early}=previous
  early.coins+=260
  await load(early)
  await tap('gear')
  await tap('skills')
  assert.equal(await page.locator('.items .equipped').getAttribute('data-go'),'equip-standard')
  await tap('equip-reversal')
  const migrated={...normalized(early),coins:early.coins-120,skill:'reversal',ownedSkills:['standard','reversal']}
  await page.reload()
  assert.deepEqual(await profile(),migrated)
  report.upgrade={previous,afterReequipAndDuplicateCheck:expected,beforeSkills:early,migrated}
  report.features.push('v1 loadout and progression','v1 duplicate purchases','pre-skill v1 migration')
  await end()
  console.log('PASS deployed v1 profile, stage, owned items, duplicate receipts, early v1 migration')
}
async function arenas(){
  const {page,open,tap,shot,calibrate,press,lift,end}=await phone(browser)
  const time=new Date('2026-10-01T02:00:00Z')
  await page.clock.install({time})
  await page.clock.pauseAt(new Date(time.getTime()+1000))
  await open()
  // Select arenas via a profile fixture. No combat state edits.
  await page.evaluate(key=>{localStorage.removeItem(key);localStorage.setItem('ink-rivals:profile:v1',JSON.stringify({version:1,cleared:3,coins:330,crystals:30,wins:3,gear:'none',skin:'jade',ownedGear:['none'],ownedSkins:['jade'],receipts:[],sound:true,reduced:false}))},key)
  await page.reload()
  await page.evaluate(()=>document.fonts.ready)
  const run=ms=>page.clock.runFor(ms)
  await run(144)
  for(let i=0;i<4;i++){
    await tap('campaign')
    await tap('chapter-'+i)
    await run(128)
    if(i===3)await shot('boss-intro')
    await tap('start')
    await calibrate()
    await run(1184)
    await shot('arena-'+(i+1))
    await audit(page,'arena '+i)
    if(i===0){
      await press('right')
      // Release forward before the jab. Holding it now selects a slower dash strike.
      await run(560)
      await lift()
      await press('light',2)
      await run(48)
      await lift(2)
      await run(112)
      await shot('strike')
      assert.notEqual(await page.locator('.enemy em').textContent(),'86 / 86')
    }
    if(i===3){
      await run(1024)
      await shot('boss')
      await run(176)
      await press('guard')
      await run(112)
      await shot('boss-parry')
      assert.equal(await page.locator('.player em').textContent(),'100 / 100')
      await lift()
    }
    await tap('pause')
    await tap('home')
    await run(32)
    report.arenas.push(i)
  }
  await end()
  console.log('PASS screenshots, strike + boss')
}
try{
  const which=process.argv[2]
  if(!which||which==='sizes')await sizes()
  if(!which||which==='shop')await commerce()
  if(!which||which==='upgrade')await upgrade()
  if(!which||which==='arenas')await arenas()
  if(!which){
    const desktop=await browser.newPage({viewport:{width:1200,height:760}})
    await desktop.goto(base)
    assert.equal(await desktop.locator('.dock').isVisible(),false)
    assert.equal(await desktop.locator('#ui').evaluate(e=>e.inert),true)
    await desktop.close()
    report.features.push('non-touch desktop notice')
    save('mobile-report',report)
  }
}finally{await browser.close()}
