import {blankRematches,validRematches} from './rematches'
import {blankTrials,validTrials,type TrialRecord} from './trials'
import {blankGauntlet,validGauntlet,type GauntletRecords} from './gauntlet'
import type { Gear, Skin, Skill, TrainingSettings } from './types'
import { heroIds,heroes, arts, type Hero, type ArtId } from './roster'
import { missions } from './missions'

import { rivals, storyLength,roundCount } from './story'
export { rivals } from './story'
export const stages = ['노을 고개','빗속의 도심','월식의 성채']
export const skins: Record<Skin,{name:string, color:string, cost:number, gems?:boolean}> = {
  jade:{name:'청옥', color:'#47ffda', cost:0},
  gold:{name:'금빛', color:'#ffce45', cost:120},
  violet:{name:'자운', color:'#bf89ff', cost:190},
  frost:{name:'서리', color:'#acf0ff', cost:50, gems:true}
}
export const gears: Record<Gear,{name:string, effect:string, cost:number}> = {
  none:{name:'맨손',effect:'기본 능력치',cost:0},
  wraps:{name:'강철 붕대',effect:'타격 피해 +10%',cost:80},
  charm:{name:'수호 부적',effect:'최대 체력 +15',cost:100},
  boots:{name:'질풍 각반',effect:'이동 거리 +20%',cost:100}
}

export const skills:Record<Skill,{name:string, effect:string, cost:number}> = {
  standard:{name:'기본기',effect:'추가 효과 없음',cost:0},
  reversal:{name:'기공 반격',effect:'튕겨 내면 기 28 추가 충전',cost:120},
  finisher:{name:'연환각',effect:'약공격 3연타 막타 위력 +6',cost:140}
}

export const products = [
  {sku:'inkrivals.starter.v1', name:'첫걸음 팩', contents:'코인 150 + 결정 20', coins:150, crystals:20, icon:'box'},
  {sku:'inkrivals.crystals.v1', name:'서리 결정 팩', contents:'결정 50 · 서리 외형 교환 가능', coins:0, crystals:50, icon:'gem'}
] as const

export type Sku = typeof products[number]['sku']
type Receipt = {sku:Sku, transactionId:string}
type Purchase = {status:'success', receipt:Receipt} | {status:'cancel'|'failure'}
export interface BillingProvider {
  purchase(sku:Sku): Promise<Purchase>
}

export class MockBilling implements BillingProvider {
  constructor(private outcome:Purchase['status']){}
  async purchase(sku:Sku): Promise<Purchase> {
    if (this.outcome !== 'success') return {status:this.outcome}
    return {status:'success', receipt:{sku, transactionId:'local-'+sku}}
  }
}

export const LEGACY_SAVE_KEY = 'ink-rivals:profile:v1'
export const PREVIOUS_SAVE_KEY = 'ink-rivals:profile:v2'
export const SAVE_KEY = 'ink-rivals:profile:v3'
const freeHeroes=heroIds.filter(id=>!heroes[id].cost)
type Dojo = {
  hero: Hero
  ownedHeroes: Hero[]
  arts: [ArtId|null, ArtId|null]
  ownedArts: ArtId[]
  completed: string[]
}

function starterKit():Dojo {
  return {hero:'ink',ownedHeroes:[...freeHeroes],arts:['rush','rise'],ownedArts:['rush','rise'],completed:[]}
}

export const MASTERY_BONUS=25
export const HERO_WIN_BONUS=15
export const heroWins=(p:Profile)=>p.heroWins.reduce((n,mask)=>n+Array.from({length:heroIds.length},(_,i)=>Number(!!(mask&(1<<i)))).reduce((a,b)=>a+b,0),0)
export const medalNames=['속전 (20초 이내)','여유 (체력 60% 이상)','연격 (4타 이상)'] as const
export type Mastery={ticks:number|null,hp:number,combo:number,claimed:number}
const blankMastery=():Mastery[]=>rivals.map(()=>({ticks:null,hp:0,combo:0,claimed:0}))
export function medalMask(m:Mastery){
  return (m.ticks!==null&&m.ticks<=1200?1:0)|(m.hp>=60?2:0)|(m.combo>=4?4:0)
}
const countBits=(n:number)=>Number(!!(n&1))+Number(!!(n&2))+Number(!!(n&4))
export const medals=(p:Profile)=>p.mastery.reduce((n,m)=>n+countBits(medalMask(m)),0)
export const masteryBonus=(p:Profile)=>MASTERY_BONUS*p.mastery.reduce((n,m)=>n+countBits(medalMask(m)&~m.claimed),0)
function validMastery(p:Profile){
  return Array.isArray(p.mastery)&&p.mastery.length===rivals.length&&p.mastery.every((m,i)=>m&&
    (m.ticks===null||Number.isSafeInteger(m.ticks)&&m.ticks>0&&m.ticks<=99*60)&&
    Number.isInteger(m.hp)&&m.hp>=0&&m.hp<=100&&Number.isInteger(m.combo)&&m.combo>=0&&m.combo<=8&&
    Number.isInteger(m.claimed)&&m.claimed>=0&&m.claimed<=7&&(m.claimed&~medalMask(m))===0&&
    (i<p.cleared||(m.ticks===null&&m.hp===0&&m.combo===0&&m.claimed===0)))
}
export function recordMastery(p:Profile,rival:number,won:boolean,practice:boolean,ticks:number,hp:number,combo:number,decision=false){
  if(!won||practice||!Number.isInteger(rival)||!p.mastery[rival]||rival>=p.cleared||
    !Number.isInteger(ticks)||ticks<1||ticks>99*60||!Number.isFinite(hp)||!Number.isInteger(combo)||combo<0)return
  const m=p.mastery[rival]
  if(!decision)m.ticks=Math.min(m.ticks??Infinity,ticks)
  m.hp=Math.max(m.hp,Math.min(100,Math.max(0,Math.floor(hp))))
  m.combo=Math.max(m.combo,Math.min(8,combo))
}
export function claimMastery(p:Profile){
  const bonus=masteryBonus(p)
  if(!bonus)return 0
  for(const m of p.mastery)m.claimed=medalMask(m)
  p.coins+=bonus
  return bonus
}
export type Profile = Dojo & {
  version:3, checkpoint:number, losses:number, seals:number[], cleared:number, coins:number, crystals:number, wins:number,
  gear:Gear, skill:Skill, ownedSkills:Skill[], skin:Skin, ownedGear:Gear[], ownedSkins:Skin[],
  receipts:Receipt[], sound:boolean, music:boolean, soundLevel:number, musicLevel:number, reduced:boolean, controls:'dpad'|'joystick',
  cinematics:boolean, presented:number
  training:TrainingSettings
  mastery:Mastery[]
  heroWins:number[]
  trials:TrialRecord[]
  rematches:number[][]
  gauntlet:GauntletRecords
}
export function fresh():Profile {
  return { ...starterKit(), version:3, cinematics:true,presented:-1, checkpoint:0,losses:0,seals:[], cleared:0, coins:0, crystals:0, wins:0, gear:'none', skin:'jade',
    skill:'standard', ownedSkills:['standard'], ownedGear:['none'], ownedSkins:['jade'], receipts:[], sound:true, music:true, soundLevel:100, musicLevel:60, reduced:false, controls:'dpad', training:{infiniteHealth:false,stationary:false}, mastery:blankMastery(), heroWins:rivals.map(()=>0), trials:blankTrials(), rematches:blankRematches(), gauntlet:blankGauntlet() }
}

function isKnown<T extends object>(table:T, value:unknown): value is keyof T {
  return typeof value === 'string' && Object.hasOwn(table,value)
}
function validReceipt(r:Receipt) {
  return r && products.some(p=>p.sku===r.sku) && typeof r.transactionId==='string' && /^[a-zA-Z0-9._-]{1,128}$/.test(r.transactionId)
}

const missionIds=new Set(missions.map(m=>m.id))

function validDojo(p:Profile) {
  return Array.isArray(p.ownedHeroes) && p.ownedHeroes.includes('ink') && p.ownedHeroes.includes('swift')
    && p.ownedHeroes.includes(p.hero) && p.ownedHeroes.every(h=>isKnown(heroes,h))
    && new Set(p.ownedHeroes).size===p.ownedHeroes.length
    && Array.isArray(p.ownedArts) && p.ownedArts.includes('rush') && p.ownedArts.includes('rise')
    && p.ownedArts.every(a=>isKnown(arts,a)) && new Set(p.ownedArts).size===p.ownedArts.length
    && Array.isArray(p.arts) && p.arts.length===2 && p.arts.every(a=>a===null||p.ownedArts.includes(a))
    && (p.arts[0]===null || p.arts[0]!==p.arts[1])
    && Array.isArray(p.completed) && p.completed.every(id=>missionIds.has(id))
    && new Set(p.completed).size===p.completed.length
}

export function decode(raw:string,expectedVersion?:1|2|3):Profile {
  const p:Profile=JSON.parse(raw)
  const version:unknown=p?.version
  const legacy=version===1
  if((!legacy&&version!==2&&version!==3)||(expectedVersion!==undefined&&version!==expectedVersion))throw Error('invalid profile')
  // Early v1 saves predate the technique slot.
  if(legacy && !Object.hasOwn(p,'skill') && !Object.hasOwn(p,'ownedSkills')){
    p.skill='standard'
    p.ownedSkills=['standard']
  }
  // Only a completely absent kit means a legacy v1. Never silently replace
  // a partially written inventory or a damaged one-time reward ledger.
  if(legacy && !Object.keys(starterKit()).some(k=>Object.hasOwn(p,k)))Object.assign(p,starterKit())
  if (!validDojo(p) || ![p.cleared,p.wins,p.coins,p.crystals].every(n=>Number.isSafeInteger(n) && n>=0)
    || p.cleared>rivals.length || p.cleared>p.wins || typeof p.sound!=='boolean' || typeof p.reduced!=='boolean'
    || !Array.isArray(p.ownedSkills) || !p.ownedSkills.includes('standard') || !p.ownedSkills.includes(p.skill)
    || new Set(p.ownedSkills).size!==p.ownedSkills.length || !p.ownedSkills.every(k=>isKnown(skills,k))
    || !Array.isArray(p.ownedGear) || !p.ownedGear.includes('none') || !p.ownedGear.includes(p.gear)
    || new Set(p.ownedGear).size!==p.ownedGear.length || !p.ownedGear.every(k=>isKnown(gears,k)) || !Array.isArray(p.ownedSkins)
    || new Set(p.ownedSkins).size!==p.ownedSkins.length || !p.ownedSkins.includes('jade') || !p.ownedSkins.includes(p.skin) || !p.ownedSkins.every(k=>isKnown(skins,k))
    || !Array.isArray(p.receipts) || !p.receipts.every(validReceipt)
    || new Set(p.receipts.map(r=>r.sku)).size!==p.receipts.length
    || new Set(p.receipts.map(r=>r.transactionId)).size!==p.receipts.length) throw Error('invalid profile')
  // Missing records are a legacy v1 save; keep all existing inventory and
  // currency. A damaged reward ledger is not silently reset to grant twice.
  if(legacy&&!Object.hasOwn(p,'mastery'))p.mastery=blankMastery()
  // Expand the exact four-chapter v1 ledger without resetting medals/claims.
  if(legacy&&Array.isArray(p.mastery)&&p.mastery.length===4)p.mastery=[...p.mastery,...blankMastery().slice(4)]
  if(legacy&&!Object.hasOwn(p,'heroWins'))p.heroWins=rivals.map(()=>0)
  if(legacy&&!Object.hasOwn(p,'gauntlet'))p.gauntlet=blankGauntlet()
  const beforeSeal=!p.ownedHeroes.includes('seal')
  if(version!==3){
    if(version===2){
      if(p.cleared>12||p.mastery?.length!==12||p.heroWins?.length!==12||p.heroWins.some(mask=>mask>31))
        throw Error('invalid v2 ledger')
      p.mastery.push(...blankMastery().slice(12))
      p.heroWins.push(...rivals.slice(12).map(()=>0))
    }
    for(const h of freeHeroes)if(!p.ownedHeroes.includes(h))p.ownedHeroes.push(h)
    for(const mode of ['trial','marathon'] as const){
      const records=p.gauntlet?.[mode]
      if(records)for(const h of heroIds.slice(5))if(!Object.hasOwn(records,h))records[h]=0
    }
    p.seals=[]
    p.checkpoint=p.losses=0
  }
  if(!Number.isInteger(p.checkpoint)||p.checkpoint<0||p.checkpoint>=roundCount(p.cleared)||
    !Number.isInteger(p.losses)||p.losses<0||p.losses>3||
    !Array.isArray(p.seals)||new Set(p.seals).size!==p.seals.length||
    p.seals.some(i=>!Number.isInteger(i)||!rivals[i]?.sheet||i>=p.cleared))throw Error('invalid checkpoint')
  if(version!==3||!Object.hasOwn(p,'trials'))p.trials=blankTrials()
  if(!Object.hasOwn(p,'rematches'))p.rematches=blankRematches()
  // The nine-fighter v3 layout predates Danbi. Only extend complete rows,
  // never repair a truncated record in a save that already owns her.
  if(version===3&&beforeSeal){
    p.ownedHeroes.push('seal')
    for(const mode of ['trial','marathon'] as const){
      const records=p.gauntlet?.[mode]
      if(records&&!Object.hasOwn(records,'seal'))records.seal=0
    }
  }
  if(Array.isArray(p.rematches)&&p.rematches.every(row=>Array.isArray(row)&&row.length===9)
      &&beforeSeal){
    for(const row of p.rematches)row.push(0)
  }
  if(!validRematches(p.rematches))throw Error('invalid rematch ledger')
  if(!validTrials(p))throw Error('invalid trial ledger')
  if(!validGauntlet(p.gauntlet))throw Error('invalid gauntlet')
  if(!Array.isArray(p.heroWins)||p.heroWins.length!==storyLength||p.heroWins.some((m,i)=>!Number.isInteger(m)||m<0||m>=2**heroIds.length||(i>=p.cleared&&m!==0)))throw Error('invalid hero mastery')
  if(!validMastery(p))throw Error('invalid mastery')
  // A missing or unsupported input preference must not invalidate a v1 save.
  if (p.controls !== 'joystick') p.controls = 'dpad'
  // Legacy mute must remain quiet after the soundtrack is introduced.
  // Invalid optional volume data can never invalidate the inventory.
  if(typeof p.music!=='boolean')p.music=p.sound
  const audioLevel=(v:unknown,fallback:number)=>typeof v==='number'&&Number.isFinite(v)?Math.min(100,Math.max(0,Math.round(v))):fallback
  p.soundLevel=audioLevel(p.soundLevel,100)
  p.musicLevel=audioLevel(p.musicLevel,60)
  // Optional free-practice preferences never invalidate a legacy inventory.
  p.training = {infiniteHealth:p.training?.infiniteHealth===true,stationary:p.training?.stationary===true}
  // Earlier builds cannot tell whether the current fight is a retry.
  // Leave that entrance in the gallery and start at the next milestone.
  if(!Number.isInteger(p.presented)||p.presented< -1||p.presented>p.cleared)p.presented=p.cleared
  p.cinematics=p.cinematics!==false
  p.version=3
  return p
}

export const currentRound=(p:Profile,id:number)=>id<p.cleared?roundCount(id)-1:id===p.cleared?p.checkpoint:0
export const SEAL_BONUS=35
export function awardSeal(p:Profile,id:number,achieved:boolean){
  if(!achieved||!Number.isInteger(id)||id>=p.cleared||!rivals[id]?.sheet||p.seals.includes(id))return 0
  p.seals.push(id)
  p.coins+=SEAL_BONUS
  return SEAL_BONUS
}

export function settle(p:Profile, rival:number, won:boolean, practice:boolean,round=0) {
  if(!Number.isInteger(rival)||!rivals[rival]||rival>p.cleared||practice||round!==currentRound(p,rival)){
    return {coins:0, crystals:0, first:false}
  }
  if(!won){
    if(rival===p.cleared&&rivals[rival].sheet)p.losses=Math.min(3,p.losses+1)
    return {coins:0, crystals:0, first:false}
  }
  if(rival===p.cleared)p.losses=0
  if(round+1<roundCount(rival)){
    p.checkpoint++
    return {coins:0, crystals:0, first:false}
  }
  const first = rival===p.cleared
  const coins = first?rivals[rival].reward:40
  const crystals = first?rivals[rival].gems:0
  p.coins+=coins
  p.crystals+=crystals
  p.wins++
  if(first){p.cleared++;p.checkpoint=0}
  return {coins, crystals, first}
}

export function recordHeroWin(p:Profile,rival:number,hero:Hero,won:boolean,practice:boolean){
  if(!won||practice||!Number.isInteger(rival)||rival<0||rival>=p.cleared||!p.ownedHeroes.includes(hero))return 0
  const i=Object.keys(heroes).indexOf(hero), bit=1<<i
  if(i<0||p.heroWins[rival]&bit)return 0
  p.heroWins[rival]|=bit
  // Original rewards remain identical; a new fighter on an already recorded
  // rival earns a small, strictly one-time mastery bonus.
  if(p.heroWins[rival]===bit)return 0
  p.coins+=HERO_WIN_BONUS
  return HERO_WIN_BONUS
}

export function selectHero(p:Profile,id:Hero):string {
  if(!isKnown(heroes,id))return '알 수 없는 격투가입니다'
  const hero=heroes[id]
  if(!p.ownedHeroes.includes(id)){
    if(p.coins<hero.cost)return '코인이 부족합니다'
    p.coins-=hero.cost
    p.ownedHeroes.push(id)
  }
  p.hero=id
  return hero.name+' 선택 완료'
}

export function buyArt(p:Profile,id:ArtId):string {
  if(!isKnown(arts,id))return '알 수 없는 기술입니다'
  if(p.ownedArts.includes(id))return '이미 배운 기술입니다'
  const art=arts[id]
  const key=art.gems?'crystals':'coins'
  if(p[key]<art.cost)return (art.gems?'결정이':'코인이')+' 부족합니다'
  p[key]-=art.cost
  p.ownedArts.push(id)
  return art.name+' 습득 완료 · A/B 슬롯에 장착하세요'
}

export function slotArt(p:Profile,index:0|1,id:ArtId|null):string {
  if(index!==0 && index!==1)return '알 수 없는 기술 칸입니다'
  if(id!==null && !p.ownedArts.includes(id))return '먼저 기술을 배워 주세요'
  const other=index===0?1:0
  if(id!==null && p.arts[other]===id)p.arts[other]=p.arts[index]
  p.arts[index]=id
  return id===null?'장착 해제':arts[id].name+' 장착 완료'
}

export function equip(p:Profile, item:string):string {
  if(isKnown(skills,item)) {
    const s=skills[item]
    if(!p.ownedSkills.includes(item)){
      if (p.coins<s.cost) return '코인이 부족합니다'
      p.coins-=s.cost
      p.ownedSkills.push(item)
    }
    p.skill=item
    return s.name+' 장착 완료'
  }
  if(isKnown(gears,item)) {
    const g=gears[item]
    if(!p.ownedGear.includes(item)){
      if (p.coins<g.cost) return '코인이 부족합니다'
      p.coins-=g.cost
      p.ownedGear.push(item)
    }
    p.gear=item
    return g.name+' 장착 완료'
  }
  if(isKnown(skins,item)) {
    const s=skins[item]
    const currency=s.gems?'crystals':'coins'
    if(!p.ownedSkins.includes(item)){
      if (p[currency]<s.cost) return (s.gems?'결정이':'코인이')+' 부족합니다'
      p[currency]-=s.cost
      p.ownedSkins.push(item)
    }
    p.skin=item
    return s.name+' 적용 완료'
  }
  return '알 수 없는 아이템입니다'
}

export function fulfill(p:Profile, result:Purchase) {
  if(result.status==='cancel') return '모의 구매를 취소했습니다'
  if(result.status!=='success' || !validReceipt(result.receipt)) return '모의 구매 실패 · 지급된 상품이 없습니다'
  const r=result.receipt
  if(p.receipts.some(item=>item.sku===r.sku || item.transactionId===r.transactionId)) return '이미 지급된 상품입니다'
  const product=products.find(item=>item.sku===r.sku)!
  p.coins+=product.coins
  p.crystals+=product.crystals
  p.receipts.push(r)
  return product.name+' 지급 완료'
}

// Never overwrite a corrupt or incompatible profile. Keep the current session playable.
export class Profiles {
  current=fresh()
  temporary=false
  constructor(private storage:Pick<Storage,'getItem'|'setItem'>, reduced=false){
    this.current.reduced=reduced
    this.reload()
  }

  reload() {
    if(this.temporary) return
    try {
      const raw=this.storage.getItem(SAVE_KEY)
      if(raw!==null){
        this.current=decode(raw,3)
      }else{
        // Never fall through a malformed newer save to an old reward ledger.
        const previous=this.storage.getItem(PREVIOUS_SAVE_KEY)
        const raw=previous??this.storage.getItem(LEGACY_SAVE_KEY)
        if(raw!==null){
          this.current=decode(raw,previous!==null?2:1)
          this.storage.setItem(SAVE_KEY,JSON.stringify(this.current))
        }
      }
    } catch { this.temporary=true }
  }

  update<T>(mutate:(p:Profile)=>T):T {
    this.reload()
    const next=structuredClone(this.current)
    const result=mutate(next)
    const raw=JSON.stringify(next)
    this.current=decode(raw,3)
    if(!this.temporary) {
      try { this.storage.setItem(SAVE_KEY,raw) } catch { this.temporary=true }
    }
    return result
  }
}
