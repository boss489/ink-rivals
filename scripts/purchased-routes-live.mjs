import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {mkdirSync,writeFileSync} from 'node:fs'
const base=process.env.BASE_URL||'http://127.0.0.1:5196/ink-rivals/'
const output=process.env.INK_ROUTE_EVIDENCE||'artifacts/purchased-routes'
mkdirSync(output,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--disable-dev-shm-usage','--no-sandbox']})
const techniques=[['wheel','삼연풍각',3,true],['vault','비상쌍각',2,true],['meteor','낙성쇄각',2,true],['flurry','쇄연장',1,false],['slide','용솟음각',1,false]]
const report={browser:browser.version(),runs:[]}
const sizes=[[568,320],[844,390]].filter(([w])=>!process.env.INK_ROUTE_WIDTH||Number(process.env.INK_ROUTE_WIDTH)===w)
try{
  for(const [width,height] of sizes)for(const [index,[art,name,contacts,air]] of techniques.entries()){
    if(process.env.INK_ROUTE_ID&&art!==process.env.INK_ROUTE_ID)continue
    const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,isMobile:true,hasTouch:true,locale:'ko-KR'})
    const errors=[],shots=[],joystick=width===844,slot=(index+Number(joystick))%2
    page.on('pageerror',err=>errors.push(String(err)))
    page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
    await page.addInitScript(()=>{window.trustedTouches=0;document.addEventListener('pointerdown',e=>{if(e.isTrusted&&e.pointerType==='touch')window.trustedTouches++},true)})
    const cdp=await page.context().newCDPSession(page)
    const time=new Date('2026-12-31T10:00:00Z')
    await page.clock.install({time});await page.clock.pauseAt(new Date(+time+1000))
    const run=ms=>page.clock.runFor(ms)
    const shot=async label=>{let file=width+'-'+art+'-'+label+'.png';await page.screenshot({path:output+'/'+file,scale:'css'});shots.push(file)}
    const point=async selector=>{
      const r=await page.locator(selector).last().boundingBox()
      assert(r,selector);assert(r.width>=36&&r.height>=36,selector+' touch target')
      assert(r.x>=-1&&r.y>=-1&&r.x+r.width<=width+1&&r.y+r.height<=height+1,selector+' clipped')
      return {x:r.x+r.width/2,y:r.y+r.height/2}
    }
    const menu=async key=>{const p=await point('[data-go="'+key+'"]');await page.touchscreen.tap(p.x,p.y);await run(34)}
    const state=()=>page.evaluate(()=>({stance:document.querySelector('#ui')?.dataset.stance,live:document.querySelector('#ui')?.dataset.state,
      coach:document.querySelector('#coach')?.textContent,chain:document.querySelector('#chain')?.textContent,
      route:document.querySelector('#route')?.textContent,hp:document.querySelector('.enemy em')?.textContent,
      tech:document.querySelector('.pad.tech')?.textContent,heavy:document.querySelector('.pad.heavy')?.textContent}))
    const until=async(predicate,label,frames=95)=>{
      let current=await state()
      for(let n=0;!predicate(current)&&n<frames;n++){await run(16);current=await state()}
      assert.ok(predicate(current),label+' '+JSON.stringify(current))
      return current
    }
    const profile=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ink-rivals:profile:v3')))
    const touches=new Map()
    async function press(key,id){
      let p
      if(joystick&&(key==='up'||key==='down')){
        const r=await page.locator('.joystick').boundingBox();assert(r)
        p={x:r.x+r.width/2,y:r.y+r.height*(key==='up'?.15:.85)}
      }else p=await point('[data-action="'+key+'"]')
      touches.set(id,{...p,id})
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[touches.get(id)]})
    }
    async function lift(id){
      const ended=touches.get(id);touches.delete(id)
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:touches.size?[ended]:[]})
    }
    async function act(...keys){
      for(let i=0;i<keys.length;i++)await press(keys[i],i+1)
      await run(34)
      for(let i=keys.length;i>=1;i--)await lift(i)
    }
    await page.goto(base);await page.evaluate(()=>document.fonts.ready)
    await menu('shop');await menu('buy-0');await menu('success')
    assert.equal((await profile()).coins,150);assert.equal((await profile()).crystals,20)
    await menu('home');await menu('arts');await menu('art-'+art)
    assert.match(await page.locator('.art-route').textContent(),new RegExp(name))
    await menu('slot-'+slot)
    assert.notEqual((await profile()).arts[slot],art)
    await shot('locked')
    await menu('buy-art')
    assert.ok((await profile()).ownedArts.includes(art))
    assert.notEqual((await profile()).arts[slot],art)
    await menu('slot-'+slot);assert.equal((await profile()).arts[slot],art)
    await shot('equipped')
    await page.reload();await page.evaluate(()=>document.fonts.ready)
    assert.equal((await profile()).arts[slot],art)
    if(joystick){await menu('settings');await menu('joystick');await menu('close')}
    await menu('practice');await menu('training-infiniteHealth');await menu('training-stationary');await menu('practice-go')
    await run(1120);await until(s=>s.live==='live','live countdown',30)
    if(air){
      await act('up');await until(s=>s.stance==='air','jump visible',25);await run(95)
      if(slot){await press('down',1);await run(18);await press('tech',2);await run(34);await lift(2);await lift(1)}
      else await act('tech')
      for(let n=1;n<=contacts;n++){
        const value=await until(s=>s.coach?.includes(name+' '+n+'/'+contacts),name+' hit '+n)
        assert.equal(value.hp,'∞ / ∞')
        if(n>1)assert.equal(value.chain,n+' HIT')
        await shot('contact-'+n)
      }
      if(art==='vault'){await act('heavy');await until(s=>s.chain==='3 HIT','vault spike',45);await shot('spike')}
    }else{
      if(slot){await press('down',1);await run(18);await press('tech',2);await run(34);await lift(2);await lift(1)}
      else await act('tech')
      if(art==='flurry')await until(s=>s.coach?.includes('연타권 3타 적중'),'flurry third hit')
      else await until(s=>s.coach?.includes('용솟음각'),'slide confirm')
      await shot('confirm');await act('heavy')
      const value=await until(s=>s.coach?.includes(name+' 1/1'),name+' finisher')
      assert.equal(value.chain,art==='flurry'?'4 HIT':'2 HIT');await shot('contact-1')
    }
    const trusted=await page.evaluate(()=>window.trustedTouches)
    assert.ok(trusted>=5,'expected trusted touch events')
    assert.deepEqual(errors,[])
    report.runs.push({width,height,art,name,slot,control:joystick?'joystick':'dpad',shots,contacts,passed:true,trusted})
    writeFileSync(output+'/report.json',JSON.stringify(report,null,2))
    console.log('PASS',width,art,slot,name,trusted)
    await page.close()
  }
}finally{await browser.close()}
