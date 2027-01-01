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
  ]
} as const
export type SuperHero=keyof typeof supers
export function hasSuper(hero:Hero):hero is SuperHero{return hero in supers}
export function superBeat(f:Fighter){
  if(f.move==='special'&&hasSuper(f.hero))return supers[f.hero][f.hitIndex]
}
export function superHeight(f:Fighter){
  const beat=superBeat(f)!
  return beat.height-(f.hero==='titan'?Math.max(0,Math.min(beat.active,f.frame-beat.startup))*21:0)
}
