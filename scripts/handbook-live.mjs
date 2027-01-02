// Replay only the prompts visible on the production page. The browser clock
// is controlled, but every attack is a trusted touch on the rendered pad.
import assert from 'node:assert/strict'
import {launch,phone,key,save} from './phone.mjs'
import {audit} from './audit.mjs'
import {fresh} from '../src/progress.ts'
import {heroes,heroIds} from '../src/roster.ts'

async function verify(browser,w,h,stick){
  const {page,open,tap,press,pressAt,lift,calibrate,profile,shot,end}=await phone(browser,w,h,1)
  const time=new Date('2027-01-01T01:00:00Z'),run=ms=>page.clock.runFor(ms)
  await page.clock.install({time})
  await page.clock.pauseAt(new Date(+time+1000))
  if(stick){
    const p=fresh()
    p.hero='swift';p.controls='joystick';p.ownedArts.push('meteor');p.arts=['meteor',null]
    p.gear='boots';p.ownedGear.push('boots');p.training.stationary=true
    await page.addInitScript(([k,v])=>{if(!localStorage.getItem(k))localStorage.setItem(k,v)},[key,JSON.stringify(p)])
  }
  const name=w+'-'+(stick?'stick':'pad'),capture=label=>shot(name+'-'+label)
  const state=()=>page.evaluate(()=>({
    status:document.querySelector('#ui').dataset.combo,
    coach:document.querySelector('#coach').textContent,
    count:document.querySelectorAll('#route .passed').length,
    keys:[...document.querySelectorAll('.pad.prompt')].map(n=>n.dataset.action),
    dir:['up','right','down','left'][[...document.querySelectorAll('.compass svg')].findIndex(n=>n.classList.contains('prompt'))]
  }))
  await open();await run(96)
  const initial=await profile(),report=[]
  const fullSpeed=stick===(w===568)
  if(stick)assert.equal(initial.hero,'swift')
  await tap('practice');await tap('handbook')
  assert.match(await page.locator('.book-body h2').textContent(),new RegExp(stick?'비연':'묵영'))
  await tap('close')
  if(stick){
    const inset=w===568?34:59
    await page.addStyleTag({content:'#ui,#overlay{--left:'+inset+'px;--right:'+inset+'px;--bottom:21px}'})
  }
  for(const hero of heroIds){
    await tap('see-'+hero);await tap('handbook')
    await audit(page,hero+' book')
    assert.ok(await page.locator('.handbook').evaluate(n=>[n,...n.querySelectorAll('section,.commands')].every(el=>
      el.scrollHeight<=el.clientHeight+1&&el.scrollWidth<=el.clientWidth+1)),hero+' clipping')
    if(['kite','lock','staff','blade'].includes(hero))await capture(hero)
    for(const index of [0,1]){
      const label=hero+'-'+index
      const commands=await page.locator('.book-pages section').nth(index).locator('kbd').allTextContents()
      await tap('combo-'+index);await run(96)
      assert.equal(await page.locator('.player b').textContent(),heroes[hero].name)
      await audit(page,label)
      if(hero==='ink'&&!index){
        await tap('pause');await audit(page,'pause');await tap('resume')
        await calibrate();await press('heavy');await run(96);await lift();await run(800)
        assert.equal((await state()).status,'failed')
        await capture('wrong')
        await tap('combo-retry');await run(96)
        assert.equal((await state()).count,0)
        if(fullSpeed)await tap('combo-speed')
      }
      assert.equal(await page.locator('[data-go=combo-speed]').textContent(),fullSpeed?'1배속':'0.5배속')
      await calibrate()
      const pad=stick?await page.locator('.joystick').boundingBox():null
      const axes={left:[-.36,0],right:[.36,0],up:[0,-.36],down:[0,.36]}
      for(let i=0;i<commands.length;i++){
        const s=await state()
        assert.equal(s.status,'active',label+' '+JSON.stringify(s))
        assert.equal(s.count,i)
        const dir=s.dir??s.keys.find(k=>axes[k])
        const button=s.keys.find(k=>!axes[k])
        assert.ok(dir||button,label+' missing prompt')
        if(dir&&pad){
          const [x,y]=axes[dir]
          await pressAt({x:pad.x+pad.width*(.5+x),y:pad.y+pad.height*(.5+y)},1)
        }else if(dir)await press(dir,1)
        if(dir&&button&&stick)await run(64)
        if(button)await press(button,2)
        await run(64)
        if(button)await lift(2)
        if(dir)await lift(1)
        if(hero==='lock'&&index===1&&i===1)await capture('takeoff')
        // The triple punch also runs in the half-speed combo book.
        const attempts=button==='special'&&!fullSpeed?85:50
        for(let j=0;j<attempts;j++){
          const next=await state()
          if(next.status!=='active'||next.count>i&&(next.dir||next.keys.length))break
          await run(64)
        }
        if(i===1&&hero==='kite'&&index)await capture('follow')
        if(i===0&&hero==='staff'&&!index)await capture('range')
      }
      const result=await state()
      assert.equal(result.status,'done',label+' '+JSON.stringify(result))
      assert.equal(result.count,commands.length)
      assert.match(result.coach,/성공/)
      if(index&&['staff','lock','blade'].includes(hero))await capture(label+'-done')
      report.push({hero,index,commands,result})
      await tap('combo-book')
      assert.match(await page.locator('.book-pages h3').nth(index).textContent(),/성공/)
      assert.equal(await page.locator('.book-body h2 small').textContent(),'전체 '+report.length+' / 20')
      assert.deepEqual(await profile(),initial)
    }
    await tap('close')
    console.log(name,hero,'both passed')
  }
  await tap('home');await tap('practice');await tap('practice-go');await run(1200)
  assert.equal(await page.locator('.player b').textContent(),stick?'비연':'묵영')
  assert.equal(await page.locator('.combo-bar').count(),0)
  await tap('pause')
  assert.match(await page.locator('.panel.pause').textContent(),stick?/낙성각/:/질풍권/)
  assert.deepEqual(await profile(),initial)
  assert.ok(await page.evaluate(()=>window.events.some(e=>e.type==='touchstart'&&e.trusted&&e.touches===2)))
  save(name,{chrome:browser.version(),offline:process.env.INK_OFFLINE==='1',report})
  await end()
}
const browser=await launch()
try{
  for(const [w,h] of [[568,320],[844,390]])for(const stick of [false,true]){
    await verify(browser,w,h,stick)
  }
}finally{await browser.close()}
