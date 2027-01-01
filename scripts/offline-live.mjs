// Two real Vite builds on one disposable Pages-shaped origin. No game hooks.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,readdirSync,mkdirSync,writeFileSync} from 'node:fs'
import {createServer} from 'node:http'
import {extname,join,relative} from 'node:path'
import {build} from 'vite'
import {audit} from './audit.mjs'
import {key} from './phone.mjs'
import {fresh,PREVIOUS_SAVE_KEY} from '../src/progress.ts'
import {chromium} from 'playwright'

const out=process.env.INK_EVIDENCE||'.cache/offline'
mkdirSync(out,{recursive:true})
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
function bundle(dir){
  const files=new Map()
  for(const item of readdirSync(dir,{recursive:true,withFileTypes:true})){
    if(item.isFile()){
      const path=join(item.parentPath,item.name)
      files.set(relative(dir,path).replaceAll('\\','/'),readFileSync(path))
    }
  }
  return files
}
const A=bundle('dist')
await build({logLevel:'error',build:{outDir:out+'/next'},plugins:[{
  name:'next-release',transform(code,id){
    if(id.endsWith('/src/main.ts'))return code+'\ndocument.title+=" · B"'
  }
}]})
const B=bundle(out+'/next')
const script=files=>[...files.keys()].find(x=>x.startsWith('assets/index-')&&x.endsWith('.js'))
assert.notEqual(script(A),script(B))
const audio=[...A.keys()].filter(x=>/\.(mp3|wav)$/.test(x))
assert.equal(audio.length,11)
for(const path of audio)assert.deepEqual(A.get(path),readFileSync('public/'+path))
const prefix='/ink-rivals/'
const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webmanifest':'application/manifest+json','.woff2':'font/woff2','.svg':'image/svg+xml','.json':'application/json','.mp3':'audio/mpeg','.wav':'audio/wav'}
let live=A,broken='',down=false,gate
const requests=[]
const server=createServer(async(req,res)=>{
  const {pathname}=new URL(req.url,'http://localhost')
  const file=pathname.slice(prefix.length)||'index.html'
  requests.push({path:pathname,down})
  if(down){res.destroy();return}
  if(!pathname.startsWith(prefix)||!live.has(file)){res.end('network only');return}
  if(gate && file===(live===A?'fonts/Anton.txt':script(B)))await gate.promise
  res.writeHead(200,{'Content-Type':mime[extname(file)]||'text/plain','Cache-Control':'no-store'})
  res.end(file===broken?'stale file from another release':live.get(file))
})
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve))
const base='http://127.0.0.1:'+server.address().port+prefix
let context
const report={base,files:A.size-1,bytes:[...A].reduce((s,[path,b])=>path==='sw.js'?s:s+b.length,0),
  audio:Object.fromEntries(audio.map(x=>[x,hash(A.get(x))])),builds:[script(A),script(B)],runs:[]}
const tap=(page,go)=>page.locator('[data-go="'+go+'"]').last().tap()
const state=(page,value)=>page.locator('.offline-entry[data-state="'+value+'"]').waitFor({state:'attached'})
const status=(page,text)=>page.locator('.offline [role=status]').filter({hasText:text}).waitFor()
const profile=page=>page.evaluate(k=>localStorage.getItem(k),key)
const names=page=>page.evaluate(()=>caches.keys())
async function verifyFiles(page,files){
  // The caller compares the top-level navigation bytes separately.
  const expected=Object.fromEntries([...files].filter(([path])=>!['index.html','sw.js'].includes(path)).map(([path,bytes])=>[path,hash(bytes)]))
  const actual=await page.evaluate(async paths=>{
    const values={}
    for(const path of paths){
      const response=await fetch('./'+path)
      const digest=await crypto.subtle.digest('SHA-256',await response.arrayBuffer())
      values[path]=Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')
    }
    return values
  },Object.keys(expected))
  assert.deepEqual(actual,expected)
}
async function run(width,height){
  live=A;broken='';down=false;requests.length=0
  // CDP returns in-incognito for a private context. An empty path creates a
  // disposable, regular Chrome profile and leaves the user's browser alone.
  context=await chromium.launchPersistentContext('',{channel:'chrome',headless:true,
    args:['--disable-background-networking','--disable-dev-shm-usage'],viewport:{width,height},deviceScaleFactor:1,isMobile:true,hasTouch:true,locale:'ko-KR'})
  context.setDefaultTimeout(9000)
  report.chrome=context.browser().version()
  const errors=[]
  context.on('page',p=>p.on('pageerror',e=>errors.push(String(e))))
  await context.addInitScript(()=>{
    window.audioProbe={requests:[],decodes:0}
    const get=window.fetch,decode=BaseAudioContext.prototype.decodeAudioData
    window.fetch=function(resource,...args){
      if(/\.(wav|mp3)/.test(String(resource)))window.audioProbe.requests.push(String(resource))
      return get.call(this,resource,...args)
    }
    BaseAudioContext.prototype.decodeAudioData=function(...args){
      window.audioProbe.decodes++
      return decode.apply(this,args)
    }
  })
  let page=await context.newPage()
  const old=fresh()
  old.version=2
  old.mastery.length=old.heroWins.length=12
  old.coins=117
  for(const k of ['seals','checkpoint','losses','cinematics','presented','trials'])delete old[k]
  if(width===844)await page.addInitScript(([k,v])=>{
    if(!localStorage.getItem(k))localStorage.setItem(k,v)
  },[PREVIOUS_SAVE_KEY,JSON.stringify(old)])
  const result={width,height,checks:[]}
  const check=async label=>{
    result.checks.push(await audit(page,label))
    await page.screenshot({path:out+'/'+width+'-'+label+'.png'})
  }
  const go=async(url=base)=>{
    const nav=await page.goto(url)
    await page.locator('#ui.home').waitFor()
    await page.evaluate(()=>document.fonts.ready)
    assert.deepEqual(await page.evaluate(()=>window.audioProbe),{requests:[],decodes:0})
    return nav
  }
  const offline=async value=>{down=value;await context.setOffline(value)}
  await go(base+'?start=mobile')
  await check('home')
  const before=await profile(page)
  if(width===844)assert.equal(JSON.parse(before).coins,117)
  assert(!requests.some(r=>/\.(wav|mp3)$/.test(r.path)||r.path.endsWith('sw.js')))
  const cdp=await context.newCDPSession(page)
  const manifest=await cdp.send('Page.getAppManifest')
  assert.deepEqual(manifest.errors,[])
  assert.equal(manifest.url,base+'game.webmanifest')
  // Chrome resolves the id against the origin, not the manifest directory.
  const parsed=manifest.manifest
  assert.equal(parsed.id,base)
  assert.equal(parsed.startUrl,base)
  assert.equal(parsed.scope,base)
  assert.equal((await cdp.send('Page.getAppId')).appId,base)
  for(const size of [192,512]){
    const png='ink-'+size+'.png'
    assert(parsed.icons.some(i=>i.url===base+png&&i.sizes===size+'x'+size))
    assert.equal(A.get(png).readUInt32BE(16),size)
    assert.equal(A.get(png).readUInt32BE(20),size)
  }
  console.log(width,'Chrome manifest',parsed.id,parsed.startUrl,parsed.scope)
  const unrelated=['sibling-app-v1','ink-rivals:/other/:v1','ink-rivals:/ink-rivals/:user']
  await page.evaluate(async keys=>{for(const k of keys)await caches.open(k)},unrelated)
  await tap(page,'offline')
  await page.locator('[data-go=install]').waitFor()
  await check('prepare')
  if(width===568){
    broken='audio/dojo.mp3'
    await tap(page,'prepare')
    await status(page,'다시 시도')
    assert.deepEqual(await names(page),unrelated)
    broken=''
  }
  gate=Promise.withResolvers()
  await tap(page,'prepare')
  await state(page,'busy')
  await tap(page,'close')
  await tap(page,'practice')
  await page.locator('.panel.practice').waitFor()
  await tap(page,'close')
  await state(page,'busy')
  gate.resolve()
  gate=undefined
  await state(page,'ready')
  await page.waitForFunction(()=>navigator.serviceWorker.controller)
  await tap(page,'offline')
  await check('ready')
  assert.equal(await profile(page),before)
  const install=await cdp.send('Page.getInstallabilityErrors')
  console.log(width,'installability',install)
  assert.deepEqual(install.installabilityErrors,[])
  result.install=install
  const initial=await names(page)
  assert.equal(initial.length,unrelated.length+1)
  await tap(page,'close')
  const removeFile=(id,file)=>page.evaluate(async([id,file])=>(await caches.open(id)).delete(file),[id,base+file])
  if(width===568)assert(await removeFile(initial.at(-1),'audio/loss.mp3'))
  else await page.evaluate(async id=>{
    const cache=await caches.open(id)
    await cache.put('./ink-512.png',new Response('wrong bytes'))
  },initial.at(-1))
  await tap(page,'offline')
  await state(page,'idle')
  await tap(page,'prepare')
  await state(page,'ready')
  await tap(page,'prepare')
  await status(page,'새 업데이트가 없습니다.')
  await tap(page,'close')
  await offline(true)
  const reload=await page.reload()
  assert(reload.fromServiceWorker())
  await state(page,'ready')
  assert.deepEqual(await page.evaluate(()=>window.audioProbe),{requests:[],decodes:0})
  await tap(page,'recommended')
  await page.locator('[data-state=live]').waitFor()
  await page.locator('[data-action=light]').tap()
  await page.locator('.result strong').filter({hasText:'SUCCESS'}).waitFor()
  await tap(page,'home')
  await tap(page,'shop');await tap(page,'buy-0');await tap(page,'success')
  await page.locator('.panel.buy').waitFor({state:'detached'})
  await tap(page,'home')
  await tap(page,'settings');await tap(page,'joystick');await tap(page,'close')
  await tap(page,'practice');await tap(page,'drills');await tap(page,'arena-1');await tap(page,'drill-idle');await tap(page,'practice-go')
  await page.locator('[data-state=live]').waitFor()
  await page.waitForFunction(()=>window.audioProbe.requests.some(url=>url.endsWith('sound/inkarena.mp3'))&&window.audioProbe.decodes>=3)
  await tap(page,'pause');await tap(page,'home')
  const saved=await profile(page)
  assert.deepEqual(JSON.parse(saved).completed,['jab'])
  assert.equal(JSON.parse(saved).controls,'joystick')
  assert.equal(JSON.parse(saved).receipts.length,1)
  await page.close()
  page=await context.newPage()
  const nav=await go(base+'index.html?offline=1')
  assert(nav.fromServiceWorker())
  assert.deepEqual(await nav.body(),A.get('index.html'))
  await state(page,'ready')
  assert.equal(await profile(page),saved)
  await tap(page,'offline');await check('reopen');await tap(page,'close')
  await verifyFiles(page,A)
  const query=await page.evaluate(async()=>await(await fetch('ink.svg?src=pwa')).text())
  assert.equal(query,A.get('ink.svg').toString())
  for(const url of ['unknown.json','../sibling/ink.svg']){
    assert(await page.evaluate(async path=>fetch(path).then(()=>false,()=>true),url))
  }
  console.log(width,'offline game, save and files OK')
  await offline(false)
  for(const url of ['../other/ink.svg','unknown.json']){
    assert.equal(await page.evaluate(async path=>(await fetch(path)).text(),url),'network only')
  }
  await tap(page,'practice');await tap(page,'practice-go')
  await page.locator('[data-state=live]').waitFor()
  const update=()=>page.evaluate(async()=>{
    const r=await navigator.serviceWorker.ready
    await r.update()
    const worker=r.installing
    if(worker)await new Promise(resolve=>worker.addEventListener('statechange',()=>{if(worker.state!=='installing')resolve()}))
    return !!r.waiting
  })
  live=B
  broken=script(B)
  assert.equal(await update(),false)
  assert.deepEqual(await names(page),initial)
  assert(await page.locator('[data-state=live]').count())
  const cursor=requests.length
  if(width===568){
    broken=''
    assert.equal(await update(),true)
  }else{
    live=A
    await tap(page,'pause');await tap(page,'home')
    await state(page,'ready')
    await tap(page,'offline')
    await page.locator('[data-go=prepare]:enabled').waitFor()
    gate=Promise.withResolvers()
    live=B
    broken=''
    await tap(page,'prepare')
    await state(page,'busy')
    await tap(page,'close');await tap(page,'practice');await tap(page,'practice-go')
    await page.locator('[data-state=live]').waitFor()
    gate.resolve()
    gate=undefined
    await page.waitForFunction(async()=>!!(await navigator.serviceWorker.ready).waiting)
  }
  assert(!requests.slice(cursor).some(r=>/\.(mp3|wav)$/.test(r.path)))
  assert.equal(await page.locator('[data-go=offline]').count(),0)
  assert(await page.locator('[data-state=live]').count())
  assert.equal((await names(page)).length,initial.length+1)
  const second=await context.newPage()
  const held=await second.goto(base+'?other=1')
  assert(held.fromServiceWorker())
  assert.deepEqual(await held.body(),A.get('index.html'))
  await state(second,'update')
  await tap(second,'offline');await tap(second,'apply-update')
  await status(second,'다른 INK RIVALS')
  assert(!(await page.title()).endsWith(' · B'))
  assert.equal(await page.locator('#ui.fight').count(),1)
  await second.close()
  if(await page.locator('[data-go=pause]').isVisible()&&!await page.locator('.panel.pause').count())await tap(page,'pause')
  await tap(page,'home')
  await state(page,'update');await check('update')
  await tap(page,'offline');await check('update-panel')
  if(width===568){
    assert(await removeFile((await names(page)).at(-1),script(B)))
    await tap(page,'apply-update')
    await status(page,'복구')
    assert(!(await page.title()).endsWith(' · B'))
  }
  await Promise.all([page.waitForNavigation(),tap(page,'apply-update')])
  await state(page,'ready')
  assert((await page.title()).endsWith(' · B'))
  assert.equal(await profile(page),saved)
  assert.deepEqual((await names(page)).filter(n=>initial.includes(n)),unrelated)
  assert.equal((await names(page)).length,initial.length)
  await offline(true)
  const next=await go(base+'?v=2')
  assert(next.fromServiceWorker())
  assert.deepEqual(await next.body(),B.get('index.html'))
  await state(page,'ready')
  await tap(page,'offline')
  await verifyFiles(page,B)
  if(width===844)assert.equal(await page.evaluate(k=>localStorage.getItem(k),PREVIOUS_SAVE_KEY),JSON.stringify(old))
  assert.deepEqual(errors,[])
  console.log(width,'failed update, fight hold, two tabs, explicit reload and offline B OK')
  await context.close()
  context=undefined
  report.runs.push(result)
}
try{
  for(const [w,h] of [[568,320],[844,390]])await run(w,h)
  writeFileSync(out+'/report.json',JSON.stringify(report,null,2)+'\n')
}catch(error){
  for(const page of context?.pages()??[])console.error(page.url(),await page.locator('body').innerText().catch(()=>''))
  throw error
}finally{gate?.resolve();await context?.close();server.close()}
