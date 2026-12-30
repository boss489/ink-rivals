import type {HitEvent,Move} from './types'

const pitchWeights:Partial<Record<Move,number>>={
  uppercut:1.28,rise:1.4,skyPalm:1.17,skyFall:.68,dive:.69,smash:.69,sweep:.83,
  airKick:1.12,grab:.56,slide:.84,quake:.61,reel:1.28,palm:1.08,counter:1.32,
  signature:.93,flurry:1.35,heel:.76,wheel:1.13,meteor:.66,pierce:.88
}

// A short noise transient and a falling sine impulse. No samples or music.
export class Sound {
  private ctx?:AudioContext
  private noise?:AudioBuffer
  enabled=true
  unlock(){
    if(!this.enabled || !window.AudioContext) return
    try {
      const c=this.ctx??=new AudioContext()
      if(c.state==='suspended') void c.resume().catch(()=>{})
      if(!this.noise){
        this.noise=c.createBuffer(1,Math.floor(c.sampleRate/3),c.sampleRate)
        const samples=this.noise.getChannelData(0)
        for(let i=0;i<samples.length;i++) samples[i]=Math.random()*2-1
      }
    } catch { this.enabled=false }
  }
  play(kind:HitEvent['kind']|'ui', big=false, move?:Move){
    const c=this.ctx
    if(!this.enabled || !c || !this.noise || c.state!=='running') return
    const t=c.currentTime
    const [duration,pitch,volume,filter,noise]={
      jump:[.16,103,.045,1850,.13],land:[.16,108,.16,460,.22],
      ui:[0.065,470,0.065,2700,0.04],
      hit:big?[0.22,150,0.44,1600,0.59]:[0.14,240,0.29,2700,0.4],
      guard:[0.13,460,0.16,3900,0.36],parry:[0.25,1170,0.15,7000,0.43],
      break:[0.24,320,0.26,3900,0.57],special:[0.29,156,0.24,1100,0.32],
      dodge:[0.15,130,0.035,1300,0.28],whiff:[0.115,187,0.028,1300,0.18],
      tech:[.17,1360,.13,5600,.27],catch:[.09,182,.25,731,.39],
      cast:[.16,92,.071,1420,.24],
      ko:[0.32,88,0.35,900,0.38]
    }[kind]
    // Give upward, low and diving contacts different weight and transients.
    const weight=move&&(kind==='hit'||kind==='cast')?pitchWeights[move]??1:1
    const env=(amount:number, length:number)=>{
      const g=c.createGain()
      g.gain.setValueAtTime(0,t)
      g.gain.linearRampToValueAtTime(amount,t+0.003)
      g.gain.exponentialRampToValueAtTime(0.0001,t+length)
      g.connect(c.destination)
      return g
    }
    const osc=c.createOscillator()
    osc.frequency.setValueAtTime(pitch*weight,t)
    osc.frequency.exponentialRampToValueAtTime(kind==='parry'?820:kind==='jump'?205:kind==='tech'?510:kind==='cast'?280*weight:45,t+duration*0.7)
    osc.connect(env(volume,duration))
    osc.start(t)
    osc.stop(t+duration)
    const hiss=c.createBufferSource(),bp=c.createBiquadFilter()
    hiss.buffer=this.noise
    bp.type='bandpass'
    bp.frequency.setValueAtTime(filter*weight,t)
    bp.frequency.exponentialRampToValueAtTime(filter/4,t+duration)
    hiss.connect(bp).connect(env(noise,duration*0.9))
    hiss.start(t)
    hiss.stop(t+duration)
  }
}
