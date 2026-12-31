import {GauntletRun} from '../src/gauntlet.ts'
import {fresh} from '../src/progress.ts'
import {winningRecord} from './story-record.mjs'
export function gauntletReplay(mode,cleared,hero='ink'){
 const p=fresh();p.hero=hero
 for(let seed=1;seed<=30;seed++){
  const g=new GauntletRun(mode,cleared,seed,p),plans=[]
  try{
   while(!g.finished){
    const start={hp:g.hp,meter:g.meter}
    const plan=winningRecord(g.rival,g.kit.hero,g.fightSeed,start)
    g.resolve(true,plan.hp,hero==='ink'?100:hero==='swift'?91:hero==='titan'?114:hero==='reed'?94:96,plan.meter)
    plans.push({...plan,start,carry:{hp:g.hp,meter:g.meter}})
   }
   return {seed,mode,cleared,plans,order:g.order}
  }catch{}
 }
 throw Error('no free gauntlet recording '+mode)
}
if(process.argv[1]?.endsWith('gauntlet-record.mjs')){
 for(const [mode,cleared] of [['trial',0],['marathon',4]]){
  const r=gauntletReplay(mode,cleared)
  console.log('PASS',mode,r.seed,r.order,r.plans.map(p=>[p.start.hp,p.hp,p.carry.hp,p.carry.meter]))
 }
}
