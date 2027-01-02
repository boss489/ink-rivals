import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Match} from '../src/combat'
import {Effects} from '../src/effects'
import {strikePoint} from '../src/fighter'
import type {SuperHero} from '../src/supers'
import type {Action,HitEvent,Input} from '../src/types'

const tap=(...keys:Action[]):Input=>({pressed:new Set(keys),held:new Set(keys)})
const idle=tap()
const practice=(hero:SuperHero)=>new Match({hero,gear:'none',rival:0,practice:true,
  training:{stationary:true,infiniteHealth:false}})
function run(m:Match,frames:number){
  const events:HitEvent[]=[]
  for(let i=0;i<frames;i++)events.push(...m.step(idle))
  return events
}

for(const [hero,range,frames,damage,heights,stops] of [
  ['ink',228,[15,41,72,117],[7,6,7,11],[80,65,109,84],[0,0,0,5]],
  ['swift',196,[10,48,112],[12,12,12],[68,109,90],[0,0,5]],
  ['titan',168,[24,65,126],[10,9,17],[124,68,118],[0,0,6]]
] as const){
  test(hero+' · mirrored maximum reach, live strike ticks, fist anchors, hitstop and camera recovery',()=>{
    for(const face of [1,-1] as const){
      const m=practice(hero),p=m.player,e=m.enemy,fx=new Effects()
      p.face=face;e.face=face===1?-1:1
      e.x=p.x+range*face
      const [start]=m.step(tap('special'))
      assert.equal(start.kind,'special')
      assert.equal(start.superHero,undefined)
      assert.equal(p.meter,0)
      assert.deepEqual(run(m,m.superStop),[])
      fx.emit(start)
      assert.equal(fx.focus(false),1)
      let count=0
      for(let tick=1;tick<=frames.at(-1)!;tick++){
        const events=m.step(idle).filter(e=>e.kind!=='land')
        if(tick!==frames[count]){assert.deepEqual(events,[]);continue}
        const [hit]=events
        assert.deepEqual([hit.kind,hit.superHero,hit.phase,hit.dir,hit.damage,-hit.y,m.freeze],
          ['hit',hero,count,face,damage[count],heights[count],stops[count]])
        const tip=strikePoint(p,e,0,0)!
        assert.ok(Math.abs(tip.x-e.x)<24&&Math.abs(tip.y-hit.y)<10)
        const pose=[p.frame,p.x,p.hitIndex,e.x,e.hp]
        fx.emit(hit)
        assert.ok(fx.focus(false)>1)
        assert.equal(fx.focus(true),1)
        assert.deepEqual(run(m,m.freeze),[])
        assert.deepEqual([p.frame,p.x,p.hitIndex,e.x,e.hp],pose)
        count++
      }
      assert.equal(count,frames.length)
      assert.equal(p.meter,0)
      assert.equal(e.mode,hero==='titan'?'down':'hurt')
      for(let i=0;i<27;i++)fx.advance()
      assert.equal(fx.focus(false),1)
      run(m,48)
      assert.ok(p.free)
    }
  })

  test(hero+' · whiff, dodge, standing guard, break, parry, armor and interruption never start the finish',()=>{
    for(const defense of ['whiff','dodge','guard','break','parry','armor','interrupt'] as const){
      const m=practice(hero),e=m.enemy
      if(defense==='whiff')e.x=m.player.x+range+1
      m.step(tap('special'))
      assert.deepEqual(run(m,m.superStop),[])
      if(defense==='interrupt'){
        e.enter('attack',26);e.move='jab'
      }else{
        assert.deepEqual(run(m,frames[0]-1),[])
        if(defense==='armor'){
          e.enter('attack',102);e.move='smash';e.frame=12
        }else if(defense==='dodge')e.evade(-e.face)
        else if(defense!=='whiff'){
          e.enter('block',50)
          if(defense==='break')e.pressure=95
          if(defense==='parry')e.parry=3
        }
      }
      const events=run(m,26)
      assert.ok(events.length)
      assert.ok(events.every(event=>!event.superHero))
      const [first]=events
      if(defense==='interrupt')assert.ok(first.kind==='hit'&&!first.target&&first.counter)
      else if(defense==='armor')assert.ok(first.kind==='hit'&&first.armor)
      else assert.equal(first.kind,defense)
      assert.equal(m.player.hitIndex,0)
      if(defense==='guard'||defense==='whiff'||defense==='parry')assert.equal(e.hp,e.maxHp)
    }
  })

  test(hero+' · confirmed light-light-super route, exact meter, early KO cancels extra beats',()=>{
    const poor=practice(hero)
    poor.player.meter=99
    assert.deepEqual(poor.step(tap('special')),[])
    assert.equal(poor.player.meter,99)
    const m=practice(hero)
    for(const move of ['jab','cross']){
      m.step(tap('light'))
      let event:HitEvent|undefined
      for(let i=0;i<30&&!event;i++)event=m.step(idle)[0]
      assert.equal(event?.move,move)
    }
    m.step(tap('special'))
    const hits:HitEvent[]=[]
    for(let i=0;i<195;i++){
      for(const event of m.step(idle))if(event.kind==='hit'){
        hits.push(event)
        assert.equal(m.player.combo,2+hits.length)
      }
    }
    assert.equal(hits.length,damage.length)
    assert.ok(hits.every(e=>e.superHero===hero))
    assert.equal(hits[0].damage,damage[0])
    assert.equal(m.player.meter,0)
    const ko=practice(hero)
    ko.enemy.hp=damage[0]
    ko.step(tap('special'))
    const events=run(ko,100)
    assert.deepEqual(events.map(e=>e.kind),['hit','ko'])
    assert.equal(events[0].superHero,hero)
    assert.equal(ko.winner,0)
    assert.equal(ko.player.hitIndex,0)
    const fx=new Effects()
    for(const e of events)fx.emit(e)
    assert.ok(fx.focus(false)>1)
    fx.reset()
    assert.equal(fx.focus(false),1)
  })
}

test('Titan descends through crouch guard one tick late, Swift retests each link against moving targets',()=>{
  const m=practice('titan')
  m.enemy.enter('block',50);m.enemy.low=true
  m.step(tap('special'))
  assert.deepEqual(run(m,m.superStop+24),[])
  const [late]=m.step(idle)
  assert.deepEqual([late.superHero,late.damage,m.enemy.mode],['titan',10,'hurt'])
  assert.ok(-late.y<=91)
  assert.equal(run(m,102).filter(e=>e.kind==='hit').length,2)
  assert.equal(m.enemy.mode,'down')
  const swift=practice('swift')
  swift.step(tap('special'))
  assert.equal(run(swift,swift.superStop+10)[0].superHero,'swift')
  swift.enemy.x+=180
  assert.deepEqual(run(swift,50).filter(e=>e.kind!=='land').map(e=>e.kind),['whiff'])
  assert.equal(swift.enemy.hp,74)
})

test('rival supers identify the actual attacker and are stoppable by a held guard',()=>{
  for(const [rival,hero,count] of [[0,'ink',1],[4,'swift',3],[6,'titan',1]] as const){
    for(const guard of [true,false]){
      const m=new Match({rival,hero:'staff',gear:'none'})
      m.enemy.x=m.player.x+110
      m.enemy.meter=100
      const events:HitEvent[]=[]
      // Wait for the telegraph. Camping in guard before the commitment
      // invites an AI grab, and a last-moment tap would parry instead.
      for(let i=0;i<40&&!events.length;i++)events.push(...m.step(idle))
      assert.equal(events[0]?.kind,'special')
      const duration=40+m.superStop
      for(let i=0;i<duration;i++)events.push(...m.step(!guard?idle:i===0?tap('guard'):{held:new Set(['guard']),pressed:new Set()}))
      const contacts=events.filter(e=>e.move==='special'&&e.target===0)
      assert.equal(contacts.length,guard?1:count)
      for(const e of contacts){
        assert.equal(e.kind,guard?'guard':'hit')
        assert.equal(e.superHero,guard?undefined:hero)
        assert.equal(e.dir,-1)
      }
    }
  }
})

test('a lethal guard break is still a break, and a jump can clear the body rush',()=>{
  const m=practice('titan')
  m.enemy.hp=1
  m.enemy.pressure=30
  m.enemy.enter('block',60)
  m.step(tap('special'))
  const events=run(m,40)
  assert.deepEqual(events.map(e=>e.kind),['break','ko'])
  assert.ok(events.every(e=>!e.superHero))
  const air=practice('ink')
  air.enemy.enter('jump')
  air.enemy.vy=9.46
  air.step(tap('special'))
  assert.deepEqual(run(air,air.superStop+24).map(e=>e.kind),['whiff'])
})
