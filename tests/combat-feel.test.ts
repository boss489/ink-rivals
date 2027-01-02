import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Match,MOVES,ROUND_TICKS,SUPER_STOP_TICKS,isStartingSuper} from '../src/combat'
import {heroIds,type Hero} from '../src/roster'
import {TouchState} from '../src/input'
import {ComboCoach,handbook,superLessons} from '../src/handbook'
import {supers} from '../src/supers'
import type {Input,Action,HitEvent} from '../src/types'

const tap=(...keys:Action[]):Input=>({held:new Set(keys),pressed:new Set(keys)})
const idle=tap()
const hold=(...keys:Action[]):Input=>({held:new Set(keys),pressed:new Set()})
function run(m:Match,n:number,input=idle){
  const events:HitEvent[]=[]
  for(let i=0;i<n;i++)events.push(...m.step(input))
  return events
}
function practice(hero:Hero='lock',face:1|-1=1){
  const m=new Match({rival:0,gear:'none',hero,practice:true,training:{stationary:true,infiniteHealth:false}})
  m.player.face=face
  m.enemy.face=face===1?-1:1
  m.enemy.x=m.player.x+80*face
  return m
}
function hit(m:Match,...keys:Action[]){
  m.step(tap(...keys))
  for(let i=0;i<60;i++){
    const e=m.step(idle).find(e=>e.target&&e.kind==='hit')
    if(e)return e
  }
  assert.fail('no contact for '+keys+' from '+m.player.move)
}
const snapshot=(m:Match)=>JSON.stringify([m.tick,m.player,m.enemy,m.boundary,m.notice,m.freeze,m.winner])
for(const hero of heroIds)test(hero+' • accepted cast holds 15 whole frames before hit, defense or miss',()=>{
  for(const recipe of superLessons[hero]){
    const coach=new ComboCoach(hero,recipe),m=coach.createMatch()
    const p=m.player
    m.step(tap('special'))
    run(m,120,hold('special'))
    assert.equal(p.meter,100)
    assert.equal(m.superStop,0)
    m.step(idle)
    p.cooldowns=[50,91]
    const start=m.step(tap('special'))
    assert.deepEqual(start.map(e=>[e.kind,e.superHero]),[['special',undefined]])
    assert.ok(isStartingSuper(p))
    assert.equal(p.meter,0)
    const before=snapshot(m)
    for(let left=15;left>0;left--){
      assert.equal(m.superStop,left)
      assert.deepEqual(m.step(left%2?tap('special','light','up'):idle),[])
      if(left===8)m.clearInput()
      assert.equal(snapshot(m),before)
    }
    assert.equal(m.superStop,0)
    const first=supers[hero][0].startup
    assert.ok(run(m,first-1).every(e=>e.kind==='swing'))
    assert.equal(p.frame,first-1)
    const events=run(m,220,hold('special'))
    assert.equal(events.filter(e=>e.superHero).length,recipe.superGoal==='hit'?supers[hero].length:0)
    assert.equal(events.filter(e=>e.kind==='guard').length,Number(recipe.superGoal==='guard'))
    assert.equal(events.filter(e=>e.kind==='whiff').length,Number(recipe.superGoal==='whiff'))
    assert.ok(!events.some(e=>['charge','special','jump'].includes(e.kind)))
    assert.ok(p.free)
  }
})
test('a moving beam, boundary, cooldowns and round clock wait together, including after input reset',()=>{
  const m=practice('ink')
  m.enemy.enter('attack',60);m.enemy.move='palm';m.enemy.frame=17
  m.enemy.cooldowns=[29,61]
  m.step(tap('special'))
  const before=snapshot(m)
  run(m,6);m.clearInput();run(m,9)
  assert.equal(snapshot(m),before)
  assert.equal(m.enemy.frame,18)
  const events=run(m,2)
  assert.equal(events[0].move,'palm')
  assert.ok(events[0].counter)
  assert.equal(m.player.mode,'hurt')
  assert.ok(!run(m,60).some(e=>e.superHero))
  for(const remaining of [1,2]){
    const duel=new Match({rival:0,gear:'none'})
    duel.tick=ROUND_TICKS-remaining
    duel.player.meter=100
    duel.step(tap('special'))
    if(remaining===2){
      for(let i=0;i<15;i++){
        assert.equal(duel.judgeRound(),false)
        duel.step(idle)
        assert.equal(duel.tick,ROUND_TICKS-1)
      }
      duel.step(idle)
    }
    assert.ok(duel.judgeRound())
    assert.equal(duel.superStop,0)
    assert.equal(duel.roundEndTick,ROUND_TICKS)
    assert.ok(!run(duel,50).some(e=>e.superHero))
  }
})
test('a rejected input or interruption on the activation tick cannot force a stop',()=>{
  const m=practice('ink')
  m.player.meter=99
  m.step(tap('special'));assert.equal(m.superStop,0)
  m.player.meter=100
  m.enemy.enter('attack',35);m.enemy.move='jab';m.enemy.frame=6
  const events=m.step(tap('special'))
  assert.equal(m.player.mode,'hurt')
  assert.equal(m.superStop,0)
  assert.ok(events.every(e=>!e.superHero))
  assert.equal(m.freeze,4)
})
function duel(){
  const m=new Match({rival:0,gear:'none'})
  m.enemy.x=m.player.x+95;m.enemy.meter=m.player.meter=100
  return m
}
test('simultaneous supers share one stop and the normal strike tie-break',()=>{
  const probe=duel()
  for(let i=0;i<60&&!probe.superStop;i++)probe.step(idle)
  assert.ok(probe.superStop)
  const m=duel()
  run(m,probe.tick-1)
  assert.equal(m.step(tap('special')).filter(e=>e.kind==='special').length,2)
  assert.equal(m.player.meter+m.enemy.meter,0)
  const tick=m.tick
  run(m,15)
  assert.equal(m.tick,tick)
  const hits=run(m,15).filter(e=>e.superHero)
  assert.deepEqual(hits.map(e=>e.target),[(tick+15)%2?0:1])
})
test('a defender can buffer one dodge or guard, clear it on pause and release a charge',()=>{
  for(const key of ['dodge','guard','clear','release']){
    const m=duel()
    if(key==='release'){m.player.meter=0;m.step(tap('special'))}
    for(let i=0;i<50&&!m.superStop;i++)m.step(key==='release'?hold('special'):idle)
    assert.equal(m.superStop,SUPER_STOP_TICKS)
    const before=snapshot(m)
    m.step(key==='dodge'?tap('left'):key==='release'?idle:tap('guard'))
    m.step(idle)
    m.step(key==='dodge'?tap('left'):idle)
    if(key==='clear')m.clearInput()
    run(m,12)
    assert.equal(snapshot(m),before)
    m.step(idle)
    assert.equal(m.player.mode,key==='guard'?'guard':key==='dodge'?'dodge':'idle')
  }
})
test('the airborne nova stops altitude and velocity once and keeps the floor impact',()=>{
  const m=practice('ink')
  hit(m,'down','heavy')
  hit(m,'up','tech')
  m.step(tap('special'))
  for(let i=0;i<28&&!m.superStop;i++)m.step(idle)
  assert.equal(m.player.move,'nova')
  assert.ok(m.player.high&&m.enemy.height>0)
  const before=snapshot(m)
  run(m,15)
  assert.equal(snapshot(m),before)
  assert.deepEqual(run(m,130).filter(e=>e.kind==='hit'||e.kind==='crash').map(e=>e.kind),['hit','crash'])
})

for(const face of [1,-1] as const)test('Lock • actual normal confirms preserve the count up to the slam, facing '+face,()=>{
  for(const route of [['light','light'],['light','light','light'],['light','heavy']] as Action[][]){
    const m=practice('lock',face)
    for(const key of route)hit(m,key)
    assert.equal(m.grabLink,'clinch')
    const hp=m.enemy.hp
    m.step(tap('grab'))
    const capture=run(m,m.freeze+2+MOVES.clinch.startup)
    assert.equal(capture.at(-1)?.kind,'catch')
    assert.equal(m.enemy.hp,hp)
    assert.equal(m.player.combo,route.length)
    m.clearInput()
    const slam=run(m,24).filter(e=>e.kind==='hit')
    assert.deepEqual(slam.map(e=>[e.move,e.damage,e.dir]),[['clinch',13,face]])
    assert.equal(m.player.combo,route.length+1)
    assert.equal(m.enemy.mode,'down')
    assert.ok(!run(m,70,hold('grab')).some(e=>e.kind==='hit'||e.kind==='catch'))
    assert.equal(m.player.combo,0)
  }
  assert.equal(hit(practice('lock',face),'grab').damage,25)
})
test('no speculative, late, guarded, armored, protected or out-of-range ground conversion',()=>{
  for(const invalid of ['early','late','guard','armor','whiff','wake','down','away','lock','air','spent','interrupt','escaped']){
    const m=practice(),p=m.player,d=m.enemy
    hit(m,'light')
    m.step(tap('light'))
    run(m,9)
    if(invalid==='early')m.step(tap('grab'))
    if(invalid==='guard')d.enter('block',50)
    if(invalid==='armor'){d.enter('attack',80);d.move='smash';d.frame=13}
    if(invalid==='whiff')d.x=800
    run(m,5)
    if(invalid==='late')run(m,16)
    if(invalid==='wake')d.invuln=30
    if(invalid==='down')d.enter('down',30)
    if(invalid==='lock')p.grabLock=20
    if(invalid==='air')d.vy=6
    if(invalid==='away')d.x=700
    if(invalid==='spent')p.combo=5
    if(invalid!=='early')m.step(tap('grab'))
    run(m,6)
    if(invalid==='interrupt'){assert.equal(p.move,'clinch');p.enter('hurt',15)}
    if(invalid==='escaped'){assert.equal(p.move,'clinch');d.enter('guard')}
    assert.ok(!run(m,55).some(e=>e.kind==='catch'||e.move==='clinch'&&e.kind==='hit'),invalid)
    assert.notEqual(p.mode,'throw')
  }
})
test('only Lock can convert a launched opponent directly, with real jump, height, range and landing',()=>{
  for(const hero of heroIds){
    const m=practice(hero)
    hit(m,'down','heavy')
    assert.equal(m.grabLink,hero==='lock'?'airGrab':undefined)
    m.step(tap('grab'))
    const events=run(m,80)
    assert.equal(events.filter(e=>e.kind==='jump').length,Number(hero==='lock'))
    assert.equal(events.filter(e=>e.kind==='hit'&&e.move==='airGrab'&&e.damage===12).length,Number(hero==='lock'))
    assert.equal(m.player.height+m.enemy.height,0)
  }
  const c=new ComboCoach('lock',handbook.lock[1]),m=c.createMatch()
  for(let i=0;i<100&&!c.ended;i++){
    const events=m.step(i===0?tap('down','heavy'):i===13?tap('grab'):idle)
    c.update(m,events)
  }
  assert.ok(c.done)
  assert.equal(m.player.combo,2)
})
test('air and ground links recheck actual spacing, guard lock and invulnerability on contact',()=>{
  for(const air of [true,false])for(const condition of ['lock','invuln','range']){
    const m=practice()
    if(air)hit(m,'down','heavy')
    else {hit(m,'light');hit(m,'light')}
    m.step(tap('grab'));run(m,6)
    assert.equal(m.player.move,air?'airGrab':'clinch')
    if(condition==='range')m.enemy.x=810
    else if(condition==='invuln')m.enemy.invuln=40
    else m.enemy.grabLock=40
    assert.ok(!run(m,55).some(e=>e.kind==='catch'))
  }
})

for(const hero of heroIds)test(hero+' • both dash strikes from either side, second tap through last frame',()=>{
  for(const face of [1,-1] as const)for(const side of ['left','right'] as const)
    for(const key of ['light','heavy'] as const)for(const delay of [0,1,6,20]){
      const m=practice(hero,face)
      const forward=(face===1)===(side==='right')
      const move=forward?'dashDrive':'dashCheck'
      m.step(tap(side));m.step(idle)
      if(delay){
        m.step(tap(side));run(m,delay-1)
        assert.equal(m.dashMove,move)
        m.step(tap(key))
      }else m.step(tap(side,key))
      assert.equal(m.player.move,move)
      assert.equal(m.player.mode,'attack')
      assert.ok(m.player.dodgeCooldown)
      const x=m.player.x
      const events=run(m,60,hold(key))
      assert.equal(Math.sign((m.player.x-x)*face),forward?1:-1)
      const hits=events.filter(e=>e.kind==='hit')
      assert.equal(hits.length+events.filter(e=>e.kind==='whiff').length,1)
      if(delay<=1){
        assert.equal(hits.length,1)
        assert.equal(hits[0].move,move)
        assert.equal(hits[0].weapon,hero==='staff'||hero==='blade'?hero:undefined)
      }
      assert.ok(m.player.free)
    }
})
test('two complete taps within one tick work on both touch modes and reset cleanly',()=>{
  for(const mode of ['stick','button'] as const){
    const s=new TouchState(),m=practice('ink')
    s.set(1,'left',mode);s.set(1);s.set(1,'left',mode);s.set(2,'light')
    s.set(1);s.set(2)
    m.step(s.read())
    assert.equal(m.player.move,'dashCheck')
    s.reset()
    assert.equal(s.read().doubleTap,undefined)
    assert.equal(s.held.size,0)
    const back=practice('ink')
    back.step(tap('left','light'))
    assert.equal(back.player.move,'retreatHook')
  }
})
test('dash strikes give up evasion, cannot chain, can be blocked, parried and punished',()=>{
  for(const side of ['right','left'] as const)for(const defense of ['guard','low','parry','stuff','miss','repeat']){
    const m=practice('ink'),d=m.enemy,p=m.player
    m.step(tap(side));m.step(idle);m.step(tap(side));m.step(tap('heavy'))
    const timing=MOVES[side==='right'?'dashDrive':'dashCheck']
    if(defense==='miss')d.x=810
    if(defense==='stuff'){d.enter('attack',30);d.move='jab';d.frame=5}
    if(['guard','parry','low'].includes(defense)){d.enter('block',60);d.low=defense==='low';d.parry=defense==='parry'?16:0}
    const events=run(m,timing.startup+timing.active)
    if(defense==='stuff')assert.ok(events.some(e=>e.kind==='hit'&&!e.target&&e.counter))
    else if(defense==='repeat'){
      assert.equal(events.filter(e=>e.kind==='hit').length,1)
      m.step(tap('light'))
      assert.deepEqual(run(m,24),[])
    }else{
      assert.equal(events.at(-1)?.kind,defense==='miss'?'whiff':defense==='parry'?'parry':'guard')
      assert.equal(d.hp,d.maxHp)
      assert.ok(!p.free)
      if(defense==='miss'){
        d.x=p.x+80;d.enter('attack',28);d.move='jab'
        assert.ok(run(m,8).some(e=>!e.target&&e.counter))
      }
    }
  }
})

test('only a confirmed Lock cancel can bypass ordinary throw protection',()=>{
  for(const hero of heroIds){
    const m=practice(hero)
    hit(m,'light')
    assert.equal(m.grabLink,undefined)
    hit(m,'light')
    assert.equal(m.grabLink,hero==='lock'?'clinch':undefined)
    m.step(tap('grab'))
    const log=run(m,52)
    assert.equal(log.some(e=>e.kind==='catch'),hero==='lock')
    assert.ok(!log.some(e=>e.move==='grab'&&e.kind==='hit'))
  }
  const m=practice()
  m.enemy.enter('hurt',30)
  m.step(tap('grab'))
  assert.ok(!run(m,45).some(e=>e.kind==='catch'))
})

test('last valid cancel, early input reset and a lethal slam never add an extra grab',()=>{
  for(const reason of ['late','pause','ko']){
    const m=practice()
    for(let i=0;i<3;i++)hit(m,'light')
    if(reason==='late')run(m,m.freeze+9)
    if(reason==='ko')m.enemy.hp=1
    m.step(tap('grab'))
    if(reason==='pause')m.clearInput()
    const log=run(m,102,hold('grab'))
    assert.equal(log.filter(e=>e.kind==='catch').length,Number(reason!=='pause'))
    assert.equal(log.filter(e=>e.kind==='hit').length,Number(reason!=='pause'))
    assert.equal(log.filter(e=>e.kind==='ko').length,Number(reason==='ko'))
    assert.equal(m.winner,reason==='ko'?0:null)
  }
})

test('dash cooldown, a changing thumb direction, air and the charge button retain their own rules',()=>{
  const m=practice('ink')
  m.step(tap('right'));m.step(idle);m.step(tap('right'))
  m.step(tap('left','heavy'))
  assert.equal(m.player.move,'dashDrive')
  run(m,38)
  assert.ok(m.player.free&&m.player.dodgeCooldown)
  m.step(tap('left'));m.step(idle);m.step(tap('left','light'))
  assert.equal(m.player.move,'retreatHook')
  const air=practice('ink')
  air.step(tap('left'));air.step(idle);air.step(tap('left','up','light'))
  assert.equal(air.player.move,'airKick')
  const charging=practice('ink')
  charging.player.meter=0
  charging.step(tap('right'));charging.step(idle);charging.step(tap('right'))
  charging.step(tap('special'));run(charging,42,hold('special'))
  assert.equal(charging.player.meter,0)
  assert.ok(charging.player.free)
})
