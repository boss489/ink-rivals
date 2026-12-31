import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {mkdirSync} from 'node:fs'
const url=process.env.BASE_URL||'http://127.0.0.1:5196/ink-rivals/'
const output=process.env.TRAINING_OUTPUT||'artifacts/training'
mkdirSync(output,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,headless:true,args:['--disable-dev-shm-usage','--no-sandbox']})
const sizes=[[568,320],[667,375],[844,390],[932,430]].filter(([w])=>!process.env.TRAINING_WIDTH||Number(process.env.TRAINING_WIDTH)===w)
try{
  for(const [width,height] of sizes){
    const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,locale:'ko-KR'})
    const errors=[]
    page.on('pageerror',e=>errors.push(String(e)))
    page.on('response',r=>{if(r.status()>=400)errors.push(r.status()+' '+r.url())})
    const tap=async go=>page.locator('[data-go="'+go+'"]').last().tap({timeout:4000})
    const action=async key=>page.locator('[data-action="'+key+'"]').tap({timeout:4000})
    const shot=name=>page.screenshot({path:output+'/'+width+'-'+name+'.png',scale:'css'})
    const profile=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ink-rivals:profile:v1')))
    const ready=()=>page.locator('[data-state=live]').waitFor({timeout:6000})
    const bounds=async()=>{
      const bad=await page.locator('.panel button').evaluateAll(btns=>btns.flatMap(b=>{
        const r=b.getBoundingClientRect()
        return r.x<-1||r.y<-1||r.right>innerWidth+1||r.bottom>innerHeight+1||r.height<36?[b.dataset.go]:[]
      }))
      assert.deepEqual(bad,[])
    }
    await page.goto(url)
    await page.locator('#ui.home').waitFor()
    if(width===568||width===844){
      await tap('shop');await tap('buy-0');await tap('success')
      await page.locator('#ui.shop .owned').waitFor()
      assert.equal((await profile()).coins,150)
      await tap('home');await tap('arts');await tap('art-quake');await tap('buy-art')
      await page.locator('.art-equip-hint').waitFor()
      assert.equal((await profile()).coins,70)
      assert.deepEqual((await profile()).arts,['rush','rise'])
      await shot('owned-not-equipped')
      await tap('slot-0')
      await tap('art-flurry');await tap('buy-art');await tap('slot-1')
      assert.deepEqual((await profile()).arts,['quake','flurry'])
      assert.equal((await profile()).crystals,5)
      await shot('equipped')
      await page.reload()
      await page.locator('#ui.home').waitFor()
      assert.deepEqual((await profile()).arts,['quake','flurry'])
    }
    await tap('practice')
    await bounds()
    await tap('training-infiniteHealth');await tap('training-stationary')
    assert.equal(await page.locator('[data-go=training-infiniteHealth]').getAttribute('aria-pressed'),'true')
    assert.equal(await page.locator('[data-go=training-stationary]').getAttribute('aria-pressed'),'true')
    await bounds();await shot('setup')
    await tap('practice-go');await ready()
    assert.equal(await page.locator('.enemy em').textContent(),'∞ / ∞')
    await page.waitForTimeout(1800)
    assert.equal(await page.locator('.player em').textContent(),'100 / 100')
    await action('tech')
    if(width===568||width===844)await page.waitForFunction(()=>document.querySelector('#coach')?.textContent.includes('지맥파 적중'))
    await shot('attack')
    assert.equal(await page.locator('.enemy em').textContent(),'∞ / ∞')
    if(width===568||width===844){
      await tap('pause');await tap('retry');await ready()
      const cdp=await page.context().newCDPSession(page)
      const point=async(key,id)=>{
        const r=await page.locator('[data-action="'+key+'"]').boundingBox()
        return {x:r.x+r.width/2,y:r.y+r.height/2,id}
      }
      const down=await point('down',1),tech=await point('tech',2)
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[down]})
      await page.waitForFunction(()=>document.querySelector('.pad.tech')?.getAttribute('aria-label')?.includes('연타권'))
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[tech]})
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[tech]})
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
      await page.waitForFunction(()=>document.querySelector('#coach')?.textContent.includes('연타권 적중'))
      assert.equal(await page.locator('.enemy em').textContent(),'∞ / ∞')
      await shot('slot-b')
      await cdp.detach()
    }
    await tap('pause');await bounds();await tap('practice-config')
    await bounds()
    await tap('training-infiniteHealth')
    await tap('practice-go');await ready()
    assert.equal(await page.locator('.enemy em').textContent(),'86 / 86')
    await action('tech')
    await page.waitForFunction(()=>parseInt(document.querySelector('.enemy em').textContent)<86)
    await tap('pause');await tap('home')
    await page.reload();await page.locator('#ui.home').waitFor();await tap('practice')
    assert.equal(await page.locator('[data-go=training-infiniteHealth]').getAttribute('aria-pressed'),'false')
    assert.equal(await page.locator('[data-go=training-stationary]').getAttribute('aria-pressed'),'true')
    await tap('close');await tap('missions');await tap('attempt');await ready()
    assert.notEqual(await page.locator('.enemy em').textContent(),'∞ / ∞')
    await tap('pause')
    assert.equal(await page.locator('[data-go=practice-config]').count(),0)
    assert.deepEqual(errors,[])
    console.log('PASS',width,height)
    await page.close()
  }
}finally{await browser.close()}
