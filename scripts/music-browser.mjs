// Production package, real mobile touch, no app debug hooks. Instrument only
// WebAudio browser APIs and isolated storage; never bypass game input.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {mkdir,writeFile,readFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {transformWithEsbuild} from 'vite'
const out=process.env.INK_AUDIO_EVIDENCE||'../audio-browser'
await mkdir(out,{recursive:true})
const base='http://127.0.0.1:49877/ink-rivals/'
const manifest=JSON.parse(await readFile('public/audio/manifest.json','utf8'))
const launch={executablePath:process.env.CHROMIUM_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage','--disable-gpu']}
const browser=await chromium.launch(launch)
const report={chrome:browser.version(),runs:[],mix:null}
try{
  for(const [width,height] of [[568,320],[844,390]]){
    const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'})
    let failAudio=false
    const net=[]
    await context.route('**/*',r=>{
      const url=r.request().url()
      if(!url.startsWith(base))return r.abort()
      const path=url.slice(base.length).split('?')[0]||'index.html'
      if(path.startsWith('audio/')){
        net.push({path,failed:failAudio})
        if(failAudio)return r.fulfill({status:503,body:'offline test'})
      }
      return r.fulfill({path:resolve('dist',path)})
    })
    await context.addInitScript(()=>{
      const e=window.__audioTest={sources:[],param:[],decode:[],contexts:0}
      const orig=window.AudioContext
      window.AudioContext=new Proxy(orig,{construct(t,a,n){e.contexts++;return Reflect.construct(t,a,n)}})
      const realStart=AudioBufferSourceNode.prototype.start
      const realStop=AudioBufferSourceNode.prototype.stop
      const ids=new WeakMap()
      AudioBufferSourceNode.prototype.start=function(...args){
        if(this.buffer&&this.buffer.duration>1.6){
          const id=e.sources.length
          ids.set(this,id)
          e.sources.push({id,duration:this.buffer.duration,loop:this.loop,loopEnd:this.loopEnd,offset:args[1]||0,at:this.context.currentTime,ended:false,stopped:false})
          this.addEventListener('ended',()=>{e.sources[id].ended=true},{once:true})
        }
        return realStart.apply(this,args)
      }
      AudioBufferSourceNode.prototype.stop=function(...args){
        if(ids.has(this))e.sources[ids.get(this)].stopped=true
        return realStop.apply(this,args)
      }
      const realDecode=BaseAudioContext.prototype.decodeAudioData
      BaseAudioContext.prototype.decodeAudioData=function(...args){
        return realDecode.apply(this,args).then(b=>{e.decode.push({duration:b.duration,channels:b.numberOfChannels,frames:b.length,rate:b.sampleRate});return b})
      }
      const originalTarget=AudioParam.prototype.setTargetAtTime
      AudioParam.prototype.setTargetAtTime=function(value,...args){
        if([.28,.40,.44,.43,.64,.68].includes(value))e.param.push(value)
        return originalTarget.call(this,value,...args)
      }
    })
    const page=await context.newPage()
    const errors=[];page.on('pageerror',err=>errors.push(String(err)))
    const tap=async(go)=>page.locator('[data-go="'+go+'"]').first().tap({timeout:10000})
    const soundState=()=>page.evaluate(()=>structuredClone(window.__audioTest))
    const profile=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ink-rivals:profile:v3')))
    const waitLoop=async name=>page.waitForFunction(duration=>window.__audioTest.sources.some(s=>s.loop&&!s.ended&&!s.stopped&&Math.abs(s.duration-duration)<.04),manifest[name].seconds,{timeout:15000})
    const noLoop=()=>page.waitForFunction(()=>window.__audioTest.sources.every(s=>!s.loop||s.ended||s.stopped),null,{timeout:5000})
    const shot=name=>page.screenshot({path:out+'/'+width+'-'+name+'.png'})
    await page.goto(base)
    assert.equal((await soundState()).contexts,0,'no autoplay before gesture')
    assert.equal(net.length,0,'no BGM download before gesture')
    await tap('settings')
    await waitLoop('menu');await shot('settings')
    const menuStart=(await soundState()).sources.at(-1)
    assert.ok(menuStart.loopEnd>=manifest.menu.seconds-.04)
    const assess=await page.locator('.panel.settings').boundingBox()
    assert.ok(assess.y>=0&&assess.y+assess.height<=height&&assess.x>=0&&assess.x+assess.width<=width)
    for(const id of ['sound','music','reduced','close']){
      const r=await page.locator('[data-go="'+id+'"]').boundingBox()
      assert(r&&r.height>=40&&r.y>=0&&r.y+r.height<=height,id+JSON.stringify(r))
    }
    for(const [key,want] of [['musicLevel',35],['soundLevel',75]]){
      const el=page.locator('[data-volume="'+key+'"]')
      const r=await el.boundingBox()
      assert.ok(r&&r.height>=36&&r.y+r.height<=height)
      await page.touchscreen.tap(r.x+7+(r.width-14)*want*.01,r.y+r.height/2)
      await page.waitForFunction(k=>JSON.parse(localStorage.getItem('ink-rivals:profile:v3'))[k]!==({musicLevel:60,soundLevel:100})[k],key)
    }
    let saved=await profile()
    assert.ok(saved.musicLevel>=20&&saved.musicLevel<=50&&saved.soundLevel>=60&&saved.soundLevel<=90)
    await tap('music');assert.equal((await profile()).music,false);await noLoop()
    await tap('sound');assert.equal((await profile()).sound,false)
    await tap('music');await waitLoop('menu') // SFX still muted
    assert.equal((await profile()).sound,false)
    await tap('sound');assert.equal((await profile()).sound,true)
    await tap('close');await tap('practice')
    // Select stationary/infinite to ensure a controlled, real special hit.
    await tap('training-stationary');await tap('training-infiniteHealth');await tap('practice-go')
    await page.locator('[data-state=live]').waitFor()
    await waitLoop('dojo')
    await page.waitForTimeout(480)
    assert.equal((await soundState()).sources.filter(s=>s.loop&&!s.stopped&&!s.ended).length,1)
    const before=(await soundState()).param.length
    await page.locator('[data-action=special]').tap();await page.waitForTimeout(700)
    const ducks=(await soundState()).param.slice(before)
    assert(ducks.some(n=>n===.44||n===.43),'special duck through actual combat input')
    await tap('pause');await noLoop()
    const stopped=(await soundState()).sources.at(-1)
    await tap('resume');await waitLoop('dojo')
    const resumed=(await soundState()).sources.at(-1)
    assert.ok(resumed.offset>.1&&resumed.id>stopped.id,'resume same musical position')
    await page.evaluate(()=>window.dispatchEvent(new Event('blur')))
    await noLoop();await page.locator('.panel.pause').waitFor()
    await page.evaluate(()=>window.dispatchEvent(new Event('focus')))
    await tap('resume');await waitLoop('dojo')
    // Portrait/landscape uses actual resize, and pauses the match.
    await page.setViewportSize({width:height,height:width});await noLoop()
    await page.setViewportSize({width,height});await page.locator('.panel.pause').waitFor()
    await tap('resume');await waitLoop('dojo')
    await tap('pause');await tap('home');await waitLoop('menu')
    const preReload=await profile(),lifecycle=await soundState()
    await page.reload();assert.equal((await soundState()).contexts,0)
    await tap('settings');await waitLoop('menu')
    saved=await profile()
    assert.equal(saved.musicLevel,preReload.musicLevel);assert.equal(saved.soundLevel,preReload.soundLevel)
    await tap('close')
    await tap('campaign');await tap('film-skip')
    // New scene asset unavailable: player still starts and fights.
    failAudio=true
    await tap('start');await page.locator('[data-state=live]').waitFor()
    await page.locator('[data-action=light]').tap()
    await page.waitForTimeout(450)
    assert.equal(await page.locator('[data-state=live]').count(),1)
    assert.equal(net.filter(r=>r.path.endsWith('sunset.mp3')&&r.failed).length,1,'failed BGM request is rate-limited')
    assert.deepEqual(errors,[])
    await shot('failed-track-still-fighting')
    report.runs.push({width,height,net,lifecycle,events:await soundState(),profile:{musicLevel:saved.musicLevel,soundLevel:saved.soundLevel},errors})
    await context.close()
    console.log('PASS lifecycle',width,height)
  }
  // Offline actual WebAudio implementation + decoded track, worst-case stacked
  // effects and music at 100%, same shared graph and peak safety as production.
  const page=await browser.newPage()
  const {code:js}=await transformWithEsbuild(await readFile('src/sound.ts','utf8'),'src/sound.ts',{format:'iife',globalName:'InkAudio'})
  await page.addScriptTag({content:js})
  const track=Array.from(await readFile('public/audio/climax.mp3'))
  report.mix=await page.evaluate(async track=>{
    const rate=48000,length=rate*3, c=new OfflineAudioContext(2,length,rate)
    const buffer=await c.decodeAudioData(Uint8Array.from(track).buffer)
    window.AudioContext=function(){return c}
    Object.defineProperty(c,'state',{value:'running'})
    const sound=new window.InkAudio.Sound();sound.unlock()
    const bgm=c.createBufferSource(),g=c.createGain()
    bgm.buffer=buffer;bgm.loop=true;g.gain.value=.72
    bgm.connect(g).connect(sound.musicBus);bgm.start(0)
    let voices=0
    const cases=[['hit',true,'heavy','ink',false],['special',true,'nova','ink',false],['wall',true,'heavy','ink',false],['parry',true,'heavy','ink',false],['ko',true,'nova','ink',false]]
    const holds=[.05,.101,.20,.25,.35,.55,1.2,2.0].map(t=>c.suspend(t))
    const rendered=c.startRendering()
    for(const hold of holds){
      await hold
      for(let n=0;n<36;n++){sound.play(...cases[n%cases.length]);voices=Math.max(voices,sound.voices.size)}
      c.resume()
    }
    const data=await rendered
    let peak=0,over=0,rms=0,count=0
    for(let k=0;k<2;k++)for(const x of data.getChannelData(k)){peak=Math.max(peak,Math.abs(x));if(Math.abs(x)>=1)over++;rms+=x*x;count++}
    return {decodedDuration:buffer.duration,channels:buffer.numberOfChannels,peak,over,voices,rms:Math.sqrt(rms/count)}
  },track)
  assert.equal(report.mix.channels,2);assert.equal(report.mix.over,0);assert(report.mix.peak<.99&&report.mix.peak>.4);assert(report.mix.voices<=8);assert(report.mix.rms>.012)
  console.log('PASS offline mix',report.mix)
  await page.close()
}finally{
  await writeFile(out+'/report.json',JSON.stringify(report,null,2))
  await browser.close()
}
