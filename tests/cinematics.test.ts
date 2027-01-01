import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Playback,available,conclusion,entrance,filmFor,scenes,scripts,takeEntrance} from '../src/cinematics'
import {actIndex,acts,actStart,isBoss,rivals,roundCount,storyLength} from '../src/story'
import {Profiles,SAVE_KEY,buyArt,decode,fresh,fulfill,products,settle,slotArt} from '../src/progress'
import {gallery} from '../src/ui'

function progressed(n:number){
  const p=fresh()
  for(let id=0;id<n;id++)for(let i=0;i<roundCount(id);i++)settle(p,id,true,false,i)
  return p
}

test('180 victories unlock exactly 10 openings, 10 boss entrances and 10 conclusions, without changing rewards',()=>{
  let p=fresh(),wins=0
  const played:string[]=[]
  for(let id=0;id<storyLength;id++){
    const act=actIndex(id)
    const script=takeEntrance(p,id)
    if(script)played.push(script.kind+script.act)
    assert.equal(script?.kind,id===actStart(act)?'opening':isBoss(id)?'boss':undefined)
    assert.equal(takeEntrance(p,id),undefined)
    assert.equal(takeEntrance(p,id+1),undefined)
    assert.equal(takeEntrance(p,id-1),undefined)
    assert.equal(available(p,act,'ending'),false)
    assert.equal(available(p,act,'boss'),isBoss(id))
    assert.equal(available(p,act,'opening'),true)
    for(let i=0;i<roundCount(id);i++){
      p=decode(JSON.stringify(p))
      assert.equal(entrance(p,id),undefined)
      const first=settle(p,id,true,false,i).first
      wins++
      const end=conclusion(p,id,first)
      assert.equal(!!end,isBoss(id)&&i===roundCount(id)-1)
      if(end)played.push(end.kind+end.act)
    }
    assert.equal(available(p,act,'ending'),isBoss(id))
  }
  assert.equal(wins,180)
  assert.deepEqual(played,acts.flatMap((_,a)=>scenes.map(k=>k+a)))
  assert.deepEqual(p,{...progressed(storyLength),presented:storyLength-1})
  assert.equal(p.wins,68)
})

test('v1, v2 and existing v3 skip the current entry and keep old chapters replayable, including after all clear',()=>{
  for(const [version,n] of [[1,4],[2,12],[3,0],[3,3],[3,19],[3,67],[3,68]]){
    const p=progressed(n)
    if(n){
      fulfill(p,{status:'success',receipt:{sku:products[0].sku,transactionId:'receipt-1'}})
      buyArt(p,'wheel');slotArt(p,0,'wheel')
    }
    const old={...p,version,cinematics:undefined,presented:undefined}
    if(version===2){
      old.mastery=old.mastery.slice(0,12)
      old.heroWins=old.heroWins.slice(0,12)
    }
    const loaded=decode(JSON.stringify(old))
    assert.deepEqual(loaded,{...p,presented:n})
    assert.equal(entrance(loaded,n),undefined)
    for(let id=0;id<n;id++)assert.equal(takeEntrance(loaded,id),undefined)
    if(n===68)for(let act=0;act<10;act++)assert.doesNotMatch(gallery(loaded,actStart(act)),/disabled/)
    if(n===12){
      assert.equal(available(loaded,4,'opening'),false)
      for(let id=12;id<19;id++)for(let i=0;i<3;i++)settle(loaded,id,true,false,i)
      assert.equal(takeEntrance(loaded,19)?.kind,'boss')
    }
  }
})

test('entering once survives a skip or reload, opt-out and checkpoint retries never queue a film',()=>{
  let raw=JSON.stringify(progressed(19))
  const store={getItem:(k:string)=>k===SAVE_KEY?raw:null,setItem:(_:string,s:string)=>{raw=s}}
  const a=new Profiles(store),b=new Profiles(store)
  assert.equal(a.update(p=>takeEntrance(p,19))?.rival,19)
  assert.equal(b.update(p=>takeEntrance(p,19)),undefined)
  assert.equal(new Profiles(store).update(p=>takeEntrance(p,19)),undefined)
  const p=progressed(19)
  p.cinematics=false
  assert.equal(takeEntrance(p,19),undefined)
  p.cinematics=true
  assert.equal(takeEntrance(p,19),undefined)
  assert.equal(available(p,3,'boss'),true)
  const retry=progressed(19)
  settle(retry,19,false,false)
  assert.equal(entrance(retry,19),undefined)
  settle(retry,19,true,false)
  assert.equal(entrance(retry,19),undefined)
  settle(retry,19,true,false,1)
  retry.cinematics=false
  assert.equal(conclusion(retry,19,settle(retry,19,true,false,2).first),undefined)
  retry.cinematics=true
  assert.equal(conclusion(retry,19,settle(retry,19,true,false,2).first),undefined)
  assert.equal(conclusion(retry,19,settle(retry,19,true,true,2).first),undefined)
  assert.equal(available(retry,3,'ending'),true)
})

test('all films have three timed readable shots, pause and auto finish without touching the profile',()=>{
  const p=progressed(storyLength)
  const original=structuredClone(p)
  assert.equal(scripts.length,acts.length)
  assert.equal(new Set(scripts.map(s=>s.strike)).size,10)
  for(const [act] of acts.entries())for(const kind of scenes){
    const film=filmFor(act,kind)
    assert.equal(actIndex(film.rival),act)
    assert.equal(isBoss(film.rival),kind!=='opening')
    assert.equal(available(p,act,kind),true)
    assert.ok(film.duration>=5000&&film.duration<=15000)
    assert.ok(film.lines.every(s=>s.length>0&&s.length<=32))
    const playback=new Playback(film)
    for(let shot=0;shot<3;shot++){
      assert.equal(playback.shot,shot)
      assert.equal(playback.fraction,0)
      playback.paused=true
      assert.equal(playback.advance(99999),false)
      assert.equal(playback.fraction,0)
      playback.paused=false
      assert.equal(playback.advance(film.shotMs-1),false)
      assert.equal(playback.shot,shot)
      assert.equal(playback.advance(1),shot===2)
    }
    assert.equal(playback.ms,film.duration)
    assert.ok(rivals[film.rival])
  }
  assert.deepEqual(p,original)
})

test('damaged optional metadata cannot reset earned balances, bypass locks or invalidate progress',()=>{
  const before=progressed(20)
  for(const presented of [null,-2,100,'19',20.5]){
    const loaded=decode(JSON.stringify({...before,presented,cinematics:1}))
    assert.deepEqual(loaded,{...before,presented:20})
    assert.equal(available(loaded,4,'boss'),false)
    assert.equal(available(loaded,4,'ending'),false)
  }
})
