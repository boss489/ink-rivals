import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Match,MOVES,moveData} from '../src/combat'
import {strikePoint,drawFighter} from '../src/fighter'
import {rivals,roundCount,actIndex,acts,actStart,isBoss} from '../src/story'
import {heroIds, type Hero} from '../src/roster'
import {objectives,powers,letters} from '../src/chronicle'
import {fresh,currentRound,decode,Profiles,PREVIOUS_SAVE_KEY,SAVE_KEY,LEGACY_SAVE_KEY,
  settle,recordHeroWin,heroWins,awardSeal,SEAL_BONUS,claimMastery} from '../src/progress'
import {journal} from '../src/ui'
import {campaignRun} from './campaign-play'
import type {Input,Action,HitEvent} from '../src/types'

const tap=(...keys:Action[]):Input=>({held:new Set(keys),pressed:new Set(keys)})
const empty=tap()
function run(m:Match,n:number,input=empty){
 const events:HitEvent[]=[]
 for(let i=0;i<n;i++)events.push(...m.step(input))
 return events
}
function veteran(){
 const p=fresh()
 for(let i=0;i<12;i++)settle(p,i,true,false)
 return p
}
function v2(){
 const p=veteran()
 const {checkpoint,losses,seals,...old}=p
 old.ownedHeroes=['ink','swift','reed']
 old.hero='reed'
 old.ownedArts.push('wheel')
 old.arts=['wheel','rise']
 old.mastery.length=old.heroWins.length=12
 old.heroWins[11]=9
 old.mastery[11]={ticks:985,hp:77,combo:6,claimed:7}
 old.completed=['jab']
 old.receipts=[{sku:'inkrivals.starter.v1',transactionId:'old.1'}]
 old.controls='joystick'
 old.training.stationary=true
 old.musicLevel=35
 const scores={ink:2,swift:1,titan:0,reed:3,kite:0}
 return {...old,version:2,gauntlet:{trial:scores,marathon:scores}}
}
test('public v2 → v3 preserves the veteran ledger, adds only free fighters and empty records',()=>{
 const saved=v2(),raw=JSON.stringify(saved)
 const data=new Map([[PREVIOUS_SAVE_KEY,raw],[LEGACY_SAVE_KEY,'broken']])
 const store={getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v)}}
 const account=new Profiles(store),p=account.current
 assert.ok(!account.temporary)
 assert.equal(p.cleared,12)
 assert.equal(currentRound(p,12),0)
 assert.equal(p.version,3)
 assert.equal(claimMastery(p),0)
 assert.deepEqual(p.mastery.slice(0,12),saved.mastery)
 assert.deepEqual(p.heroWins.slice(0,12),saved.heroWins)
 assert.deepEqual(p.ownedHeroes,[...saved.ownedHeroes,'crane','lock','staff','blade','seal'])
 for(const k of ['coins','wins','crystals','training','controls','receipts','hero','completed','ownedArts','arts','musicLevel'] as const)
   assert.deepEqual(p[k],saved[k])
 assert.equal(p.gauntlet.marathon.reed,3)
 assert.equal(p.gauntlet.trial.staff,0)
 assert.equal(recordHeroWin(p,11,'reed',true,false),0)
 account.update(next=>settle(next,12,true,false,0))
 assert.equal(new Profiles(store).current.checkpoint,1)
 assert.equal(data.get(PREVIOUS_SAVE_KEY),raw)
 assert.ok(data.has(SAVE_KEY))
 for(const patch of [{cleared:13,wins:13},{heroWins:Array(12).fill(32)},{mastery:[]},{gauntlet:undefined}]){
   assert.throws(()=>decode(JSON.stringify({...saved,...patch})))
 }
 data.delete(SAVE_KEY)
 data.set(PREVIOUS_SAVE_KEY,'broken')
 data.set(LEGACY_SAVE_KEY,JSON.stringify({...fresh(),version:1}))
 assert.ok(new Profiles(store).temporary)
 assert.ok(!data.has(SAVE_KEY))
})
test('ordered checkpoints survive defeat, rematches and reload without paying a first clear twice',()=>{
 let p=veteran()
 const before=p.coins
 for(const round of [2,1])assert.equal(settle(p,12,true,false,round).coins,0)
 settle(p,12,true,true,0)
 assert.equal(p.checkpoint,0)
 settle(p,12,true,false,0)
 settle(p,12,true,false,0)
 for(let n=0;n<6;n++)settle(p,12,false,false,1)
 assert.equal(p.losses,3)
 assert.equal(p.coins,before)
 assert.equal(awardSeal(p,12,true),0)
 p=decode(JSON.stringify(p))
 assert.equal(currentRound(p,12),1)
 settle(p,3,true,false)
 assert.equal(p.checkpoint,1)
 assert.equal(p.losses,3)
 settle(p,12,true,false,1)
 assert.equal(p.losses,0)
 assert.ok(settle(p,12,true,false,2).first)
 assert.equal(awardSeal(p,12,true),SEAL_BONUS)
 assert.equal(recordHeroWin(p,12,'ink',true,false),0)
 assert.equal(recordHeroWin(p,12,'blade',true,false),15)
 p=decode(JSON.stringify(p))
 assert.equal(awardSeal(p,12,true),0)
 assert.equal(recordHeroWin(p,12,'blade',true,false),0)
 assert.equal(heroWins(p),2)
 assert.equal(currentRound(p,12),2)
 assert.equal(settle(p,12,true,false,2).coins,40)
 assert.equal(p.coins,before+80+rivals[12].reward+SEAL_BONUS+15)
 assert.equal(p.cleared,13)
 assert.equal(p.checkpoint,0)
 for(const patch of [{seals:[12,12]},{seals:[13]},{seals:[0]},{checkpoint:3},{losses:4}]){
   assert.throws(()=>decode(JSON.stringify({...p,...patch})))
 }
 assert.ok(!journal(p,12).includes(letters[0]))
 for(let i=13;i<20;i++)for(let r=0;r<3;r++)settle(p,i,true,false,r)
 assert.ok(journal(p,12).includes(letters[0]))
})
test('all free campaign rounds complete on a fresh profile with deterministic input and no chosen winners',()=>{
 const {profile:p,summary,fights}=campaignRun()
 assert.equal(p.cleared,68)
 assert.equal(p.receipts.length,0)
 assert.equal(summary.wins,180)
 assert.equal(summary.decisions,0)
 assert.ok(summary.maxAttempts<=5)
 assert.ok(summary.activeMinutes>=60)
 assert.ok(fights.every(f=>f.ticks<5940&&f.frames>=f.ticks))
 assert.equal(p.coins,rivals.reduce((a,r)=>a+r.reward,0)+p.seals.length*SEAL_BONUS)
 assert.equal(heroWins(p),68)
 assert.equal(p.gear,'none')
})
test('ten volumes have distinct rivals, every new volume covers all eight goals and changes schools and rules',()=>{
 assert.equal(acts.length,10)
 assert.equal(new Set(rivals.map(r=>r.name)).size,rivals.length)
 assert.equal(actStart(acts.length),rivals.length)
 for(let n=0;n<acts.length;n++){
   const ids=Array.from({length:actStart(n+1)-actStart(n)},(_,i)=>actStart(n)+i)
   assert.ok(ids.every(id=>actIndex(id)===n))
   assert.deepEqual(ids.filter(isBoss),[ids.at(-1)])
   if(n<3)continue
   assert.deepEqual(new Set(ids.map(i=>rivals[i].sheet!.goal)),new Set(Object.keys(objectives)))
   for(const i of ids){
     const rounds=rivals[i].sheet!.rounds
     assert.equal(roundCount(i),3)
     assert.notEqual(rounds[0].hero,rounds[1].hero)
     assert.equal(new Set(rounds.map(r=>r.rule)).size,3)
     assert.equal(new Set(rounds.map(r=>r.plan.join())).size,3)
     for(const [round,entry] of rounds.entries()){
       const m=new Match({gear:'none',round,rival:i})
       assert.equal(m.enemy.hero,entry.hero)
       assert.equal(m.rule,entry.rule)
       assert.ok(run(m,450).some(e=>e.target===0&&e.kind==='hit'),i+' '+round)
     }
   }
 }
})
test('each new boss enters a named second stance and attacks, the final blade follows a blocked heavy with a low sweep',()=>{
 const seen=new Set<string>()
 for(let rival=19;rival<68;rival+=8){
   const m=new Match({rival,gear:'none',round:2})
   assert.equal(m.power,undefined)
   m.enemy.hp=Math.floor(m.enemy.maxHp/2)
   m.step(empty)
   assert.ok(m.enraged&&m.powerLabel)
   seen.add(m.powerLabel)
   assert.ok(run(m,360).some(e=>e.kind==='hit'))
 }
 assert.deepEqual(seen,new Set(Object.values(powers)))
 const m=new Match({rival:67,gear:'none',round:0})
 m.enemy.hp=100;m.enemy.x=m.player.x+80
 const block={held:tap('guard').held,pressed:empty.pressed}
 const events=run(m,90,block)
 assert.ok(events.some(e=>e.move==='heavy'&&e.kind==='guard'))
 assert.ok(events.some(e=>e.move==='sweep'&&e.kind==='hit'))
})
test('new styles use real contact bands and armed tips follow their hitboxes on both sides',()=>{
 for(const hero of ['staff','blade','crane'] as const)for(const face of [1,-1] as const){
   const m=new Match({rival:0,gear:'none',hero,practice:true,drill:'idle'})
   const a=m.player,d=m.enemy
   a.face=face;d.face=face===1?-1:1
   a.enter('attack');a.move='heavy';a.frame=moveData(a).startup
   d.x=a.x+face*a.reach
   const point=strikePoint(a,d,0,0)!
   assert.ok(Math.abs(d.x-point.x)<31&&point.y<-65,hero+' '+face)
   for(const delta of [-1,1]){
     const duel=new Match({rival:0,gear:'none',hero,practice:true,training:{stationary:true,infiniteHealth:false}})
     duel.enemy.x=duel.player.x+a.reach+moveData(a).step+delta
     duel.step(tap('heavy'))
     assert.equal(run(duel,30).some(e=>e.kind==='hit'),delta<0)
   }
 }
})
test('a grounded clinch beats guard, is escapable, and neither fighter can catch an airborne opponent',()=>{
 const m=new Match({rival:14,gear:'none'})
 m.enemy.x=m.player.x+95
 const hold={held:tap('guard').held,pressed:empty.pressed}
 for(let i=0;i<50&&m.player.mode!=='caught';i++)m.step(hold)
 assert.equal(m.player.mode,'caught')
 assert.ok(m.step(tap('grab')).some(e=>e.kind==='tech'))
 for(const hero of heroIds){
   const duel=new Match({hero,rival:0,gear:'none',practice:true,drill:'idle'})
   duel.enemy.height=40;duel.enemy.vy=5
   duel.step(tap('grab'))
   assert.ok(!run(duel,24).some(e=>e.kind==='catch'))
   const jump=new Match({hero,rival:14,gear:'none'})
   jump.enemy.x=jump.player.x+85
   jump.step(tap('up'))
   assert.ok(!run(jump,27).some(e=>e.kind==='catch'))
 }
})
test('render the ten stances and seven boss crests with distinct finite canvas paths',()=>{
 function trace(hero:Hero,rival:number,enemy:boolean){
   const m=new Match({hero,rival,gear:'none'})
   const log:string[]=[]
   const c=new Proxy({}, {get:(_,k)=>(...args:number[])=>{
     for(const n of args)if(typeof n==='number')assert.ok(Number.isFinite(n),String(k))
     log.push(String(k)+args.join())
   }}) as CanvasRenderingContext2D
   drawFighter(c,enemy?m.enemy:m.player,rival,'jade',0)
   return log.join('|')
 }
 assert.equal(new Set(heroIds.map(h=>trace(h,0,false))).size,10)
 assert.equal(new Set(Object.keys(powers).map((_,i)=>trace('ink',19+i*8,true))).size,7)
})
test('each seal responds to a real combat event with the advertised input',()=>{
 for(const [i,goal] of Object.keys(objectives).entries()){
   const rival=12+i
   assert.equal(rivals[rival].sheet!.goal,goal)
   const m=new Match({rival,gear:'none',round:2,practice:true,
     drill:goal==='guard'||goal==='counter'?'strike':'idle'})
   assert.equal(m.achieved,false)
   switch(goal){
     case 'trip':m.step(tap('down','light'));break
     case 'lift':m.step(tap('down','heavy'));break
     case 'throw':m.step(tap('grab'));break
     case 'guard':run(m,90,{held:tap('guard').held,pressed:empty.pressed});break
     case 'air':m.step(tap('up'));m.step(tap('light'));break
     case 'burst':m.step(tap('special'));break
     case 'chain':for(let j=0;j<20;j++){m.step(tap('light'));run(m,2)}break
     case 'counter':run(m,28);m.step(tap('light'));break
   }
   run(m,75)
   assert.ok(m.achieved,goal)
 }
})
test('boss abilities alter contact physics, guard, armor, ink and throw recovery only after transition',()=>{
 // Hold the impact frame fixed to isolate the power from the AI plan.
 function contact(rival:number,phase:boolean){
   const m=new Match({rival,gear:'none',practice:true,drill:rival===27?'guard':'idle'})
   m.enraged=phase
   const p=m.player,e=m.enemy
   p.meter=50;e.hp=80
   const a=rival===27||rival===35?p:e
   a.enter('attack')
   a.move=rival===51?'grab':rival===43?'airKick':'jab'
   a.frame=MOVES[a.move].startup-1
   if(rival===35){e.enter('attack');e.move='heavy';e.frame=2}
   if(rival===43){e.height=28;e.vy=1}
   const events=m.step(rival===59?{held:tap('guard').held,pressed:empty.pressed}:empty)
   assert.ok(events.length,rival+' contact')
   if(rival===51)run(m,28)
   return {push:Math.abs(p.velocity),meter:e.meter,armor:events[0].armor,
     remaining:p.meter,hp:e.hp,pressure:p.pressure}
 }
 assert.ok(contact(19,true).push>contact(19,false).push)
 assert.ok(contact(27,true).meter>contact(27,false).meter)
 assert.ok(contact(35,true).armor&&!contact(35,false).armor)
 assert.ok(contact(43,true).remaining<contact(43,false).remaining)
 assert.equal(contact(51,true).hp-contact(51,false).hp,12)
 assert.ok(contact(59,true).pressure>contact(59,false).pressure)
})
