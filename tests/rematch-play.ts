import {Rematch} from '../src/rematches'
import {MOVES} from '../src/combat'
import type {Hero} from '../src/roster'
import type {Action,HitEvent} from '../src/types'

// No state edits. Record the same button edges the phone replay will send.
function choose(run:Rematch,frame:number,cadence:number):Action[]{
  const {player:p,enemy:e}=run.match,rule=run.spec.rule
  const gap=Math.abs(p.x-e.x),forward=p.face===1?'right':'left',back=forward==='right'?'left':'right'
  if(p.mode==='caught')return p.frame===5?['grab']:[]
  if(p.mode==='attack'&&p.clean&&p.connected&&['jab','cross','advancePalm','retreatHook'].includes(p.move)&&p.frame>=MOVES[p.move].startup+4)
    return [p.meter===100&&run.achieved?'special':'light']
  if(!p.free)return []
  if(!run.achieved&&rule==='air'&&e.height>0&&gap<145)return ['down','heavy']
  if(e.mode==='attack'&&e.frame<MOVES[e.move].startup){
    if(e.frame>=MOVES[e.move].startup-5)return ['sweep','slide','quake'].includes(e.move)?['down','guard']:['guard']
    return []
  }
  if(!run.achieved){
    if(rule==='throw')return gap>82?[forward]:['grab']
    if(rule==='chase'&&gap<145)return [forward,'light']
    if(rule==='retreat'&&gap<139)return [back,'heavy']
    if(rule==='air')return []
    if(rule==='answer'&&!run.responseTicks)return []
  }
  if(gap>105)return [forward]
  return frame%cadence===0?[p.meter===100?'special':'light']:[]
}

// Reed’s longer beam and Lock’s hold recover later; this is a fair
// winning input cadence against the aerial contract, without extra gear.
export function rematchPlay(index:number,hero:Hero,cadence=index===4&&hero==='seal'?9:index===4&&hero==='lock'?8:index===4&&hero==='reed'?10:12){
  const run=new Rematch(index,hero),events:HitEvent[]=[],segments:{buttons:Action[],ticks:number}[]=[]
  let prev=new Set<Action>()
  for(let frame=0;frame<7000&&run.match.winner===null;frame++){
    const buttons=choose(run,frame,cadence)
    if(!segments.length||buttons.join()!==[...prev].join())segments.push({buttons,ticks:0})
    segments.at(-1)!.ticks++
    const held=new Set(buttons)
    const step=run.match.step({held,pressed:new Set(buttons.filter(k=>!prev.has(k)))})
    run.match.judgeRound()
    run.update(step)
    events.push(...step)
    prev=held
  }
  return {run,events,segments}
}
