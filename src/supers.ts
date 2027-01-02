import {sealFlight,sealRange} from './seals'
import type {Hero} from './roster'
import type {Fighter} from './types'

// Original damage packets. Also the complete route for hitting a target
// already in flight, where the normal juggle limit and gravity take priority.
export const baseSupers={
  ink:[
    {startup:15,active:6,recovery:30,reach:150,step:78,stepFrames:6,damage:31,push:66,stun:28,pressure:85,
      level:'mid',height:80,angle:-.06,stop:7}
  ],
  swift:[
    {startup:10,active:3,recovery:23,reach:124,step:72,stepFrames:6,damage:12,push:22,stun:16,pressure:28,
      level:'mid',height:68,angle:.38,stop:3},
    {startup:5,active:3,recovery:23,reach:128,step:14,stepFrames:3,damage:12,push:26,stun:16,pressure:28,
      level:'mid',height:109,angle:-.75,stop:4},
    {startup:8,active:4,recovery:27,reach:140,step:19,stepFrames:4,damage:12,push:66,stun:28,pressure:28,
      level:'mid',height:90,angle:-.03,stop:10}
  ],
  titan:[
    {startup:24,active:5,recovery:34,reach:116,step:52,stepFrames:5,damage:36,push:32,stun:28,pressure:92,
      level:'overhead',height:124,angle:1.43,stop:13}
  ],
  // A narrow beam projects beyond the fist.
  reed:[
    {startup:19,active:5,recovery:34,reach:211,step:24,stepFrames:6,damage:28,push:91,stun:30,pressure:74,
      level:'mid',height:83,angle:-.025,stop:9}
  ],
  // A real ballistic hop: contact occurs on the descending leg. The
  // relative strike height follows the extended foot, not a ground ray.
  kite:[
    {startup:20,active:5,recovery:32,reach:120,step:110,stepFrames:20,damage:31,push:48,stun:28,pressure:75,
      level:'overhead',height:23,angle:1.16,stop:12}
  ],
  // Descend to a low spinning heel and let a clean contact carry into
  // the second, opposite raised foot. Each strike checks its own zone.
  crane:[
    {startup:14,active:4,recovery:25,reach:156,step:60,stepFrames:6,damage:13,push:24,stun:20,pressure:33,
      level:'low',height:23,angle:.04,stop:5},
    {startup:9,active:4,recovery:30,reach:166,step:21,stepFrames:5,damage:19,push:72,stun:30,pressure:44,
      level:'overhead',height:103,angle:1.04,stop:11}
  ],
  // Command grab. Damage only on the slam, never on the catch.
  lock:[
    {startup:20,active:4,recovery:36,reach:107,step:64,stepFrames:8,damage:35,push:79,stun:30,pressure:0,
      level:'mid',height:62,angle:1.42,stop:13}
  ],
  // The long shaft first hits with the cap, then swings down from the
  // opposite grip. Each contact uses the actual swept weapon band.
  staff:[
    {startup:17,active:4,recovery:29,reach:218,step:31,stepFrames:7,damage:11,push:20,stun:20,pressure:30,
      level:'mid',height:78,angle:0,stop:4},
    {startup:12,active:5,recovery:35,reach:222,step:12,stepFrames:4,damage:16,push:82,stun:28,pressure:42,
      level:'overhead',height:115,angle:1.48,stop:11}
  ],
  // A descending diagonal followed by an independent rising slash.
  // Crouching guard loses to the falling edge, standing guard stops both.
  blade:[
    {startup:16,active:5,recovery:29,reach:174,step:65,stepFrames:7,damage:14,push:23,stun:21,pressure:36,
      level:'overhead',height:105,angle:.91,stop:6},
    {startup:8,active:4,recovery:32,reach:178,step:18,stepFrames:4,damage:16,push:72,stun:28,pressure:39,
      level:'mid',height:83,angle:-.96,stop:11}
  ],
  seal:[
    {startup:19,active:sealFlight.special.steps+1,recovery:24,reach:sealRange('special'),step:16,stepFrames:5,damage:27,push:68,stun:26,pressure:56,
      level:'mid',height:sealFlight.special.height,angle:0,stop:11}
  ]
} as const
export type SuperHero=keyof typeof baseSupers
type Beat={
  startup:number,active:number,recovery:number,reach:number,step:number,stepFrames:number,
  damage:number,push:number,stun:number,pressure:number,level:'low'|'mid'|'overhead',
  height:number,angle:number,stop:number
  // Impulse applied by the previous hit, before this step starts.
  recoil?:number
}

// Only split the final damage packet. Each pursuit has its own forward
// travel, hurtbox test and interruptible recovery on a missed connection.
function follow(hero:SuperHero,startup:number,step:number,recoil:number,damage:number,
                height:number,angle:number,stop=0):Beat{
  const end=baseSupers[hero].at(-1)!
  return {...end,startup,step,stepFrames:hero==='seal'?8:Math.min(16,Math.ceil(startup*.42)),
    recoil,damage,height,angle,stop}
}
const b=baseSupers
export const supers:Record<SuperHero,readonly Beat[]>={
  ink:[{...b.ink[0],damage:7,stop:0},
    follow('ink',26,46,4.8,6,65,.32),
    follow('ink',31,45,5.6,7,109,-.75),
    follow('ink',45,69,8.8,11,84,-.06,5)],
  swift:[{...b.swift[0],stop:0},
    follow('swift',38,64,8,12,109,-.75),
    follow('swift',64,80,10,12,90,-.03,5)],
  titan:[{...b.titan[0],damage:10,stop:0},
    follow('titan',41,39,5,9,68,-1.1),
    follow('titan',61,60,8,17,118,1.43,6)],
  reed:[{...b.reed[0],damage:6,stop:0},
    follow('reed',32,24,3,5,54,.21),
    follow('reed',26,24,3,5,105,-.23),
    follow('reed',45,32,4,12,83,-.025,5)],
  kite:[{...b.kite[0],damage:8,stop:0},
    follow('kite',31,48,6,6,21,.6),
    follow('kite',30,55,7,6,26,.2),
    follow('kite',44,43,5,11,23,1.16,6)],
  crane:[{...b.crane[0],stop:0},
    follow('crane',23,37,5,5,103,1.04),
    follow('crane',34,56,7,5,68,-.3),
    follow('crane',47,76,10,9,116,.95,5)],
  lock:[{...b.lock[0],stop:6}],
  staff:[{...b.staff[0],stop:0},
    follow('staff',31,32,4,4,115,1.48),
    follow('staff',28,40,5,4,67,-1.16),
    follow('staff',46,63,8,8,103,1.29,5)],
  blade:[{...b.blade[0],stop:0},
    follow('blade',25,43,6,4,83,-.96),
    follow('blade',34,59,8,4,67,-.17),
    follow('blade',44,44,6,8,107,.91,5)],
  seal:[{...b.seal[0],damage:6,stop:0},
    follow('seal',35,11,1.4,5,48,.19),
    follow('seal',28,11,1.4,5,106,-.19),
    follow('seal',41,16,2,11,72,0,5)]
}
// Rivals keep their authored punish windows, tech timing and boss cues.
export const slamTick=104
export const longThrow=(f:Fighter)=>f.move==='special'&&(f.mode==='caught'?f.id===1:f.id===0)
export function hasSuper(hero:Hero):hero is SuperHero{return hero in supers}
export function superRoute(f:Fighter):readonly Beat[]{
  return f.id||f.airConfirm?baseSupers[f.hero]:supers[f.hero]
}
export function superBeat(f:Fighter):Beat|undefined{
  if(f.move==='special'&&hasSuper(f.hero)){
    const route=superRoute(f)
    const beat=route[f.hitIndex]??route[0]
    // Leave time for a fresh flight on every shot, including at max range.
    if(f.hero==='seal'&&f.hitIndex&&f.castLead)return {...beat,startup:beat.startup-f.castLead}
    return beat
  }
}
export function superHeight(f:Fighter){
  const beat=superBeat(f)!
  const descent=Math.max(0,Math.min(beat.active,f.frame-beat.startup))
  return beat.height-(f.hero==='titan'&&f.hitIndex!==1?descent*21:f.hero==='crane'&&f.hitIndex===1?descent*13:f.hero==='kite'?descent*4:f.hero==='staff'&&f.hitIndex===1?descent*13:f.hero==='blade'&&!f.hitIndex?descent*9:0)
}
