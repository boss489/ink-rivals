import assert from 'node:assert/strict'
import {test} from 'node:test'
import {bossCue,bossSign,INTRO_TICKS} from '../src/boss-cues'
import {Match,PARRY_TICKS} from '../src/combat'
import {rivals,roundCount} from '../src/story'
import type {Action} from '../src/types'

function run(m:Match,ticks:number,keys:Action[]=[]){
  const held=new Set(keys)
  return Array.from({length:ticks},(_,i)=>m.step({held,pressed:i?new Set():held})).flat()
}

test('the first eight story bosses have crests, timed to recovery rather than HP alone',()=>{
  assert.deepEqual(rivals.map((_,i)=>bossSign(i)).filter(Boolean),['eclipse','wings','void','tide','mirror','kiln','bell','root'])
  for(const rival of [3,7,11,19,27,35,43,51])for(let round=0;round<roundCount(rival);round++){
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

test('the furnace names both guard breakers and times each parry to its own startup',()=>{
  for(const [round,hit,name] of [[0,83,'파쇄격'],[2,23,'철산격']] as const){
    for(const left of [PARRY_TICKS,1]){
      const m=new Match({rival:35,round,gear:'none',seed:1})
      assert.match(bossCue(m,'kiln',66)!.text,new RegExp(name))
      run(m,hit-PARRY_TICKS-1)
      assert.equal(bossCue(m,'kiln',0)?.urgent,false)
      run(m,PARRY_TICKS+1-left)
      assert.match(bossCue(m,'kiln',0)!.text,new RegExp(name+'.*지금 가드'))
      assert.ok(run(m,left,['guard']).some(e=>e.kind==='parry'))
      assert.equal(bossCue(m,'kiln',0),undefined)
    }
  }
})

test('low quake and overhead meteor punish the opposite guard and clear at contact',()=>{
  for(const [rival,round,start,hit,name,low] of [
    [35,1,36,56,/지맥파.*↓가드/,true],[43,0,42,58,/낙성각.*서서 가드/,false]
  ] as const)for(const correct of [true,false]){
    const m=new Match({rival,round,gear:'none',seed:1}),sign=bossSign(rival)!
    run(m,start)
    assert.match(bossCue(m,sign,0)!.text,name)
    const events=run(m,hit-start,correct===low?['down','guard']:['guard'])
    assert.ok(events.some(e=>e.kind===(correct?'guard':'hit')))
    assert.equal(bossCue(m,sign,0),undefined)
  }
})

test('the gatekeeper’s trip is jumpable, his staff opening is blockable, and the bell echo uses palm',()=>{
  for(const [rival,round,start,end,name,key,kind] of [
    [51,0,61,74,/잡기.*점프/,'up','whiff'],
    [51,1,6,20,/봉 내리치기.*서서 가드/,'guard','guard'],
    [43,1,31,47,/파동장.*가드/,'guard','guard']
  ] as const){
    const m=new Match({rival,round,gear:'none',seed:1}),sign=bossSign(rival)!
    run(m,start)
    assert.match(bossCue(m,sign,0)!.text,name)
    assert.ok(run(m,end-start,[key]).some(e=>e.kind===kind))
    assert.equal(m.player.hp,m.player.maxHp)
    assert.equal(bossCue(m,sign,0),undefined)
  }
})

test('a dodge, interruption or KO cannot leave a prompt or predict the next blow',()=>{
  for(const [rival,at] of [[11,36],[19,75],[27,56],[35,43],[43,42],[51,61]]){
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
