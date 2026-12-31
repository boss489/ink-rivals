import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Match} from '../src/combat'
import {arts,heroIds, type ArtId} from '../src/roster'
import {buyArt,decode,fresh,slotArt} from '../src/progress'
import type {Action,HitEvent,Input,MatchOptions} from '../src/types'
const input=(...actions:Action[]):Input=>({held:new Set(actions),pressed:new Set(actions)})
const idle=input()
const run=(m:Match,n:number)=>{const events:HitEvent[]=[];for(let i=0;i<n;i++)events.push(...m.step(idle));return events}
const dummy=(options:Partial<MatchOptions>={})=>new Match({rival:0,gear:'none',practice:true,training:{infiniteHealth:true,stationary:true},...options})
const contact=(events:HitEvent[])=>events.filter(e=>e.kind==='hit'&&e.target===1)
const cases=[['wheel','airTrio',3],['vault','airVault',2],['meteor','airMeteor',2]] as const
test('purchase and equip in either slot unlocks every air route for all five styles, at rise/apex/descent',()=>{
  for(const [id,move,hits] of cases)for(const hero of heroIds)for(const slot of [0,1] as const)for(const delay of [5,18,31]){
    const p=fresh(),art=arts[id],currency=art.gems?'crystals':'coins'
    p[currency]=art.cost
    slotArt(p,slot,id)
    assert.notEqual(p.arts[slot],id)
    buyArt(p,id)
    assert.equal(p[currency],0)
    assert.notEqual(p.arts[slot],id)
    slotArt(p,slot,id)
    const saved=decode(JSON.stringify(p))
    const m=dummy({hero,arts:saved.arts})
    m.step(input('up'));run(m,delay)
    assert.ok(m.player.height>18)
    const first=m.step(slot?input('down','tech'):input('tech'))
    assert.equal(first.filter(e=>e.kind==='cast')[0]?.move,move)
    assert.equal(m.player.cooldowns[slot],art.cooldown)
    assert.equal(m.player.cooldowns[1-slot],0)
    const landed=run(m,110),hit=contact(landed)
    assert.deepEqual(hit.map(e=>[e.move,e.phase]),Array.from({length:hits},(_,n)=>[move,n]),hero+' '+id+' '+slot+' '+delay)
    assert.ok(hit.every(e=>e.damage>0))
    assert.equal(m.player.height,0)
    assert.equal(m.player.airStrike,null)
    assert.equal(m.enemy.hp,m.enemy.maxHp)
    assert.ok(m.player.cooldowns[slot]>0)
  }
})
test('unequipped arts and ordinary high chase preserve previous rules',()=>{
  for(const arts of [['rush','rise'],[null,null]] as const){
    const m=dummy({arts:[...arts]})
    m.step(input('up'));run(m,9)
    const ev=[...m.step(input('tech')),...run(m,35)]
    assert.equal(ev.some(e=>e.kind==='cast'||e.kind==='hit'),false)
    assert.deepEqual(m.player.cooldowns,[0,0])
  }
  const high=dummy({arts:['wheel','meteor']})
  high.step(input('down','heavy'))
  let hits:HitEvent[]=[]
  for(let i=0;i<70&&!hits.length;i++)hits.push(...contact(high.step(idle)))
  assert.equal(hits[0].move,'uppercut')
  high.step(input('up','tech'));hits=contact(run(high,50))
  assert.equal(hits[0].move,'soar')
  assert.deepEqual(high.player.cooldowns,[0,0])
})
test('after uppercut and air kick, bought route is a real airborne juggle',()=>{
  for(const [id,move,n] of cases){
    const m=dummy({arts:[id,null]})
    m.step(input('down','heavy'))
    let hits:HitEvent[]=[],stage=0
    for(let i=0;i<135;i++){
      let action=idle
      if(stage===0&&hits.some(e=>e.move==='uppercut')){action=input('up','light');stage++}
      if(stage===1&&hits.some(e=>e.move==='airKick')){action=input('tech');stage++}
      const e=contact(m.step(action))
      if(e.some(x=>x.move===move))assert.ok(m.player.height>0)
      hits.push(...e)
    }
    assert.deepEqual(hits.map(x=>x.move),['uppercut','airKick',...Array(n).fill(move)])
    assert.equal(m.player.height,0)
    assert.equal(m.enemy.height,0)
    assert.ok(m.player.combo<=8)
  }
})
test('confirmed ground arts and optional twin-kick spike',()=>{
  for(const [art,n,follow] of [['flurry',3,'flurryEnd'],['slide',1,'slideEnd'],['vault',2,'skyFall']] as const){
    const m=dummy({arts:[art,null]})
    if(art==='vault'){m.step(input('up'));run(m,9)}
    m.step(input('tech'))
    const hits:HitEvent[]=[];let sent=false
    for(let i=0;i<100;i++){
      let action=idle
      if(!sent&&hits.length===n){action=input('heavy');sent=true}
      hits.push(...contact(m.step(action)))
    }
    assert.deepEqual(hits.map(e=>e.move),[...Array(n).fill(art==='vault'?'airVault':art),follow])
    assert.ok(m.player.cooldowns[0]>0)
  }
})
test('misses land without teleport or recast',()=>{
  const m=dummy({arts:['wheel',null]});m.enemy.x=850
  m.step(input('up'));run(m,9)
  const ev=[...m.step(input('tech')),...run(m,17),...m.step(input('tech')),...run(m,100)]
  assert.equal(ev.filter(e=>e.kind==='cast').length,1)
  assert.equal(contact(ev).length,0)
  assert.equal(m.player.height,0)
})
test('twin-kick spike tracks the rising target even from a low or late jump',()=>{
  for(const hero of heroIds)for(const slot of [0,1] as const)for(const delay of [5,7,18,29,31]){
    const m=dummy({hero,arts:slot?['rush','vault']:['vault','rise']})
    m.step(input('up'));run(m,delay);m.step(slot?input('down','tech'):input('tech'))
    const hits:HitEvent[]=[];let sent=false
    for(let n=0;n<100;n++){
      let action=idle
      if(!sent&&hits.length===2){action=input('heavy');sent=true}
      hits.push(...contact(m.step(action)))
    }
    assert.deepEqual(hits.map(e=>e.move),['airVault','airVault','skyFall'],hero+' '+slot+' '+delay)
  }
})
