import {test} from 'node:test'
import assert from 'node:assert/strict'
import {decode,equip,fresh,Profiles,selectHero,settle,type Profile} from '../src/progress'
import {available,choices,lookFor,motifs,resetLook,slots,toolFor,tryOn,wear,type Look} from '../src/wardrobe'
import {heroes,heroIds} from '../src/roster'
import {drawFighter,strikePoint} from '../src/fighter'
import {Match} from '../src/combat'
import type {Action,Input} from '../src/types'

const load=(p:Profile)=>decode(JSON.stringify(p),3)
const clear=(p:Profile,n:number)=>{while(p.cleared<n)settle(p,p.cleared,true,false)}
test('35 new pieces, five finishes per compatible slot, with a free choice before any wins',()=>{
  const p=fresh(),catalog=new Map()
  for(const hero of heroIds)for(const slot of slots){
    const items=choices(hero,slot)
    if(slot==='dye')continue
    assert.deepEqual(items.slice(1).map(x=>x.value),motifs)
    assert.equal(items.slice(1).filter(x=>available(p,x)).length,2)
    for(const item of items.slice(1))catalog.set(item.id,item)
  }
  assert.equal(catalog.size,35)
  assert.equal([...catalog.values()].filter(x=>x.cost).length,14)
  assert.equal([...catalog.values()].filter(x=>x.clears).length,7)
})
test('preview, insufficient balance, incompatible tools and unmet milestones never grant or charge',()=>{
  const p=fresh()
  for(const hero of heroIds)for(const slot of slots)for(const item of choices(hero,slot)){
    tryOn(lookFor(p,hero),slot,item)
  }
  for(const id of ['staff-wave','seal-wave','head-sun','constructor','__proto__','cuffs-lotus','cuffs-bamboo'])wear(p,'tool',id,true)
  assert.deepEqual(p,fresh())
  clear(p,1)
  wear(p,'head','head-lotus')
  assert.equal(lookFor(p,p.hero).head,'lotus')
  assert.equal(p.coins,90)
  wear(p,'tool','cuffs-snow')
  assert.equal(lookFor(p,p.hero).tool,undefined)
  wear(p,'tool','cuffs-snow',true)
  assert.equal(p.coins,30)
  wear(p,'outfit','outfit-snow',true)
  assert.equal(p.coins,30)
  wear(p,'back','back-bamboo',true)
  assert.equal(p.coins,0)
  assert.deepEqual(load(p),p)
})
test('all ten independently retain slots and dye through selection and reset, compatible purchases shared once',()=>{
  let p=fresh()
  clear(p,4)
  const expected=new Map()
  for(const [i,h] of heroIds.entries()){
    selectHero(p,h)
    assert.equal(p.hero,h)
    for(const slot of slots.slice(0,4)){
      const item=choices(h,slot)[[1,2,5][(i+slots.indexOf(slot))%3]]
      wear(p,slot,item.id)
      assert.equal(lookFor(p,h)[slot],item.value)
    }
    if(toolFor(h)==='cuffs')wear(p,'tool','cuffs-snow',true)
    if(i%2)equip(p,'frost')
    expected.set(h,structuredClone(lookFor(p,h)))
    p=load(p)
  }
  assert.deepEqual(p.wardrobe?.owned,['cuffs-snow'])
  assert.equal(p.coins,10)
  assert.equal(p.crystals,0)
  for(const h of heroIds){
    selectHero(p,h)
    assert.equal(p.skin,expected.get(h).dye)
    assert.deepEqual(lookFor(p,h),expected.get(h))
  }
  wear(p,'head','default')
  assert.equal(lookFor(p,'seal').head,undefined)
  assert.equal(lookFor(p,'seal').tool,expected.get('seal').tool)
  resetLook(p)
  assert.deepEqual(lookFor(load(p),'seal'),{dye:'jade'})
  for(const h of heroIds.slice(0,-1))assert.deepEqual(lookFor(p,h),expected.get(h))
  assert.deepEqual(p.ownedSkins,['jade','frost'])
})
test('old v3 with nine or ten fighters inherits global colour without rewriting inventory or records',()=>{
  for(const nine of [false,true]){
    const p=fresh()
    clear(p,4)
    p.skin='frost';p.ownedSkins.push('frost')
    p.hero='blade';p.controls='joystick';p.sound=false;p.heroWins[0]=257
    p.gauntlet.trial.blade=3;p.rematches[1][8]=2
    equip(p,'charm');equip(p,'finisher')
    p.ownedArts.push('palm');p.arts=['palm','rise']
    const old=structuredClone(p)
    if(nine){
      old.ownedHeroes.pop()
      for(const row of old.rematches)row.pop()
      for(const board of Object.values(old.gauntlet))Reflect.deleteProperty(board,'seal')
    }
    let raw=JSON.stringify(old)
    const db=new Profiles({getItem:()=>raw,setItem:(_,v)=>{raw=v}})
    assert.deepEqual(db.current,p)
    assert.equal(raw,JSON.stringify(old))
    db.update(save=>wear(save,'tool','blade-wave'))
    db.update(save=>wear(save,'dye','jade'))
    db.update(save=>selectHero(save,'seal'))
    assert.deepEqual(db.current,{...p,hero:'seal',wardrobe:{base:'frost',owned:[],looks:{blade:{dye:'jade',tool:'wave'}}}})
  }
})
test('invalid ownership, slot, hero and milestone entries fail closed and preserve the original save',()=>{
  const p=fresh()
  wear(p,'back','back-wave')
  const w=p.wardrobe!
  for(const wardrobe of [null,[],{}, {...w,base:'gold'},{...w,owned:['back-wave']},
    {...w,owned:['head-snow','head-snow']},{...w,owned:['fake']},{...w,owned:null},
    {...w,looks:[]},{...w,looks:{titan:{dye:'jade'}}},{...w,looks:{constructor:{dye:'jade'}}},
    ...[{dye:'frost'},{head:'wave'},{dye:'jade',back:null},{dye:'jade',outfit:'lotus'},
      {dye:'jade',tool:'snow'},{dye:'jade',gear:'boots'},{dye:'jade',head:['sun']}]
      .map(look=>({...w,owned:['staff-snow'],looks:{ink:look}}))]){
    const raw=JSON.stringify({...p,wardrobe})
    assert.throws(()=>decode(raw))
    let writes=0
    const db=new Profiles({getItem:()=>raw,setItem:()=>{writes++}})
    db.update(save=>resetLook(save))
    assert.ok(db.temporary)
    assert.equal(writes,0)
  }
})
test('stale tabs reload before charging and never double spend',()=>{
  let raw=JSON.stringify({...fresh(),coins:30})
  const disk={getItem:()=>raw,setItem:(_:string,v:string)=>{raw=v}}
  const first=new Profiles(disk),second=new Profiles(disk)
  first.update(p=>wear(p,'head','head-bamboo',true))
  second.update(p=>wear(p,'head','head-bamboo',true))
  assert.equal(second.current.coins,0)
  assert.deepEqual(second.current.wardrobe?.owned,['head-bamboo'])
})

const tap=(...keys:Action[]):Input=>({held:new Set(keys),pressed:new Set(keys)})
const idle=tap()
test('drawing equipped normals, guard and long supers preserves contact points, damage, duration and all fighter state',()=>{
  let depth=0
  const c=new Proxy({globalAlpha:1},{get:(obj,key)=>key==='globalAlpha'?obj.globalAlpha:(...args:unknown[])=>{
    if(key==='save')depth++
    if(key==='restore')depth--
    assert.ok(depth>=0&&!args.some(v=>typeof v==='number'&&!Number.isFinite(v)))
  }}) as CanvasRenderingContext2D
  for(const [i,hero] of heroIds.entries())for(const face of [1,-1] as const)for(const key of ['light','heavy','guard','special'] as const){
    const make=()=>{
      const m=new Match({hero,gear:'none',rival:0,practice:true,training:{stationary:true,infiniteHealth:false}})
      m.player.face=face;m.enemy.face=face===1?-1:1
      m.player.x=480-face*40;m.enemy.x=480+face*40
      return m
    }
    const base=make(),dressed=make()
    const look:Look={dye:'frost',head:motifs[i%5],outfit:motifs[(i+1)%5],back:motifs[(i+2)%5],tool:motifs[(i+3)%5]}
    for(let tick=0;tick<180;tick++){
      const input=tick===0||key==='guard'?tap(key):idle
      assert.deepEqual(dressed.step(input),base.step(input))
      drawFighter(c,dressed.player,0,look,tick/60,'none',Math.abs(dressed.enemy.x-dressed.player.x),face<0)
      assert.equal(depth,0)
      const contact=(m:Match)=>strikePoint(m.player,m.enemy,0,tick/60)
      assert.deepEqual(contact(dressed),contact(base))
      assert.deepEqual(dressed.player,base.player)
      assert.deepEqual(dressed.enemy,base.enemy)
    }
    assert.equal(dressed.player.maxHp,heroes[hero].hp)
    if(key!=='guard')assert.ok(dressed.enemy.hp<86)
  }
})
