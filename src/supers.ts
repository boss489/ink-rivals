import {sealFlight,sealRange} from './seals'
import type {Hero} from './roster'
import type {Fighter} from './types'

// Each beat owns its wind-up, travel and contact window. A follow-up starts
// at frame 1 on the first live tick after clean contact, never on a timer.
export const supers={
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
  // A narrow, slow originating beam; the best range comes from the
  // projection, not an invisible lunge or a second damage event.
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
  // Command grab: the tackle initiates a real 24-tick hold (with the
  // existing 15-tick tech window). Damage and cinema only on the slam.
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
export type SuperHero=keyof typeof supers
export function hasSuper(hero:Hero):hero is SuperHero{return hero in supers}
export function superBeat(f:Fighter){
  if(f.move==='special'&&hasSuper(f.hero))return supers[f.hero][f.hitIndex]
}
export function superHeight(f:Fighter){
  const beat=superBeat(f)!
  const descent=Math.max(0,Math.min(beat.active,f.frame-beat.startup))
  return beat.height-(f.hero==='titan'?descent*21:f.hero==='crane'&&f.hitIndex===1?descent*13:f.hero==='kite'?descent*4:f.hero==='staff'&&f.hitIndex===1?descent*13:f.hero==='blade'&&!f.hitIndex?descent*9:0)
}
