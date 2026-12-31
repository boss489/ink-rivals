import assert from 'node:assert/strict'
import {launch,phone,save} from './phone.mjs'
import {audit} from './audit.mjs'
const browser=await launch(),runs=[]
const cases=[
 ['forward','light','돌진장'],['forward','heavy','쇄풍각'],['back','light','백스핀 블로'],
 ['back','heavy','회신각'],['forward','grab','전방투척'],['back','grab','반신던지기'],
 ['down','grab','발걸어넘기기']
]
try{
 for(const [w,h,joystick] of [[568,320,false],[844,390,true]]){
  const {page,open,tap,press,pressAt,lift,calibrate,shot,end}=await phone(browser,w,h,1)
  const now=new Date('2026-12-31T10:00:00Z')
  await page.clock.install({time:now});await page.clock.pauseAt(new Date(+now+1000))
  const run=ms=>page.clock.runFor(ms)
  await open();await run(80)
  if(joystick){await tap('settings');await tap('joystick');await tap('close');await run(64)}
  await tap('guide');await tap('direction-guide');await run(64)
  const guide=await audit(page,'direction guide')
  assert.match(await page.locator('.direction-table').textContent(),/위치 교대/)
  assert.match(await page.locator('.direction-table').textContent(),/중단 내려차기/)
  assert.match(await page.locator('.direction-table').textContent(),/사용 불가/)
  await shot(w+'-guide');await tap('close');await run(50)
  const dirKey=(f,name)=>name==='down'?'down':(name==='forward')===(f==='right')?'right':'left'
  const dirPress=async(key,id=1)=>{
   if(!joystick)return press(key,id)
   const r=await page.locator('.joystick').boundingBox();assert(r)
   const x=r.x+r.width*(key==='left'?.15:key==='right'?.85:.5)
   const y=r.y+r.height*(key==='down'?.85:key==='up'?.15:.5)
   return pressAt({x,y},id)
  }
  const state=()=>page.evaluate(()=>({face:document.querySelector('#ui').dataset.facing,notice:document.querySelector('#notice')?.textContent,coach:document.querySelector('#coach')?.textContent,stance:document.querySelector('#ui').dataset.stance,mode:document.querySelector('#ui').dataset.state}))
  const until=async(pred,label,frames=95)=>{
   let s=await state()
   for(let n=0;!pred(s)&&n<frames;n++){await run(16);s=await state()}
   assert.ok(pred(s),label+' '+JSON.stringify(s))
   return s
  }
  const chord=async(face,dir,action)=>{
   await dirPress(dirKey(face,dir));await run(18)
   await press(action,2);await run(34)
   await lift(2);await lift();await run(16)
  }
  const approach=async(face)=>{
   await dirPress(dirKey(face,'forward'));await run(630);await lift();await run(48)
  }
  const reverse=async(face)=>{
   await chord(face,'back','grab')
   await until(s=>s.coach.includes('반신던지기 적중')&&s.face!==face,'switch sides')
   const newFace=face==='right'?'left':'right'
   await run(1450);await approach(newFace)
   return newFace
  }
  const begin=async(pattern='stationary')=>{
   if(await page.locator('#ui.fight').count()){await tap('pause');await tap('home');await run(50)}
   await tap('practice')
   const toggle=async(k,want)=>{
    const button=page.locator('[data-go="training-'+k+'"]')
    const checked=(await button.getAttribute('aria-pressed'))==='true'
    if(checked!==want)await tap('training-'+k)
   }
   await toggle('infiniteHealth',true);await toggle('stationary',pattern==='stationary')
   if(pattern!=='stationary'){
    await tap('drills');await audit(page,'guard pattern selector');await tap('drill-'+pattern)
    assert.match(await page.locator('.training-summary').textContent(),pattern==='guard'?/서서 가드/:/앉아 가드/)
   }
   await tap('practice-go');await calibrate();await run(1120)
   assert.equal((await state()).face,'right')
  }
  const restart=async()=>{
   await tap('pause');await tap('retry');await calibrate();await run(1120)
   assert.equal((await state()).face,'right')
  }
  await begin()
  for(const face of ['right','left'])for(const [dir,action,name] of cases){
   if((await state()).face!=='right'||runs.some(r=>r.w===w&&r.kind==='move'))await restart()
   if(face==='left')await reverse('right')
   await chord(face,dir,action)
   const s=await until(s=>s.coach?.includes(name+' 적중'),face+' '+name)
   if(name==='반신던지기')assert.notEqual(s.face,face)
   else assert.equal(s.face,face)
   assert.equal(await page.locator('#facing-hint').textContent(),s.face==='right'?'앞 →':'← 앞')
   await shot(w+'-'+face+'-'+name)
   runs.push({w,h,joystick,kind:'move',face,dir,action,name,result:s})
   console.log('PASS',w,face,name,'after',s.face)
  }
  // The user explicitly excludes aerial grabs. Jump and use the real
  // grab pad: no catch, no hit, and UI explains that landing is required.
  await restart()
  await dirPress('up');await run(125);await press('grab',2);await run(34);await lift(2);await lift()
  const inAir=await until(s=>s.stance==='air'&&s.notice.includes('착지 후 사용'),'air grab denied',40)
  assert.equal(inAir.face,'right')
  assert.equal(await page.locator('.grab').getAttribute('aria-label'),'공중에서는 잡기 불가')
  assert.ok(!inAir.coach.includes('잡기 성공'))
  await shot(w+'-air-grab-disabled')
  runs.push({w,h,joystick,kind:'air-grab-disabled',face:'right',result:inAir})
  console.log('PASS',w,'no air grab')
  // Real selectable practice guards, in both actual screen orders.
  for(const pattern of ['guard','lowGuard']){
   await begin(pattern)
   for(const face of ['right','left']){
    for(const [dir,action,blocked] of [['forward','heavy',pattern==='guard'],['down','light',pattern==='lowGuard']]){
      await restart()
      if(face==='left')await reverse('right')
      await run(100)
      await chord(face,dir,action)
      const name=action==='heavy'?'쇄풍각 적중':'하단 적중'
      const s=await until(s=>blocked?s.coach.includes('가드를 깨')&&s.notice==='막힘':s.coach.includes(name),pattern+' '+face+' '+action)
      assert.equal(s.face,face)
      await shot(w+'-'+pattern+'-'+face+'-'+action)
      runs.push({w,h,joystick,kind:'guard',face,pattern,dir,action,blocked,result:s})
      console.log('PASS',w,pattern,face,action,blocked?'block':'hit')
    }
   }
  }
  const events=await page.evaluate(()=>window.events)
  assert.ok(events.some(e=>e.trusted&&e.touches===2),'no two-finger trusted input')
  assert.ok(events.some(e=>e.trusted&&e.action==='grab'))
  await end()
 }
 save('direction-live',runs);console.log('PASS',runs.length,'mobile direction and guard checks')
}finally{await browser.close()}
