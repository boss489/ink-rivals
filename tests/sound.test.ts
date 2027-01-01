import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {Match} from '../src/combat'
import {Sound,cuts,effectFor} from '../src/sound'
import type {HitEvent} from '../src/types'

test('original Sound assets stay compact and every texture has three isolated cuts',()=>{
  const files=[
    ['audio/duel.wav',122924,'0496a9dcc99b9203ebce3b57cd6178c7761717fb7a40fb06f4f2c1462e76fcfd'],
    ['sound/combat.mp3',101204,'620450417ee9e48380784b9ad057b17d3e75267c48214e91eed82a148897a56a'],
    ['sound/inkarena.mp3',449108,'a2a21e8120f4076bfa112d201851885cbc7ac5dddaa0889cecfbca35e28d48d8']
  ] as const
  for(const [path,size,hash] of files){
    const bytes=readFileSync('public/'+path)
    assert.equal(bytes.length,size)
    assert.equal(createHash('sha256').update(bytes).digest('hex'),hash)
  }
  assert.ok(files[1][1]+files[2][1]<550*1024)
  const groups=Object.values(cuts)
  assert.equal(groups.length,7)
  for(const group of groups)assert.equal(group.length,3)
  let end=0
  for(const [start,duration] of groups.flat().sort((a,b)=>a[0]-b[0])){
    assert.ok(start-end>.049&&duration>.2&&duration<1.02)
    end=start+duration
  }
  assert.ok(end<10.038625)
})

test('the attacker owns the phase and combo, the explicit contact weapon wins on defense',()=>{
  const {player,enemy}=new Match({hero:'staff',gear:'none',rival:0,practice:true})
  player.combo=5
  enemy.combo=2
  const sound=new Sound()
  function route(event:Partial<HitEvent>){
    let call:Parameters<Sound['play']>|undefined
    sound.play=(...args)=>{call=args}
    sound.playEvent({kind:'hit',target:1,x:0,y:0,move:'jab',damage:8,...event},player,enemy)
    assert.ok(call)
    const [kind,,move,hero,,meta]=call
    assert.ok(kind!=='charge')
    return [hero,meta?.combo,meta?.phase,effectFor(kind,move,hero,meta)?.index]
  }
  assert.deepEqual(route({target:0}),[enemy.hero,2,undefined,undefined])
  assert.deepEqual(route({kind:'whiff',target:0}),['staff',5,undefined,undefined])
  assert.deepEqual(route({kind:'swing',target:0}),['staff',5,undefined,0])
  for(const kind of ['guard','break','parry'] as const){
    assert.deepEqual(route({kind,target:0,weapon:'staff',phase:1}),['staff',2,1,2])
    assert.deepEqual(route({kind,target:1,weapon:'blade',phase:0}),['blade',5,0,5])
  }
  assert.deepEqual(route({weapon:'staff',move:'kick'}),['staff',5,undefined,1])
  assert.deepEqual(route({target:0,weapon:'blade',armor:true}),['blade',2,undefined,5])
  assert.deepEqual(route({move:'grab'}),['staff',5,undefined,7])
  assert.deepEqual(route({kind:'ko',weapon:'staff'}),['staff',5,undefined,undefined])
})

test('Swift special keeps all three hit phases even when the combat event omits phase',()=>{
  const m=new Match({hero:'swift',gear:'none',rival:0,practice:true,drill:'idle'})
  const sound=new Sound(),phases:number[]=[]
  sound.play=(kind,_,move,hero,_counter,meta)=>{
    if(kind==='hit'&&move==='special'&&hero==='swift')phases.push(meta?.phase??-1)
  }
  for(let i=0;i<100;i++){
    const events=m.step({held:new Set(),pressed:new Set(i===0?['special']:[])})
    for(const e of events)sound.playEvent(e,m.player,m.enemy)
  }
  assert.deepEqual(phases,[0,1,2])
})
