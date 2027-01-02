import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Match,moveData} from '../src/combat'
import {heroIds,type Hero} from '../src/roster'
import {MIN_DISTANCE} from '../src/boundary'
import {strikePoint} from '../src/fighter'
import {paper,sealRange} from '../src/seals'
import {effectFor} from '../src/sound'
import type {Action,Input,HitEvent,Move} from '../src/types'

const tap=(...keys:Action[]):Input=>({held:new Set(keys),pressed:new Set(keys)})
const idle=tap()
function spar(hero:Hero,gap:number,face:1|-1=1){
  const m=new Match({rival:0,hero,gear:'none',practice:true,drill:'power',
    training:{stationary:true,infiniteHealth:false},arts:['rush','rise']})
  m.player.x=480-face*gap/2;m.enemy.x=480+face*gap/2
  m.player.face=face;m.enemy.face=face===1?-1:1
  return m
}
function run(m:Match,ticks:number){
  const log:HitEvent[]=[]
  while(ticks-->0)log.push(...m.step(idle))
  return log
}
// Centre gap at input, first contact on the outer edge and recovery tick
// on a miss. Include the weapon return, but never count hitstop as startup.
const limits:Record<Hero,[number,number,number,number,number,number]>={
  ink:[116,7,26,153,19,49],swift:[113,4,19,136,15,43],
  titan:[117,10,34,147,25,63],reed:[133,8,28,176,20,52],
  kite:[115,6,24,152,18,49],crane:[128,6,26,171,21,55],
  lock:[117,8,29,134,22,57],staff:[153,11,35,211,26,66],
  blade:[142,6,25,172,17,49],seal:[186,18,38,242,37,67]
}
for(const hero of heroIds)test(hero+' · exact light and heavy limits, hit, guard and recovery on either side',()=>{
  for(const face of [-1,1] as const)for(const key of ['light','heavy'] as const){
    const [limit,contact,ready]=limits[hero].slice(key==='light'?0:3)
    for(const gap of [limit,limit+.25,80]){
      const m=spar(hero,gap,face),p=m.player,d=m.enemy
      const block=gap===80
      if(block)d.enter('block',90)
      m.step(tap(key))
      assert.equal(p.meter,0)
      const hits=[]
      for(let i=1;i<150&&!p.free;i++){
        for(const e of m.step(idle)){
          if(e.target&&['hit','guard','break'].includes(e.kind)){
            assert.equal(e.kind,block?'guard':'hit')
            hits.push(m.tick-1)
            const point=strikePoint(p,d,0,0)
            if(hero==='seal')assert.equal(point,undefined)
            else assert.ok(point&&Math.abs(point.x-d.x)<33,hero+' '+key+' '+gap)
          }
        }
        assert.ok(Math.abs(p.x-d.x)>=MIN_DISTANCE-1e-6)
      }
      assert.ok(p.free&&!p.seal)
      if(gap===limit)assert.equal(hits[0],contact)
      if(gap>limit){
        assert.equal(m.tick-1,ready)
        assert.equal(hits.length,0)
        assert.equal(p.meter,0)
      }
      if(block)assert.ok(hits.length&&p.combo===0)
      assert.equal(d.hp<d.maxHp,gap===limit)
    }
  }
})

test('forward, retreat, low, rising and both air normals have distinct movement and timing per fighter',()=>{
  const styles=new Set<string>()
  for(const hero of heroIds){
    const sequence=[]
    for(const [direction,button,move] of [
      ['right','light','advancePalm'],['right','heavy','advanceKick'],
      ['left','light','retreatHook'],['left','heavy','retreatKick'],
      ['down','light','sweep'],['down','heavy','uppercut'],
      ['up','light','airKick'],['up','heavy','dive']
    ] as const){
      const m=spar(hero,80),p=m.player
      if(direction==='up'){m.step(tap('up'));run(m,3);m.step(tap(button))}
      else m.step(tap(direction,button))
      assert.equal(p.move,move)
      const {startup,active,step,recovery}=moveData(p)
      sequence.push([startup,active,p.reach,step,recovery])
      const log=run(m,115)
      const hit=log.find(e=>e.kind==='hit')
      assert.equal(hit?.move,move,hero+' '+move)
      if(hero==='seal'){
        assert.ok(paper(move)&&hit?.seal==='contact')
        assert.equal(log.filter(e=>e.kind==='cast').length,1)
      }
      if(hero==='blade'||hero==='staff')assert.equal(hit?.weapon,hero)
      assert.ok(p.free&&m.enemy.free&&!p.seal&&!p.height)
    }
    styles.add(JSON.stringify(sequence))
  }
  assert.equal(styles.size,10)
  for(const move of ['jab','advancePalm','uppercut','airKick','dive'] as Move[])
    assert.equal(effectFor('hit',move,'crane')?.index,6)
  for(const hero of ['titan','lock','seal'] as const)assert.equal(effectFor('hit','advanceKick',hero),undefined)
})

test('paper flight has no melee fallback, cannot home, and respects guard, duck, jump, parry and interruptions',()=>{
  for(const key of ['light','heavy'] as const)for(const gap of [67,80,150,180]){
    const m=spar('seal',gap),p=m.player
    m.step(tap(key))
    const age=key==='light'?10:23
    assert.equal(run(m,age-1).length,0)
    const release=m.step(idle)
    assert.equal(release[0].kind,'cast')
    if(gap>74){
      assert.equal(m.enemy.hp,86)
      assert.equal(p.seal!.x,p.x+56)
    }
    const events=[...release,...run(m,80)]
    assert.equal(events.filter(e=>e.seal==='contact').length,1)
    assert.equal(p.sealWait,0)
    assert.ok(!p.seal&&p.free)
  }
  for(const key of ['light','heavy'] as const){
    const m=spar('seal',145),d=m.enemy
    d.enter('block',90);d.low=true
    m.step(tap(key))
    const events=run(m,90)
    assert.equal(d.hp<86,key==='heavy')
    assert.equal(events.some(e=>e.seal==='fade'),key==='light')
    const parry=spar('seal',145)
    parry.enemy.enter('block',90);parry.enemy.parry=45
    parry.step(tap(key))
    assert.ok(run(parry,40).some(e=>e.kind==='parry'))
    assert.equal(parry.player.mode,'stunned')
    assert.ok(!parry.player.seal)
  }
  const jump=spar('seal',218)
  jump.step(tap('heavy'));run(jump,14)
  jump.enemy.enter('jump');jump.enemy.vy=9.46
  assert.ok(run(jump,70).some(e=>e.seal==='fade'))
  assert.equal(jump.enemy.hp,86)
  const close=spar('seal',80)
  close.step(tap('light'))
  close.enemy.move='jab';close.enemy.enter('attack',26)
  const log=run(close,45)
  assert.ok(log.some(e=>e.kind==='hit'&&e.counter&&!e.target))
  assert.ok(!log.some(e=>e.kind==='cast'))
  const late=spar('seal',150)
  late.step(tap('heavy'));run(late,24)
  assert.ok(late.player.seal)
  late.enemy.move='palm';late.enemy.enter('attack',52);late.enemy.frame=19
  assert.ok(late.step(idle).some(e=>e.seal==='clash'))
  assert.ok(!late.player.seal&&late.enemy.hp===86)
  assert.ok(sealRange('sealShot')>sealRange('heavy')&&sealRange('special')>sealRange('sealShot'))
})

test('no stacked papers or late cancels from sustained whiffs, hit confirms still allow equipped arts',()=>{
  for(const key of ['light','heavy'] as const){
    const m=spar('seal',340)
    const starts:number[]=[]
    for(let i=0;i<1200;i++){
      const old=m.player.seal
      const events=m.step(i%2?idle:tap(key))
      if(events.some(e=>e.kind==='cast')){
        assert.ok(!old)
        starts.push(m.tick)
      }
      assert.equal(m.player.meter,0)
      assert.equal(m.enemy.hp,86)
    }
    const limit=key==='light'?38:67
    assert.ok(starts.length>=15&&starts.slice(1).every((x,i)=>x-starts[i]>=limit))
    run(m,120)
    assert.ok(m.player.free&&!m.player.seal)
  }
  const m=spar('seal',152)
  m.step(tap('light'))
  run(m,16)
  assert.ok(m.player.clean)
  m.step(tap('right','tech'))
  assert.ok(run(m,60).some(e=>e.kind==='hit'&&e.move==='rush'))
  assert.ok(m.player.cooldowns[0]>0)
})

test('a fractional casting step never costs a tick or a whole hit when mirrored',()=>{
  for(const face of [-1,1] as const)for(const gap of [90,102,234,234.001]){
    const m=spar('seal',gap,face)
    m.step(tap(face===1?'right':'left','heavy'))
    const hits=[]
    for(let t=1;t<=72;t++)if(m.step(idle).some(e=>e.kind==='hit'))hits.push(t)
    assert.deepEqual(hits,gap>234?[]:[25+(gap-90)/12])
  }
})
