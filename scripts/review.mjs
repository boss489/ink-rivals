import {base,launch,output} from './phone.mjs'
const round=process.argv[2]||'after'
const browser=await launch()
try{
for (const [width,height] of [[844,390],[568,320]]){
  const page=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width,height},deviceScaleFactor:2})
  page.on('pageerror',e=>console.error(e))
  const time=new Date('2026-10-01T02:00:00.000Z')
  await page.clock.install({time})
  await page.clock.pauseAt(new Date(time.getTime()+1000))
  await page.goto(base)
  await page.evaluate(()=>document.fonts.ready)
  await page.clock.runFor(1104)
  const shot=async(name)=>page.screenshot({path:output+'/'+round+'-'+width+'-'+name+'.png',scale:'css'})
  const tap=async key=>{
    const box=await page.locator('[data-go="'+key+'"]').boundingBox()
    if(!box)throw Error('not found '+key)
    await page.touchscreen.tap(box.x+box.width/2,box.y+box.height/2)
    await page.clock.runFor(64)
  }
  await shot('home')
  await tap('guide')
  await shot('guide')
  await tap('close')
  await tap('gear')
  await shot('gear')
  await tap('home')
  await tap('shop')
  await shot('shop')
  await tap('buy-0')
  await shot('purchase')
  await tap('cancel')
  await tap('home')
  await tap('campaign');await tap('film-skip')
  await page.clock.runFor(2256)
  await shot('chapter')
  await tap('start')
  await page.clock.runFor(1152)
  await shot('duel')
  await page.clock.runFor(1472)
  await shot('hit')
  await page.close()
}
}finally{await browser.close()}
