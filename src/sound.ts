import type {HitEvent,Move} from './types'
import type {Hero} from './roster'

type Cue = Exclude<HitEvent['kind'],'charge'>|'ui'
const maxVoices=8

// One contact owns all of its layers. Times below are milliseconds relative
// to a single audio-clock edge, independent of slow frames or hitstop.
class Voice {
  private sources=new Set<AudioScheduledSourceNode>()
  private gate:GainNode
  private at:number
  constructor(private c:AudioContext,bus:AudioNode,private noise:AudioBuffer,
              private offset:number,private done:()=>void){
    this.at=c.currentTime
    this.gate=c.createGain()
    this.gate.connect(bus)
  }
  private schedule(source:AudioScheduledSourceNode,node:AudioNode,start:number,length:number,level:number,attack:number){
    const t=this.at+start/1000,end=t+length/1000
    const g=this.c.createGain()
    g.gain.setValueAtTime(0,t)
    g.gain.linearRampToValueAtTime(level,t+attack/1000)
    g.gain.exponentialRampToValueAtTime(level*.25,t+length*.00032)
    g.gain.exponentialRampToValueAtTime(.0001,end)
    node.connect(g).connect(this.gate)
    this.sources.add(source)
    source.onended=()=>{
      this.sources.delete(source)
      if(!this.sources.size){
        this.gate.disconnect()
        this.done()
      }
    }
    if(source instanceof AudioBufferSourceNode)source.start(t,this.offset)
    else source.start(t)
    source.stop(end)
  }
  tone(start:number,length:number,from:number,to:number,level:number,attack=1,type:OscillatorType='sine'){
    const src=this.c.createOscillator(),t=this.at+start/1000
    src.type=type
    src.frequency.setValueAtTime(from,t)
    src.frequency.exponentialRampToValueAtTime(to,t+length*.00044)
    this.schedule(src,src,start,length,level,attack)
  }
  grit(start:number,length:number,from:number,to:number,level:number,attack=.5,q=.76){
    const src=this.c.createBufferSource(),filter=this.c.createBiquadFilter()
    src.buffer=this.noise
    filter.type='bandpass'
    filter.Q.value=q
    const t=this.at+start/1000
    filter.frequency.setValueAtTime(from,t)
    filter.frequency.exponentialRampToValueAtTime(to,t+length*.00068)
    src.connect(filter)
    this.schedule(src,filter,start,length,level,attack)
  }
  stop(){
    const t=this.c.currentTime
    this.gate.gain.setTargetAtTime(0,t,.001)
    for(const source of this.sources)source.stop(t+.006)
    if(this.c.state!=='running')this.gate.disconnect()
  }
}

// Dry slap, a chest-range knock that survives small speakers, then a
// slower low-frequency pressure wave. Flight and floor hits have their own tails.
function strike(v:Voice,big:boolean,m:Move|undefined,hero:Hero|undefined,counter:boolean){
  const superHit=m==='special'||m==='nova'||m==='smash'
  const heavy=big||superHit||(m==='grab'||m==='pushThrow'||m==='reverseThrow'||m==='tripThrow')||m==='eject'||m==='skyFall'||m==='airMeteor'||m==='flurryEnd'
  const quick=!heavy&&(m==='jab'||m==='flurry'||m==='rush')
  if(quick){
    v.grit(0,26,5100,1150,.54,.3)
    v.tone(1,53,760,315,.23,.8,'triangle')
    v.tone(4,91,216,103,.19,3)
  }else{
    v.grit(0,43,3350,1150,.68,.3)
    v.tone(1,85,520,188,.3,.8,'triangle')
    if(heavy)v.tone(4,176,161,55,.39,3)
    else v.tone(4,133,161,82,.29,3)
  }
  if(counter||m==='counter'){
    v.grit(15,69,5900,2450,.42)
    v.tone(21,114,1510,741,.18)
  }
  if(superHit){
    if(m==='nova'){
      v.grit(9,170,1750,290,.65,4)
      v.tone(12,173,610,92,.24,4,'triangle')
      v.grit(42,115,4340,526,.52)
    }else if(hero==='kite'){
      v.grit(6,217,5600,270,.47,11)
      v.tone(18,168,830,83,.23,4,'triangle')
    }else if(m==='smash'||hero==='titan'){
      v.grit(8,225,970,143,.74,3)
      v.tone(31,259,137,42,.33,5)
    }else if(hero==='reed'){
      v.tone(0,140,2480,420,.14,.6,'triangle')
      v.grit(14,157,1600,6700,.4,9)
    }else if(hero==='swift'){
      v.grit(19,53,7300,2100,.44)
      v.tone(19,59,990,362,.16)
    }else{
      v.grit(7,185,1240,3950,.45,8)
      v.tone(24,208,296,56,.27,5,'triangle')
    }
  }else if(m==='airTrio'||m==='airVault'){
    v.grit(4,106,3100,570,.51,2)
    v.tone(9,93,405,144,.19,3)
  }else if(m==='airMeteor'||m==='flurryEnd'||m==='slideEnd'){
    v.grit(3,169,1640,215,.57,5)
    v.tone(16,149,282,73,.27,4,'triangle')
  }else if(m==='soar'||m==='rise'){
    v.grit(6,177,1010,6450,.45,16,1.8)
    v.tone(12,132,312,910,.16,3)
  }else if(m==='uppercut'||m==='vault'){
    v.grit(5,143,640,4600,.39,12,1.8)
    v.tone(6,82,255,590,.17,2)
  }else if(m==='retreatHook'){
    v.grit(1,126,1450,5200,.46,7,1.5)
    v.grit(16,102,2580,360,.55,4)
    v.tone(12,112,380,106,.24,3,'triangle')
  }else if(m==='advancePalm'){
    v.grit(3,85,2870,780,.49,4)
    v.tone(7,80,390,155,.14,2)
  }else if(m==='advanceKick'||m==='retreatKick'){
    v.grit(3,155,2060,410,.54,8)
    v.tone(15,120,330,92,.19,3)
  }else if(m==='pushThrow'||m==='reverseThrow'||m==='tripThrow'){
    v.grit(2,97,1420,295,.56,5)
    v.tone(22,142,m==='tripThrow'?215:291,66,.26,3,'triangle')
  }else if(m==='grab'){
    v.grit(1,79,1270,380,.57,2)
    v.tone(36,138,231,72,.23,3,'triangle')
    v.grit(38,105,2260,315,.54)
  }else if(m==='skyFall'||m==='dive'){
    v.grit(2,183,4670,385,.46,14,1.52)
    v.tone(6,110,727,148,.16,3)
  }else if(m==='skyPalm'||m==='palm'||m==='eject'){
    v.grit(8,47,5160,2030,.43)
    v.grit(21,120,1180,230,.52,7)
  }else if(m==='quake'||m==='meteor'||m==='heel'){
    v.grit(4,158,1150,210,.67,3)
    v.tone(23,140,283,94,.24)
  }else if(m==='sweep'||m==='slide'||m==='lowHook'){
    v.grit(3,116,2750,520,.46,4)
  }else if(heavy||m==='kick'||m==='airKick'||m==='wheel'){
    v.grit(10,109,2180,420,.47,1)
    v.grit(27,66,3700,1080,.34)
  }
}

function cue(v:Voice,kind:Cue,big:boolean,m:Move|undefined,hero:Hero|undefined,counter:boolean){
  switch(kind){
    case 'hit':strike(v,big,m,hero,counter);break
    case 'guard':
      v.grit(0,61,1740,620,.48)
      v.tone(0,83,375,214,.25,1,'triangle')
      v.tone(4,79,802,724,.075)
      break
    case 'parry':case 'tech':
      v.grit(0,46,6650,3530,.53)
      v.tone(1,kind==='parry'?253:115,1450,1310,.17)
      v.tone(2,137,2950,2750,.08)
      v.grit(13,118,2310,6600,.32,10,2)
      break
    case 'catch':
      v.grit(0,82,1460,330,.58)
      v.tone(0,91,415,189,.24,1,'triangle')
      v.grit(24,37,3030,820,.34)
      break
    case 'break':
      v.grit(0,77,5320,1480,.57)
      v.tone(4,166,1700,330,.18,1,'triangle')
      v.grit(42,145,3010,560,.51,5)
      break
    case 'wall':
      v.grit(0,49,4310,1740,.73)
      v.tone(0,129,323,104,.33,1,'triangle')
      v.grit(17,162,1180,341,.56)
      v.grit(48,63,5700,1620,.41)
      break
    case 'breach':case 'crash':case 'ko':
      v.tone(1,322,kind==='ko'?110:162,43,.4,4)
      v.grit(0,181,kind==='crash'?1930:930,153,.74)
      v.tone(4,131,394,117,.26,2,'triangle')
      if(kind==='breach'){
        for(const delay of [18,51,94,152])v.grit(delay,79,6900-delay*26,828,.37)
      }else if(kind==='crash')v.grit(26,163,3770,340,.45,5)
      else v.grit(42,292,1240,270,.46,22)
      break
    case 'special':
      v.grit(0,273,460,5220,.47,46,1.7)
      v.tone(0,221,83,327,.23,11,'triangle')
      break
    case 'full':
      v.tone(0,188,461,1120,.14,3)
      v.grit(5,165,2210,4550,.22,4)
      break
    case 'cast':
      v.grit(0,130,610,2210,.26,9)
      v.tone(2,104,130,377,.11,9)
      break
    case 'whiff':case 'dodge':case 'jump':
      v.grit(0,kind==='dodge'?171:138,kind==='whiff'?3560:1030,kind==='jump'?3180:413,.36,21,1.45)
      break
    case 'land':
      v.tone(2,114,164,66,.14,3)
      v.grit(0,109,870,304,.23,2)
      break
    case 'ui':v.tone(0,58,455,236,.071,2);break
  }
}

export class Sound {
  private ctx?:AudioContext
  private bus?:DynamicsCompressorNode
  private noise?:AudioBuffer
  private voices=new Map<Voice,number>()
  private mix?:GainNode
  private effects?:GainNode
  private volume=1
  get context(){return this.ctx}
  get musicBus(){return this.mix}
  set gain(value:number){
    this.volume=Math.max(0,Math.min(1,Number.isFinite(value)?value:1))
    if(this.effects&&this.ctx)this.effects.gain.setTargetAtTime(this.volume,this.ctx.currentTime,.018)
    if(!this.volume)this.stop()
  }
  private variant=0
  private wind?:{source:AudioBufferSourceNode,filter:BiquadFilterNode,gain:GainNode}
  private audible=true
  get enabled(){return this.audible}
  set enabled(value:boolean){
    this.audible=value
    if(!value)this.stop()
  }
  stop(){
    this.setCharging(false,0)
    for(const voice of this.voices.keys())voice.stop()
    if(this.ctx?.state!=='running')this.voices.clear()
  }
  setCharging(active:boolean,meter:number){
    const c=this.ctx
    if(!active||!this.enabled||!this.volume||!this.noise||!this.bus||!c||c.state!=='running'||meter>=100){
      if(this.wind){
        const {source,gain}=this.wind
        const t=source.context.currentTime
        gain.gain.cancelScheduledValues(t)
        gain.gain.setTargetAtTime(0,t,.002)
        source.stop(t+.01)
        if(source.context.state!=='running')gain.disconnect()
        this.wind=undefined
      }
      return
    }
    if(!this.wind){
      const source=c.createBufferSource(),filter=c.createBiquadFilter(),gain=c.createGain()
      source.buffer=this.noise
      source.loop=true
      filter.type='bandpass'
      filter.Q.value=2.6
      gain.gain.value=0
      source.connect(filter).connect(gain).connect(this.bus)
      source.start()
      this.wind={source,filter,gain}
    }
    const t=c.currentTime,k=meter*.01
    this.wind.filter.frequency.setTargetAtTime(330+k*k*1880,t,.035)
    this.wind.gain.gain.setTargetAtTime(.19+k*.12,t,.025)
  }
  unlock(){
    if(!window.AudioContext)return
    try{
      const c=this.ctx??=new AudioContext()
      if(c.state!=='running')void c.resume().catch(()=>{})
      if(this.bus)return
      // A single compressor catches overlapping combat events. Attenuating
      // into the shaper gives its soft ceiling room above unity on the bus.
      const bus=c.createDynamicsCompressor(),trim=c.createGain(),ceiling=c.createWaveShaper()
      bus.threshold.value=-13
      bus.knee.value=10
      bus.ratio.value=4
      bus.attack.value=.002
      bus.release.value=.095
      trim.gain.value=.125
      ceiling.curve=Float32Array.from({length:4097},(_,i)=>.87*Math.tanh((i/2048-1)*10))
      // Keep the contact bus unchanged below its original ceiling. Music
      // gets an independent path; only the summed peaks share a safety knee.
      const effects=c.createGain(),mix=c.createGain(),safety=c.createWaveShaper()
      effects.gain.value=this.volume
      safety.curve=Float32Array.from({length:4097},(_,i)=>{
        const x=i/2048-1,a=Math.abs(x)
        return a<=.82?x:Math.sign(x)*(.82+.16*Math.tanh((a-.82)/.16))
      })
      bus.connect(trim).connect(ceiling).connect(effects).connect(mix)
      mix.connect(safety).connect(c.destination)
      this.mix=mix;this.effects=effects
      this.bus=bus
      this.noise=c.createBuffer(1,Math.ceil(c.sampleRate*.58),c.sampleRate)
      const data=this.noise.getChannelData(0)
      // Repeatable noise without advancing the random state used for combat.
      let seed=731
      for(let i=0;i<data.length;i++)data[i]=((seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648)-1
      c.onstatechange=()=>{
        if(c.state!=='running')this.stop()
        if(c.state==='closed'){this.ctx=this.bus=this.noise=undefined;this.mix=this.effects=undefined}
      }
    }catch{this.enabled=false}
  }
  play(kind:HitEvent['kind']|'ui',big=false,move?:Move,hero?:Hero,counter=false){
    const c=this.ctx
    if(kind==='charge'||!this.enabled||!this.volume||!c||!this.noise||!this.bus||c.state!=='running')return
    const priority=kind==='ko'?4:kind==='breach'||kind==='wall'||kind==='special'||kind==='parry'?3
      :kind==='hit'&&(big||counter)||kind==='guard'||kind==='break'||kind==='crash'||kind==='full'?2
      :kind==='hit'||kind==='cast'||kind==='catch'||kind==='tech'?1:0
    if(this.voices.size>=maxVoices-2&&priority<2)return
    if(this.voices.size>=maxVoices){
      const victim=[...this.voices].sort((a,b)=>a[1]-b[1])[0]
      if(!victim||victim[1]>=priority)return
      victim[0].stop();this.voices.delete(victim[0])
    }
    // Rotate through different slices of noise on successive combo hits.
    this.variant=(this.variant+1)%11
    const voice=new Voice(c,this.bus,this.noise,this.variant*.021,()=>this.voices.delete(voice))
    this.voices.set(voice,priority)
    cue(voice,kind,big,move,hero,counter)
  }
}
