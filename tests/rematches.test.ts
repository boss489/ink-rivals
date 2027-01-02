import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Match,ROUND_TICKS} from '../src/combat'
import {fresh,decode,Profiles,SAVE_KEY,settle} from '../src/progress'
import {blankRematches,contracts,nextRematch,rankCoins,recordRematch,Rematch} from '../src/rematches'
import {heroIds} from '../src/roster'
import {rivals} from '../src/story'
import type {HitEvent} from '../src/types'
import {rematchPlay} from './rematch-play'

test('all 60 free matchups can earn gold by actual inputs without borrowing inventory or clearing story',()=>{
  const p=fresh(),story=structuredClone(rivals)
  assert.equal(new Set(contracts.map(c=>c.rival)).size,6)
  assert.equal(heroIds.length,10)
  for(const [i,c] of contracts.entries()){
    assert.notDeepEqual(c.rematch.opening,rivals[c.rival].plan)
    assert.notDeepEqual(c.rematch.phase,rivals[c.rival].phase)
    for(const hero of heroIds){
      const {run,events}=rematchPlay(i,hero)
      assert.equal(run.rank,3,c.title+' '+hero)
      assert.equal(run.match.enraged,true)
      assert.equal(run.match.player.hero,hero)
      assert.deepEqual(run.match.options.arts,['rush','rise'])
      assert.equal(run.match.options.gear,'none')
      assert.ok(events.some(e=>e.kind==='ko'&&e.target===1))
      assert.equal(recordRematch(p,run),hero==='ink'?rankCoins*3:0)
      assert.equal(recordRematch(p,run),0)
    }
  }
  assert.deepEqual(rivals,story)
  assert.deepEqual(p,{...fresh(),coins:180,rematches:contracts.map(()=>heroIds.map(()=>3))})
  assert.deepEqual(decode(JSON.stringify(p)),p)
  assert.equal(nextRematch(p,'ink'),undefined)
})

test('rematch movement and phase changes stay out of ordinary fights',()=>{
  const story=new Match({rival:0,gear:'none'}),duel=new Rematch(0,'ink').match
  for(const m of [story,duel]){
    m.enemy.hp=Math.floor(m.enemy.maxHp/2)
    const events:HitEvent[]=[]
    for(let i=0;i<160;i++)events.push(...m.step({held:new Set(),pressed:new Set()}))
    assert.equal(m.enraged,m===duel)
    assert.equal(events.find(e=>e.kind==='hit'&&e.target===0)?.move,m===duel?'slide':'heavy')
  }
  assert.throws(()=>new Rematch(-1,'ink'),RangeError)
  assert.throws(()=>new Rematch(0,'unknown' as never),RangeError)
})

const hit:HitEvent={kind:'hit',move:'heavy',target:1,x:0,y:0,damage:8}
test('only clean contacts count, multi-hit attacks cannot inflate variety, and a throw must land',()=>{
  const variety=new Rematch(0,'blade')
  variety.update([{...hit,kind:'guard'},{...hit,kind:'break'},{...hit,target:0},{...hit,armor:true}])
  assert.equal(variety.count,0)
  variety.update([{...hit,phase:0},{...hit,phase:1},hit])
  assert.equal(variety.count,1)
  const grappler=new Rematch(1,'lock')
  grappler.update([{...hit,kind:'catch',move:'grab'},{...hit,kind:'tech',move:'grab'},hit])
  assert.equal(grappler.count,0)
  grappler.update([{...hit,move:'airGrab'}])
  assert.equal(grappler.achieved,true)
  const air=new Rematch(4,'kite')
  air.update([{...hit,move:'uppercut'}])
  assert.equal(air.count,0)
  air.match.enemy.height=35
  air.update([hit])
  assert.equal(air.count,1)
})

test('each block or parry buys one response within 90 simulation ticks',()=>{
  const r=new Rematch(5,'ink')
  const block:HitEvent={...hit,kind:'guard',target:0}
  r.update([hit,block]);r.match.tick=91;r.update([hit])
  assert.equal(r.count,0)
  r.update([block]);r.match.tick+=90;r.update([hit,hit])
  assert.equal(r.count,1)
  r.update([{...block,kind:'parry'},hit])
  assert.equal(r.achieved,true)
  assert.equal(r.rank,0)
})

test('a win earns bronze, tactics earn silver, gold needs both a KO and at least half health in that win',()=>{
  const p=fresh()
  const run=new Rematch(1,'ink'),m=run.match
  assert.equal(recordRematch(p,run),0)
  m.winner=1
  assert.equal(recordRematch(p,run),0)
  m.winner=0
  assert.equal(run.rank,1)
  assert.equal(recordRematch(p,run),10)
  const decision=new Rematch(1,'swift')
  decision.update([{...hit,move:'grab'}])
  decision.match.tick=ROUND_TICKS
  decision.match.enemy.hp=10
  decision.match.judgeRound()
  assert.equal(decision.rank,2)
  assert.equal(recordRematch(p,decision),10)
  run.update([{...hit,move:'pushThrow'}])
  m.player.hp=49
  assert.equal(run.rank,2)
  assert.equal(recordRematch(p,run),0)
  m.player.hp=50
  assert.equal(run.rank,3)
  assert.equal(recordRematch(p,run),10)
  assert.equal(recordRematch(decode(JSON.stringify(p)),run),0)
  assert.equal(p.coins,30)
  assert.deepEqual(p.rematches[1].slice(0,2),[3,2])
  assert.deepEqual(nextRematch(p,'ink',1),{index:2,hero:'ink'})
  for(const row of p.rematches)row[0]=3
  assert.deepEqual(nextRematch(p,'ink'),{index:0,hero:'swift'})
})

test('existing v3 profiles keep their ledgers, and stale tabs reload before paying a first reward',()=>{
  const before=fresh()
  settle(before,0,true,false)
  before.trials[0]={ticks:110,hp:92,claimed:3}
  before.gauntlet.trial.ink=2
  before.mastery[0]={ticks:800,hp:61,combo:4,claimed:7}
  const {rematches,...legacy}=before
  let raw=JSON.stringify(legacy)
  const store={getItem:(key:string)=>key===SAVE_KEY?raw:null,setItem:(key:string,v:string)=>{assert.equal(key,SAVE_KEY);raw=v}}
  const a=new Profiles(store),b=new Profiles(store)
  assert.deepEqual(a.current,before)
  assert.equal(raw,JSON.stringify(legacy))
  const {run}=rematchPlay(2,'reed')
  assert.equal(a.update(p=>recordRematch(p,run)),30)
  assert.equal(b.update(p=>recordRematch(p,run)),0)
  before.rematches[2][heroIds.indexOf('reed')]=3
  before.coins+=30
  assert.deepEqual(new Profiles(store).current,before)
})

test('invalid rematch rows never reset a reward ledger or overwrite the stored profile',()=>{
  for(const value of [null,{},[],blankRematches().slice(1),...[-1,4,1.1,'2',null].map(n=>{
    const rows:unknown[][]=blankRematches()
    rows[1][0]=n
    return rows
  })]){
    const raw=JSON.stringify({...fresh(),rematches:value})
    assert.throws(()=>decode(raw),/rematch/)
    const s=new Profiles({getItem:()=>raw,setItem:()=>assert.fail('overwrote save')})
    assert.ok(s.temporary)
    s.update(p=>p.coins++)
  }
})
