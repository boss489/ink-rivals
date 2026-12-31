import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Match} from '../src/combat'
import {artIds,arts} from '../src/roster'
import {fresh,buyArt,slotArt,decode,settle} from '../src/progress'
import type {Action, Input, HitEvent, MatchOptions} from '../src/types'

const tap=(...keys:Action[]):Input=>({held:new Set(keys),pressed:new Set(keys)})
const idle=tap()
const run=(m:Match,ticks:number,input=idle)=>{
  const events:HitEvent[]=[]
  for(let n=0;n<ticks;n++)events.push(...m.step(input))
  return events
}
const training={infiniteHealth:true,stationary:true}
const dummy=(options:Partial<MatchOptions>={})=>new Match({rival:0,gear:'none',practice:true,training,...options})

test('purchased skills are separate from equipped A/B slots and survive reload; every art really hits',()=>{
  for(const id of artIds) for(const slot of [0,1] as const){
    const p=fresh(), art=arts[id], currency=art.gems?'crystals':'coins'
    p[currency]=art.cost
    const previous=[...p.arts]
    if(!p.ownedArts.includes(id)){
      assert.match(buyArt(p,id),/습득 완료/)
      assert.deepEqual(p.arts,previous)
      assert.equal(p[currency],0)
    }
    slotArt(p,slot,id)
    const saved=decode(JSON.stringify(p))
    assert.equal(saved.arts[slot],id)
    const m=new Match({rival:0,gear:saved.gear,skill:saved.skill,hero:saved.hero,arts:saved.arts,
      practice:true,drill:id==='counter'?'strike':'idle'})
    if(id==='counter')run(m,46)
    const cast=m.step(slot===0?tap('tech'):tap('down','tech'))
    assert.ok(cast.some(e=>e.kind==='cast'&&e.move===id),id+' '+slot)
    assert.equal(m.player.cooldowns[slot],art.cooldown)
    const hits=run(m,90).filter(e=>e.kind==='hit'&&e.target===1)
    assert.equal(hits.length,id==='flurry'?3:id==='wheel'?2:1,id+' '+slot)
    assert.ok(hits.every(e=>e.move===id&&e.damage>0),id+' '+slot)
  }
})

test('infinite stationary dummy does not act, registers many hits and can still be launched',()=>{
  const m=dummy({drill:'strike',arts:['rush','rise']})
  const start=m.enemy.x
  assert.equal(run(m,600).length,0)
  assert.equal(m.player.hp,m.player.maxHp)
  assert.equal(m.enemy.x,start)
  let total=0
  for(let i=0;i<8;i++){
    // Test the hit path even when previous knockback has made a gap.
    m.player.x=m.enemy.x-80
    const events=[...m.step(tap('heavy')),...run(m,95)]
    total+=events.filter(e=>e.kind==='hit'&&e.target===1).reduce((a,e)=>a+e.damage,0)
  }
  assert.ok(total>m.enemy.maxHp)
  assert.equal(m.enemy.hp,m.enemy.maxHp)
  assert.equal(m.winner,null)
  m.enemy.x=520;m.player.x=440
  assert.ok([...m.step(tap('down','tech')),...run(m,30)].some(e=>e.kind==='hit'&&e.move==='rise'))
  assert.ok(m.enemy.height>0)
})

test('stationary and infinite health are independent; campaign does not inherit practice flags',()=>{
  const finite=dummy({training:{stationary:true,infiniteHealth:false}})
  finite.step(tap('heavy'))
  assert.ok(run(finite,80).some(e=>e.kind==='hit'&&e.target===1))
  assert.ok(finite.enemy.hp<finite.enemy.maxHp)
  const moving=dummy({training:{stationary:false,infiniteHealth:true}})
  assert.ok(run(moving,450).some(e=>e.kind==='hit'&&e.target===0))
  const normal=dummy({practice:false,training})
  assert.equal(normal.options.training,undefined)
  assert.ok(run(normal,500).some(e=>e.kind==='hit'&&e.target===0))
  assert.deepEqual(settle(fresh(),0,true,true),{coins:0,crystals:0,first:false})
})

test('training preferences persist and legacy or malformed preferences do not break saved progress',()=>{
  const p=fresh();p.coins=123;p.training=training
  assert.deepEqual(decode(JSON.stringify(p)).training,training)
  const {training:_,...old}=p
  assert.deepEqual(decode(JSON.stringify(old)).training,{infiniteHealth:false,stationary:false})
  const repaired=decode(JSON.stringify({...p,training:{infiniteHealth:'true',stationary:true}}))
  assert.deepEqual(repaired.training,{infiniteHealth:false,stationary:true})
  assert.equal(repaired.coins,123)
})
