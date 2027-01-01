import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Match,MOVES,ROUND_TICKS,THROW_ESCAPE_TICKS} from '../src/combat'
import {heroIds,type Hero} from '../src/roster'
import {rivals} from '../src/story'
import type {Action,Input,HitEvent} from '../src/types'

const tap=(...keys:Action[]):Input=>({held:new Set(keys),pressed:new Set(keys)})
const none=tap()
function run(m:Match,n:number){
  const events:HitEvent[]=[]
  for(let i=0;i<n;i++)events.push(...m.step(none))
  return events
}
function airborne(hero:Hero='lock',gap=80,dy=0){
  const m=new Match({hero,rival:0,gear:'none',practice:true,training:{stationary:true,infiniteHealth:false}})
  m.enemy.x=m.player.x+gap
  for(const f of [m.player,m.enemy]){
    f.enter('jump')
    f.height=78+f.id*dy
    f.vy=2
  }
  return m
}
test('only Lock can initiate from a jump, all nine still grab on the ground',()=>{
  for(const hero of heroIds){
    const m=airborne(hero)
    m.step(tap('grab'))
    assert.equal(m.player.move==='airGrab',hero==='lock')
    assert.equal(run(m,70).filter(e=>e.kind==='catch').length,hero==='lock'?1:0)
    const duel=new Match({hero,rival:0,gear:'none',practice:true,drill:'idle'})
    duel.step(tap('grab'))
    assert.ok(run(duel,48).some(e=>e.kind==='hit'&&e.move==='grab'))
  }
})
test('air clinch checks real altitude, range, startup, protections and recovery on a miss',()=>{
  const {reach,startup,active}=MOVES.airGrab
  for(const [x,y] of [[reach,38],[reach+1,0],[80,39],[80,-39]]){
    const m=airborne('lock',x,y)
    m.step(tap('grab'))
    assert.ok(!run(m,startup-1).some(e=>e.kind==='catch'))
    const caught=run(m,active).some(e=>e.kind==='catch')
    assert.equal(caught,x===reach)
    if(!caught){
      assert.ok(run(m,1).some(e=>e.kind==='whiff'))
      m.step(tap('light'))
      assert.equal(m.player.move,'airGrab')
      run(m,15)
      assert.equal(m.player.mode,'land')
      assert.ok(m.player.duration>=12)
      run(m,20)
      assert.ok(m.player.free)
    }
  }
  for(const reason of ['ground','high','down','protected','invulnerable','juggle','late']){
    const m=airborne(),d=m.enemy
    if(reason==='ground'){d.enter('idle');d.height=d.vy=0}
    if(reason==='high')d.high=true
    if(reason==='down')d.slamming=true
    if(reason==='protected')d.grabLock=35
    if(reason==='invulnerable')d.invuln=30
    if(reason==='juggle')d.airHits=1
    if(reason==='late'){m.player.height=23;m.player.vy=-5}
    m.step(tap('grab'))
    assert.ok(!run(m,50).some(e=>e.kind==='catch'),reason)
  }
})
test('both bodies travel together, pause input reset preserves the arc, one floor impact even at a wall or KO',()=>{
  for(const face of [1,-1] as const)for(const lethal of [false,true]){
    const m=airborne('lock',92,25),p=m.player,d=m.enemy
    d.x=face===1?891:69;p.x=d.x-92*face
    p.face=face;d.face=face===1?-1:1
    if(lethal)d.hp=1
    m.step(tap('grab'))
    assert.equal(run(m,9).at(-1)?.kind,'catch')
    run(m,10)
    assert.ok(d.height===p.height&&p.height>80)
    m.clearInput()
    const apex=d.height
    run(m,12)
    assert.ok(d.height===p.height&&p.height<apex&&p.height>0)
    const events=run(m,2)
    assert.equal(events.filter(e=>e.kind==='hit').length,1)
    assert.equal(d.height+p.height,0)
    assert.equal(d.mode,lethal?'ko':'down')
    assert.equal(m.winner,lethal?0:null)
    assert.equal(m.boundary.travel,0)
    assert.ok(!run(m,62).some(e=>e.kind==='hit'||e.kind==='catch'))
    if(!lethal)assert.ok(d.free&&p.free)
  }
})
test('first launch allows a scaled ending, active aerial attacks can interrupt the reach',()=>{
  const m=new Match({hero:'lock',rival:0,gear:'none',practice:true,drill:'idle'})
  m.step(tap('down','heavy'))
  run(m,12)
  m.step(tap('up'))
  run(m,7)
  m.step(tap('grab'))
  const events=run(m,60)
  assert.equal(events.find(e=>e.move==='airGrab'&&e.kind==='hit')?.damage,12)
  const counter=airborne()
  counter.step(tap('grab'))
  counter.enemy.move='airKick'
  counter.enemy.enter('attack',24)
  const strikes=run(counter,25)
  assert.ok(strikes.some(e=>e.kind==='hit'&&e.target===0)&&!strikes.some(e=>e.kind==='catch'))
})
test('only grappler enemies intercept, 15-tick break, late input loses, round decision releases the pair',()=>{
  for(const rival of [6,10,rivals.findIndex(r=>r.hero==='lock'),rivals.findIndex(r=>r.hero==='staff')]){
    for(const when of [THROW_ESCAPE_TICKS-1,THROW_ESCAPE_TICKS,0]){
      const m=new Match({rival,gear:'none'}),p=m.player
      m.enemy.x=p.x+82
      p.enter('jump');p.height=28;p.vy=8
      const grappler=rival===6||m.enemy.hero==='lock'
      for(let i=0;i<24&&p.mode!=='caught';i++)m.step(none)
      assert.equal(p.mode==='caught',grappler,rivals[rival].name)
      if(!grappler)continue
      assert.equal(p.move,'airGrab')
      if(!when){
        m.tick=ROUND_TICKS
        assert.ok(m.judgeRound())
        run(m,44)
        assert.equal(p.height+m.enemy.height,0)
        assert.equal(p.hp,p.maxHp)
        continue
      }
      run(m,when)
      const result=m.step(tap('grab'))
      assert.equal(result.some(e=>e.kind==='tech'),when<THROW_ESCAPE_TICKS)
      run(m,20)
      assert.equal(p.hp===p.maxHp,when<THROW_ESCAPE_TICKS)
    }
  }
})

test('grappler interception works from the actual round spawn, without forcing an AI move or height',()=>{
  for(const [rival,delay] of [[6,64],[14,58],[10,64]]){
    const m=new Match({rival,gear:'none'})
    run(m,delay)
    m.step(tap('right','up'))
    const events=run(m,23)
    assert.equal(events.some(e=>e.kind==='catch'&&e.move==='airGrab'),rival!==10)
    if(rival!==10){
      assert.ok(m.step(tap('grab')).some(e=>e.kind==='tech'&&e.move==='airGrab'))
      assert.equal(m.player.hp,m.player.maxHp)
    }
  }
})
