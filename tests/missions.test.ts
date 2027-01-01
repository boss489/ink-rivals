import assert from 'node:assert/strict'
import { test } from 'node:test'
import { play, drills, challenge, sequence } from './mission-play'
import { missions, MissionRun, claim } from '../src/missions'
import { buyArt, decode, equip, fresh, selectHero, settle, slotArt } from '../src/progress'
import { artIds, heroIds } from '../src/roster'
import type { Action, MatchOptions } from '../src/types'

const find = (id:string) => missions.find(q=>q.id===id)!
const light:Action[]=['light'], heavy:Action[]=['heavy']

for(const q of missions){
  test('mission is playable from spawn · '+q.name,()=>{
    const {run,match}=play(q,q.drill?drills[q.id]():challenge)
    assert.equal(run.done,true,q.id+' '+run.count+'/'+q.steps.length+' '+run.feedback)
    assert.equal(run.failed,false)
    assert.equal(run.count,q.steps.length)
    if(!q.drill)assert.equal(match.winner,0)
  })
}

test('the overhead lesson explains a ducked staff thrust and accepts a retry in the same attempt',()=>{
  const q=find('overhead')
  const {run}=play(q,(t,lesson)=>{
    if(!t)return ['left','heavy']
    if(t===53){
      assert.equal(lesson.count,0)
      assert.match(lesson.feedback,/벼락봉/)
      return ['right','heavy']
    }
    return []
  },{hero:'staff'})
  assert.ok(run.done)
})

test('all mission and campaign rewards are reachable without billing and pay once across reloads',()=>{
  let p=fresh()
  for(let i=0;i<12;i++)settle(p,i,true,false)
  const initial={wins:p.wins,cleared:p.cleared}
  for(const q of missions){
    assert.ok(!p.completed.includes(q.id))
    assert.ok(p.ownedHeroes.includes(q.hero??'ink'))
    selectHero(p,q.hero??'ink')
    if(q.art){
      buyArt(p,q.art)
      slotArt(p,q.art==='rise'?1:0,q.art)
    }
    const {run}=play(q,q.drill?drills[q.id]():challenge,{hero:p.hero,arts:p.arts})
    const {coins,crystals}=p
    assert.ok(claim(p,run),q.id)
    assert.equal(p.coins,coins+q.coins)
    assert.equal(p.crystals,crystals+q.crystals)
    if(q.unlock)assert.ok(p.ownedHeroes.includes(q.unlock))
    assert.equal(claim(p,run),false)
    const restored=decode(JSON.stringify(p))
    assert.equal(claim(restored,run),false)
    assert.deepEqual(restored,p)
    p=restored
  }
  for(const id of artIds)buyArt(p,id)
  equip(p,'frost')
  assert.deepEqual(new Set(p.ownedArts),new Set(artIds))
  assert.deepEqual(new Set(p.ownedHeroes),new Set(heroIds))
  assert.equal(p.skin,'frost')
  assert.deepEqual({wins:p.wins,cleared:p.cleared},initial)
  assert.equal(p.receipts.length,0)
  assert.equal(p.completed.length,missions.length)
})

test('an interrupted recipe cannot be completed across strings or rewarded on a failed attempt',()=>{
  const p=fresh()
  const q=find('triple')
  const late=play(q,t=>t===0||t===45?light:[],{},54)
  assert.equal(late.run.count,1)
  const wrong=play(q,sequence(light,heavy),{},30)
  assert.equal(wrong.run.count,0)
  assert.match(wrong.run.feedback,/순서/)
  assert.equal(claim(p,wrong.run),false)
  assert.deepEqual(p,fresh())
  const retry=play(q,drills.triple())
  assert.ok(claim(p,retry.run))
  assert.equal(claim(p,play(q,drills.triple()).run),false)
  assert.equal(p.coins,q.coins)
})

test('a paid fighter and a subsequent mission unlock share one ownership entry',()=>{
  const p=fresh()
  for(let i=0;i<2;i++)settle(p,i,true,false)
  selectHero(p,'reed')
  const {run}=play(find('triple'),drills.triple(),{hero:p.hero})
  assert.ok(claim(p,run))
  assert.equal(p.ownedHeroes.filter(h=>h==='reed').length,1)
  assert.equal(decode(JSON.stringify(p)).hero,'reed')
})

test('wrong character, gear, skill slot or sparring partner fail before any reward',()=>{
  for(const [id,options] of [
    ['bare',{gear:'boots'}],['kite',{hero:'ink'}],['quake',{arts:['rush','rise']}],
    ['bare',{practice:true}],['air',{drill:'strike'}],['healthy',{rival:0}]
  ] as [string,Partial<MatchOptions>][]){
    const {run}=play(find(id),()=>[],options,1)
    assert.ok(run.failed,id)
    assert.equal(claim(fresh(),run),false)
  }
})

test('timeout, health threshold, plain victory without the required parry and defeat cannot pay',()=>{
  const timeout=play(find('speed'),()=>['guard'])
  assert.equal(timeout.run.feedback,'시간 초과')
  const wounded=play(find('healthy'),()=>[])
  assert.equal(wounded.run.feedback,'체력 조건 미달')
  const defeat=play(find('bare'),()=>[])
  assert.equal(defeat.match.winner,1)
  const basic=new MissionRun(find('healthy'))
  const plain=play(find('eclipse'),(t,_,m)=>challenge(t,basic,m))
  assert.equal(plain.match.winner,0)
  for(const {run} of [timeout,wounded,defeat,plain]){
    assert.ok(run.failed)
    assert.equal(claim(fresh(),run),false)
  }
})

test('shared lessons work with every fighter and each equipment choice',()=>{
  for(const q of missions.filter(m=>m.drill&&!m.hero)){
    for(const hero of heroIds){
      for(const gear of ['none','boots','wraps','charm'] as const){
        const {run}=play(q,drills[q.id](),{hero,gear})
        assert.ok(run.done,[q.id,hero,gear].join('/'))
      }
    }
  }
})

test('the art lessons also accept a deliberately reversed A/B loadout',()=>{
  for(const q of missions){
    if(!q.art)continue
    const route=drills[q.id]()
    const {run}=play(q,(t,r,m)=>{
      const keys=route(t,r,m)
      if(!keys.includes('tech'))return keys
      return keys.includes('down')?['tech']:['down','tech']
    },{arts:q.art==='rise'?[q.art,null]:[null,q.art]})
    assert.ok(run.done,q.id)
  }
})

test('near misses and easier substitute moves do not pay the stated technique rewards',()=>{
  const misses=[
    play(find('parry'),drills.counter(),{arts:['counter','rise']}),
    play(find('throw'),t=>t<36?['left']:t===37?['grab']:[]),
    play(find('escape'),t=>t===65?['grab']:[]),
    play(find('crush'),t=>t===0?heavy:t===53?['tech']:[],{arts:['pierce','rise']}),
    play(find('guard'),t=>t===90?heavy:['guard'],{},128),
    play(find('jump'),t=>t===0?['up']:[]),
    play(find('intercept'),t=>t===0?['down','heavy']:[]),
    play(find('reed'),t=>t===0?heavy:[])
  ]
  const p=fresh()
  for(const {run} of misses){
    assert.equal(run.done,false,run.mission.id)
    assert.equal(claim(p,run),false)
  }
  assert.deepEqual(p,fresh())
})
