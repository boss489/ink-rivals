import type {Fighter,HitEvent,Move} from './types'
import {paper} from './seals'
import type {Hero} from './roster'
import type {BossSign} from './boss-cues'

type Cue = Exclude<HitEvent['kind'],'charge'>|'ui'|BossSign
const maxVoices=8

// Original, sample-shaped impact cores. These deterministic short buffers are
// sculpted from noise, inharmonic resonances and nonlinear transients rather
// than musical pitches or imported recordings. Mobile playback is mono-safe.
type Core='fist'|'cross'|'heavy'|'kick'|'air'|'slam'|'throw'|'armor'|'guard'|'parry'|'break'|'wall'|'ko'
type Shape={ms:number,crack:number,body:number,gravel:number,tail:number,freq:number,decay:number}
const shapes:Record<Core,Shape>={
  fist:{ms:112,crack:1.25,body:.85,gravel:.32,tail:.16,freq:380,decay:23},
  cross:{ms:152,crack:1.18,body:1.15,gravel:.45,tail:.26,freq:310,decay:35},
  heavy:{ms:184,crack:1.32,body:1.32,gravel:.66,tail:.35,freq:265,decay:49},
  kick:{ms:156,crack:1.08,body:1.25,gravel:.38,tail:.56,freq:315,decay:37},
  air:{ms:146,crack:1.40,body:.94,gravel:.44,tail:.65,freq:450,decay:29},
  slam:{ms:272,crack:1.3,body:1.7,gravel:.94,tail:.7,freq:218,decay:71},
  throw:{ms:202,crack:.67,body:1.65,gravel:.45,tail:.49,freq:244,decay:57},
  armor:{ms:187,crack:1.37,body:.88,gravel:.95,tail:.38,freq:620,decay:39},
  guard:{ms:102,crack:.65,body:.88,gravel:.52,tail:.20,freq:430,decay:22},
  parry:{ms:177,crack:1.42,body:.49,gravel:.88,tail:.29,freq:1070,decay:40},
  break:{ms:235,crack:1.60,body:1.08,gravel:1.15,tail:.55,freq:520,decay:45},
  wall:{ms:267,crack:1.42,body:1.48,gravel:1.13,tail:.78,freq:225,decay:61},
  ko:{ms:335,crack:1.52,body:1.65,gravel:.91,tail:1.02,freq:195,decay:83}
}
const debrisBursts=[[25,.55],[43,.42],[71,.32],[103,.22],[151,.17]] as const
const banks=new WeakMap<BaseAudioContext,Map<string,AudioBuffer>>()
function coreBuffer(c:BaseAudioContext,kind:Core,variant:number){
  let bank=banks.get(c)
  if(!bank){bank=new Map();banks.set(c,bank)}
  const v=variant%3,key=kind+v,prev=bank.get(key)
  if(prev)return prev
  const p=shapes[kind],rate=c.sampleRate,n=Math.ceil(rate*p.ms/1000)
  const b=c.createBuffer(1,n,rate),x=b.getChannelData(0)
  let seed=(0x795a2ef1+Object.keys(shapes).indexOf(kind)*61871+v*97481)>>>0
  let lo=0,chest=0,presence=0,snap=0,cloth=0
  const a=(hz:number)=>1-Math.exp(-2*Math.PI*hz/rate)
  const [al,ac,ap,as,af]=[170,630,2800,7800,1200].map(a)
  const pulse=(ms:number,start:number,rise:number,decay:number)=>ms<start?0:Math.min(1,(ms-start)/rise)*Math.exp(-(ms-start)/decay)
  const mode=(t:number,f:number,d:number,phase:number)=>Math.sin(2*Math.PI*f*(t-.19*t*t)+phase)*Math.exp(-t*1000/d)
  const frequency=p.freq*(.93+v*.07)
  let peak=0
  for(let i=0;i<n;i++){
    const ms=i*1000/rate,t=i/rate
    const w=(seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2147483648-1
    lo+=al*(w-lo);chest+=ac*(w-chest);presence+=ap*(w-presence);snap+=as*(w-snap);cloth+=af*(w-cloth)
    const transient=(snap-presence)*p.crack*(pulse(ms,0,.45,5.7)+.49*pulse(ms,7+v,.7,10))
    const knock=p.body*(.8*(chest-lo)*pulse(ms,1,1.2,22)+
      (mode(t,frequency,p.decay,0)+.55*mode(t,frequency*1.47,p.decay*.68,.6)+
       .28*mode(t,frequency*2.18,p.decay*.43,1.1))*pulse(ms,0,.85,p.decay*2.4)*.39)
    const crunch=p.gravel*(presence-chest)*(pulse(ms,3,1.1,16)+.53*pulse(ms,17+v*2,.9,25))
    const flutter=p.tail*((cloth-lo)*pulse(ms,11,5,p.decay*1.18)+.30*(snap-presence)*pulse(ms,22,3,27))
    // Slow air and debris texture, not just an electronic "beep". For large
    // collisions, irregular small bursts create a material-specific decay.
    let debris=0
    if(kind==='wall'||kind==='break'||kind==='slam'||kind==='ko'){
      for(const [delay,amount] of debrisBursts){
        debris+=(presence-lo)*amount*pulse(ms,delay+v*3,.6,16+v*4)
      }
    }
    const fade=Math.min(1,(n-i)/Math.max(2,rate*.008))
    const sample=Math.tanh((transient+knock+crunch+flutter+debris)*1.65)*fade
    x[i]=sample;peak=Math.max(peak,Math.abs(sample))
  }
  const scale=peak?(.91/peak):1
  for(let i=0;i<n;i++)x[i]*=scale
  bank.set(key,b)
  return b
}
// Pre-render each short variant in separate idle turns after the touch that
// unlocks sound. A cue requested earlier can always render its buffer on demand.
function warmImpactBank(c:AudioContext){
  if(typeof OfflineAudioContext!=='undefined'&&c instanceof OfflineAudioContext)return
  const jobs=(Object.keys(shapes) as Core[]).flatMap(kind=>[0,1,2].map(v=>[kind,v] as const))
  const next=()=>{
    if(c.state==='closed'||!jobs.length)return
    const [kind,v]=jobs.shift()!
    try{coreBuffer(c,kind,v)}catch{return}
    if(jobs.length)schedule()
  }
  const schedule=()=>{
    if(typeof requestIdleCallback==='function')requestIdleCallback(next,{timeout:250})
    else setTimeout(next,24)
  }
  schedule()
}
export type ImpactMeta={finale?:boolean;damage?:number;phase?:number;combo?:number;air?:boolean;armor?:boolean}
function foot(m:Move|undefined,hero:Hero|undefined){
  if(!m||hero==='seal'&&paper(m))return false
  if((hero==='titan'||hero==='lock')&&['kick','airKick','dive','advanceKick','retreatKick','sweep'].includes(m))return false
  if(hero==='crane'&&['advancePalm','retreatHook','lowHook','uppercut'].includes(m))return true
  if(hero==='kite'&&['advancePalm','retreatHook','uppercut'].includes(m))return true
  if(m==='heavy'&&(hero==='swift'||hero==='reed'||hero==='kite'||hero==='ink'))return true
  return m==='dashCheck'||hero==='crane'&&(m==='jab'||m==='cross'||m==='heavy'||m==='signature'||m==='special')||m==='kick'||m==='airKick'||m==='wheel'||m==='sweep'||m==='slide'||m==='heel'||m==='advanceKick'||m==='retreatKick'||m==='airTrio'||m==='airVault'||m==='dive'||m==='signature'&&(hero==='swift'||hero==='reed'||hero==='kite')
}
const bodySlam=(m:Move|undefined)=>m==='skyFall'||m==='airMeteor'||m==='meteor'||m==='quake'||m==='flurryEnd'||m==='eject'||m==='nova'
const throwing=(m:Move|undefined)=>m==='clinch'||m==='airGrab'||m==='grab'||m==='pushThrow'||m==='reverseThrow'||m==='tripThrow'

// Eight isolated Sound one-shots in a single 24 kHz mono PCM sprite.
// Offset and duration are in source seconds, independent of playback rate.
const slice=.32
const sprites=new WeakMap<BaseAudioContext,AudioBuffer>()
// Start and length in seconds on the gapless 32 kHz master. The deeper
// thuds carry the weight of a heavy strike. Kicks and throws keep duel.wav.
export const cuts={
  punch:[[.05,.226083],[3.357604,.236104],[6.484063,.239792]],
  thud:[[.326083,.264562],[3.643708,.265125],[6.773854,.264542]],
  guard:[[.640646,.231083],[3.958833,.241104],[7.088396,.244792]],
  counter:[[.921729,.346333],[4.249937,.314958],[7.383188,.380479]],
  slam:[[1.318062,.478271],[4.614896,.434896],[7.813667,.525479]],
  wall:[[1.846333,.491271],[5.099792,.447896],[8.389146,.538479]],
  super:[[2.387604,.92],[5.597688,.836375],[8.977625,1.011]]
} as const
type Material=keyof typeof cuts
// [dry core, sample]. Keep noisy tails behind the immediate contact.
const balance:Record<Material,readonly [number,number]>={
  punch:[.76,.91],thud:[.78,.93],guard:[.64,1.04],counter:[.82,.70],
  slam:[.84,.79],wall:[.86,.33],super:[.85,.29]
}
const textures=new WeakMap<BaseAudioContext,AudioBuffer>()
async function loadSprite(c:AudioContext,path:string,duration:number,bank:typeof sprites){
  if(typeof OfflineAudioContext!=='undefined'&&c instanceof OfflineAudioContext)return
  try{
    const response=await fetch(new URL(path,document.baseURI))
    if(!response.ok)return
    const buffer=await c.decodeAudioData(await response.arrayBuffer())
    if(c.state!=='closed'&&buffer.numberOfChannels===1&&Math.abs(buffer.duration-duration)<.002)bank.set(c,buffer)
  }catch{/* The synchronous material layers still play offline. */}
}

export function effectFor(kind:Cue,m?:Move,hero?:Hero,meta:ImpactMeta={}){
  if(m==='special'&&hero==='lock')return kind==='hit'?{index:7,rate:.78,level:1.34}:undefined
  if(throwing(m))return kind==='hit'?{index:7,rate:m==='clinch'?.94:m==='airGrab'?.88:m==='tripThrow'?1.15:1,level:1.12}:undefined
  if(hero!=='staff'&&hero!=='blade'){
    if(kind==='hit'&&!meta.armor&&foot(m,hero))return {index:6,rate:hero==='crane'?m==='special'&&(meta.phase===1||meta.finale)?.88:1.12:hero==='swift'?1.24:hero==='reed'?.92:hero==='kite'?1.17:1,level:hero==='crane'&&m==='special'&&(meta.phase===1||meta.finale)?1.04:.79}
    return
  }
  const metal=hero==='blade',base=metal?3:0
  const shift=m==='special'&&(meta.phase??0)>1?(meta.phase===2?.12:metal?-.1:-.14):(meta.phase??0)*(m==='special'?(metal?.19:-.13):.054)
  const heavy=m==='heavy'||m==='smash'||m==='special'||m==='nova'||m==='skyFall'
  if(kind==='swing')return {index:base,rate:(heavy?.92:1.09)+shift,level:metal?.30:.5}
  if(kind==='hit'&&!meta.armor)return {index:base+1,rate:(heavy?.88:1)+shift,level:metal?.78:1.05}
  if(kind==='guard'||kind==='break'||kind==='parry'||kind==='hit'&&meta.armor){
    const rate=meta.armor?.78:kind==='parry'?1.19:kind==='break'?1.04:.91
    return {index:base+2,rate:rate+shift,level:(metal?.78:1.01)*(kind==='guard'?.78:1)}
  }
}

// One contact owns all of its layers. Times below are milliseconds relative
// to a single audio-clock edge, independent of slow frames or hitstop.
class Voice {
  private sources=new Set<AudioScheduledSourceNode>()
  private gate:GainNode
  private at:number
  constructor(private c:AudioContext,bus:AudioNode,private noise:AudioBuffer,
              private offset:number,private rotations:Map<Material,number>,private done:()=>void){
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
  impact(kind:Core,level:number,shift=0,start=0){
    this.sample(coreBuffer(this.c,kind,Math.round(this.offset/.021)),level,1+shift,start)
  }
  // Only primary contacts opt in. Secondary cores (land, counter accent,
  // KO) and every weapon branch must never trigger another sampled attack.
  contact(kind:Core,level:number,shift:number,material?:Material){
    const bank=textures.get(this.c)
    if(!bank||!material){this.impact(kind,level,shift);return}
    const [dry,wet]=balance[material]
    // UI and intervening combo sounds must not reset or skip a take.
    const index=this.rotations.get(material)??0
    const [offset,length]=cuts[material][index]
    this.rotations.set(material,(index+1)%cuts[material].length)
    this.impact(kind,level*dry,shift)
    this.sample(bank,level*wet,1+shift,0,offset,length)
  }
  sprite(index:number,rate:number,level:number){
    const b=sprites.get(this.c)
    if(!b)return false
    this.sample(b,level,rate,0,index*slice,slice)
    return true
  }
  private sample(buffer:AudioBuffer,level:number,rate:number,start:number,offset=0,duration?:number){
    const src=this.c.createBufferSource(),g=this.c.createGain(),variant=Math.round(this.offset/.021)
    src.buffer=buffer
    src.playbackRate.value=Math.max(.73,Math.min(1.42,rate+(variant%5-2)*.018))
    g.gain.value=level
    src.connect(g).connect(this.gate)
    this.sources.add(src)
    src.onended=()=>{
      this.sources.delete(src)
      src.disconnect();g.disconnect()
      if(!this.sources.size){this.gate.disconnect();this.done()}
    }
    src.start(this.at+start/1000,offset,duration)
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
function strike(v:Voice,big:boolean,m:Move|undefined,hero:Hero|undefined,counter:boolean,meta:ImpactMeta){
  const superHit=m==='special'||m==='nova'||m==='smash'
  const heavy=big||superHit||throwing(m)||bodySlam(m)||m==='heavy'||m==='pierce'||m==='advanceKick'||m==='retreatHook'||m==='retreatKick'
  const finalAir=m==='airTrio'&&meta.phase===2||m==='airVault'&&meta.phase===1||m==='airMeteor'&&meta.phase===1
  const kick=foot(m,hero)
  const profile:Core=meta.armor?'armor':throwing(m)?'throw':bodySlam(m)||finalAir||m==='special'&&hero==='kite'?'slam':meta.air||m==='airKick'||m==='skyPalm'||m==='soar'?'air':kick?'kick':heavy?'heavy':m==='cross'||m==='dashDrive'||m==='advancePalm'||m==='signature'?'cross':'fist'
  const phase=Math.max(0,Math.min(3,meta.phase??0)),chain=Math.min(8,Math.max(0,meta.combo??0))
  const identity=hero==='swift'?.085:hero==='titan'?-.085:hero==='reed'?.035:hero==='kite'?.055:0
  // The main snap is short and immediate; weight is emphasized with midrange
  // material, not an indiscriminate gain increase or inaudible sub-bass.
  const actual=meta.damage===undefined||meta.armor?1:Math.max(.86,Math.min(1.10,.94+meta.damage*.005))
  const weight=(meta.finale===false?.72:1)*(profile==='armor'?.91:heavy||finalAir?1.48:kick?1.17:profile==='cross'?1.26:1.08)*(1+chain*.017)*actual
  const quickSuper=m==='special'&&hero==='swift'&&phase<2
  const material=meta.armor||kick||throwing(m)?undefined:quickSuper?'punch':m==='special'&&(hero==='titan'||hero==='kite')?'slam':superHit?'super':
    counter||m==='counter'?'counter':profile==='slam'?'slam':heavy?'thud':'punch'
  v.contact(profile,weight,identity+phase*.027+(counter?.045:0),material)
  if(meta.armor){
    v.grit(8,94,3500,980,.31,3,1.25)
    return
  }
  if(heavy||finalAir){
    v.tone(1,111,293,102,.23,1.4,'triangle')
    v.tone(5,176,161,55,.39,3)
  }else if(kick){
    v.grit(6,75,1540,520,.22,3)
    v.tone(3,104,243,98,.135,2)
  }else{
    v.grit(2,31,4050,1150,.28,.65)
    v.tone(3,64,347,123,.15,2,'triangle')
  }
  // Nonverbal effort-like filtered breath for deliberate, stronger contacts:
  // no synthetic speech, and no voice actor impersonation.
  if(heavy||m==='signature'){
    const breath=hero==='titan'?390:hero==='swift'?920:hero==='reed'?680:hero==='kite'?850:580
    v.grit(19,100,breath*1.42,breath*.78,.27,8,2.9)
  }
  if(counter||m==='counter'){
    v.grit(8,55,5900,2450,.48)
    v.impact('parry',.48,.06,19)
    v.tone(21,114,1510,741,.18)
  }
  if(meta.finale===false){
    v.grit(7,84,1600,4800,.33,6)
  }else if(superHit){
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
  }else if(m==='advancePalm'||m==='dashDrive'){
    v.grit(3,85,2870,780,.49,4)
    v.tone(7,80,390,155,.14,2)
  }else if(m==='advanceKick'||m==='retreatKick'||m==='dashCheck'){
    v.grit(3,155,2060,410,.54,8)
    v.tone(15,120,330,92,.19,3)
  }else if(m==='pushThrow'||m==='reverseThrow'||m==='tripThrow'){
    v.grit(2,97,1420,295,.56,5)
    v.tone(22,142,m==='tripThrow'?215:291,66,.26,3,'triangle')
  }else if(m==='grab'||m==='airGrab'||m==='clinch'){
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

function cue(v:Voice,kind:Cue,big:boolean,m:Move|undefined,hero:Hero|undefined,counter:boolean,meta:ImpactMeta){
  const sheet=hero==='seal'&&m&&paper(m)
  if(sheet){
    const strong=m==='heavy'||m==='advanceKick'||m==='dive'
    if(kind==='cast'){
      v.sprite(3,strong?1.03:1.38,strong?.32:.21)
      v.grit(0,strong?130:80,1700,5200,.19,3)
      return
    }
    if(kind==='hit'&&!meta.armor){
      v.contact(strong?'heavy':'air',strong?1.05:.87,.14,strong?'thud':'punch')
      v.grit(3,strong?154:88,5400,810,.36,4)
      v.tone(6,89,strong?960:1820,470,.13,3,'triangle')
      return
    }
  }
  if(kind==='hit'&&!meta.armor&&hero==='lock'&&(m==='heavy'||m==='advancePalm'||m==='jab')){
    v.contact('cross',m==='heavy'?1.35:1,-.13,'thud')
    v.grit(2,107,2640,335,.59,2)
    return
  }
  if(hero==='seal'&&(m==='sealShot'||m==='sealLow'||m==='special')){
    // Existing Sound air cuts, pitched by flight speed. Only real contacts
    // enter the rotating combat bank below.
    if(kind==='cast'){
      v.sprite(m==='sealLow'?0:3,m==='special'?.79:m==='sealLow'?.94:1.34,m==='special'?.55:.37)
      v.grit(0,157,1260,5250,.29,6)
      return
    }
    if(kind==='whiff'){v.grit(0,130,3350,390,.24,8);return}
    if(kind==='hit'&&!meta.armor)v.tone(7,146,1670,490,.13,4,'triangle')
  }
  const effect=effectFor(kind,m,hero,meta)
  if(effect){
    const loaded=v.sprite(effect.index,effect.rate,effect.level)
    if(effect.index>=6){
      if(!loaded){strike(v,big,m,hero,counter,meta);return}
      const slam=effect.index===7
      v.impact(slam?'throw':'kick',slam?.74:.61,big?-.08:.03)
      // The two dry recordings are sub-heavy. Shape the midrange without
      // stacking a second kick or throw sample, including on an air grab.
      if(slam){
        v.tone(5,175,164,54,.29,3)
        v.grit(3,188,2440,230,.62,4)
      }else{
        v.grit(1,104,3820,550,.58,2)
        if(counter)v.tone(8,114,1510,741,.18)
      }
      return
    }
    const metal=hero==='blade'
    if(kind==='swing'){
      if(!loaded)v.grit(0,metal?152:123,metal?7200:1280,metal?2400:380,.46,20,1.4)
      return
    }
    const blocked=kind!=='hit'||meta.armor
    const weight=blocked?.42:big?.86:.64
    v.impact(meta.armor?'armor':kind==='break'?'break':blocked?'guard':big?'heavy':'cross',weight,metal?.11:-.12)
    if(!loaded){
      v.grit(0,metal?149:72,metal?6600:1900,metal?3000:630,.47,1)
      v.tone(1,metal?188:71,metal?2410:580,metal?2190:288,.19,1,'triangle')
    }
    if(meta.armor){
      v.grit(4,94,metal?4100:1700,620,.24,3,1.5)
      v.tone(6,121,metal?523:281,104,.19,2,'triangle')
    }else if(kind==='parry'){
      v.tone(7,metal?198:92,metal?2310:693,metal?2110:391,.09)
    }
    if(kind==='parry'||kind==='break'||counter)v.impact(kind==='break'?'break':'parry',.54,metal?.14:-.16,14)
    if(big&&!blocked)v.tone(3,145,198,67,.26,2)
    return
  }
  switch(kind){
    // Short non-contact signatures. Only the phase change gets a second accent.
    case 'eclipse':
      v.grit(0,310,1350,145,.58,32,1.6)
      v.tone(24,310,165,48,.28,8,'triangle')
      if(big)v.impact('armor',.68,-.16,119)
      break
    case 'wings':
      v.grit(0,246,760,6300,.53,37,2.8)
      v.grit(59,186,1170,4750,.32,24,1.7)
      if(big)v.grit(133,210,6300,390,.58,15,2.1)
      break
    case 'void':
      // Two converging resonances as the seal closes.
      v.grit(0,295,2350,320,.53,64,3)
      v.tone(0,312,79,164,.19,64,'triangle')
      if(big)v.grit(148,178,680,107,.64,11)
      break
    case 'tide':
      // Low wash followed by a short spray of foam.
      v.grit(0,322,310,1850,.61,74,.85)
      v.grit(86,245,3600,790,.35,54,1.5)
      if(big)v.grit(174,260,1150,215,.58,32)
      break
    case 'mirror':
      // A glassy edge, doubled on reflection.
      v.grit(0,165,6150,2940,.39,12,3.4)
      v.tone(6,276,1920,1740,.085,3)
      if(big)v.tone(102,240,1710,1930,.08,5)
      break
    case 'kiln':
      // Furnace breath and a short metal stop.
      v.grit(0,298,480,2680,.52,92,1.1)
      v.tone(74,215,202,77,.18,5,'triangle')
      if(big)v.impact('armor',.55,.12,155)
      break
    case 'bell':
      // Brass attack with an inharmonic tail.
      v.grit(0,92,5200,1680,.37,3,2.5)
      v.tone(2,408,703,691,.12,2)
      v.tone(4,290,1837,1802,.055,3)
      if(big)v.tone(144,310,701,688,.08,9)
      break
    case 'root':
      // Wood flexes, then a second binding snaps taut.
      v.grit(0,212,980,178,.58,25,2.2)
      v.grit(77,156,330,650,.37,8,3.2)
      if(big)v.grit(163,184,1820,230,.56,6)
      break
    case 'verdict':
      // A wooden stamp with a short metallic rattle on the scales.
      v.grit(0,115,1720,285,.57,3,2.6)
      v.tone(1,131,244,91,.16,2,'triangle')
      if(big)v.grit(117,172,4190,1220,.31,4,3.2)
      break
    case 'flood':
      // Water rushing past the blade, then receding.
      v.grit(0,322,425,3820,.46,110,1.2)
      v.grit(107,203,4800,1620,.25,12,3)
      if(big)v.grit(195,324,1800,240,.42,46,1.4)
      break
    case 'hit':strike(v,big,m,hero,counter,meta);break
    case 'guard':
      v.contact('guard',.77,foot(m,hero)?-.08:0,'guard')
      v.grit(0,61,1740,620,.48)
      v.tone(0,83,375,214,.25,1,'triangle')
      v.tone(4,79,802,724,.075)
      break
    case 'parry':case 'tech':
      v.impact('parry',kind==='parry'?1.04:.78,.02)
      v.grit(0,46,6650,3530,.53)
      v.tone(1,kind==='parry'?253:115,1450,1310,.17)
      v.tone(2,137,2950,2750,.08)
      v.grit(13,118,2310,6600,.32,10,2)
      break
    case 'catch':
      v.impact('throw',.67,.05)
      v.grit(0,82,1460,330,.58)
      v.tone(0,91,415,189,.24,1,'triangle')
      v.grit(24,37,3030,820,.34)
      break
    case 'break':
      v.impact('break',1.36)
      v.grit(0,77,5320,1480,.57)
      v.tone(4,166,1700,330,.18,1,'triangle')
      v.grit(42,145,3010,560,.51,5)
      break
    case 'wall':
      v.contact('wall',1.41,.08,'wall')
      v.grit(0,49,4310,1740,.73)
      v.tone(0,129,323,104,.33,1,'triangle')
      v.grit(17,162,1180,341,.56)
      v.grit(48,63,5700,1620,.41)
      break
    case 'breach':case 'crash':case 'ko':
      // KO already shares its clock edge with the finishing hit. Leave
      // that transient exposed and let the lower, longer decay carry KO.
      if(kind==='ko')v.impact('ko',1.15,-.16)
      else if(kind==='crash')v.contact('slam',1.5,-.07,'slam')
      else v.contact('wall',1.5,-.08,'wall')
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
      if(hero==='titan')v.grit(20,193,620,175,.24,16,1.1)
      else if(hero==='swift')v.grit(18,112,2400,7100,.27,3,2.1)
      else if(hero==='reed')v.grit(15,146,980,4300,.25,7,3.1)
      else if(hero==='kite')v.grit(14,184,5200,910,.28,15,2.6)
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
      if(kind==='whiff')v.grit(0,foot(m,hero)?138:81,850,foot(m,hero)?4500:3300,.27,14,1.8)
      v.grit(0,kind==='dodge'?171:138,kind==='whiff'?3560:1030,kind==='jump'?3180:413,.36,21,1.45)
      break
    case 'land':
      v.impact('guard',.28,-.18)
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
  private rotations=new Map<Material,number>()
  private prepared=false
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
      warmImpactBank(c)
      void loadSprite(c,'audio/duel.wav',8*slice,sprites)
      c.onstatechange=()=>{
        if(c.state!=='running')this.stop()
        if(c.state==='closed'){this.prepared=false;this.ctx=this.bus=this.noise=undefined;this.mix=this.effects=undefined}
      }
    }catch{this.enabled=false}
  }
  // The round intro gives decode a head start. Never wait on it or fetch
  // the extra bank for menu-only or music-only sessions.
  prepareFight(){
    if(!this.ctx||this.prepared||!this.enabled||!this.volume)return
    this.prepared=true
    void loadSprite(this.ctx,'sound/combat.mp3',10.038625,textures)
  }
  playEvent(e:HitEvent,player:Fighter,enemy:Fighter){
    const target=e.target===0?player:enemy
    const source=e.kind==='hit'||e.kind==='guard'||e.kind==='break'||e.kind==='ko'||e.kind==='catch'||e.kind==='parry'
      ?(e.target===0?enemy:player):target
    // The contact weapon can belong to the defender. The attack phase
    // and combo still belong to the attacker, including Swift's triple.
    const phase=e.phase??(e.move==='special'&&source.hero==='swift'?source.hitIndex:undefined)
    this.play(e.kind,e.damage>=14||!!e.superHits&&phase===e.superHits-1,e.move,e.weapon??source.hero,e.counter,{
      finale:e.superHits?phase===e.superHits-1:undefined,damage:e.damage,phase,combo:source.combo,air:target.height>0||source.height>0,armor:e.armor
    })
  }
  play(kind:Cue|'charge',big=false,move?:Move,hero?:Hero,counter=false,meta:ImpactMeta={}){
    const c=this.ctx
    if(kind==='charge'||!this.enabled||!this.volume||!c||!this.noise||!this.bus||c.state!=='running')return
    if(kind==='swing'&&!effectFor(kind,move,hero,meta))return
    if(kind==='whiff'&&(hero==='staff'||hero==='blade')&&!throwing(move))return
    const signature=kind==='eclipse'||kind==='wings'||kind==='void'||kind==='tide'||kind==='mirror'||
      kind==='kiln'||kind==='bell'||kind==='root'||kind==='verdict'||kind==='flood'
    const priority=kind==='ko'?4:kind==='breach'||kind==='wall'||kind==='special'||kind==='parry'||signature?3
      :kind==='hit'&&(big||counter||meta.finale!==undefined)||kind==='guard'||kind==='break'||kind==='crash'||kind==='full'?2
      :kind==='hit'||kind==='cast'||kind==='catch'||kind==='tech'?1:0
    if(this.voices.size>=maxVoices-2&&priority<2)return
    if(this.voices.size>=maxVoices){
      const victim=[...this.voices].sort((a,b)=>a[1]-b[1])[0]
      if(!victim||victim[1]>=priority)return
      victim[0].stop();this.voices.delete(victim[0])
    }
    // Rotate through different slices of noise on successive combo hits.
    this.variant=(this.variant+1)%11
    const voice=new Voice(c,this.bus,this.noise,this.variant*.021,this.rotations,()=>this.voices.delete(voice))
    this.voices.set(voice,priority)
    cue(voice,kind,big,move,hero,counter,meta)
  }
}
