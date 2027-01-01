import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {arenaMusic,duckFor} from '../src/music'
import {decode,fresh} from '../src/progress'

test('all arena and practice moods are independent, priorities duck dramatic sounds',()=>{
  assert.deepEqual([0,1,2].map(n=>arenaMusic(n,false)),['sunset','city','citadel'])
  assert.deepEqual([0,1,2].map(n=>arenaMusic(n,true)),['dojo','rooftop','dojo'])
  assert.deepEqual([0,1,2].map(n=>arenaMusic(n,true,true)),['dojo','dojo','dojo'])
  const normal=duckFor({kind:'hit',move:'jab'})
  const parry=duckFor({kind:'parry',move:'heavy'})!
  const superHit=duckFor({kind:'hit',move:'nova'})!
  const ko=duckFor({kind:'ko',move:'nova'})!
  assert.equal(normal,undefined)
  assert.ok(ko.gain<superHit.gain&&superHit.gain<parry.gain)
  assert.ok(ko.seconds>superHit.seconds&&superHit.seconds>parry.seconds)
})
test('legacy mute and independent sound preferences survive decode without resetting progress',()=>{
  const p=fresh()
  const {music,musicLevel,soundLevel,...legacy}=p
  const quiet=decode(JSON.stringify({...legacy,sound:false,coins:120}))
  assert.equal(quiet.sound,false)
  assert.equal(quiet.music,false)
  assert.equal(quiet.coins,120)
  assert.equal(quiet.soundLevel,100)
  assert.equal(quiet.musicLevel,60)
  const independent=decode(JSON.stringify({...p,sound:false,music:true,soundLevel:40,musicLevel:75}))
  assert.deepEqual([independent.sound,independent.music,independent.soundLevel,independent.musicLevel],[false,true,40,75])
  const repaired=decode(JSON.stringify({...p,musicLevel:'loud',soundLevel:101,coins:317}))
  assert.equal(repaired.musicLevel,60)
  assert.equal(repaired.soundLevel,100)
  assert.equal(repaired.coins,317)
})
test('committed soundtrack is original deterministic media with distinct loops, no encoded clipping and compact payload',()=>{
  const files=JSON.parse(readFileSync('public/audio/manifest.json','utf8')) as Record<string,{samples:number,bpm:number|null,peak:number,seconds:number,bytes:number,rmsDb:number,sha256:string,edgeDelta:number,overloads:number}>
  assert.deepEqual(Object.keys(files),['menu','dojo','sunset','city','citadel','climax','win','loss'])
  assert.equal(new Set(Object.values(files).map(m=>m.sha256)).size,8)
  let bytes=0
  for(const [key,m] of Object.entries(files)){
    const raw=readFileSync('public/audio/'+key+'.mp3');bytes+=raw.length
    assert.equal(raw.length,m.bytes)
    assert.equal(createHash('sha256').update(raw).digest('hex'),m.sha256)
    assert.ok(m.peak<.95&&m.rmsDb<-12&&m.rmsDb>-25&&m.overloads===0&&m.edgeDelta<.024,key)
    assert.ok(Math.abs(m.seconds-m.samples/32000)<.00002)
    if(m.bpm)assert.ok(Math.abs(m.samples/32000-24*4*60/m.bpm)<.00004,key)
    else assert.equal(m.seconds,2.6)
  }
  assert.ok(bytes<3_500_000)
})
