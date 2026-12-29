import test from 'node:test'
import assert from 'node:assert/strict'
import type {Action} from '../src/types'
import {Match} from '../src/combat'
import {TouchState,directionsAt,stickAt} from '../src/input'

test('tap entirely between ticks still queues exactly one edge',()=>{
  const s=new TouchState()
  s.set(5,'light')
  s.set(5)
  const first=s.read()
  assert.deepEqual([...first.pressed],['light'])
  assert.equal(first.held.size,0)
  assert.equal(s.read().pressed.size,0)
})
test('two thumbs, a slide and independent releases',()=>{
  const s=new TouchState()
  s.set(4,'left')
  s.set(8,'guard')
  assert.deepEqual([...s.read().pressed],['left','guard'])
  s.set(4,'right')
  assert.deepEqual([...s.read().pressed],['right'])
  assert.deepEqual([...s.held],['guard','right'])
  s.set(8)
  assert.deepEqual([...s.read().held],['right'])
  s.set(4)
  assert.equal(s.held.size,0)
})
test('second pointer on the same button must not prematurely release it or cause a second tap',()=>{
  const s=new TouchState()
  s.set(4,'guard')
  s.read()
  s.set(9,'guard')
  assert.equal(s.read().pressed.size,0)
  s.set(4)
  assert.ok(s.held.has('guard'))
  s.set(9)
  assert.equal(s.held.size,0)
})
test('reset drops held and buffered inputs across pause, cancel or rotation',()=>{
  const s=new TouchState()
  s.set(11,'left')
  s.set(14,'heavy')
  s.reset()
  assert.equal(s.held.size+s.read().pressed.size,0)
  s.set(11)
  s.set(11,'left')
  assert.deepEqual([...s.read().pressed],['left'])
})

test('diagonal pad sectors, neutral and independent attack fingers',()=>{
  const input=new TouchState()
  assert.deepEqual(directionsAt(.1,-.1),[])
  assert.deepEqual(directionsAt(-.49,.8),['left','down'])
  assert.deepEqual(directionsAt(0,-.8),['up'])
  assert.deepEqual(directionsAt(.84,.2),['right'])
  input.set(1,'right')
  input.read()
  input.set(1,directionsAt(.7,-.8))
  input.set(2,'light')
  assert.deepEqual([...input.read().pressed],['up','light'])
  input.set(1,directionsAt(.8,-.68))
  assert.equal(input.read().pressed.size,0)
  input.set(1,directionsAt(0,0))
  assert.deepEqual([...input.held],['light'])
  input.set(1,['down','right'])
  input.set(3,'down')
  input.set(1)
  assert.deepEqual([...input.held],['light','down'])
  input.reset()
  assert.equal(input.held.size+input.read().pressed.size,0)
})

test('thumbstick sectors map to actions on the same input bus and clamp along the drag',()=>{
  const sectors=['right','down-right','down','down-left','left','up-left','up','up-right']
  for(const [i,name] of sectors.entries()){
    const angle=i*Math.PI/4
    for(const distance of [.42,1,8]){
      const s=stickAt(Math.cos(angle)*distance,Math.sin(angle)*distance)
      assert.equal(s.actions.join('-'),name)
      assert.ok(Math.abs(Math.hypot(s.x,s.y)-Math.min(distance,.55))<1e-8)
      assert.ok(Math.abs(s.x*Math.sin(angle)-s.y*Math.cos(angle))<1e-8)
    }
  }
})

test('neutral has a dead zone and does not oscillate at the release radius',()=>{
  const press=stickAt(.23,0)
  assert.deepEqual(press.actions,[])
  const walk=stickAt(.27,.01)
  assert.deepEqual(walk.actions,['right'])
  assert.deepEqual(stickAt(.19,0,walk.actions).actions,['right'])
  assert.deepEqual(stickAt(.15,0,walk.actions).actions,[])
  assert.deepEqual(stickAt(.19,0).actions,[])
  assert.deepEqual(stickAt(.14,-.18).actions,[])
  assert.deepEqual(stickAt(0,0,walk.actions),{actions:[],x:0,y:0})
})

test('glancing up and sector jitter cannot retrigger jumps or side taps during a drag',()=>{
  const s=new TouchState()
  let previous:Action[]=[]
  const move=(x:number,y:number)=>{
    previous=stickAt(x,y,previous).actions
    s.set(1,previous,'stick')
    return [...s.read().pressed]
  }
  assert.deepEqual(move(.7,0),['right'])
  for(const y of [-.34,-.39,-.42,-.4])assert.deepEqual(move(.7,y),[])
  assert.deepEqual(move(.7,-.53),['up'])
  for(const y of [-.41,-.36,-.44,-.35])assert.deepEqual(move(.7,y),[])
  assert.deepEqual([...s.held].sort(),['right','up'])
  assert.deepEqual(move(.7,-.21),[])
  assert.deepEqual([...s.held],['right'])
})

test('stick double taps dodge both ways and releasing the stick leaves the guard independent',()=>{
  for(const sign of [-1,1]){
    const m=new Match({rival:0,gear:'none'})
    const input=new TouchState()
    for(let tap=0;tap<2;tap++){
      input.set(1,stickAt(.7*sign,0).actions,'stick')
      m.step(input.read())
      input.set(1)
      m.step(input.read())
    }
    assert.equal(m.player.mode,'dodge')
    assert.equal(Math.sign(m.player.velocity),sign)
    input.set(1,stickAt(.6,.6).actions)
    input.set(2,'guard')
    input.set(1)
    assert.deepEqual([...input.held],['guard'])
    input.reset()
    assert.deepEqual([...input.read().pressed],[])
  }
})

test('rolling around the rim never counts as a second side tap, recentering does',()=>{
  for(const sign of [-1,1]){
    const stick=new TouchState()
    const m=new Match({rival:0,gear:'none'})
    for(const [dx,dy] of [[.45,.6],[.2,.6],[.45,.6],[.75,0],[0,.75],[.75,0]]){
      stick.set(1,stickAt(sign*dx,dy).actions,'stick')
      for(let n=0;n<3;n++){
        m.step(stick.read())
        assert.notEqual(m.player.mode,'dodge')
      }
    }
    for(let n=0;n<2;n++){
      stick.set(1,[],'stick')
      m.step(stick.read())
      stick.set(1,stickAt(sign*.8,0).actions,'stick')
      m.step(stick.read())
    }
    assert.equal(m.player.mode,'dodge')
  }
})

test('a diagonal flick between ticks preserves the jump axis without leaving movement held',()=>{
  for(const sign of [-1,1]){
    const stick=new TouchState()
    const m=new Match({rival:0,gear:'none'})
    stick.set(1,stickAt(sign*.6,-.6).actions,'stick')
    stick.set(1)
    assert.equal(stick.held.size,0)
    m.step(stick.read())
    assert.equal(m.player.mode,'jump')
    assert.equal(Math.sign(m.player.velocity),sign)
    assert.equal(stick.read().jumpAxis,undefined)
    stick.set(1,stickAt(sign*.6,-.6).actions,'stick')
    stick.reset()
    assert.equal(stick.read().jumpAxis,undefined)
  }
})
