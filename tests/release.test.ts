import assert from 'node:assert/strict'
import {test} from 'node:test'
import {fresh,decode,settle,recordMastery,masteryBonus,claimMastery,medals,medalMask,Profiles} from '../src/progress'
import {recommendedMission} from '../src/ui'
import {Match,ROUND_TICKS} from '../src/combat'
import {missions} from '../src/missions'
test('legacy v1 unlocks mastery without retroactive claims or losing purchases, missions or currency',()=>{
  const p=fresh();settle(p,0,true,false);p.completed=['jab'];p.coins+=37
  const {mastery,...old}=p
  const next=decode(JSON.stringify({...old,version:1}))
  assert.equal(next.coins,127)
  assert.deepEqual(next.completed,['jab'])
  assert.deepEqual(next.ownedArts,p.ownedArts)
  assert.deepEqual(next.mastery,mastery)
  assert.equal(masteryBonus(next),0)
})
test('first three recommendations are optional progressive existing missions, not extra dialogs or duplicate awards',()=>{
  const p=fresh()
  assert.equal(recommendedMission(p)?.id,'jab')
  p.completed.push('jab')
  assert.equal(recommendedMission(p)?.id,'body')
  p.completed.push('body')
  assert.equal(recommendedMission(p)?.id,'triple')
  p.completed.push('triple')
  assert.equal(recommendedMission(p),undefined)
  assert.equal(missions.length,48)
  const veteran=fresh();settle(veteran,0,true,false)
  assert.equal(recommendedMission(veteran),undefined)
})
test('mastery records only actual eligible wins, independently retains best metrics, pays once after reload',()=>{
  const p=fresh()
  recordMastery(p,0,true,false,500,100,8)
  assert.equal(medals(p),0)
  settle(p,0,true,false)
  recordMastery(p,0,false,false,500,100,8)
  recordMastery(p,0,true,true,500,100,8)
  recordMastery(p,1,true,false,500,100,8)
  recordMastery(p,0,true,false,0,100,8)
  assert.equal(medals(p),0)
  recordMastery(p,0,true,false,1100,49,2)
  assert.equal(medals(p),1)
  assert.equal(masteryBonus(p),25)
  assert.equal(claimMastery(p),25)
  assert.equal(claimMastery(p),0)
  recordMastery(p,0,true,false,1700,65,4)
  assert.deepEqual(p.mastery[0],{ticks:1100,hp:65,combo:4,claimed:1})
  const restored=decode(JSON.stringify(p))
  assert.equal(medalMask(restored.mastery[0]),7)
  assert.equal(masteryBonus(restored),50)
  assert.equal(claimMastery(restored),50)
  assert.equal(claimMastery(restored),0)
  assert.equal(restored.coins,165)
})
test('mastery reward ledger rejects malformed state instead of resetting paid coins',()=>{
  const p=fresh()
  settle(p,0,true,false);recordMastery(p,0,true,false,1100,70,4)
  claimMastery(p)
  p.mastery[0].claimed=8
  assert.throws(()=>decode(JSON.stringify(p)),/invalid mastery/)
  const bad=JSON.stringify(p)
  const store={getItem:()=>bad,setItem:()=>assert.fail('corrupt profile overwritten')}
  const loaded=new Profiles(store)
  assert.equal(loaded.temporary,true)
})
test('time judge compares proportional vitality, defends on ties, never overrules KO or practice',()=>{
  const make=()=>new Match({rival:0,gear:'charm',hero:'titan'})
  const notYet=make();notYet.tick=ROUND_TICKS-1;assert.equal(notYet.judgeRound(),false)
  const tie=make();tie.tick=ROUND_TICKS;assert.equal(tie.judgeRound(),true);assert.equal(tie.winner,1)
  const won=make();won.tick=ROUND_TICKS;won.player.hp=96;won.enemy.hp=40
  assert.equal(won.judgeRound(),true);assert.equal(won.winner,0);assert.equal(won.decision,true)
  assert.equal(won.roundEndTick,ROUND_TICKS);assert.equal(won.judgeRound(),false)
  const lost=make();lost.tick=ROUND_TICKS;lost.player.hp=70;lost.enemy.hp=60
  assert.equal(lost.judgeRound(),true);assert.equal(lost.winner,1)
  const ko=make();ko.tick=ROUND_TICKS;ko.winner=0;assert.equal(ko.judgeRound(),false)
  const practice=new Match({rival:0,gear:'none',practice:true});practice.tick=ROUND_TICKS
  assert.equal(practice.judgeRound(),false)
})
test('time judge can earn vitality and combo but cannot invent a fast KO medal',()=>{
  const p=fresh();settle(p,0,true,false)
  recordMastery(p,0,true,false,ROUND_TICKS,61,4,true)
  assert.equal(p.mastery[0].ticks,null)
  assert.equal(medalMask(p.mastery[0]),6)
})
