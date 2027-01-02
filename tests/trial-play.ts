import {MOVES} from '../src/combat'
import {TrialRun} from '../src/trials'
import type {Action,HitEvent} from '../src/types'

// Frame, hold duration and simultaneous inputs, starting after READY. These
// recordings are also replayed by the browser using actual button coordinates.
type Press=[number,number,...Action[]]
const inputs:Press[][]=[
  [[35,4,'heavy'],[94,4,'heavy']],
  [[42,3,'heavy'],[106,9,'right'],[115,3,'light'],[123,5,'heavy']],
  [[53,19,'down','guard'],[156,19,'guard'],[244,19,'down','guard']],
  [[0,43,'right'],[43,3,'left','grab'],[102,20,'left'],[119,3,'grab']],
  [[55,3,'guard'],[68,3,'tech']],
  [[107,3,'grab'],[119,30,'right'],[151,3,'grab']],
  [[52,4,'right','light'],[133,4,'right','light']],
  [[0,67,'right'],[67,4,'down','heavy'],[80,6,'up'],[92,3,'grab']],
  [[0,60,'right'],[60,4,'down','heavy'],[73,6,'up','tech'],[86,4,'tech']],
  [[66,1,'right'],[74,2,'right'],[95,3,'light']]
]
export const slowRange:Press[]=[[45,3,'left'],[49,1,'left'],[90,2,'left'],[93,1,'left'],[124,3,'heavy'],[183,3,'heavy']]

function duel(t:number,r:TrialRun):Action[]{
  const {player:p,enemy:e}=r.match
  if(p.mode==='caught')return p.frame===5?['grab']:[]
  if(p.mode==='attack'&&p.clean&&p.connected&&['jab','cross'].includes(p.move)&&p.frame>=MOVES[p.move].startup+4)
    return e.hp<=25&&p.meter===100?['special']:['light']
  if(e.mode==='attack'&&e.frame<MOVES[e.move].startup){
    if(e.frame>=MOVES[e.move].startup-5)return ['sweep','slide','quake'].includes(e.move)?['down','guard']:['guard']
    if(r.spec.rule==='boss')return []
  }
  if(!p.free)return []
  if(r.gap>106)return ['right']
  return t%12===0?[p.meter===100&&(r.spec.rule==='boss'||e.hp<=25)?'special':'light']:[]
}

export function trialPlay(i:number,route=inputs[i],useSpecial=true){
  const run=new TrialRun(i),events:HitEvent[]=[],segments:{buttons:Action[],ticks:number}[]=[]
  let prev=new Set<Action>()
  // Keep the decision cadence on playable frames, while the browser
  // replay still records the full elapsed length of each hold.
  let liveFrame=0
  for(let frame=0;frame<4000&&!run.ended;frame++){
    const t=liveFrame
    const buttons=run.match.superStop?[...prev]:route?route.flatMap(([start,length,...keys])=>t>=start&&t<start+length?keys:[]):duel(t,run)
    if(!run.match.superStop)liveFrame++
    if(!useSpecial&&buttons[0]==='special')buttons[0]='light'
    if(!segments.length||buttons.join()!==[...prev].join())segments.push({buttons,ticks:0})
    segments.at(-1)!.ticks++
    const held=new Set(buttons)
    const step=run.match.step({held,pressed:new Set(buttons.filter(k=>!prev.has(k)))})
    run.update(step)
    events.push(...step)
    prev=held
  }
  return {run,events,segments}
}
