import test from 'node:test'
import assert from 'node:assert/strict'
import {heroIds,heroes} from '../src/roster'
import {fresh,Profiles,decode,SAVE_KEY,settle} from '../src/progress'
import {rivals,roundCount} from '../src/story'
import {TrialRun,trials,trialOpen,stars,recordTrial,claimTrials,trialBonus,starCoins} from '../src/trials'
import {trialPlay,slowRange} from './trial-play'

for(const [i,t] of trials.entries())test('no-purchase clear and defeat / '+t.rule,()=>{
  const {run,events}=trialPlay(i)
  const m=run.match
  assert.equal(heroes[t.hero].cost,0)
  assert.equal(m.options.gear,'none')
  assert.deepEqual(m.options.arts,['rush','rise'])
  assert.equal(m.options.practice,undefined)
  assert.equal(m.options.training,undefined)
  assert.ok(run.won,run.failure)
  assert.ok(m.tick<=t.fast*60)
  assert.equal(m.player.hp,t.hp??m.player.maxHp)
  const hits=events.filter(e=>e.kind==='hit'&&e.target===1)
  const defended=events.filter(e=>e.target===0)
  switch(t.rule){
    case 'range':assert.deepEqual(hits.map(e=>e.weapon),['staff','staff']);break
    case 'crosscut':
      assert.deepEqual(hits.map(e=>e.move),['heavy','heavy','jab','signature'])
      assert.deepEqual(hits.slice(0,2).map(e=>e.phase),[0,1])
      assert.ok(m.player.launched);break
    case 'guard':assert.deepEqual(defended.filter(e=>e.kind==='guard').map(e=>e.move),['quake','advanceKick','quake']);break
    case 'reverse':assert.deepEqual(hits.map(e=>e.move),['reverseThrow','pushThrow']);assert.equal(m.player.face,-1);break
    case 'parry':assert.ok(defended.some(e=>e.kind==='parry'));assert.equal(hits[0].move,'rush');break
    case 'escape':assert.ok(defended.some(e=>e.kind==='tech'));assert.equal(hits[0].move,'grab');break
    case 'counter':assert.equal(hits.filter(e=>e.counter).length,2);break
    case 'air':assert.deepEqual(hits.map(e=>e.move),['uppercut','airGrab']);assert.equal(m.enemy.height,0);break
    case 'gate':assert.equal(m.boundary.travel,1);assert.ok(events.some(e=>e.kind==='breach'&&e.move==='eject'));break
    case 'dodge':assert.ok(defended.some(e=>e.kind==='dodge'&&e.move==='smash'));assert.ok(hits.length);break
    case 'finish':assert.equal(hits.at(-1)?.move,'special');assert.equal(m.winner,0);break
    case 'boss':assert.ok(m.enraged);assert.equal(m.winner,0);assert.equal(m.player.hp,45);break
  }
  const loss=trialPlay(i,[]).run
  assert.ok(!loss.won&&loss.failure)
  assert.equal(loss.match.winner,1)
  assert.equal(recordTrial(fresh(),loss),false)
})

test('unfinished objectives do not count, including non-qualifying contacts and a late punish',()=>{
  const close=trialPlay(0,[[43,3,'heavy'],[103,3,'heavy']])
  assert.equal(close.events.filter(e=>e.kind==='hit'&&e.target===1).length,2)
  assert.equal(close.run.count,0)
  const timeout=trialPlay(0,[[0,1800,'guard']]).run
  assert.equal(timeout.match.tick,18*60)
  assert.ok(timeout.match.player.hp>0&&!timeout.won)
  assert.match(timeout.failure,/제한 시간/)
  const late=trialPlay(4,[[55,3,'guard'],[90,3,'tech']])
  assert.ok(late.events.some(e=>e.kind==='parry'))
  assert.ok(late.events.some(e=>e.kind==='hit'&&e.target===1))
  assert.ok(!late.run.won)
  const guard=trialPlay(2,[[53,19,'down','guard'],[156,19,'down','guard']])
  assert.ok(guard.events.some(e=>e.kind==='guard'))
  assert.equal(guard.run.count,0)
  const first=trialPlay(6,[[52,4,'right','light']])
  assert.ok(first.events.some(e=>e.target&&e.counter))
  assert.equal(first.run.count,0)
  assert.equal(recordTrial(fresh(),new TrialRun(0)),false)
})

test('a regular KO fails the special finish and a missed dodge does not open a punish window',()=>{
  const {run,events}=trialPlay(10,undefined,false)
  assert.equal(run.match.winner,0)
  assert.ok(events.some(e=>e.kind==='ko'&&e.move!=='special'))
  assert.ok(run.failure&&!run.won)
  const early=trialPlay(9,[[48,2,'right'],[56,2,'right'],[97,2,'light']])
  assert.ok(!early.events.some(e=>e.kind==='dodge'&&e.target===0))
  assert.ok(!early.run.won)
})

test('all tiers open from free wins alone, no grinding, no campaign or inventory side effects',()=>{
  let p=fresh()
  assert.equal(trials.length,12)
  assert.equal(new Set(trials.map(t=>t.rule)).size,12)
  assert.equal(new Set(trials.map(t=>t.rival)).size,12)
  assert.ok(!trialOpen(p,-1)&&!trialOpen(p,12)&&!trialOpen(p,4))
  assert.equal(recordTrial(p,trialPlay(4).run),false)
  for(const i of [0,2,4,7,11,1,3,5,6,8,9,10]){
    assert.ok(trialOpen(p,i))
    const {run}=trialPlay(i)
    assert.ok(recordTrial(p,run))
    if(i===0)assert.ok(!trialOpen(p,4))
    if(i===4)assert.ok(!trialOpen(p,8))
    assert.equal(stars(p.trials[i],i),3)
    assert.equal(recordTrial(p,run),false)
    p=decode(JSON.stringify(p))
  }
  assert.deepEqual({...p,trials:fresh().trials},fresh())
  assert.equal(claimTrials(p),36*starCoins)
  assert.equal(claimTrials(decode(JSON.stringify(p))),0)
})

test('a pre-trials full v3 profile survives reload and a second reader cannot reclaim stars',()=>{
  const p=fresh()
  for(let i=0;i<rivals.length;i++)for(let round=0;round<roundCount(i);round++)settle(p,i,true,false,round)
  p.heroWins.fill(2**heroIds.length-1)
  p.mastery=p.mastery.map(()=>({ticks:777,hp:89,combo:5,claimed:7}))
  p.gauntlet.marathon.lock=5;p.seals=[12,67];p.controls='joystick'
  p.ownedHeroes=[...heroIds];p.hero='kite';p.ownedArts.push('wheel');p.arts=['wheel','rise']
  p.presented=67;p.cinematics=false;p.receipts=[{sku:'inkrivals.starter.v1',transactionId:'old-100'}]
  let raw=JSON.stringify({...p,trials:undefined})
  const storage={getItem:(k:string)=>k===SAVE_KEY?raw:null,setItem:(k:string,v:string)=>{assert.equal(k,SAVE_KEY);raw=v}}
  const a=new Profiles(storage),b=new Profiles(storage)
  assert.deepEqual(a.current,p)
  assert.equal(trialBonus(a.current),0)
  const slow=trialPlay(0,slowRange).run,fast=trialPlay(0).run
  a.update(q=>recordTrial(q,slow))
  assert.equal(b.update(claimTrials),2*starCoins)
  assert.equal(a.update(claimTrials),0)
  b.update(q=>recordTrial(q,fast))
  assert.equal(a.update(claimTrials),starCoins)
  b.update(q=>recordTrial(q,slow))
  assert.equal(b.update(claimTrials),0)
  const next=new Profiles(storage).current
  assert.equal(next.trials[0].ticks,fast.match.tick)
  assert.deepEqual({...next,trials:p.trials},{...p,coins:p.coins+3*starCoins})
})

test('damaged ledgers and impossible progression cannot be silently reset for another payout',()=>{
  const p=fresh()
  recordTrial(p,trialPlay(0,slowRange).run)
  const [r,...rest]=p.trials
  for(const trials of [null,{},[],rest,[null,...rest],[...p.trials,r],...[
    {ticks:-1},{ticks:1},{ticks:1.5},{ticks:1081},{hp:0},{hp:93},{hp:1.5},{claimed:3},{claimed:-1},{claimed:.5},{ticks:0}
  ].map(patch=>[{...r,...patch},...rest]),[...p.trials.slice(0,4),r,...p.trials.slice(5)]]){
    const raw=JSON.stringify({...p,trials})
    assert.throws(()=>decode(raw),/trial/)
    const profile=new Profiles({getItem:()=>raw,setItem:()=>assert.fail('corrupt profile overwritten')})
    assert.ok(profile.temporary)
    profile.update(claimTrials)
  }
})
