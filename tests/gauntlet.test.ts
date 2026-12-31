import assert from 'node:assert/strict'
import {test} from 'node:test'
import {GauntletRun,gauntletOrder,gauntletRules,grantGauntletRecord} from '../src/gauntlet'
import {fresh,decode} from '../src/progress'
test('gauntlet chooses varied, unique rivals, a free trial and harder mode after act I',()=>{
 const p=fresh(),orders=new Set<string>()
 for(let seed=1;seed<=20;seed++){
  const order=gauntletOrder('trial',0,seed);assert.equal(order.length,3);assert.equal(new Set(order).size,3);assert.ok(order.every(i=>i>=0&&i<4));orders.add(order.join(','))
 }
 assert.ok(orders.size>=4)
 assert.throws(()=>new GauntletRun('marathon',0,1,p))
 const g=new GauntletRun('marathon',4,3,p);assert.equal(g.rounds,5);assert.equal(new Set(g.order).size,5)
 assert.notDeepEqual(gauntletOrder('trial',12,1),gauntletOrder('trial',0,1))
})
test('loadout locked, carryover HP and energy, no reward farming, separate story and save migration',()=>{
 const p=fresh(),g=new GauntletRun('trial',0,19,p)
 p.arts[0]=null;assert.equal(g.kit.arts[0],'rush')
 g.resolve(true,32,100,75);assert.equal(g.hp,56);assert.equal(g.meter,75)
 const bonus=grantGauntletRecord(p.gauntlet,'trial','ink',1);p.coins+=bonus;assert.equal(bonus,15)
 assert.equal(grantGauntletRecord(p.gauntlet,'trial','ink',1),0)
 g.resolve(true,78,100,100);assert.equal(g.hp,100);assert.equal(g.meter,100)
 assert.equal(grantGauntletRecord(p.gauntlet,'trial','ink',2),15)
 g.resolve(false,0,100,40);assert.equal(g.finished,true);assert.equal(g.wins,2)
 g.resolve(true,10,100,50);assert.equal(g.wins,2)
 assert.equal(p.cleared,0);assert.equal(p.wins,0);assert.equal(p.receipts.length,0)
 assert.deepEqual(decode(JSON.stringify(p)).gauntlet,p.gauntlet)
 const old={...p} as Partial<typeof p>;delete old.gauntlet
 assert.equal(decode(JSON.stringify({...old,version:1})).gauntlet.trial.ink,0)
 p.gauntlet.trial.ink=999;assert.throws(()=>decode(JSON.stringify(p)),/gauntlet/)
})
