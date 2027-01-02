import type {HitEvent} from './types'

export type Contact = HitEvent & {age:number, finish:boolean}

// Visual punctuation is independent of the simulation's hitstop. A scaled
// combo ender keeps its identity even when its remaining damage is small.
export function force(e:Contact){
  if(e.finish)return 10
  switch(e.kind){
    case 'crash':return e.move==='nova'?9:7
    case 'wall':return 8
    case 'break':return 6
    case 'parry':case 'tech':return 5
    case 'guard':return 2
    case 'catch':return 1
    case 'hit':
      if(e.superHero==='swift'&&e.phase===2||(e.superHero==='crane'||e.superHero==='staff'||e.superHero==='blade')&&e.phase===1||e.superHero==='lock')return 8
      if(e.counter||e.move==='counter')return 7
      switch(e.move){
        case 'advanceKick':case 'retreatKick':case 'pushThrow':case 'reverseThrow':return 6
        case 'tripThrow':case 'dashDrive':case 'dashCheck':return 5
        case 'advancePalm':return 3
        case 'retreatHook':return 5
        case 'airTrio':return e.phase===2?6:4
        case 'airVault':return e.phase===1?6:4
        case 'airMeteor':return e.phase===1?7:4
        case 'flurryEnd':return 7
        case 'slideEnd':return 5
        case 'special':return e.damage<=12?4:8
        case 'nova':case 'smash':return 9
        case 'clinch':case 'airGrab':case 'grab':case 'eject':case 'skyFall':case 'heavy':case 'meteor':case 'quake':return 6
        case 'uppercut':case 'soar':case 'rise':case 'dive':return 5
        case 'jab':case 'flurry':return 2
        default:return e.damage>=14?5:3
      }
    default:return 0
  }
}

// One directed impulse, a small rebound, then rest. Overscan always
// covers the viewport, even at the widest supported landscape ratio.
export function kick(e:Contact,angle:number,h:number){
  const power=force(e)
  const phase=e.age/(7+power)
  if(phase>=1||!power)return
  const pulse=Math.max(0,1-phase)**2
  const travel=Math.cos(phase*Math.PI*1.7)*pulse*power
  const dir=(e.dir??(e.target?1:-1))*(e.kind==='parry'?-1:1)
  const zoom=Math.min(.046,.006*power*pulse)
  const x=dir*Math.cos(angle)*travel*1.18
  const y=Math.sin(angle)*travel
  // The camera fits the highest head at 19.2% of screen height. Keep
  // at least 17.4% clear for the HUD, including the zoom component.
  const up=h*Math.min(zoom*.49,.018-.308*zoom)
  return {x,y:Math.max(-up,Math.min(h*zoom*.49,y)),scale:1+zoom}
}
