import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Match,ROUND_TICKS} from '../src/combat'
import {heroIds,type Hero} from '../src/roster'
import {baseSupers,supers} from '../src/supers'
import type {Input,HitEvent} from '../src/types'

const idle:Input={held:new Set(),pressed:new Set()}
const fire:Input={held:new Set(['special']),pressed:new Set(['special'])}
const limits={ink:228,swift:196,titan:168,reed:235,kite:230,crane:216,lock:171,staff:249,blade:239,seal:570}
function start(hero:Hero,gap:number,mirror:boolean,wall=false,gear:'none'|'wraps'='none'){
  const m=new Match({hero,rival:0,practice:true,gear,training:{stationary:true,infiniteHealth:false}})
  const p=m.player,e=m.enemy
  p.x=wall?891-gap:100
  e.x=p.x+gap
  if(mirror){p.x=960-p.x;e.x=960-e.x;p.face=-1;e.face=1}
  m.step(fire)
  assert.equal(m.superStop,15)
  return m
}
function play(m:Match,n=260){
  const all:HitEvent[]=[]
  for(let i=0;i<n;i++)all.push(...m.step(idle))
  return all
}
for(const hero of heroIds){
  const max=limits[hero],base=baseSupers[hero]
  test(hero+' · complete motion across every integer gap, both walls and both facings',()=>{
    for(const mirror of [false,true])for(const wall of [false,true])for(let gap=67;gap<=max+1;gap++){
      const m=start(hero,gap,mirror,wall)
      const trace:number[]=[]
      let moving=0,first=0
      const p=m.player,d=m.enemy
      for(let frame=0;frame<260;frame++){
        const x=p.x,y=p.height,u=d.x,v=d.height
        const events=m.step(idle)
        for(const e of events){
          if(e.kind==='catch'||e.superHero)first ||= m.tick
          if(e.superHero){
            assert.equal(e.phase,trace.length)
            assert.equal(e.damage,supers[hero][trace.length].damage)
            trace.push(m.tick)
          }
        }
        if(first&&trace.length<supers[hero].length){
          assert.equal(m.freeze+m.superStop,0)
          assert.equal(p.invuln+d.invuln,0)
          if(x!==p.x||y!==p.height||u!==d.x||v!==d.height)moving++
        }
        if(p.free&&d.free)break
      }
      assert.ok(p.free&&d.free&&!p.seal&&!p.height&&!d.height)
      assert.equal(p.meter,0)
      if(gap>max){
        assert.equal(first,0)
        assert.equal(d.hp,d.maxHp)
        continue
      }
      assert.equal(trace.length,supers[hero].length)
      assert.equal(d.maxHp-d.hp,base.reduce((sum,b)=>sum+b.damage,0))
      assert.equal(d.meter,base.length*9)
      const span=trace.at(-1)!-first
      assert.ok(span>=102&&span<=180,hero+' '+span)
      // The command grab has a 15-tick tech window and a crouching
      // lift. With the victim already at the wall only the jump moves
      // the roots. The two skeletons keep turning around the grip.
      const minimum=hero==='lock'?(wall?47:77):span*.8
      assert.ok(moving>=minimum,hero+' '+moving+'/'+span)
    }
  })
  test(hero+' · counter and wraps scale once, early KO and round decision cancel the rest',()=>{
    for(const mirror of [true,false]){
      const m=start(hero,90,mirror,false,'wraps')
      if(hero!=='lock')m.enemy.enter('stunned',60)
      const hits=play(m).filter(e=>e.superHero)
      const total=base.reduce((sum,b,i)=>sum+Math.round(Math.round(b.damage*1.1)*(i||hero==='lock'?1:1.2)),0)
      assert.equal(hits.reduce((sum,e)=>sum+e.damage,0),total)
      assert.equal(m.enemy.maxHp-m.enemy.hp,total)
      for(let i=0;i<supers[hero].length;i++){
        const ko=start(hero,90,mirror)
        ko.enemy.hp=supers[hero].slice(0,i+1).reduce((sum,b)=>sum+b.damage,0)
        const events=play(ko)
        assert.equal(ko.winner,0)
        assert.equal(events.filter(e=>e.superHero).length,i+1)
        assert.equal(events.filter(e=>e.kind==='ko').length,1)
        assert.ok(!ko.player.nextHit&&!ko.player.seal&&!ko.boundary.fracture)
      }
      const ended=new Match({hero,rival:0,gear:'none'})
      if(mirror){ended.player.face=-1;ended.enemy.face=1}
      ended.enemy.x=ended.player.x+80*ended.player.face
      ended.player.meter=100
      ended.enemy.enter(hero==='lock'?'charge':'stunned',180)
      ended.step(fire)
      play(ended,hero==='lock'?110:95)
      assert.ok(ended.player.mode==='attack'||ended.player.mode==='throw')
      ended.tick=ROUND_TICKS
      assert.ok(ended.judgeRound())
      const hp=ended.enemy.hp
      assert.ok(play(ended).every(e=>!e.superHero))
      assert.equal(ended.enemy.hp,hp)
      assert.ok(ended.player.free&&ended.enemy.free&&!ended.player.seal)
    }
  })
}

test('a target out of reach after any hit takes no remaining damage or wall credit',()=>{
  for(const hero of heroIds)for(const mirror of [true,false]){
    for(let phase=0;phase<supers[hero].length-1;phase++){
      const m=start(hero,100,mirror)
      let reached=false
      for(let i=0;i<190&&!reached;i++)reached=m.step(idle).some(e=>e.superHero&&e.phase===phase)
      assert.ok(reached)
      const hp=m.enemy.hp
      m.enemy.x=mirror?69:891
      const rest=play(m)
      assert.ok(rest.some(e=>e.kind==='whiff'))
      assert.ok(rest.every(e=>!e.superHero&&e.kind!=='wall'))
      assert.equal(m.enemy.hp,hp)
      assert.ok(m.player.free&&m.enemy.free&&!m.player.seal)
    }
  }
})

test('hitting a jumping rival keeps the original juggle instead of starting a ground pursuit',()=>{
  for(const hero of heroIds){
    if(hero==='lock')continue
    const m=start(hero,80,false)
    play(m,m.superStop+baseSupers[hero][0].startup-1)
    m.enemy.enter('jump')
    m.enemy.height=12
    m.enemy.vy=-1
    const hits=play(m).filter(e=>e.superHero)
    assert.ok(hits.length&&hits.length<=baseSupers[hero].length,hero)
    assert.equal(hits[0].damage,baseSupers[hero][0].damage)
    assert.equal(hits[0].superHits,baseSupers[hero].length)
    assert.ok(m.player.free&&m.enemy.free&&!m.player.seal)
  }
})
