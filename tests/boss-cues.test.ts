import assert from 'node:assert/strict'
import {test} from 'node:test'
import {bossCue,bossSign,INTRO_TICKS} from '../src/boss-cues'
import {Match,PARRY_TICKS,SUPER_STOP_TICKS} from '../src/combat'
import {isBoss,rivals,roundCount} from '../src/story'
import type {Action} from '../src/types'

function run(m:Match,ticks:number,keys:Action[]=[]){
  const held=new Set(keys)
  return Array.from({length:ticks},(_,i)=>m.step({held,pressed:i?new Set():held})).flat()
}

test('every story boss has a unique crest, timed to recovery rather than HP alone',()=>{
  const bosses=[...rivals.keys()].filter(isBoss)
  assert.deepEqual([...rivals.keys()].filter(bossSign),bosses)
  assert.deepEqual(bosses.map(bossSign),['eclipse','wings','void','tide','mirror','kiln','bell','root','verdict','flood'])
  for(const rival of bosses)for(let round=0;round<roundCount(rival);round++){
    const m=new Match({rival,round,gear:'none'}),sign=bossSign(rival)!
    assert.match(bossCue(m,sign,INTRO_TICKS)!.text,new RegExp(rivals[rival].name))
    m.enemy.enter('hurt',3)
    m.enemy.hp=m.enemy.maxHp/2
    run(m,2)
    assert.equal(m.enraged,false)
    assert.equal(bossCue(m,sign,0),undefined)
    run(m,1)
    assert.ok(m.enraged)
    const shift=m.tick,cue=bossCue(m,sign,0,shift)
    assert.ok(cue?.shift)
    m.freeze=5
    run(m,5)
    assert.deepEqual(bossCue(m,sign,0,shift),cue)
    // Contacts during the phase add hitstop frames, not combat ticks.
    while(m.tick-shift<cue.remaining)run(m,1)
    assert.ok(!bossCue(m,sign,0,shift)?.shift)
    m.winner=0
    assert.equal(bossCue(m,sign,0,shift),undefined)
  }
})

test('the first and last advertised eclipse guard inputs parry a real smash',()=>{
  for(const left of [PARRY_TICKS,1]){
    const m=new Match({rival:3,gear:'none'})
    run(m,80-PARRY_TICKS-1)
    assert.equal(bossCue(m,'eclipse',0)?.urgent,false)
    run(m,PARRY_TICKS+1-left)
    assert.equal(bossCue(m,'eclipse',0)?.urgent,true)
    assert.ok(run(m,left,['guard']).some(e=>e.kind==='parry'))
    assert.equal(m.player.hp,100)
    assert.equal(bossCue(m,'eclipse',0),undefined)
  }
})

test('a premature guard on cooldown never receives a false parry call',()=>{
  const m=new Match({rival:3,gear:'none'})
  run(m,67)
  run(m,9,['guard'])
  assert.match(bossCue(m,'eclipse',0)!.text,/뒤로 두 번/)
  assert.ok(run(m,4,['guard']).some(e=>e.kind==='break'))
  assert.equal(bossCue(m,'eclipse',0),undefined)
})

test('guarding at takeoff blocks White Night standing, but crouching draws a delayed kick',()=>{
  for(const low of [false,true]){
    const m=new Match({rival:7,gear:'none'})
    run(m,40)
    assert.match(bossCue(m,'wings',0)!.text,/도약/)
    const held=new Set<Action>(low?['down','guard']:['guard'])
    const events=Array.from({length:30},(_,i)=>{
      const hits=m.step({held,pressed:i?new Set():held})
      if(i===(low?21:11))assert.match(bossCue(m,'wings',0)!.text,/공중킥.*서서 가드/)
      return hits
    }).flat()
    assert.ok(events.some(e=>e.kind===(low?'hit':'guard')))
    assert.equal(bossCue(m,'wings',0),undefined)
  }
})

test('Black Ink switches from blocking a palm to a timed smash parry',()=>{
  const m=new Match({rival:11,gear:'none'})
  run(m,36)
  assert.match(bossCue(m,'void',0)!.text,/파동장.*가드/)
  assert.ok(run(m,15,['guard']).some(e=>e.kind==='guard'&&e.move==='palm'))
  assert.equal(bossCue(m,'void',0),undefined)
  for(const left of [PARRY_TICKS,1]){
    const late=new Match({rival:11,gear:'none'})
    late.enemy.hp=late.enemy.maxHp/2
    run(late,76-left)
    assert.ok(late.enraged)
    const cue=bossCue(late,'void',0,1)
    assert.ok(cue?.shift&&cue.urgent)
    assert.match(cue.text,/파쇄격.*지금 가드/)
    assert.ok(run(late,left,['guard']).some(e=>e.kind==='parry'&&e.move==='smash'))
    assert.equal(bossCue(late,'void',0,1)?.progress,undefined)
  }
})

test('the first short staff sweep is silent, the next needs low guard',()=>{
  for(const low of [false,true]){
    const m=new Match({rival:19,gear:'none',seed:1})
    run(m,34)
    for(let i=35;i<50;i++){
      run(m,1)
      assert.equal(m.enemy.move,'signature')
      assert.equal(bossCue(m,'tide',0),undefined)
    }
    assert.ok(run(m,1).some(e=>e.kind==='whiff'))
    run(m,25)
    assert.match(bossCue(m,'tide',0)!.text,/발목 쓸기.*↓가드/)
    const events=run(m,10,low?['down','guard']:['guard'])
    assert.ok(events.some(e=>e.kind===(low?'guard':'hit')))
    assert.equal(bossCue(m,'tide',0),undefined)
  }
})

test('the ferryman’s grappling impression offers a jump, never a staff guard',()=>{
  const m=new Match({rival:19,round:1,gear:'none',seed:1})
  assert.match(bossCue(m,'tide',66)!.text,/잡기/)
  run(m,62)
  assert.equal(m.enemy.move,'reverseThrow')
  assert.match(bossCue(m,'tide',0)!.text,/잡기.*점프/)
  assert.ok(run(m,14,['up']).some(e=>e.kind==='whiff'))
  assert.equal(bossCue(m,'tide',0),undefined)
  assert.equal(m.player.hp,m.player.maxHp)
})

test('the mirror calls each real overhead separately across kicks and blades',()=>{
  for(const [round,start,first,second,name] of [[0,56,69,78,'회전각'],[1,48,61,70,'교차 베기']] as const){
    const m=new Match({rival:27,round,gear:'none',seed:1})
    run(m,start)
    assert.match(bossCue(m,'mirror',0)!.text,new RegExp(name+' 1타.*서서 가드'))
    const held=new Set<Action>(['guard'])
    for(let i=start+1;i<=second;i++){
      const events=m.step({held,pressed:i===start+1?held:new Set()})
      if(i===first||i===second){
        assert.ok(events.some(e=>e.kind==='guard'))
        assert.equal(bossCue(m,'mirror',0),undefined)
      }
      if(i===first+4)assert.match(bossCue(m,'mirror',0)!.text,new RegExp(name+' 2타.*서서 가드'))
    }
    assert.equal(m.player.hp,m.player.maxHp)
  }
})

test('the furnace and lotus time each guard breaker to its own startup',()=>{
  for(const [rival,round,hit,name] of [[35,0,83,'파쇄격'],[35,2,23,'철산격'],[67,0,62,'철산격']] as const){
    for(const left of [PARRY_TICKS,1]){
      const m=new Match({rival,round,gear:'none',seed:1}),sign=bossSign(rival)!
      assert.match(bossCue(m,sign,66)!.text,new RegExp(name))
      run(m,hit-PARRY_TICKS-1)
      assert.equal(bossCue(m,sign,0)?.urgent,false)
      run(m,PARRY_TICKS+1-left)
      assert.match(bossCue(m,sign,0)!.text,new RegExp(name+'.*지금 가드'))
      assert.ok(run(m,left,['guard']).some(e=>e.kind==='parry'))
      assert.equal(bossCue(m,sign,0),undefined)
    }
  }
})

test('low and overhead openings punish the opposite guard and clear at contact',()=>{
  for(const [rival,round,start,hit,name,low] of [
    [35,1,36,56,/지맥파.*↓가드/,true],[43,0,42,58,/낙성각.*서서 가드/,false],
    [59,1,44,54,/감아차기 1타.*서서 가드/,false],[59,2,42,54,/하단 쓸기.*↓가드/,true]
  ] as const)for(const correct of [true,false]){
    const m=new Match({rival,round,gear:'none',seed:1}),sign=bossSign(rival)!
    run(m,start)
    assert.match(bossCue(m,sign,0)!.text,name)
    const events=run(m,hit-start,correct===low?['down','guard']:['guard'])
    assert.ok(events.some(e=>e.kind===(correct?'guard':'hit')))
    assert.equal(bossCue(m,sign,0),undefined)
  }
})

test('the indicated jump or guard defends the committed opening without taking damage',()=>{
  for(const [rival,round,start,end,name,key,kind] of [
    [51,0,61,74,/잡기.*점프/,'up','whiff'],
    [51,1,6,20,/봉 내리치기.*서서 가드/,'guard','guard'],
    [43,1,31,47,/파동장.*가드/,'guard','guard'],
    [59,0,42,54,/당김손.*가드/,'guard','guard'],
    [67,1,60,78,/잡기.*점프/,'up','whiff']
  ] as const){
    const m=new Match({rival,round,gear:'none',seed:1}),sign=bossSign(rival)!
    run(m,start)
    assert.match(bossCue(m,sign,0)!.text,name)
    assert.ok(run(m,end-start,[key]).some(e=>e.kind===kind))
    assert.equal(m.player.hp,m.player.maxHp)
    assert.equal(bossCue(m,sign,0),undefined)
  }
})

function secondPhase(rival:number,round=0){
  const m=new Match({rival,round,gear:'none',seed:1})
  m.enemy.hp=m.enemy.maxHp/2
  m.enemy.x=m.player.x+97
  return m
}

test('verdict distinguishes a harmless stance, a triggered counter and its recovery',()=>{
  for(const attack of [false,true]){
    const m=secondPhase(59)
    run(m,3)
    assert.match(bossCue(m,'verdict',0)!.text,/반격 자세/)
    if(attack){
      assert.ok(run(m,8,['light']).some(e=>e.kind==='parry'))
      assert.equal(m.player.mode,'stunned')
      assert.equal(bossCue(m,'verdict',0)!.text,'반월반격 발동')
      assert.ok(run(m,8).some(e=>e.kind==='hit'&&e.move==='counter'))
    }else{
      run(m,20)
      assert.equal(m.player.hp,m.player.maxHp)
    }
    assert.equal(bossCue(m,'verdict',0),undefined)
  }
})

test('verdict turns the ink rush into a guard breaker, while the echo opens low',()=>{
  for(const early of [false,true]){
    const m=secondPhase(59)
    m.enemy.meter=100
    run(m,33)
    assert.equal(bossCue(m,'verdict',0),undefined)
    run(m,SUPER_STOP_TICKS+(early?8:9))
    assert.equal(bossCue(m,'verdict',0)?.urgent,!early)
    assert.ok(run(m,early?8:7,['guard']).some(e=>e.kind===(early?'break':'parry')&&e.move==='special'))
    assert.equal(bossCue(m,'verdict',0),undefined)
  }
  const echo=secondPhase(59,1)
  echo.enemy.meter=100
  run(echo,36+SUPER_STOP_TICKS)
  assert.match(bossCue(echo,'verdict',0)!.text,/풍차 뒤축 1타.*↓가드/)
  assert.ok(run(echo,12,['down','guard']).some(e=>e.kind==='guard'))
  run(echo,10)
  assert.equal(bossCue(echo,'verdict',0),undefined)
})

test('only a committed second super step extends the reach of the returning kick',()=>{
  const m=secondPhase(59,1)
  m.enemy.meter=100
  run(m,54+SUPER_STOP_TICKS)
  const e=m.enemy
  assert.equal(e.hitIndex,1)
  e.x=m.player.x+e.reach+22
  assert.equal(bossCue(m,'verdict',0),undefined)
  e.x-=2 // Leave one unit for the residual push from the first hit.
  assert.match(bossCue(m,'verdict',0)!.text,/풍차 뒤축 2타.*서서 가드/)
  assert.ok(run(m,8).some(hit=>hit.kind==='hit'&&hit.move==='special'))
})

test('flood calls the returning blade and only signals low when the sweep starts',()=>{
  for(const jump of [false,true]){
    const m=secondPhase(67)
    run(m,10)
    assert.match(bossCue(m,'flood',0)!.text,/교차 베기 1타.*서서 가드/)
    run(m,16)
    assert.match(bossCue(m,'flood',0)!.text,/교차 베기 2타.*서서 가드/)
    run(m,31)
    assert.equal(bossCue(m,'flood',0),undefined)
    run(m,6,jump?['up']:[])
    assert.equal(bossCue(m,'flood',0),undefined)
    run(m,1)
    if(jump){
      assert.ok(m.player.height>0)
      assert.equal(bossCue(m,'flood',0),undefined)
    }else{
      assert.equal(m.enemy.move,'sweep')
      assert.match(bossCue(m,'flood',0)!.text,/하단 쓸기.*↓가드/)
      assert.ok(run(m,16,['down','guard']).some(e=>e.kind==='guard'&&e.move==='sweep'))
      assert.equal(bossCue(m,'flood',0),undefined)
    }
  }
})

test('a dodge, interruption or KO cannot leave a prompt or predict the next blow',()=>{
  for(const [rival,at] of [[11,36],[19,75],[27,56],[35,43],[43,42],[51,61],[59,42],[67,43]]){
    const m=new Match({rival,gear:'none',seed:1}),sign=bossSign(rival)!
    run(m,at)
    const cue=bossCue(m,sign,0)
    assert.ok(cue?.progress)
    m.freeze=4
    run(m,4)
    assert.deepEqual(bossCue(m,sign,0),cue)
    m.enemy.avoided=true
    assert.equal(bossCue(m,sign,0),undefined)
    m.enemy.avoided=false
    m.enemy.enter('hurt',20)
    assert.equal(bossCue(m,sign,0),undefined)
    m.winner=1
    assert.equal(bossCue(m,sign,0,m.tick),undefined)
  }
})
