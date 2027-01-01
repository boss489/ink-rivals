import type {HitEvent} from './types'

export type LoopTrack='rooftop'|'menu'|'dojo'|'sunset'|'city'|'citadel'|'climax'
export type MusicTrack=LoopTrack|'win'|'loss'
const loops:readonly LoopTrack[]=['rooftop','menu','dojo','sunset','city','citadel','climax']
export const arenaMusic=(stage:number,practice:boolean,mission=false):LoopTrack=>
  practice?(stage===1&&!mission?'rooftop':'dojo'):(['sunset','city','citadel'] as const)[Math.max(0,Math.min(2,Math.trunc(stage)))]

export function duckFor(event:Pick<HitEvent,'kind'|'move'|'counter'>):{gain:number,seconds:number}|undefined{
  switch(event.kind){
    case 'ko':return {gain:.28,seconds:.85}
    case 'breach':case 'wall':case 'crash':return {gain:.40,seconds:.50}
    case 'special':return {gain:.44,seconds:.43}
    case 'parry':case 'break':return {gain:.64,seconds:.22}
    case 'hit':
      if(['special','nova','smash'].includes(event.move??''))return {gain:.43,seconds:.37}
      if(event.counter)return {gain:.68,seconds:.18}
  }
}

type Playing={key:MusicTrack,source:AudioBufferSourceNode,gain:GainNode,at:number,offset:number}
type Flight={context:AudioContext,promise:Promise<AudioBuffer>,controller:AbortController}
const volumeScale=.72 // 100% BGM still leaves headroom for the attack bus.
const fadeSeconds=.28
const cacheLimit=2
const asset=(key:MusicTrack)=>import.meta.env.BASE_URL+(key==='rooftop'?'sound/inkarena.mp3':'audio/'+key+'.mp3')

/** Audio clock, never the combat clock. A late fetch cannot revive a paused
 * or superseded scene. No network/audio exception escapes into game state. */
export class Music {
  private c?:AudioContext
  private output?:AudioNode
  private level?:GainNode
  private duckBus?:GainNode
  private active?:Playing
  private tails=new Set<Playing>()
  private stinger?:Playing
  private cache=new Map<MusicTrack,AudioBuffer>()
  private pending=new Map<MusicTrack,Flight>()
  private failures=new Map<MusicTrack,number>()
  private blocked=false
  private audible=true
  private volume=.60
  private desired:LoopTrack|null='menu'
  private resume?:{key:LoopTrack,offset:number}
  private epoch=0
  private requesting?:{key:LoopTrack,epoch:number}
  private duckEnd=0
  private duckStrength=1
  private stateChange=()=>{
    if(this.c?.state==='running')this.refresh()
    else this.halt(true,0)
  }

  get enabled(){return this.audible}
  set enabled(value:boolean){
    if(this.audible===value)return
    this.audible=value
    if(!value)this.halt(true,.09)
    else{if(this.desired)this.failures.delete(this.desired);this.refresh()}
  }
  set gain(value:number){
    this.volume=Math.max(0,Math.min(1,Number.isFinite(value)?value:.60))
    if(this.level&&this.c){
      this.level.gain.setTargetAtTime(this.volume*volumeScale,this.c.currentTime,.025)
    }
    if(!this.volume)this.halt(true,.055)
    else this.refresh()
  }
  connect(context:AudioContext|undefined,output:AudioNode|undefined){
    if(!context||!output)return
    if(this.c===context&&this.output===output){this.refresh();return}
    this.halt(false,0)
    if(this.c)this.c.removeEventListener('statechange',this.stateChange)
    this.level?.disconnect();this.duckBus?.disconnect()
    this.c=context;this.output=output
    this.cache.clear();this.cancelLoads();this.failures.clear()
    const level=context.createGain(),duck=context.createGain()
    level.gain.value=this.volume*volumeScale
    duck.gain.value=1
    duck.connect(level).connect(output)
    this.level=level;this.duckBus=duck
    this.duckEnd=0;this.duckStrength=1
    context.addEventListener('statechange',this.stateChange)
    this.refresh()
  }
  private get ready(){return this.c?.state==='running'&&!this.blocked&&this.audible&&this.volume>0&&!!this.level&&!!this.duckBus}
  scene(track:LoopTrack){
    if(track==='rooftop'&&(this.failures.get(track)??0)>(this.c?.currentTime??0))track='dojo'
    if(this.desired===track){this.refresh();return}
    this.epoch++;this.requesting=undefined
    this.cancelLoads(track)
    this.desired=track;this.resume=undefined
    this.stopStinger(.12)
    // Keep the old scene audible until the new buffer is ready, then crossfade.
    this.refresh()
  }
  pause(value:boolean){
    if(this.blocked===value)return
    this.blocked=value
    if(value)this.halt(true,.09)
    else this.refresh()
  }
  private offset(p:Playing):number{
    const dur=p.source.buffer?.duration??0
    return dur&&this.c?((p.offset+Math.max(0,this.c.currentTime-p.at))%dur):0
  }
  private fade(p:Playing,seconds:number){
    const c=p.source.context, t=c.currentTime
    p.gain.gain.cancelScheduledValues(t)
    if(seconds&&c.state==='running'){
      p.gain.gain.setTargetAtTime(0,t,seconds*.18)
      try{p.source.stop(t+seconds)}catch{}
    }else{
      p.gain.gain.value=0
      try{p.source.stop()}catch{}
      p.gain.disconnect()
    }
  }
  private stopLoop(preserve:boolean,seconds=fadeSeconds){
    if(this.active){
      const p=this.active;this.active=undefined
      if(preserve&&p.key===this.desired&&loops.includes(p.key as LoopTrack))
        this.resume={key:p.key as LoopTrack,offset:this.offset(p)}
      this.tails.add(p)
      this.fade(p,seconds)
    }
  }
  private stopStinger(seconds:number){
    if(this.stinger){const p=this.stinger;this.stinger=undefined;this.tails.add(p);this.fade(p,seconds)}
  }
  private halt(preserve:boolean,seconds:number){
    this.epoch++;this.requesting=undefined
    this.cancelLoads()
    // Cancel a previous crossfade first; at most one quieting current source.
    for(const p of this.tails)this.fade(p,seconds)
    this.stopLoop(preserve,seconds)
    this.stopStinger(seconds)
    if(!seconds)this.tails.clear()
    if(!preserve)this.resume=undefined
  }
  private cancelLoads(except?:MusicTrack){
    for(const [key,flight] of this.pending)if(key!==except){
      this.pending.delete(key)
      flight.controller.abort()
    }
  }
  private async load(key:MusicTrack,c:AudioContext):Promise<AudioBuffer>{
    const saved=this.cache.get(key)
    if(saved){this.cache.delete(key);this.cache.set(key,saved);return saved}
    const queued=this.pending.get(key)
    if(queued?.context===c)return queued.promise
    const controller=new AbortController()
    const promise=(async()=>{
      const response=await fetch(asset(key),{signal:controller.signal})
      if(!response.ok)throw Error('music unavailable')
      const buffer=await c.decodeAudioData(await response.arrayBuffer())
      if(buffer.duration<=.1)throw Error('invalid music')
      if(controller.signal.aborted)throw Error('music superseded')
      if(this.c===c){
        this.cache.set(key,buffer)
        while(this.cache.size>cacheLimit)this.cache.delete(this.cache.keys().next().value!)
      }
      return buffer
    })()
    this.pending.set(key,{context:c,promise,controller})
    try{return await promise}finally{if(this.pending.get(key)?.promise===promise)this.pending.delete(key)}
  }
  private play(key:MusicTrack,buffer:AudioBuffer,loop:boolean,offset=0):Playing{
    const c=this.c!,source=c.createBufferSource(),gain=c.createGain()
    source.buffer=buffer
    source.loop=loop
    if(loop)source.loopEnd=buffer.duration // LAME gapless MP3 leaves exactly the score frames
    gain.gain.value=0
    source.connect(gain).connect(loop?this.duckBus!:this.level!)
    const at=c.currentTime
    const p:Playing={key,source,gain,at,offset}
    source.onended=()=>{
      source.disconnect();gain.disconnect()
      this.tails.delete(p)
      if(this.active===p)this.active=undefined
      if(this.stinger===p)this.stinger=undefined
    }
    gain.gain.setTargetAtTime(loop?1:.86,at,loop?.075:.012)
    source.start(at,offset%buffer.duration)
    return p
  }
  private refresh(){
    if(!this.ready||this.desired===null)return
    const key=this.desired, c=this.c!,epoch=this.epoch
    if(this.active?.key===key||this.requesting?.key===key&&this.requesting.epoch===epoch||(this.failures.get(key)??0)>c.currentTime)return
    this.requesting={key,epoch}
    void this.load(key,c).then(buffer=>{
      if(!this.ready||c!==this.c||epoch!==this.epoch||this.desired!==key)return
      // Rapid navigation will not accumulate simultaneous fade-out sources.
      for(const p of this.tails)this.fade(p,.015)
      this.stopLoop(false)
      const offset=this.resume?.key===key?this.resume.offset:0
      this.resume=undefined
      this.active=this.play(key,buffer,true,offset)
    }).catch(()=>{
      // Never block input or a match if an audio asset is unavailable.
      if(epoch===this.epoch&&this.desired===key){
        this.failures.set(key,c.currentTime+8)
        if(key==='rooftop')this.scene('dojo')
        else this.stopLoop(false,.12)
      }
    }).finally(()=>{
      if(this.requesting?.epoch===epoch&&this.requesting.key===key)this.requesting=undefined
    })
  }
  finish(won:boolean){
    this.epoch++;this.requesting=undefined
    this.cancelLoads()
    this.desired=null;this.resume=undefined
    this.stopLoop(false,.20);this.stopStinger(.06)
    if(!this.ready)return
    const c=this.c!,epoch=this.epoch,key:MusicTrack=won?'win':'loss'
    void this.load(key,c).then(buffer=>{
      if(!this.ready||this.c!==c||epoch!==this.epoch||this.desired!==null)return
      this.stinger=this.play(key,buffer,false)
    }).catch(()=>{})
  }
  duck(event:Pick<HitEvent,'kind'|'move'|'counter'>){
    const d=duckFor(event)
    if(!this.ready||!d||!this.duckBus||!this.c)return
    const t=this.c.currentTime,g=this.duckBus.gain
    if(this.duckEnd<t)this.duckStrength=1
    this.duckStrength=Math.min(this.duckStrength,d.gain)
    this.duckEnd=Math.max(this.duckEnd,t+d.seconds)
    g.cancelScheduledValues(t)
    g.setTargetAtTime(this.duckStrength,t,.018)
    g.setTargetAtTime(1,this.duckEnd,.12)
  }
}
