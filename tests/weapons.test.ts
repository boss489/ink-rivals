import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Match,MOVES,moveData,weaponStrike} from '../src/combat'
import {drawFighter,strikePoint} from '../src/fighter'
import {isThrow} from '../src/direction'
import {artIds,arts} from '../src/roster'
import {rivals} from '../src/story'
import {effectFor} from '../src/sound'
import type {Action,Input,HitEvent,Move} from '../src/types'
import type {Weapon} from '../src/weapons'

const heroes=['staff','blade'] as const
const input=(...keys:Action[]):Input=>({held:new Set(keys),pressed:new Set(keys)})
const none=input()
const match=(hero:Weapon)=>new Match({hero,gear:'none',rival:0,practice:true,training:{stationary:true,infiniteHealth:true}})
function run(m:Match,n:number){
  const log:HitEvent[]=[]
  for(let i=0;i<n;i++){
    for(const event of m.step(none)){
      log.push(event)
      if(!event.weapon||!['guard','hit','break','parry'].includes(event.kind))continue
      const [a,d]=event.target?[m.player,m.enemy]:[m.enemy,m.player]
      if(a.hero!==event.weapon)continue
      const tip=strikePoint(a,d,m.options.rival,m.tick/60)
      assert.ok(tip&&Math.abs(tip.x-event.x)<.01&&Math.abs(tip.y-event.y)<.01,
        JSON.stringify({event,tip,frame:a.frame}))
    }
  }
  return log
}

test('every armed strike has moving geometry, mirrored contact at max range and a finite rendered pose',()=>{
  const ctx=new Proxy({}, {get:()=> (...args:unknown[])=>{
    assert.ok(!args.some(v=>typeof v==='number'&&!Number.isFinite(v)))
  }}) as CanvasRenderingContext2D
  for(const hero of heroes)for(const face of [-1,1] as const){
    const {player:a,enemy:d}=match(hero)
    a.face=face;d.face=face===1?-1:1
    for(const move of Object.keys(MOVES) as Move[]){
      a.move=move
      a.enter('attack')
      a.armed=true
      if(isThrow(move)||move==='sealShot'||move==='sealLow'){
        assert.equal(weaponStrike(a),undefined)
        continue
      }
      const {startup,active}=moveData(a)
      d.x=a.x+face*a.reach
      a.frame=startup-4
      const before=strikePoint(a,d,0,0)!
      a.frame=startup
      const path=weaponStrike(a)!,tip=strikePoint(a,d,0,0)!
      assert.equal(path.reach,a.reach)
      assert.ok(Math.abs(tip.x-d.x+face*12)<.001&&Math.abs(tip.y+path.height)<.001,hero+' '+move)
      assert.ok(Math.hypot(tip.x-before.x,tip.y-before.y)>5,hero+' '+move)
      a.frame+=active-1
      assert.ok(weaponStrike(a)!.reach<path.reach)
      for(const t of [startup-4,startup,startup+active-1,startup+active+6]){
        a.frame=t
        drawFighter(ctx,a,0,'jade',0,'none',a.reach)
      }
    }
  }
})

test('directional reach trades, retreat and low/high defence use weapon bands and real swing timing',()=>{
  for(const hero of heroes){
    for(const [side,key,move] of [
      ['right','light','advancePalm'],['right','heavy','advanceKick'],
      ['left','light','retreatHook'],['left','heavy','retreatKick'],
      ['down','light','sweep'],['down','heavy','uppercut']
    ] as const){
      for(const extra of [0,.5]){
        const m=match(hero)
        m.step(input(side,key))
        const p=m.player
        const {startup,step,recovery,active}=moveData(p)
        assert.equal(p.move,move)
        assert.ok(p.duration>=startup+active+recovery)
        if(hero==='staff')assert.ok(p.reach>MOVES[move].reach&&p.duration>startup+active+recovery)
        if(hero==='blade'&&side==='left')assert.ok(p.reach<MOVES[move].reach)
        m.enemy.x=p.x+p.reach+step+extra
        const startupEvents=run(m,startup-3)
        assert.deepEqual(startupEvents.map(e=>e.kind),['swing'])
        assert.equal(startupEvents[0].weapon,hero)
        assert.equal(run(m,2).length,0)
        const log=run(m,active+2)
        assert.equal(log.some(e=>e.kind==='hit'),!extra,move)
        assert.equal(log.some(e=>e.kind==='whiff'),!!extra)
      }
    }
    const crouch=new Match({hero,rival:0,gear:'none',practice:true,drill:'lowGuard'})
    crouch.step(input('light'))
    assert.ok(run(crouch,20).some(e=>e.kind==='whiff'))
    const low=match(hero)
    low.enemy.enter('block',60);low.enemy.low=true
    low.step(input('down','light'))
    assert.ok(run(low,23).some(e=>e.kind==='guard'&&e.weapon===hero))
    const overhead=match(hero)
    overhead.enemy.enter('block',60);overhead.enemy.low=true
    overhead.step(input('heavy'))
    assert.ok(run(overhead,30).some(e=>e.kind==='hit'&&e.weapon===hero))
  }
})

test('each phase of both equipped slots, aerial routes and the high super strikes with the wielded weapon',()=>{
  for(const hero of heroes){
    for(const id of artIds)for(const slot of [0,1] as const){
      const m=new Match({hero,gear:'none',rival:0,practice:true,drill:id==='counter'?'strike':'idle',
        arts:slot?[null,id]:[id,null]})
      if(id==='counter')run(m,46)
      m.step(slot?input('down','tech'):input('tech'))
      assert.equal(m.player.cooldowns[slot],arts[id].cooldown)
      const events=run(m,72)
      const hits=events.filter(e=>e.kind==='hit'&&e.target===1)
      assert.equal(hits.length,id==='flurry'?3:id==='wheel'?2:1,id)
      assert.equal(events.filter(e=>e.kind==='swing'&&e.weapon===hero).length,hits.length)
      hits.forEach((e,i)=>{assert.equal(e.weapon,hero);assert.equal(e.phase,i)})
    }
    for(const [art,move,count] of [['wheel','airTrio',3],['meteor','airMeteor',2],['vault','airVault',2]] as const){
      const m=match(hero)
      m.options.arts=[art,null]
      m.step(input('up'));run(m,7);m.step(input('tech'))
      assert.equal(run(m,84).filter(e=>e.kind==='hit'&&e.weapon===hero&&e.move===move).length,count)
    }
    const duel=match(hero)
    for(const [keys,move] of [[['down','heavy'],'uppercut'],[['up','tech'],'soar'],[['light'],'skyPalm'],[['special'],'nova']] as const){
      duel.step(input(...keys))
      let event:HitEvent|undefined
      for(let i=0;!event&&i<65;i++)event=run(duel,1).find(e=>e.kind==='hit')
      assert.equal(event?.move,move)
      assert.equal(event?.weapon,hero)
    }
  }
})

test('cross cuts reverse, staff slams once, chains use three armed hits and real rival schools route parries/armor',()=>{
  for(const hero of heroes){
    const m=match(hero)
    m.step(input('heavy'))
    const strikes=run(m,44).filter(e=>e.kind==='hit')
    assert.equal(strikes.length,hero==='blade'?2:1)
    assert.ok(strikes[0].angle!>0)
    if(hero==='blade')assert.ok(strikes[1].angle!<0)
    const chain=match(hero)
    for(const move of ['jab','cross','kick']){
      chain.step(input('light'))
      let hit:HitEvent|undefined
      for(let i=0;!hit&&i<36;i++)hit=run(chain,1).find(e=>e.kind==='hit')
      assert.equal(hit?.move,move)
      assert.equal(hit?.weapon,hero)
    }
    for(const kind of ['parry','armor','guard']){
      const rival=rivals.findIndex(r=>r.sheet?.rounds[0].hero===hero)
      const ai=new Match({rival,gear:'none',hero:'titan',practice:true,drill:'idle'})
      ai.enemy.enter('attack',20);ai.enemy.move='jab';ai.enemy.frame=6
      if(kind==='armor'){
        ai.player.enter('attack',40);ai.player.move='heavy';ai.player.frame=6
      }
      const ev=ai.step(kind==='parry'?input('guard'):kind==='guard'?{pressed:new Set(),held:new Set(['guard'])}:none)
      const e=ev.find(x=>x.kind===(kind==='armor'?'hit':kind))!
      assert.equal(e.weapon,hero)
      assert.equal(e.armor===true,kind==='armor')
      assert.equal(effectFor(e.kind==='hit'?'hit':kind==='parry'?'parry':'guard',e.move,e.weapon,e)?.index,hero==='staff'?2:5)
    }
  }
})

test('Sound sprite has separate equal-RMS windows, headroom and distinct variants with no weapon on a throw',()=>{
  const bytes=readFileSync('public/audio/duel.wav')
  assert.equal(bytes.length,44+8*7680*2)
  assert.equal(bytes.readUInt32LE(24),24000)
  for(let i=0;i<8;i++){
    const pcm=Array.from({length:7680},(_,j)=>bytes.readInt16LE(44+2*(7680*i+j))/32768)
    assert.ok(Math.max(...pcm.map(Math.abs))<.8)
    assert.ok(Math.abs(Math.sqrt(pcm.slice(0,3600).reduce((a,v)=>a+v*v,0)/3600)-.122)<.001)
    assert.equal(pcm[0],0);assert.equal(pcm.at(-1),0)
  }
  for(const hero of heroes){
    const index=hero==='staff'?0:3
    assert.equal(effectFor('swing','dive',hero)?.index,index)
    assert.equal(effectFor('hit','kick',hero)?.index,index+1)
    assert.equal(effectFor('hit','reverseThrow',hero)?.index,7)
    const rates=['guard','parry','break','hit'].map(k=>effectFor(k as 'guard'|'parry'|'break'|'hit','jab',hero,{armor:k==='hit'})?.rate)
    assert.equal(new Set(rates).size,4)
    assert.notEqual(effectFor('hit','flurry',hero,{phase:1})?.rate,effectFor('hit','flurry',hero,{phase:2})?.rate)
  }
  assert.equal(effectFor('hit','airGrab','lock')?.index,7)
  assert.equal(effectFor('hit','jab','crane')?.index,6)
  assert.equal(effectFor('hit','jab','ink'),undefined)
})

test('Maru drops through low guard three ticks late, while the quick thrust sails over it',()=>{
  for(const face of [1,-1] as const)for(const drop of [true,false]){
    for(const guard of ['none','standing','low'] as const){
      const m=match('staff'),p=m.player,e=m.enemy
      p.face=face;e.face=face===1?-1:1
      p.x=480;e.x=p.x+face*130
      if(guard!=='none')e.enter('block',70)
      e.low=guard==='low'
      m.step(input((face===1)===drop?'right':'left','heavy'))
      assert.equal(p.duration,drop?61:43)
      assert.equal(p.reach,drop?177:190)
      const startup=drop?24:12
      assert.deepEqual(run(m,5),[])
      assert.equal(p.x,drop?480:480-face*25)
      const swing=run(m,startup-8)
      assert.deepEqual(swing.map(e=>e.kind),['swing'])
      assert.equal(effectFor('swing',p.move,swing[0].weapon)?.index,0)
      assert.deepEqual(run(m,2),[])
      if(!drop&&guard==='low'){
        assert.deepEqual(run(m,5).map(e=>e.kind),['whiff'])
        assert.equal(p.connected,false)
        continue
      }
      if(guard==='low')assert.deepEqual(run(m,3),[])
      const [impact]=run(m,1),blocked=guard==='standing'
      assert.equal(impact.kind,blocked?'guard':'hit')
      assert.equal(impact.damage,blocked?0:drop?18:12)
      assert.equal(impact.dir,face)
      assert.equal(p.frame,guard==='low'?27:startup)
      assert.ok(guard==='low'?-impact.y<91:-impact.y>104)
      assert.equal(effectFor(impact.kind,p.move,impact.weapon)?.index,blocked?2:1)
      assert.ok(!run(m,55).some(e=>e.kind==='hit'||e.kind==='guard'))
    }
  }
})

test('Maru has a shorter overhead against crouch, and both directions preserve the low signature',()=>{
  for(const gap of [208,209]){
    const m=match('staff')
    m.enemy.x=m.player.x+gap
    m.enemy.enter('block',60);m.enemy.low=true
    m.step(input('right','heavy'))
    assert.deepEqual(run(m,32).map(e=>e.kind),['swing',gap===208?'hit':'whiff'])
  }
  for(const side of ['left','right'] as const){
    const m=match('staff')
    m.step(input('light'))
    assert.equal(run(m,moveData(m.player).startup).at(-1)?.kind,'hit')
    m.step(input(side,'heavy'))
    assert.deepEqual(run(m,45).filter(e=>e.kind==='hit').map(e=>e.move),['signature'])
  }
})

test('Maru can be interrupted on the way in, punished on a miss and parried on either strike',()=>{
  const early=match('staff')
  early.step(input('right','heavy'))
  early.enemy.enter('attack',30);early.enemy.move='jab'
  assert.ok(run(early,8).some(e=>e.kind==='hit'&&!e.target&&e.counter))
  for(const side of ['left','right'] as const){
    const m=match('staff')
    m.enemy.x=m.player.x+78
    m.step(input(side,'heavy'))
    m.enemy.invuln=32
    assert.ok(run(m,31).some(e=>e.kind==='whiff'))
    m.enemy.enter('attack',30);m.enemy.move='jab'
    assert.ok(run(m,7).some(e=>e.kind==='hit'&&!e.target&&e.counter))
    const parry=match('staff')
    parry.step(input(side,'heavy'))
    run(parry,side==='right'?23:11)
    parry.enemy.enter('block',20);parry.enemy.parry=3
    const [event]=run(parry,1)
    assert.equal(event.kind,'parry')
    assert.equal(parry.player.mode,'stunned')
    assert.equal(effectFor('parry',event.move,event.weapon)?.index,2)
  }
})

test('a crouch without guard ducks a rival staff thrust but takes the delayed overhead',()=>{
  const rival=rivals.findIndex(r=>r.sheet?.rounds[0].hero==='staff')
  for(const move of ['advanceKick','retreatKick'] as const){
    const m=new Match({rival,gear:'none',practice:true,drill:'idle'})
    m.enemy.x=m.player.x+90
    m.enemy.enter('attack',60);m.enemy.move=move
    const drop=move==='advanceKick'
    assert.equal(m.cue,drop?'중단 · 서서 가드':'상단 · 앉아서 피하기')
    const events:HitEvent[]=[]
    for(let t=0;t<(drop?27:16);t++)events.push(...m.step(input('down')))
    assert.deepEqual(events.map(e=>e.kind),['swing',drop?'hit':'whiff'])
    assert.equal(m.player.mode,drop?'hurt':'crouch')
  }
})
