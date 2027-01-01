// npm run build, then node scripts/sound-live.mjs. Optional INK_AUDIO_BASE
// points to an older production dist for same-input, loudness-matched A/B WAVs.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {transformWithEsbuild} from 'vite'
import {launch,base} from './phone.mjs'

const out=process.env.INK_EVIDENCE||'.cache/sound-live'
mkdirSync(out,{recursive:true})
const browser=await launch()
const report={chrome:browser.version(),runs:[]}
const baseline=process.env.INK_AUDIO_BASE
const near=(a,b)=>Math.abs(a-b)<.002

// A parallel silent tap on the final shaper. Never replace the game output.
function monitor(){
  const p=window.probe={starts:[],buffers:[],loops:[],pcm:[],peak:0,clips:0,touches:0}
  document.addEventListener('pointerdown',e=>{if(e.isTrusted&&e.pointerType==='touch')p.touches++},true)
  const connect=AudioNode.prototype.connect,start=AudioBufferSourceNode.prototype.start
  AudioNode.prototype.connect=function(dest,...args){
    if(dest===this.context.destination&&this instanceof WaveShaperNode){
      p.ctx=this.context
      const meter=this.context.createScriptProcessor(1024,2,1)
      meter.onaudioprocess=e=>{
        const l=e.inputBuffer.getChannelData(0),r=e.inputBuffer.getChannelData(1)
        for(let i=0;i<l.length;i++){
          const peak=Math.max(Math.abs(l[i]),Math.abs(r[i]))
          p.peak=Math.max(p.peak,peak)
          if(peak>=1)p.clips++
          if(p.record)p.pcm.push((l[i]+r[i])/2)
        }
      }
      connect.call(this,meter);connect.call(meter,dest)
    }
    return connect.call(this,dest,...args)
  }
  const decode=BaseAudioContext.prototype.decodeAudioData
  BaseAudioContext.prototype.decodeAudioData=async function(...args){
    const b=await decode.apply(this,args)
    p.buffers.push(b)
    return b
  }
  AudioBufferSourceNode.prototype.start=function(at,offset=0,...args){
    const b=this.buffer
    if(this.loop&&b.duration>1&&this.context===p.ctx){
      const loop={duration:b.duration,end:this.loopEnd,offset,ended:false}
      p.loops.push(loop)
      this.addEventListener('ended',()=>loop.ended=true)
    }else if(!this.loop&&b.duration!==.58){
      p.starts.push({at,duration:b.duration,offset,rate:this.playbackRate.value,delay:at-this.context.currentTime})
    }
    return start.call(this,at,offset,...args)
  }
}

async function open(width,height,mode){
  const page=await browser.newPage({viewport:{width,height},hasTouch:true,isMobile:true,deviceScaleFactor:1})
  const requests=[],errors=[]
  page.setDefaultTimeout(6000)
  page.on('pageerror',e=>errors.push(String(e)))
  await page.route('**/*',route=>{
    const url=route.request().url()
    if(!url.startsWith(base))return route.abort()
    const path=url.slice(base.length).split('?')[0]||'index.html'
    if(/\.(mp3|wav)$/.test(path))requests.push(path)
    if(mode==='404'&&path.startsWith('sound/'))return route.fulfill({status:404,body:'missing'})
    if(mode==='bench'&&path==='index.html')return route.fulfill({contentType:'text/html',body:'<button>unlock</button>'})
    return route.fulfill({path:resolve(mode==='base'?baseline:'dist',path)})
  })
  await page.addInitScript(monitor)
  await page.goto(base)
  assert.deepEqual(requests,[])
  assert.equal(await page.evaluate(()=>!!probe.ctx),false)
  const tap=go=>page.locator('[data-go="'+go+'"]').first().tap()
  const live=()=>page.locator('[data-state=live]').waitFor()
  const loop=seconds=>page.waitForFunction(d=>{
    const active=probe.loops.filter(l=>!l.ended)
    return d===0?!active.length:active.length===1&&Math.abs(active[0].duration-d)<.002&&active[0].end===active[0].duration
  },seconds)
  const city=async()=>{
    for(const k of ['practice','drills','arena-1','drill-idle','practice-go'])await tap(k)
    await live()
  }
  const silence=async()=>{
    await page.waitForTimeout(240)
    await page.evaluate(()=>{probe.pcm=[];probe.record=true})
    await page.waitForFunction(()=>probe.pcm.length>4096)
    assert.equal(await page.evaluate(()=>{probe.record=false;return probe.pcm.every(x=>x===0)}),true)
  }
  const done=async()=>{
    const stats=await page.evaluate(()=>({peak:probe.peak,clips:probe.clips,touches:probe.touches,rate:probe.ctx.sampleRate}))
    assert(stats.peak>.01&&stats.peak<.99&&!stats.clips&&stats.touches>0)
    assert.deepEqual(errors,[])
    report.runs.push({width,mode,requests,...stats})
    console.log(width,mode,stats)
    await page.close()
  }
  return {page,tap,requests,loop,city,live,silence,done}
}

// Trim only leading silence. Match integrated loudness by constant gain so
// the transient/decay relationship and spectral balance survive comparison.
function measure(name,{pcm,rate}){
  const start=pcm.findIndex(v=>Math.abs(v)>.002)
  assert(start>=0)
  const end=start+Math.round(rate*(name.endsWith('special')?1.55:.4))
  assert(pcm.length>=end,'short capture: '+name)
  const input=Buffer.from(Float32Array.from(pcm.slice(start,end)).buffer)
  const ff=(...args)=>execFileSync('ffmpeg',['-v','error','-f','f32le','-ar',String(rate),'-ac','1','-i','-',...args],{input})
  const loudness=gain=>JSON.parse(ff('-af','volume='+gain+'dB,loudnorm=print_format=json:stats_file=-','-f','null','/dev/null')).input_i
  const raw=Number(loudness(0)),gain=-24-raw
  const matched=Number(loudness(gain))
  assert(Math.abs(matched+24)<.15)
  ff('-af','volume='+gain+'dB','-y',out+'/'+name+'.wav')
  return {raw,matched}
}

async function fight(mode){
  const {page,tap,requests,city,live,done}=await open(844,390,mode)
  for(const k of ['settings','music','close'])await tap(k)
  await city()
  assert(!requests.includes('sound/inkarena.mp3'))
  const result={}
  for(const action of ['light','heavy','special']){
    if(action!=='light'){await tap('pause');await tap('retry');await live()}
    const hp=await page.evaluate(()=>{
      probe.starts=[];probe.pcm=[];probe.record=true
      return parseInt(document.querySelector('.enemy em').textContent)
    })
    await page.locator('[data-action='+action+']').tap()
    await page.waitForFunction(h=>parseInt(document.querySelector('.enemy em').textContent)<h,hp)
    await page.waitForTimeout(action==='special'?1700:610)
    const {starts,damage,...audio}=await page.evaluate(h=>{
      probe.record=false
      return {starts:probe.starts,pcm:probe.pcm,rate:probe.ctx.sampleRate,damage:h-parseInt(document.querySelector('.enemy em').textContent)}
    },hp)
    const samples=starts.filter(s=>near(s.duration,10.039))
    assert.equal(samples.length,mode==='candidate'?1:0,JSON.stringify(starts))
    if(samples.length){
      const core=starts.find(s=>near(s.duration,action==='light'?.112:.184))
      assert.equal(samples[0].at,core.at)
      assert(samples[0].delay<=.001&&samples[0].delay>-.02)
    }
    result[action]={damage,samples,...measure(mode+'-'+action,audio)}
  }
  assert.equal(requests.filter(p=>p==='sound/combat.mp3').length,mode==='base'?0:1)
  console.log(mode,result)
  report[mode]=result
  await done()
}

async function lifecycle(mode){
  const {page,tap,requests,loop,city,silence,done}=await open(568,320,mode)
  await tap('settings');await loop(55.38462)
  assert(!requests.some(path=>path.startsWith('sound/')))
  await tap('close');await city()
  const seconds=mode==='404'?49.65519:32
  await loop(seconds)
  assert.equal(requests.filter(p=>p==='sound/inkarena.mp3').length,1)
  assert.equal(requests.filter(p=>p==='sound/combat.mp3').length,1)
  await page.locator('[data-action=light]').tap()
  await page.waitForFunction(()=>probe.starts.some(s=>Math.abs(s.duration-.112)<.001))
  const sampled=await page.evaluate(()=>probe.starts.some(s=>s.duration>10))
  assert.equal(sampled,mode!=='404')
  await tap('pause');await loop(0);await silence()
  await tap('resume');await loop(seconds)
  assert(await page.evaluate(()=>probe.loops.at(-1).offset>.1))
  if(mode!=='404'){
    report.seam=await page.evaluate(async()=>{
      const b=probe.buffers.find(b=>Math.abs(b.duration-32)<.002)
      const c=new OfflineAudioContext(2,4096,b.sampleRate),src=c.createBufferSource()
      src.buffer=b;src.loop=true;src.loopEnd=b.duration;src.connect(c.destination)
      src.start(0,b.duration-2048/b.sampleRate)
      const audio=await c.startRendering()
      return [0,1].map(i=>{
        const x=audio.getChannelData(i)
        return {jump:Math.abs(x[2048]-x[2047]),pre:Math.max(...x.slice(0,2048).map(Math.abs)),post:Math.max(...x.slice(2048).map(Math.abs))}
      })
    })
    assert(report.seam.every(s=>s.jump<.01&&s.pre>.005&&s.post>.005))
    await page.evaluate(()=>window.dispatchEvent(new Event('pagehide')))
    await loop(0);await silence()
    await page.evaluate(()=>window.dispatchEvent(new Event('pageshow')))
    await tap('resume');await loop(seconds)
    await page.evaluate(()=>probe.ctx.suspend());await page.waitForFunction(()=>probe.ctx.state==='suspended')
    await page.evaluate(()=>probe.ctx.resume());await loop(seconds)
  }
  await tap('pause');await tap('home');await loop(55.38462)
  await tap('settings');await tap('music');await tap('sound');await tap('close')
  await city();await loop(0)
  const n=await page.evaluate(()=>probe.starts.length)
  await page.locator('[data-action=light]').tap()
  await silence()
  assert.equal(await page.evaluate(()=>probe.starts.length),n)
  assert.equal(requests.filter(p=>p==='sound/inkarena.mp3').length,1)
  await done()
}

// Run the actual Sound class separately so rare collision/priority cases do
// not depend on bot timing. The gameplay runs above use only production JS.
async function bench(){
  const {page,done}=await open(568,320,'bench')
  const {code}=await transformWithEsbuild(readFileSync('src/sound.ts','utf8'),'src/sound.ts',{format:'iife',globalName:'AudioTest'})
  await page.addScriptTag({content:code})
  await page.evaluate(()=>{
    window.sound=new AudioTest.Sound()
    document.querySelector('button').onclick=()=>{sound.unlock();sound.prepareFight()}
  })
  await page.locator('button').tap()
  await page.waitForFunction(()=>probe.buffers.length===2&&probe.ctx.state==='running')
  report.bench=await page.evaluate(async()=>{
    const bank=probe.buffers.find(b=>b.duration>10),data=bank.getChannelData(0),rate=bank.sampleRate
    const onsets=[],rotations={}
    const samples=()=>probe.starts.filter(s=>s.duration>2).map(s=>s.duration<3?Math.round(s.offset/.32):s.offset)
    const play=(kind,move='jab',hero='ink',counter=false,armor=false)=>{
      probe.starts=[]
      sound.play(kind,['heavy','special'].includes(move),move,hero,counter,{armor})
      return samples()
    }
    const drain=async()=>{
      sound.stop()
      for(let i=0;i<50&&sound.voices.size;i++)await new Promise(r=>setTimeout(r,10))
      if(sound.voices.size)throw Error('voice leak')
    }
    for(const [family,windows] of Object.entries(AudioTest.cuts)){
      const offsets=windows.map(([start,length])=>{
        const cut=data.subarray(Math.round(rate*start),Math.round(rate*(start+length)))
        const onset=cut.findIndex(x=>Math.abs(x)>.02)
        if(onset<0)throw Error('empty '+family)
        onsets.push(onset*1000/rate)
        return start
      })
      const [kind,move]=({guard:['guard'],counter:['hit','counter'],punch:['hit'],thud:['hit','heavy'],slam:['crash'],wall:['wall'],super:['hit','special']})[family]
      const positions=Array.from({length:3},()=>play(kind,move))
      if(positions.some(a=>a.length!==1||!offsets.includes(a[0])))throw Error(JSON.stringify({family,positions}))
      rotations[family]=new Set(positions.flat()).size
      await drain()
    }
    for(const [hero,first] of [['staff',0],['blade',3]]){
      for(const [kind,move,counter,armor,expected] of [
        ['swing','kick',false,false,first],['whiff','kick',false,false,null],
        ['hit','special',true,false,first+1],['guard','kick',false,false,first+2],
        ['parry','jab',false,false,first+2],['break','heavy',false,false,first+2],
        ['hit','jab',false,true,first+2],['hit','reverseThrow',false,false,7]
      ]){
        const got=play(kind,move,hero,counter,armor)
        if(kind==='whiff'&&sound.voices.size)throw Error('duplicate weapon swing')
        if(JSON.stringify(got)!==JSON.stringify(expected===null?[]:[expected]))throw Error(hero+kind+JSON.stringify(got))
        await drain()
      }
    }
    const swift=[]
    for(const phase of [0,1,2]){
      probe.starts=[]
      sound.play('hit',false,'special','swift',false,{phase})
      swift.push(samples())
    }
    await drain()
    const collision=[play('hit','jab','crane'),play('hit','airGrab','lock'),play('hit','heavy','ink',true,true),
      play('ko','special'),play('parry'),play('land'),play('whiff')]
    await drain()
    // Compare body to attack within each recorded jab. Constant volume
    // changes cancel out of this ratio.
    const decayDb=[]
    await new Promise(r=>setTimeout(r,150))
    for(let i=0;i<3;i++){
      probe.pcm=[];probe.record=true
      play('hit')
      await new Promise(r=>setTimeout(r,380))
      probe.record=false
      const x=probe.pcm,first=x.findIndex(n=>Math.abs(n)>.002)
      const energy=(a,b)=>x.slice(first+Math.round(rate*a),first+Math.round(rate*b)).reduce((s,v)=>s+v*v,0)/(b-a)
      if(first<0||first+rate*.1>x.length)throw Error('short jab')
      decayDb.push(10*Math.log10(energy(.03,.10)/energy(0,.03)))
    }
    await drain()
    for(let i=0;i<30;i++)play('hit')
    const light=sound.voices.size
    for(const kind of ['guard','guard','wall','parry','ko','whiff'])play(kind)
    const priorities=[...sound.voices.values()].sort()
    await new Promise(r=>setTimeout(r,1000))
    return {onsets,rotations,swift,collision,decayDb,light,priorities,remaining:sound.voices.size,bytes:bank.length*4}
  })
  const b=report.bench
  console.log(b)
  assert(Math.max(...b.onsets)<2.5)
  assert(Object.values(b.rotations).every(n=>n===3))
  assert(Math.max(...b.decayDb)-Math.min(...b.decayDb)>1)
  assert.deepEqual(b.swift,[[.05],[3.357604],[2.387604]])
  assert.deepEqual(b.collision,[[6],[7],[],[],[],[],[]])
  assert.equal(b.light,6)
  assert.deepEqual(b.priorities,[1,1,1,2,2,3,3,4])
  assert.equal(b.remaining,0)
  // A second context can lose only duel.wav while combat.mp3 works.
  // No generic texture should be substituted for a missing weapon or throw.
  await page.route('**/audio/duel.wav',r=>r.fulfill({status:404,body:'missing'}))
  await page.evaluate(async()=>{
    await probe.ctx.close()
    probe.buffers=[];probe.starts=[]
  })
  await page.locator('button').tap()
  await page.waitForFunction(()=>probe.buffers.some(b=>b.duration>10)&&probe.ctx.state==='running')
  const fallback=await page.evaluate(()=>{
    probe.pcm=[];probe.record=true
    sound.play('swing',false,'jab','staff')
    sound.play('hit',false,'jab','blade')
    sound.play('hit',true,'grab','lock')
    sound.play('hit',false,'kick','ink')
    return probe.starts.map(s=>s.duration)
  })
  assert.deepEqual(fallback.map(d=>Math.round(d*1000)).filter(ms=>ms!==580),[152,202,156])
  await page.waitForFunction(()=>probe.pcm.some(x=>Math.abs(x)>.05))
  await done()
}

try{
  await bench()
  await fight('candidate')
  if(baseline){
    await fight('base')
    for(const k of Object.keys(report.base))assert.equal(report.base[k].damage,report.candidate[k].damage)
  }
  await lifecycle('city')
  await lifecycle('404')
  await fight('404')
}finally{
  writeFileSync(out+'/report.json',JSON.stringify(report,null,2))
  await browser.close()
}
