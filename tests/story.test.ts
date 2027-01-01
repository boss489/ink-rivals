import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Match,MOVES,ROUND_TICKS} from '../src/combat'
import {rivals,isBoss} from '../src/story'
import {fresh,decode,settle,recordHeroWin,heroWins,selectHero,recordMastery,claimMastery,masteryBonus} from '../src/progress'
import {heroIds,heroes,normalStyle,type Hero} from '../src/roster'
import {campaign,mastery} from '../src/ui'
import type {Action, Input} from '../src/types'

const tap=(...keys:Action[]):Input=>({held:new Set(keys),pressed:new Set(keys)})
const blank=tap()
test('68 unique encounters, ten boss transformations and complete free first-win progression',()=>{
  assert.equal(rivals.length,68)
  assert.deepEqual(rivals.flatMap((_,i)=>isBoss(i)?[i]:[]),[3,7,11,19,27,35,43,51,59,67])
  assert.equal(new Set(rivals.map(x=>x.plan.join(','))).size,68)
  assert.equal(new Set(rivals.map(x=>x.chapter)).size,68)
  const p=fresh()
  for(let i=0;i<68;i++){
    assert.equal(settle(p,i+1,true,false).coins,0)
    if(i>=12)for(const n of [0,1])assert.equal(settle(p,i,true,false,n).coins,0)
    const loot=settle(p,i,true,false,i>=12?2:0)
    assert.equal(loot.coins,rivals[i].reward);assert.equal(loot.crystals,rivals[i].gems);assert.ok(loot.first)
    assert.equal(recordHeroWin(p,i,'ink',true,false),0)
  }
  assert.equal(p.cleared,68);assert.equal(p.receipts.length,0);assert.equal(heroWins(p),68)
  assert.equal(p.coins,rivals.reduce((a,r)=>a+r.reward,0));assert.equal(p.crystals,rivals.reduce((a,r)=>a+r.gems,0))
  assert.deepEqual(decode(JSON.stringify(p)),p)
  assert.match(campaign(p,11),/마지막 인장/)
  assert.match(mastery(p),/68\/612/)
})
test('original four chapter saved medal ledger expands without deleting currencies, items or paid claims',()=>{
 const p=fresh();for(let i=0;i<4;i++)settle(p,i,true,false)
 recordMastery(p,0,true,false,600,70,5);claimMastery(p)
 selectHero(p,'titan');p.completed=['jab']
 const old={...p,mastery:p.mastery.slice(0,4)} as Partial<typeof p>;delete old.heroWins
 const decoded=decode(JSON.stringify({...old,version:1}));assert.deepEqual(decoded.mastery.slice(0,4),old.mastery)
 assert.equal(decoded.mastery.length,68);assert.equal(decoded.coins,p.coins);assert.equal(decoded.crystals,p.crystals)
 assert.equal(decoded.hero,'titan');assert.deepEqual(decoded.completed,['jab']);assert.equal(decoded.cleared,4)
 assert.equal(masteryBonus(decoded),0);assert.equal(heroWins(decoded),0)
 assert.equal(recordHeroWin(decoded,3,'titan',true,false),0)
 assert.equal(recordHeroWin(decoded,3,'swift',true,false),15)
 assert.equal(recordHeroWin(decoded,3,'swift',true,false),0)
 assert.equal(recordHeroWin(decoded,3,'ink',true,true),0)
 assert.equal(recordHeroWin(decoded,3,'ink',false,false),0)
 assert.equal(recordHeroWin(decoded,5,'ink',true,false),0)
 assert.equal(decoded.coins,p.coins+15);assert.equal(heroWins(decoded),2)
})
test('normal attacks have nine real distinct results; no paid arts or equipment needed',()=>{
 const results=new Map<Hero,{damage:number,hits:number,range:number}>()
 for(const hero of heroIds){
  const m=new Match({rival:0,hero,gear:'none',practice:true,drill:'idle',training:{stationary:true,infiniteHealth:true},arts:[null,null]})
  const hits:number[]=[]
  m.step(tap('heavy'));const range=m.player.reach
  for(let t=0;t<100;t++)for(const e of m.step(blank))if(e.kind==='hit'&&e.target===1)hits.push(e.damage)
  assert.ok(hits.length,hero)
  results.set(hero,{damage:hits.reduce((a,b)=>a+b,0),hits:hits.length,range})
 }
 assert.equal(results.get('swift')?.hits,2)
 assert.ok(results.get('titan')!.damage>results.get('ink')!.damage)
 assert.ok(results.get('reed')!.range>results.get('ink')!.range)
 assert.equal(new Set([...results.values()].map(x=>JSON.stringify(x))).size,9)
 // Kite ground chain physically launches the target; normal heavy cannot
 // steal the old down-heavy launcher or directional overhead.
 const m=new Match({rival:0,hero:'kite',gear:'none',practice:true,drill:'idle',training:{stationary:true,infiniteHealth:true}})
 let count=0;let pressed=true
 for(let t=0;t<110&&count<3;t++){
  const events=m.step(pressed?tap('light'):blank);pressed=false
  if(events.some(e=>e.kind==='hit'&&e.target===1)){count++;pressed=true}
 }
 assert.equal(count,3);assert.ok(m.enemy.vy>0);assert.ok(m.player.launched)
})
