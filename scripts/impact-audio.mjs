// Reproduce with node scripts/impact-audio.mjs before | after. The baseline
// comes from the named commit even after the working tree has changed.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {chromium} from 'playwright'
import {transformWithEsbuild} from 'vite'

const stage=process.argv[2]??'after'
assert(['before','after'].includes(stage))
const file='src/sound.ts', before=stage==='before', baseline=process.env.INK_IMPACT_BASE||'62c92efdcd32f003005c36aa189c317beaf9b85a'
const code=before?execFileSync('git',['show',baseline+':'+file],{encoding:'utf8'}):readFileSync(file,'utf8')
const {code:js}=await transformWithEsbuild(code,file,{format:'iife',globalName:'InkAudio'})
const dir=process.env.INK_IMPACT_EVIDENCE||'artifacts/impact/audio'
process.env.TMPDIR=resolve('.cache/impact-audio-browser')
for(const path of [dir,process.env.TMPDIR])mkdirSync(path,{recursive:true})
const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{channel:'chrome'}),args:['--no-sandbox','--disable-background-networking']})
try{
  const page=await browser.newPage()
  const errors=[]
  page.on('pageerror',err=>errors.push(String(err)))
  await page.addScriptTag({content:js})
  const {pcm,...report}=await page.evaluate(async before=>{
    const rate=48000, seed=1253436
    const hit=(move,big=false,hero='ink',counter=false,meta={})=>['hit',big,move,hero,counter,meta]
    const cases={
      jab:hit('jab'),cross:hit('cross'),heavy:hit('heavy',true),counter:hit('heavy',true,'ink',true),
      guard:['guard',false,'heavy'],parry:['parry',false,'heavy'],whiff:['whiff',false,'heavy'],
      kick:hit('kick'),armor:hit('jab',false,'ink',false,{armor:true}),
      air1:hit('airTrio',false,'swift',false,{air:true,phase:0,combo:1}),
      air2:hit('airTrio',false,'swift',false,{air:true,phase:1,combo:2}),
      air3:hit('airTrio',false,'swift',false,{air:true,phase:2,combo:3}),
      break:['break',false,'pierce'],grab:hit('grab',true),upper:hit('uppercut'),soar:hit('soar'),palm:hit('skyPalm'),airSlam:hit('skyFall',true),
      crash:['crash',false,'skyFall'],wall:['wall',false,'eject'],breach:['breach',false,'eject'],
      land:['land',false,'skyFall'],nova:hit('nova',true),ko:['ko',false,'nova']
    }
    for(const hero of ['ink','swift','titan','reed','kite'])cases[hero]=hit('special',hero!=='swift',hero)
    const clips=['jab','heavy','guard','parry','grab','crash','wall','ink','nova','ko']
    const pcm=[],metrics={}
    const ms=n=>Math.round(n*rate/1000)
    const round=v=>+v.toFixed(5)
    const rms=(x,a=0,b=x.length)=>{
      let sum=0
      for(let i=a;i<b;i++)sum+=x[i]*x[i]
      return round(Math.sqrt(sum/(b-a)))
    }
    // Analyze the unmodified master in a second, independent filter graph.
    async function bands(buffer){
      const c=new OfflineAudioContext(3,buffer.length,rate)
      const src=c.createBufferSource(), merge=c.createChannelMerger(3)
      src.buffer=buffer
      const filter=(type,hz)=>{
        const f=c.createBiquadFilter()
        f.type=type; f.frequency.value=hz; f.Q.value=-3.01
        return f
      }
      src.connect(filter('lowpass',150)).connect(merge,0,0)
      src.connect(filter('highpass',220)).connect(filter('lowpass',4000)).connect(merge,0,1)
      src.connect(filter('highpass',4000)).connect(merge,0,2)
      merge.connect(c.destination)
      src.start()
      const result=await c.startRendering()
      return [0,1,2].map(i=>rms(result.getChannelData(i),0,ms(150)))
    }
    async function render(name,events){
      let state=seed
      Math.random=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296)
      const lead=400 // 150 render quanta at 48 kHz, whole-menu cue excluded
      const c=new OfflineAudioContext(1,ms(lead+events.at(-1)[0]+600),rate)
      // Offline rendering starts suspended. Expose a running state only to
      // Sound's gesture gate, with the real Web Audio clock and destination.
      window.AudioContext=function(){return c}
      Object.defineProperty(c,'state',{value:'running'})
      const s=new window.InkAudio.Sound()
      s.unlock()
      let voices=0
      const emit=keys=>{
        for(const key of keys){
          if(key==='charge')s.setCharging(true,60)
          else if(key==='mute')s.enabled=false
          else if(key==='stop')s.stop()
          else s.play(...cases[key])
          voices=Math.max(voices,s.voices?.size??0)
        }
      }
      // Like normal gameplay, exercise the bus once before contact. This
      // avoids measuring the compressor's cold-start ramp on every hit.
      s.play('ui')
      const pauses=events.map(([t,keys])=>({promise:c.suspend((lead+t)/1000),keys}))
      const pending=c.startRendering()
      for(const {promise,keys} of pauses){
        await promise
        emit(keys)
        await c.resume()
      }
      const full=await pending, x=full.getChannelData(0).slice(ms(lead))
      const buffer=c.createBuffer(1,x.length,rate)
      buffer.copyToChannel(x,0)
      let peak=0,peakFrame=0,over=0
      for(let i=0;i<x.length;i++){
        if(!Number.isFinite(x[i]))throw Error('Non-finite output '+name)
        const a=Math.abs(x[i])
        if(a>peak){peak=a;peakFrame=i}
        if(a>=1)over++
      }
      const onset=x.findIndex(v=>Math.abs(v)>.002)
      if(onset<0)throw Error('No signal '+name)
      const [low,mid,high]=await bands(buffer)
      const crestDb=round(20*Math.log10(peak/rms(x)))
      metrics[name]={peak:round(peak),over,crestDb,onsetMs:round(onset*1000/rate),peakMs:round(peakFrame*1000/rate),
        snap:rms(x,onset,onset+ms(12)),body:rms(x,onset+ms(12),onset+ms(90)),
        low,mid,high,tail:rms(x,x.length-ms(100)),voices:voices||null}
      if(name==='mute'||name==='stop'){
        const residual=rms(x,ms(100))
        metrics[name].afterCancel=residual
        if(residual>0.0001)throw Error(name+' failed to silence within 28 ms')
      }
      if(clips.includes(name))pcm.push(...x.subarray(0,ms(420)))
      if(!before&&(peak>=.99||voices>8||metrics[name].tail>0.0001))throw Error(name+JSON.stringify(metrics[name]))
    }
    // WAV slot order must match the clip index, independent of case order.
    for(const name of clips)await render(name,[[0,[name]]])
    for(const name of Object.keys(cases))if(!clips.includes(name))await render(name,[[0,[name]]])
    // Relative to the uppercut at frame 12 in the four-hit practice route.
    await render('airRoute',[[0,['upper']],[233,['soar']],[633,['palm']],[967,['airSlam']],[1283,['crash','land']]])
    await render('finisher',[[0,['nova','ko']],[280,['crash','wall']],[460,['breach']]])
    await render('stress',[[0,Array(16).fill('heavy')],[24,Array(16).fill('nova')],[44,['crash','wall','breach','ko']]])
    if(!before)for(const cancel of ['mute','stop'])await render(cancel,[[0,['charge','ink']],[72,[cancel]]])
    if(!before){
      if(metrics.stress.voices!==8)throw Error('Cannot verify one-shot ceiling')
      for(const [a,b] of [['jab','cross'],['heavy','counter'],['guard','parry']]){
        if(metrics[a].peak===metrics[b].peak&&metrics[a].body===metrics[b].body)throw Error(a+' and '+b+' are indistinguishable')
      }
    }
    return {rate,seed,clips,clipMs:420,metrics,pcm}
  },before)
  assert.deepEqual(errors,[])
  const wav=Buffer.alloc(44+pcm.length*2)
  wav.write('RIFF');wav.writeUInt32LE(wav.length-8,4);wav.write('WAVEfmt ',8)
  wav.writeUInt32LE(16,16);wav.writeUInt16LE(1,20);wav.writeUInt16LE(1,22)
  wav.writeUInt32LE(report.rate,24);wav.writeUInt32LE(report.rate*2,28)
  wav.writeUInt16LE(2,32);wav.writeUInt16LE(16,34);wav.write('data',36);wav.writeUInt32LE(wav.length-44,40)
  pcm.forEach((v,i)=>wav.writeInt16LE(Math.round(Math.max(-1,Math.min(1,v))*32767),44+i*2))
  const path=dir+'/'+stage
  writeFileSync(path+'.wav',wav)
  writeFileSync(path+'.json',JSON.stringify({chrome:browser.version(),source:before?baseline+':'+file:file,
    method:'Chrome OfflineAudioContext, mono float before PCM conversion. Exclude a 400 ms lead containing one menu cue to warm the graph for every render. Snap and body RMS at 0-12 and 12-90 ms after onset >0.002. Low, mid and high RMS at 0-150 ms through second-order 150 Hz LP, 220-4000 Hz BP, 4000 Hz HP. Tail RMS in last 100 ms. Crest in dB over each full render including 600 ms from last event. Over counts samples at or above full scale. Stress deliberately stacks 36 requests in 44 ms. AfterCancel measures RMS from 28 ms after cancelling a sustained charge and special together. Voices is the peak tracked one-shot count. Mono PCM16 WAV uses equal 420 ms slots without normalization.',...report},null,2)+'\n')
  if(!before){
    const base=JSON.parse(readFileSync(dir+'/before.json','utf8')).metrics
    for(const name of ['jab','heavy','crash','wall','nova','ko'])assert(report.metrics[name].mid/base[name].mid>=1.5,name+' mobile-mid energy improvement')
    assert(report.metrics.air3.body>report.metrics.air1.body*1.5,'air route final hit must sound distinct')
    assert(report.metrics.jab.peak>report.metrics.whiff.peak*1.8,'whiff distinct from landed hit')
    compareWav()
  }
  console.table(report.metrics)
}finally{await browser.close()}

// Plot the actual PCM files on identical linear scales. Each column spans
// 24 samples (0.5 ms), retaining both polarities and narrow transients.
function compareWav(){
  const panel=[['before','기존','#f5bb75'],['after','개선','#5ee5d6']]
  const cues=[['jab','잽'],['heavy','강공격'],['parry','튕기기'],['crash','지면 충돌']]
  let svg='<svg xmlns="http://www.w3.org/2000/svg" width="1210" height="740" font-family="sans-serif" font-size="16" fill="#f1eef7">'
  svg+='<rect width="100%" height="100%" fill="#151520"/><text x="32" y="49" font-size="24" font-weight="bold">INK RIVALS　/　타격음 파형</text>'
  svg+='<text x="1175" y="46" text-anchor="end" fill="#bfc5db">48 kHz 모노 · 진폭 ±1 · 개별 정규화 없음</text>'
  for(const [row,[,title]] of cues.entries())svg+='<text x="32" y="'+(193+140*row)+'" font-weight="bold">'+title+'</text>'
  panel.forEach(([id,title,color],col)=>{
    const path=dir+'/'+id, wav=readFileSync(path+'.wav')
    const {rate,clipMs,clips,metrics}=JSON.parse(readFileSync(path+'.json','utf8'))
    assert.equal(wav.readUInt32LE(24),48000)
    const size=clipMs*rate/1000
    assert.equal(wav.length,44+size*2*clips.length)
    for(const [index,cue] of clips.entries()){
      let peak=0
      for(let i=index*size;i<(index+1)*size;i++)peak=Math.max(peak,Math.abs(wav.readInt16LE(44+i*2)/32767))
      assert(Math.abs(peak-metrics[cue].peak)<.00003,cue)
    }
    const x=155+col*532
    svg+='<g transform="translate('+x+' 0)"><text y="100" fill="'+color+'" font-size="20" font-weight="bold">'+title+'</text>'
    for(let i=0;i<=4;i++)svg+='<text x="'+120*i+'" y="702" text-anchor="middle" fill="#bfc5db">'+i*60+' ms</text>'
    for(const [row,[cue]] of cues.entries()){
      const start=44+2*size*clips.indexOf(cue),y=186+140*row
      svg+='<g transform="translate(0 '+y+')"><rect y="-60" width="480" height="120" fill="#202334"/>'
      svg+='<path stroke="#393c50" d="M0 0H480 M120 -60v120 M240 -60v120 M360 -60v120"/>'
      let d='',last=0
      for(let i=0;i<480*24;i++){
        const sample=wav.readInt16LE(start+i*2)/32767
        const v=Math.round(sample*60)
        if(i%24===0)d+='M'+(i/24)+' '+last
        if(v!==last)d+='V'+v
        last=v
      }
      svg+='<path transform="scale(1 -1)" stroke="'+color+'" fill="none" d="'+d+'"/><text x="470" y="-34" text-anchor="end" fill="'+color+'">peak '+metrics[cue].peak.toFixed(3)+'</text></g>'
    }
    svg+='</g>'
  })
  writeFileSync(dir+'/waveform.svg',svg+'</svg>\n')
}
