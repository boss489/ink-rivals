import { Match, MOVES } from '../src/combat'
import { MissionRun, type Mission } from '../src/missions'
import type { Action, MatchOptions } from '../src/types'

type Play = (frame:number, run:MissionRun, match:Match) => Action[]
const tap = (buttons:Action[]):Play => t=>t===0?buttons:[]

// Record inputs at the simulation boundary. Let combat decide positions,
// hitstop, combo count, guard, tech, HP and the winner on every frame.
export function play(q:Mission, input:Play, options:Partial<MatchOptions>={},
  frames=q.drill?240:3000, record?:(held:Action[])=>void) {
  const match=new Match({
    rival:q.rival, gear:'none', hero:q.hero, seed:1,
    arts:[q.art && q.art!=='rise'?q.art:'rush','rise'],
    practice:!!q.drill, drill:q.drill, ...options
  })
  const run=new MissionRun(q)
  let previous=new Set<Action>()
  for(let frame=0;frame<frames&&!run.done&&!run.failed;frame++){
    const held=new Set(input(frame,run,match))
    record?.([...held])
    const pressed=new Set([...held].filter(key=>!previous.has(key)))
    const events=match.step({held,pressed})
    run.update(match,events)
    previous=held
  }
  return {run,match}
}

// The next attack is tapped once when the previous hit is confirmed.
export function sequence(...buttons:Action[][]):Play {
  let sent=-1
  return (_,r)=>{
    if(sent===r.count)return []
    sent=r.count
    return buttons[sent]??[]
  }
}
const light:Action[]=['light'], heavy:Action[]=['heavy'], low:Action[]=['down','light']
const lift:Action[]=['down','heavy'], chase:Action[]=['up','light'], tech:Action[]=['tech']
export const drills:Record<string,()=>Play>={
  jab:()=>tap(light),
  body:()=>sequence(light,light),
  triple:()=>sequence(light,light,light),
  sweep:()=>tap(low),
  jump:()=>t=>t===0?['up']:t===4?light:[],
  burst:()=>tap(['special']),
  unique:()=>sequence(light,heavy),
  low:()=>sequence(low,low,low),
  air:()=>sequence(lift,chase),
  finish:()=>sequence(light,light,['special']),
  'low-air':()=>sequence(low,low,lift,chase,light,light),
  six:()=>sequence(light,light,lift,chase,light,heavy),
  guard:()=>t=>t<=56?['guard']:t===68?heavy:[],
  parry:()=>t=>t>=50?['guard']:[],
  evade:()=>t=>t===43||t===49?['right']:[],
  throw:()=>tap(['grab']),
  escape:()=>t=>t===54?['grab']:[],
  crush:()=>t=>t===0||t===53?heavy:[],
  rush:()=>sequence(tech,light),
  rise:()=>sequence(['down','tech'],chase),
  quake:()=>tap(tech),
  counter:()=>t=>t===46?tech:[],
  reel:()=>sequence(tech,light),
  flurry:()=>tap(tech),
  swift:()=>sequence(light,heavy),
  reed:()=>t=>t<74?['left']:t===74?heavy:[],
  kite:()=>sequence(light,heavy,chase,light),
  intercept:()=>t=>t===40?lift:[]
}

export const challenge:Play=(frame,run,m)=>{
  const {player:p,enemy:e}=m, gap=e.x-p.x
  if(run.mission.id==='titan'&&!run.count)return gap>94?['right']:frame%5===0?['grab']:[]
  if(run.mission.id==='eclipse'&&!run.count&&e.move==='smash'&&e.mode==='attack'){
    return e.frame>=49?['guard']:[]
  }
  if(e.mode==='attack'&&e.frame>=9&&e.frame<MOVES[e.move].startup)return ['guard']
  const keys:Action[]=gap>110?['right']:[]
  // New forward chords alter approach timing. The same unmodified mission
  // goals are now verified with a slower, confirmed neutral/forward rhythm.
  const cadence=run.mission.id==='healthy'||run.mission.id==='ink'?18:14
  if(frame%cadence===0&&(run.mission.id!=='wall'||gap<132)){
    const breakGuard=run.mission.id==='wall'&&!run.count
    keys.push(breakGuard?'heavy':p.meter>=100?'special':gap>108?'heavy':'light')
  }
  return keys
}
