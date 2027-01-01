import {chromium} from 'playwright'
import {mkdirSync,writeFileSync} from 'node:fs'
const output=process.env.INK_AUDIT||'../baseline-browser'
mkdirSync(output,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-dev-shm-usage']})
const result=[]
for(const [width,height] of [[568,320],[844,390]]){
  const p=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1,locale:'ko-KR'})
  const errors=[]
  p.on('pageerror',e=>errors.push(String(e)))
  await p.goto(process.env.BASE_URL||'http://127.0.0.1:5196/ink-rivals/')
  await p.evaluate(()=>document.fonts.ready)
  const tap=async k=>{const b=await p.locator('[data-go="'+k+'"]').last().boundingBox();if(b)await p.touchscreen.tap(b.x+b.width/2,b.y+b.height/2)}
  const shot=async n=>p.screenshot({path:output+'/'+width+'-'+n+'.png',scale:'css'})
  const snap=async n=>({name:n,text:await p.locator('#ui,#overlay').allTextContents(),offscreen:await p.locator('button:visible').evaluateAll(bs=>bs.map(b=>({label:b.innerText,rect:b.getBoundingClientRect().toJSON()})).filter(b=>b.rect.x<0||b.rect.y<0||b.rect.right>innerWidth+1||b.rect.bottom>innerHeight+1))})
  const screens=[]
  await shot('home');screens.push(await snap('home'))
  await tap('campaign');await tap('film-skip');await shot('campaign');screens.push(await snap('campaign'))
  await tap('start');await p.locator('[data-state=live]').waitFor();await shot('fight');screens.push(await snap('fight'))
  const raf=await p.evaluate(()=>new Promise(resolve=>{let prev=performance.now(),start=prev,t=[];const f=now=>{t.push(now-prev);prev=now;if(now-start>=2500){t.sort((a,b)=>a-b);resolve({fps:Math.round(t.length*1000/(now-start)*10)/10,p95:t[Math.floor(t.length*.95)],max:t.at(-1)})}else requestAnimationFrame(f)};requestAnimationFrame(f)}))
  await tap('pause');await tap('home');await tap('missions');await shot('mission');screens.push(await snap('mission'))
  await tap('home');await tap('practice');await shot('practice');screens.push(await snap('practice'))
  result.push({width,height,screens,raf,errors})
  await p.close()
}
writeFileSync(output+'/report.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result.map(({width,height,raf,errors,screens})=>({width,height,raf,errors,overflow:screens.map(s=>[s.name,s.offscreen.length])}))))
await browser.close()
