import {Match,MOVES} from '../src/combat.ts'

function record(rival,seed,cadence,delay){
  const m=new Match({rival,seed,gear:'none'})
  const p=m.player,e=m.enemy
  const segments=[]
  let prev=new Set(),guards=0,hits=0
  for(let frame=0;!Number.isInteger(m.winner)&&frame<3000;frame++){
    const keys=new Set()
    const gap=e.x-p.x
    if(e.mode==='attack'&&e.frame>=delay&&e.frame<MOVES[e.move].startup)keys.add('guard')
    else{
      if(gap>110) keys.add('right')
      if(frame%cadence===0)keys.add(p.meter>=100?'special':gap>108?'heavy':'light')
    }
    const events=m.step({held:keys,pressed:new Set([...keys].filter(k=>!prev.has(k)))})
    if(events.some(e=>e.target===0&&['guard','parry'].includes(e.kind)))guards++
    if(events.some(e=>e.target===1&&e.kind==='hit'))hits++
    if(!segments.length||[...prev].join()!==[...keys].join())segments.push({buttons:[...keys],ticks:0})
    segments.at(-1).ticks++
    prev=keys
  }
  return {rival,seed,cadence,delay,segments,hp:p.hp,guards,hits,won:m.winner===0}
}
export const runs=[0,1,2,3].map(i=>{
  for(const cadence of [14,12,16,10,18,20]){
    for(const delay of [9,7,11,5,13]){
      const plan=record(i,1,cadence,delay)
      if(plan.won)return plan
    }
  }
  throw Error('no winning recording')
})

// Match the browser's order of operations exactly. At a 400 ms boundary,
// subtracting 66 ticks from 1104 all at once rounds the opposite way from
// incremental 16 ms frames and can send the next input one tick too early.
export function replayClock(){
  const dt=1000/60
  let balance=0
  for(let ms=16;ms<1120;ms+=16){
    balance+=16
    if(balance>=dt)balance-=dt
  }
  return (ticks=1)=>{
    let ms=0
    for(let i=0;i<ticks;i++){
      while(balance<dt){ms+=16;balance+=16}
      balance-=dt
    }
    return ms
  }
}
