import assert from 'node:assert/strict'
import {test} from 'node:test'
import {fresh,decode,Profiles,SAVE_KEY,LEGACY_SAVE_KEY,settle,recordMastery,claimMastery,masteryBonus,buyArt,slotArt,recordHeroWin} from '../src/progress'
const storage=(old:string,newRaw?:string)=>{
 const data=new Map([[LEGACY_SAVE_KEY,old],...(newRaw===undefined?[]:[[SAVE_KEY,newRaw] as [string,string]])])
 return {data,getItem:(k:string)=>data.get(k)??null,setItem:(k:string,v:string)=>{data.set(k,v)}}
}
function legacy(){
 const p=fresh()
 for(let i=0;i<4;i++){settle(p,i,true,false);recordMastery(p,i,true,false,900+i*10,80,4);if(i===0)claimMastery(p)}
 buyArt(p,'wheel');slotArt(p,0,'wheel');p.sound=false;p.soundLevel=75;p.musicLevel=35;p.controls='joystick'
 const {heroWins,gauntlet,...old}=p
 return JSON.stringify({...old,version:1,mastery:old.mastery.slice(0,4)})
}
test('migrate v1 into separate v2 key, claimed medals and arts survive, rollback and reupgrade preserve independent snapshots',()=>{
 const raw=legacy(),store=storage(raw),old=JSON.parse(raw),profile=new Profiles(store)
 assert.equal(profile.temporary,false);assert.equal(old.version,1);assert.equal(profile.current.version,2)
 assert.equal(store.getItem(LEGACY_SAVE_KEY),raw)
 assert.deepEqual(profile.current.mastery.slice(0,4),old.mastery)
 assert.deepEqual(profile.current.arts,['wheel','rise']);assert.equal(profile.current.soundLevel,75);assert.equal(profile.current.musicLevel,35)
 assert.equal(profile.current.cleared,4)
 const bonus=masteryBonus(profile.current);assert.equal(bonus,225);assert.equal(profile.update(claimMastery),bonus)
 assert.equal(profile.update(claimMastery),0)
 profile.update(p=>{settle(p,4,true,false);recordHeroWin(p,4,'ink',true,false);recordMastery(p,4,true,false,980,72,3)})
 const result=structuredClone(profile.current);assert.equal(result.cleared,5);assert.equal(result.heroWins[4],1)
 assert.equal(store.getItem(LEGACY_SAVE_KEY),raw)
 // Old build modifies only its own original format; v2 remains authoritative.
 store.setItem(LEGACY_SAVE_KEY,JSON.stringify({...old,coins:old.coins+40,wins:old.wins+1}))
 assert.deepEqual(new Profiles(store).current,result)
 assert.equal(new Profiles(store).update(claimMastery),50)
})
test('malformed v2 never falls back to a valid v1 and never overwrites either',()=>{
 const raw=legacy()
 for(const corrupt of ['{broken',raw]){
  const store=storage(raw,corrupt),profile=new Profiles(store)
  assert.ok(profile.temporary);assert.equal(profile.current.cleared,0)
  profile.update(p=>settle(p,0,true,false))
  assert.equal(store.getItem(SAVE_KEY),corrupt);assert.equal(store.getItem(LEGACY_SAVE_KEY),raw)
 }
})
test('missing mandatory v2 ledgers are corruption rather than resetting one-time rewards',()=>{
 const p=fresh()
 for(const field of ['mastery','heroWins','gauntlet'] as const){
  const raw=JSON.stringify({...p,[field]:undefined})
  assert.throws(()=>decode(raw))
 }
})
test('legacy import failure preserves the old save and imported session progress',()=>{
 const raw=legacy(),store=storage(raw)
 store.setItem=()=>{throw Error('quota')}
 const profile=new Profiles(store)
 assert.equal(profile.temporary,true);assert.equal(profile.current.cleared,4)
 profile.update(p=>settle(p,4,true,false));assert.equal(profile.current.cleared,5)
 assert.equal(store.getItem(LEGACY_SAVE_KEY),raw);assert.equal(store.getItem(SAVE_KEY),null)
})
