import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Match,ROUND_TICKS} from '../src/combat'
import {ComboCoach,controlsFor,shotLessons} from '../src/handbook'
import {heroIds,heroes,arts} from '../src/roster'
import {sealCooldown} from '../src/seals'
import {decode,fresh,selectHero,recordHeroWin,settle,HERO_WIN_BONUS,heroWins} from '../src/progress'
import {campaignRun} from './campaign-play'
import type {Action,HitEvent,Input,MatchOptions} from '../src/types'

const tap=(...keys:Action[]):Input=>({held:new Set(keys),pressed:new Set(keys)})
const idle=tap()
const shoot=tap('right','tech'),low=tap('left','tech')
function duel(gap=300,extra:Partial<MatchOptions>={}){
  const m=new Match({rival:0,hero:'seal',gear:'none',arts:[null,null],practice:true,
    training:{stationary:true,infiniteHealth:false},...extra})
  m.player.x=150
  m.enemy.x=m.player.x+gap
  return m
}
function run(m:Match,n:number,input=idle){
  const log:HitEvent[]=[]
  for(let i=0;i<n;i++)log.push(...m.step(input))
  return log
}

test('a nine-fighter v3 gains exactly the last slot without reordering records or granting rewards',()=>{
  assert.deepEqual(heroIds,['ink','swift','titan','reed','kite','crane','lock','staff','blade','seal'])
  const p=fresh()
  assert.equal(heroes.seal.cost,0)
  settle(p,0,true,false)
  p.hero='blade';p.heroWins[0]=511;p.completed=['jab'];p.ownedArts.push('palm');p.arts=['palm','rise']
  p.gauntlet.marathon.blade=5
  p.rematches[4][8]=3
  const old=structuredClone(p)
  old.ownedHeroes.pop()
  for(const row of old.rematches)row.pop()
  for(const g of Object.values(old.gauntlet))Reflect.deleteProperty(g,'seal')
  const upgraded=decode(JSON.stringify(old))
  assert.deepEqual(upgraded,p)
  selectHero(upgraded,'seal')
  assert.equal(upgraded.coins,p.coins)
  assert.equal(recordHeroWin(upgraded,0,'seal',true,true),0)
  assert.equal(recordHeroWin(upgraded,0,'seal',true,false),HERO_WIN_BONUS)
  assert.equal(upgraded.heroWins[0],1023)
  assert.equal(recordHeroWin(decode(JSON.stringify(upgraded)),0,'seal',true,false),0)
  for(const row of p.rematches)row.pop()
  assert.throws(()=>decode(JSON.stringify(p)),/rematch/)
  old.rematches[0].pop()
  assert.throws(()=>decode(JSON.stringify(old)),/rematch/)
})

test('Danbi can finish all 180 free fights through save reloads with the starting kit',()=>{
  const {summary,profile,fights}=campaignRun(71,'seal')
  assert.equal(summary.wins,180)
  assert.ok(fights.every(f=>f.hero==='seal'))
  assert.equal(profile.cleared,68)
  assert.equal(heroWins(profile),68)
  assert.ok(profile.heroWins.every(mask=>mask===512))
  assert.deepEqual(profile.ownedArts,['rush','rise'])
  assert.deepEqual(profile.receipts,[])
})

test('palm, both equipped slots and the two unpurchased directions remain independent',()=>{
  for(const [input,move] of [[shoot,'sealShot'],[low,'sealLow'],[tap('tech'),'palm'],[tap('down','tech'),'rise']] as const){
    const m=duel(200,{arts:['palm','rise']})
    m.step(input)
    assert.equal(m.player.move,move)
    assert.deepEqual(m.player.cooldowns,[move==='palm'?arts.palm.cooldown:0,move==='rise'?arts.rise.cooldown:0])
    assert.equal(m.player.sealWait,move==='palm'||move==='rise'?0:84)
  }
})

test('flight has a fixed launch point, real travel time, one terminal event per seal and finite range on both sides',()=>{
  for(const mirror of [false,true])for(const [input,startup,range,speed,damage] of [
    [shoot,13,414,17,10],[low,21,338,12,11],[tap('special'),19,570,20,27]
  ] as const)for(const gap of [150,range,range+1]){
    const m=duel(gap),p=m.player,e=m.enemy
    p.x=100;e.x=100+gap
    if(mirror){p.x=860;e.x=860-gap;p.face=-1;e.face=1}
    m.step(mirror&&input.pressed.has('tech')?(input===shoot?low:shoot):input)
    assert.deepEqual(run(m,m.superStop+startup-1),[])
    const launch=m.step(idle)
    assert.equal(launch[0].seal,'launch')
    assert.equal(launch[0].x,p.x+p.face*56)
    assert.equal(e.hp,e.maxHp)
    const x=p.seal!.x
    m.step(idle)
    assert.equal(p.seal!.x,x+p.face*speed)
    const all=run(m,210)
    const results=all.filter(e=>e.seal==='contact'||e.seal==='fade')
    const shots=damage===27&&gap<=range?4:1
    assert.equal(results.length,shots)
    assert.equal(all.filter(e=>e.kind==='cast').length,shots-1)
    assert.equal(results[0].kind,gap>range?'whiff':'hit')
    assert.equal(results.reduce((sum,e)=>sum+e.damage,0),gap>range?0:damage)
    assert.equal(results[0].superHero,damage===27&&gap<=range?'seal':undefined)
    assert.equal(p.seal,undefined)
  }
})

test('the shot drills require actual contact, guard or expiry with empty slots in either facing',()=>{
  for(const recipe of shotLessons)for(const mirror of [false,true]){
    const c=new ComboCoach('seal',recipe,mirror),m=c.createMatch()
    const first=m.step(tap(...controlsFor(c.step[0],m.player.face)))
    c.update(m,first)
    for(let i=0;i<70&&!c.ended;i++){
      const events=m.step(idle)
      if(events.some(e=>e.seal==='launch'))assert.equal(c.done,false)
      c.update(m,events)
    }
    assert.ok(c.done)
    assert.deepEqual(m.options.arts,[null,null])
    assert.equal(m.enemy.hp,m.enemy.maxHp)
    const wrong=new ComboCoach('seal',recipe),other=wrong.createMatch()
    other.step(tap('heavy'))
    wrong.update(other,run(other,60))
    assert.ok(wrong.failure&&!wrong.done)
  }
})

test('repeated directional taps cannot spend an equipped art, cancel recovery or bypass shared lockout',()=>{
  const m=duel(600,{arts:['palm','rise']})
  m.step(shoot)
  const log=run(m,sealCooldown-1,low)
  assert.equal(log.filter(e=>e.kind==='cast').length,1)
  assert.equal(m.player.sealWait,1)
  assert.deepEqual(m.player.cooldowns,[0,0])
  m.step(low)
  assert.equal(m.player.move,'sealLow')
  assert.equal(m.player.sealWait,sealCooldown)
  assert.equal(run(m,150,{held:low.held,pressed:idle.pressed}).filter(e=>e.kind==='cast').length,1)
})

test('live projectiles and cooldowns stop together during hitstop and a real opposing super',()=>{
  const m=new Match({rival:0,practice:true,gear:'none',hero:'seal',drill:'seal'})
  run(m,51)
  assert.ok(m.enemy.seal)
  m.step(tap('special'))
  const snapshot=()=>JSON.stringify([m.tick,m.enemy.seal,m.enemy.sealWait,m.player.frame])
  const frozen=snapshot()
  assert.equal(m.superStop,15)
  m.clearInput()
  assert.deepEqual(run(m,15,shoot),[])
  assert.equal(snapshot(),frozen)
  m.freeze=4
  assert.deepEqual(run(m,4),[])
  assert.equal(snapshot(),frozen)
  const hits=run(m,55).filter(e=>e.kind==='hit')
  assert.equal(hits.length,1)
  assert.equal(hits[0].target,0)
  assert.equal(m.player.meter,9) // ordinary meter from taking one hit
  assert.equal(m.player.seal,undefined)
})

test('matching projectiles clash once, low and mid pass one another until a caster is interrupted',()=>{
  for(const input of [shoot,low]){
    const m=new Match({rival:0,practice:true,gear:'none',hero:'seal',drill:'seal'})
    run(m,35)
    m.step(input)
    const log=run(m,75)
    assert.equal(log.filter(e=>e.seal==='clash').length,input===shoot?2:0)
    assert.deepEqual(log.filter(e=>e.kind==='hit').map(e=>e.target),input===shoot?[]:[0])
    assert.ok(!m.enemy.seal&&!m.player.seal)
  }
})

test('an active opposing palm can erase a crossing mid seal without striking the caster',()=>{
  const m=duel(330)
  m.enemy.move='palm'
  m.enemy.enter('attack',52)
  m.step(shoot)
  const log=run(m,72)
  assert.equal(log.filter(e=>e.seal==='clash').length,1)
  assert.ok(!log.some(e=>e.kind==='hit'))
})

test('a standing guard stops the mid and burst, only crouch guard stops the low seal',()=>{
  for(const drill of ['guard','lowGuard'] as const)for(const input of [shoot,low,tap('special')]){
    const m=duel(260,{drill,training:{stationary:false,infiniteHealth:false}})
    const blocked=drill==='lowGuard'||input!==low
    m.step(input)
    const events=run(m,100)
    const contacts=events.filter(e=>e.seal==='contact')
    assert.equal(contacts.length,1)
    assert.equal(contacts[0].kind,blocked?'guard':'hit')
    assert.equal(m.enemy.hp,m.enemy.maxHp-(blocked?0:11))
    assert.ok(events.every(e=>!e.superHero))
  }
})

test('a heavy that catches the caster in flight removes the shot even on a lethal counter',()=>{
  for(const hp of [90,1]){
    const m=duel(148,{practice:false})
    m.player.hp=hp
    m.enemy.move='heavy'
    m.enemy.enter('attack',49)
    m.enemy.frame=4
    m.step(shoot)
    run(m,13)
    assert.ok(m.player.seal)
    const log=run(m,22)
    assert.ok(log.some(e=>e.move==='heavy'&&e.kind==='hit'&&e.counter))
    assert.equal(m.winner,hp===1?1:null)
    assert.equal(m.player.seal,undefined)
    assert.equal(m.enemy.hp,m.enemy.maxHp)
    assert.ok(!log.some(e=>e.move==='sealShot'))
  }
})

test('jump, dash and parry beat a timed shot, a close jab interrupts startup',()=>{
  for(const action of ['jump','dash','parry','jab']){
    const m=new Match({rival:0,practice:true,gear:'none',hero:'seal',drill:'seal'})
    run(m,35)
    if(action==='jab')m.player.x=m.enemy.x-90
    const log=m.step(action==='jump'?tap('up'):action==='jab'?tap('light'):idle)
    if(action==='dash'){
      run(m,8)
      log.push(...m.step({...tap('right'),doubleTap:'right'}),...run(m,11),...m.step(tap('light')))
    }
    if(action==='parry'){run(m,19);log.push(...m.step(tap('guard')))}
    log.push(...run(m,50))
    assert.equal(m.player.hp,90,action)
    if(action==='dash')assert.ok(log.some(e=>e.kind==='dodge')&&log.some(e=>e.kind==='hit'&&e.move==='dashDrive'&&e.counter))
    if(action==='jab')assert.ok(log.some(e=>e.kind==='hit'&&e.counter)&&log.some(e=>e.seal==='launch'&&e.move==='jab')&&!log.some(e=>e.seal==='launch'&&e.target===1))
    if(action==='parry')assert.ok(log.some(e=>e.kind==='parry'))
    if(action==='jump')assert.ok(log.some(e=>e.kind==='whiff'))
  }
})

test('no leftover shot after KO, time decision, forced wall transition or a fresh retry',()=>{
  for(const state of ['ko','decision','wall','retry']){
    const m=duel(310,{practice:state!=='decision'})
    if(state==='ko')m.enemy.hp=1
    m.step(shoot)
    run(m,14)
    assert.ok(m.player.seal)
    if(state==='decision'){
      m.tick=ROUND_TICKS
      assert.ok(m.judgeRound())
    }else if(state==='wall'){
      m.enemy.x=885
      m.enemy.enter('hurt',20)
      m.boundary.hit(m.enemy,'special',1)
    }
    const next=state==='retry'?duel():m
    const log=run(next,90)
    if(state==='ko')assert.equal(log.filter(e=>e.kind==='ko').length,1)
    if(state==='wall')assert.equal(next.boundary.travel,1)
    assert.equal(log.filter(e=>e.kind==='hit'&&e.move==='sealShot').length,state==='ko'?1:0)
    assert.equal(next.player.seal,undefined)
  }
})

test('scripted rivals can read visible shots and punish repeated fire with no player defence',()=>{
  for(const rival of [1,3,11,67]){
    const m=new Match({rival,hero:'seal',gear:'none',arts:[null,null],seed:71})
    const log:HitEvent[]=[]
    for(let i=0;i<3000&&m.winner===null;i++){
      const p=m.player
      log.push(...m.step(p.free&&!p.sealWait?tap(p.face===1?'right':'left','tech'):idle))
    }
    assert.ok(log.some(e=>e.kind==='guard'&&e.move==='sealShot'))
    assert.equal(m.winner,1)
  }
})
