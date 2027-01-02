import {normals,normalName} from './normals'
import {casting,paper,sealCooldown,sealFlight,sealRange,palmOffset,bodyRadius,type Seal} from './seals'
import {baseSupers,hasSuper,longThrow,slamTick,superBeat,superHeight,superRoute,supers} from './supers'
import {staffHeavy,weaponLabel,usesWeapon,weaponReach,weaponFrame,weaponRecovery,armed} from './weapons'
import {powers,type Impression} from './chronicle'
import {rivals as OPPONENTS,isBoss,type Intent} from './story'
import {isDashMove,dashMoves,type DashMove,swiftKick,swiftKicks,heelHeight,directionInfo,isThrow,directionThrow,horizontal,type DirectionMove} from './direction'
import {Boundary, LEFT, RIGHT, MIN_DISTANCE} from './boundary'
import { arts, heroes, heroIds, normalStyle, routeInfo, airRoute, type ArtId, type Hero } from './roster'
import type { Fighter, HitEvent, Input, MatchOptions, Mode, Move } from './types'

// All timings count simulation frames at 60 Hz, excluding impact freezes.
// Reach is centre to centre (hand/foot extension plus the opposing hurtbox).
export const SUPER_STOP_TICKS=15
export const THROW_ESCAPE_TICKS = 15
export const PARRY_TICKS = 7
export const ROUND_TICKS=99*60
export const MOVES = {
  sealShot:{startup:13,active:sealFlight.sealShot.steps+1,recovery:14,reach:sealRange('sealShot'),damage:10,push:23,stun:14,pressure:18,step:0},
  sealLow:{startup:21,active:sealFlight.sealLow.steps+1,recovery:14,reach:sealRange('sealLow'),damage:11,push:18,stun:16,pressure:20,step:-12},
  dashDrive: { startup: 8, active: 3, recovery: 23, reach: 112, damage: 13, push: 29, stun: 17, pressure: 26, step: 48 },
  dashCheck: { startup: 11, active: 4, recovery: 27, reach: 151, damage: 12, push: 42, stun: 18, pressure: 24, step: -10 },
  clinch:    { startup: 6, active: 2, recovery: 29, reach: 114, damage: 13, push: 30, stun: 30, pressure: 0, step: 5 },
  airGrab:   { startup: 9, active: 4, recovery: 23, reach: 94, damage: 19, push: 24, stun: 30, pressure: 0, step: 0 },
  grab:      { startup: 13, active: 3, recovery: 28, reach: 90,  damage: 16, push: 52, stun: 30, pressure: 0,   step: 6 },
  advancePalm:{ startup: 9, active: 4, recovery: 17, reach: 112, damage: 9, push: 10, stun: 18, pressure: 22, step: 42 },
  advanceKick:{ startup: 20, active: 5, recovery: 27, reach: 143, damage: 17, push: 46, stun: 23, pressure: 55, step: 32 },
  retreatHook:{ startup: 14, active: 4, recovery: 20, reach: 126, damage: 11, push: 15, stun: 19, pressure: 29, step: -12 },
  retreatKick:{ startup: 18, active: 5, recovery: 29, reach: 155, damage: 17, push: 43, stun: 23, pressure: 53, step: -25 },
  pushThrow:  { startup: 15, active: 3, recovery: 29, reach: 93, damage: 14, push: 72, stun: 30, pressure: 0, step: 14 },
  reverseThrow:{ startup: 14, active: 3, recovery: 30, reach: 92, damage: 16, push: 50, stun: 30, pressure: 0, step: 5 },
  tripThrow:  { startup: 12, active: 3, recovery: 32, reach: 88, damage: 12, push: 22, stun: 42, pressure: 0, step: 3 },
  signature: { startup: 11, active: 4, recovery: 21, reach: 125, damage: 12, push: 14, stun: 19, pressure: 33,  step: 16 },
  lowHook:   { startup: 8,  active: 4, recovery: 17, reach: 122, damage: 7,  push: 8,  stun: 19, pressure: 20,  step: 28 },
  heel:      { startup: 14, active: 4, recovery: 25, reach: 132, damage: 14, push: 39, stun: 24, pressure: 53,  step: 16 },
  soar:      { startup: 7,  active: 5, recovery: 24, reach: 132, damage: 9,  push: 8,  stun: 26, pressure: 20,  step: 0 },
  eject:     { startup: 9,  active: 5, recovery: 23, reach: 132, damage: 15, push: 88, stun: 28, pressure: 39,  step: 0 },
  nova:      { startup: 12, active: 5, recovery: 27, reach: 130, damage: 34, push: 32, stun: 31, pressure: 80,  step: 0 },
  skyPalm:   { startup: 6,  active: 5, recovery: 18, reach: 122, damage: 7,  push: 6,  stun: 21, pressure: 21,  step: 0 },
  skyFall:   { startup: 8,  active: 7, recovery: 18, reach: 125, damage: 16, push: 28, stun: 25, pressure: 39,  step: 0 },
  airTrio:   { startup: 8, active: 5, recovery: 24, reach: 128, damage: 8, push: 35, stun: 22, pressure: 17, step: 0 },
  airVault:  { startup: 9, active: 5, recovery: 22, reach: 122, damage: 9, push: 12, stun: 24, pressure: 21, step: 0 },
  airMeteor: { startup: 11, active: 5, recovery: 29, reach: 138, damage: 10, push: 32, stun: 26, pressure: 25, step: 0 },
  flurryEnd: { startup: 13, active: 5, recovery: 27, reach: 137, damage: 17, push: 60, stun: 29, pressure: 45, step: 28 },
  slideEnd:  { startup: 10, active: 5, recovery: 25, reach: 116, damage: 12, push: 12, stun: 24, pressure: 31, step: 16 },
  rush:      { startup: 11, active: 5, recovery: 26, reach: 104, damage: 10, push: 7,  stun: 19, pressure: 26,  step: 110 },
  rise:      { startup: 9,  active: 5, recovery: 30, reach: 117, damage: 11, push: 10, stun: 24, pressure: 18,  step: 27 },
  quake:     { startup: 25, active: 7, recovery: 25, reach: 186, damage: 18, push: 52, stun: 28, pressure: 40,  step: 5 },
  reel:      { startup: 16, active: 6, recovery: 25, reach: 189, damage: 8,  push: -92,stun: 26, pressure: 19,  step: 9 },
  wheel:     { startup: 15, active: 4, recovery: 23, reach: 133, damage: 9,  push: 33, stun: 18, pressure: 26,  step: 58 },
  palm:      { startup: 20, active: 7, recovery: 25, reach: 222, damage: 14, push: 96, stun: 16, pressure: 38,  step: 4 },
  counter:   { startup: 22, active: 4, recovery: 28, reach: 158, damage: 20, push: 66, stun: 24, pressure: 51,  step: 0 },
  vault:     { startup: 18, active: 6, recovery: 25, reach: 112, damage: 15, push: 35, stun: 22, pressure: 34,  step: 58 },
  pierce:    { startup: 22, active: 4, recovery: 29, reach: 147, damage: 12, push: 36, stun: 23, pressure: 100, step: 42 },
  slide:     { startup: 13, active: 7, recovery: 20, reach: 119, damage: 10, push: 7,  stun: 18, pressure: 26,  step: 88 },
  flurry:    { startup: 9,  active: 4, recovery: 21, reach: 116, damage: 6,  push: 25, stun: 18, pressure: 16,  step: 18 },
  meteor:    { startup: 26, active: 6, recovery: 28, reach: 111, damage: 21, push: 25, stun: 26, pressure: 56,  step: 124 },
  sweep:    { startup: 16, active: 5, recovery: 22, reach: 128, damage: 12, push: 34, stun: 21, pressure: 33, step: 13 },
  uppercut: { startup: 12, active: 5, recovery: 24, reach: 106, damage: 12, push: 12, stun: 23, pressure: 34, step: 12 },
  airKick:  { startup: 7,  active: 6, recovery: 13, reach: 120, damage: 14, push: 38, stun: 18, pressure: 28, step: 0 },
  dive:     { startup: 12, active: 7, recovery: 17, reach: 136, damage: 18, push: 46, stun: 22, pressure: 49, step: 0 },
  jab:     { startup: 7,  active: 4, recovery: 15, reach: 110, damage: 8,  push: 10, stun: 15, pressure: 18, step: 6 },
  cross:   { startup: 7,  active: 4, recovery: 16, reach: 116, damage: 9,  push: 12, stun: 17, pressure: 21, step: 9 },
  kick:    { startup: 11, active: 4, recovery: 21, reach: 130, damage: 13, push: 41, stun: 21, pressure: 31, step: 14 },
  heavy:   { startup: 19, active: 5, recovery: 25, reach: 143, damage: 17, push: 46, stun: 23, pressure: 60, step: 10 },
  special: { startup: 15, active: 6, recovery: 30, reach: 150, damage: 31, push: 66, stun: 28, pressure: 85, step: 78 },
  smash:   { startup: 54, active: 6, recovery: 42, reach: 150, damage: 28, push: 75, stun: 28, pressure: 100, step: 96 },
} as const

// Vertical interval swept by each striking limb, measured up from the feet.
// Height intersection and which guard covers a move are separate questions.
type Level = 'high' | 'mid' | 'low' | 'overhead'
const STRIKES: Record<Move, {level: Level, bottom: number, top: number}> = {
  sealShot:{level:'mid',bottom:sealFlight.sealShot.height-10,top:sealFlight.sealShot.height+10},
  sealLow:{level:'low',bottom:sealFlight.sealLow.height-10,top:sealFlight.sealLow.height+10},
  dashDrive: { level: 'mid', bottom: 61, top: 101 },
  dashCheck: { level: 'mid', bottom: 54, top: 98 },
  clinch:    { level: 'mid', bottom: 52, top: 109 },
  airGrab:   { level: 'mid', bottom: 55, top: 110 },
  grab:      { level: 'mid',      bottom: 52,  top: 109 },
  advancePalm:{ level: 'mid', bottom: 64, top: 111 },
  advanceKick:{ level: 'overhead', bottom: 48, top: 135 },
  retreatHook:{ level: 'mid', bottom: 64, top: 117 },
  retreatKick:{ level: 'mid', bottom: 65, top: 110 },
  pushThrow:  { level: 'mid', bottom: 52, top: 109 },
  reverseThrow:{ level: 'mid', bottom: 52, top: 109 },
  tripThrow:  { level: 'low', bottom: 13, top: 70 },
  signature: { level: 'mid',      bottom: 70,  top: 102 },
  lowHook:   { level: 'mid',      bottom: 52,  top: 82 },
  heel:      { level: 'overhead', bottom: 45,  top: 130 },
  soar:      { level: 'mid',      bottom: 25,  top: 160 },
  eject:     { level: 'mid',      bottom: 41,  top: 98 },
  nova:      { level: 'overhead', bottom: -30, top: 78 },
  skyPalm:   { level: 'overhead', bottom: 18,  top: 95 },
  skyFall:   { level: 'overhead', bottom: -16, top: 37 },
  airTrio:   { level: 'overhead', bottom: -8, top: 76 },
  airVault:  { level: 'overhead', bottom: 4, top: 86 },
  airMeteor: { level: 'overhead', bottom: -19, top: 69 },
  flurryEnd: { level: 'mid', bottom: 58, top: 113 },
  slideEnd:  { level: 'mid', bottom: 38, top: 122 },
  rush:      { level: 'mid',      bottom: 65,  top: 96 },
  rise:      { level: 'mid',      bottom: 60,  top: 169 },
  quake:     { level: 'low',      bottom: 0,   top: 22 },
  reel:      { level: 'mid',      bottom: 72,  top: 108 },
  wheel:     { level: 'overhead', bottom: 72,  top: 113 },
  palm:      { level: 'mid',      bottom: 76,  top: 97 },
  counter:   { level: 'mid',      bottom: 45,  top: 132 },
  vault:     { level: 'overhead', bottom: 13,  top: 74 },
  pierce:    { level: 'mid',      bottom: 72,  top: 90 },
  slide:     { level: 'low',      bottom: 14,  top: 38 },
  flurry:    { level: 'mid',      bottom: 68,  top: 102 },
  meteor:    { level: 'overhead', bottom: 2,   top: 65 },
  jab:      { level: 'high',     bottom: 102, top: 128 },
  cross:    { level: 'mid',      bottom: 68,  top: 90 },
  kick:     { level: 'mid',      bottom: 73,  top: 101 },
  heavy:    { level: 'overhead', bottom: 76,  top: 128 },
  special:  { level: 'mid',      bottom: 73,  top: 117 },
  smash:    { level: 'mid',      bottom: 46,  top: 96 },
  sweep:    { level: 'low',      bottom: 8,   top: 36 },
  uppercut: { level: 'mid',      bottom: 74,  top: 156 },
  airKick:  { level: 'overhead', bottom: 13,  top: 48 },
  dive:     { level: 'overhead', bottom: -12, top: 27 },
}

const SIGNATURES:Record<Hero,{damage:number,reach:number,level:Level,bottom:number,top:number}>={
  seal:  {damage:9,reach:119,level:'mid',bottom:61,top:92},
  crane: {damage:8,reach:148,level:'overhead',bottom:73,top:120},
  lock:  {damage:13,reach:118,level:'mid',bottom:58,top:100},
  staff: {damage:12,reach:178,level:'low',bottom:9,top:39},
  blade: {damage:11,reach:151,level:'mid',bottom:66,top:144},
  ink:   {damage:12,reach:125,level:'mid',bottom:70,top:102},
  swift: {damage:7, reach:123,level:'mid',bottom:67,top:111},
  titan: {damage:18,reach:106,level:'overhead',bottom:67,top:125},
  reed:  {damage:12,reach:160,level:'mid',bottom:60,top:98},
  kite:  {damage:10,reach:108,level:'mid',bottom:70,top:129}
}
// Campaign and boss tells are scripted against the original CPU frame data.
type MoveData=Record<keyof typeof MOVES.jab,number>
const playerMoves=new Map<Hero,Partial<Record<Move,MoveData>>>()
for(const hero of heroIds){
  const row:Partial<Record<Move,MoveData>>={}
  for(const move of Object.keys(normals[hero]) as Move[]){
    row[move]={...MOVES[move],...normals[hero][move]}
  }
  playerMoves.set(hero,row)
}
export function moveData(f:Fighter,move:Move=f.move){
  if(move==='special')return f.move===move?superBeat(f)!:superRoute(f)[0]
  return swiftKick(f.hero,move)??staffHeavy(f.hero,move)??(!f.id?playerMoves.get(f.hero)?.[move]:undefined)??MOVES[move]
}
function priorityDamage(f:Fighter){
  return (f.move==='special'?baseSupers[f.hero][f.hitIndex]:undefined)?.damage??moveData(f).damage
}
// Swift's sweep and Maru's thrust have already stepped back by the AI's
// reaction window. Don't subtract that distance twice.
function withdrawsEarly(m:ReturnType<typeof moveData>){
  return m.step<0 && 'stepFrames' in m
}
export function stepFrames(m:ReturnType<typeof moveData>,step:number){
  return 'stepFrames' in m ? m.stepFrames : Math.min(m.startup, step > 30 ? 10 : 5)
}
function strikeZone(f:Fighter){
  const beat=superBeat(f)
  if(beat){
    const center=superHeight(f)
    return {level:beat.level,bottom:center-15,top:center+15}
  }
  const kick=swiftKick(f.hero,f.move)
  if(kick){
    const center=kick.level==='low'?22:heelHeight(f.frame)
    return {level:kick.level,bottom:center-15,top:center+15}
  }
  const base=staffHeavy(f.hero,f.move)??(f.move==='signature'?SIGNATURES[f.hero]:STRIKES[f.move])
  if(casting(f)&&paper(f.move)&&f.seal){
    const y=f.seal.height-f.height
    const radius=f.move==='uppercut'?23:10
    return {level:base.level,bottom:y-radius,top:y+radius}
  }
  const motion=normals[f.hero][f.move]
  if(!motion||f.id||armed(f.hero)||casting(f)||f.hero==='ink')return base
  const t=clamp((f.frame-motion.startup)/(motion.active-1),0,1)
  const y=motion.from+(motion.to-motion.from)*t
  const radius=base.level==='high'?11:f.move==='uppercut'?24:16
  return {level:base.level,bottom:y-radius,top:y+radius}
}
export function weaponStrike(f:Fighter){
  if(!usesWeapon(f))return
  return weaponFrame(f,moveData(f),strikeZone(f))
}
export const GRAVITY = 0.44
export const JUMP_VELOCITY = 9.46 // 44 ticks, 106.5 units at the apex
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))
const DODGE_FRAMES = 20
class Actor implements Fighter {
  face: 1 | -1
  readonly id: 0 | 1
  readonly maxHp: number
  x: number
  height = 0
  vy = 0
  low = false
  contact?:Fighter['contact']
  seal?:Seal
  sealWait=0
  airStrike: Move | null = null
  hero: Hero
  thrower: Hero = 'ink'
  invuln = 0
  cooldowns: [number,number] = [0,0]
  hitIndex = 0
  takeoff=0
  airConfirm=false
  castLead=0
  remainingDamage=0
  recoilAngle?:number
  nextHit = false
  impactFrame = 0
  clean = false
  armed = false
  airHits = 0
  high = false
  slamming = false
  impactMove: Move | null = null
  grabLock = 0
  artChain = new Set<ArtId>()
  launched = false
  juggled = false
  hp: number
  meter = 20
  mode: Mode = 'idle'
  frame = 0
  move: Move = 'jab'
  velocity = 0
  combo = 0

  duration = 0
  connected = false
  avoided = false
  dodgeDir = 0
  dodgeCooldown = 0
  parry = 0
  parryCooldown = 0
  pressure = 0
  pressureDelay = 0

  constructor(id: 0 | 1, maxHp: number, hero:Hero = 'ink') {
    this.hero = hero
    this.id = id
    this.x = id ? 629 : 331
    this.face = id ? -1 : 1
    this.hp = this.maxHp = maxHp
  }

  enter(mode: Mode, duration = 0) {
    this.seal=undefined
    this.recoilAngle=undefined
    this.mode = mode
    this.frame = 0
    this.duration = duration
    if (mode !== 'guard') this.parry = 0
    if (mode !== 'block' && mode !== 'hurt') this.low = mode === 'crouch'
  }

  get free() {
    return this.mode === 'idle' || this.mode === 'walk' || this.mode === 'guard' || this.mode === 'crouch'
  }

  get linkable() {
    return this.mode === 'attack' && this.connected && (this.move === 'jab' || this.move === 'cross')
      && this.frame >= moveData(this).startup + 2
  }

  get reach():number{
    if(this.move==='sealShot'||this.move==='sealLow')return MOVES[this.move].reach
    if(this.move==='airGrab'||this.move==='clinch')return MOVES[this.move].reach
    if(isThrow(this.move))return MOVES[this.move].reach+(this.hero==='lock'?24:this.hero==='titan'?(this.move==='grab'?18:13):0)
    if(this.move==='special')return superBeat(this)!.reach
    const motion=normals[this.hero][this.move]
    if(motion&&!this.id)return motion.reach
    if(this.move==='signature')return SIGNATURES[this.hero].reach
    return swiftKick(this.hero,this.move)?.reach??normalStyle(this.hero,this.move)?.reach??weaponReach(this.hero,this.move,MOVES[this.move].reach+(this.id?0:heroes[this.hero].reach))
  }

  get active() {
    const m = moveData(this)
    return this.mode === 'attack' && (this.move!=='counter'||this.armed) && !this.connected && !this.avoided && this.frame >= m.startup && this.frame < m.startup + m.active
  }

  charge(points: number) {
    this.meter = clamp(this.meter + points, 0, 100)
  }

  walk(speed: number) {
    const mode = speed === 0 ? 'idle' : 'walk'
    if (this.mode !== mode) this.enter(mode)
    this.velocity = speed
  }

  defend(timed: boolean, low = false) {
    if (this.mode !== 'guard') this.enter('guard')
    this.low = low
    if (timed && !this.parryCooldown) {
      this.parry = PARRY_TICKS
      this.parryCooldown = 31
    }
  }

  evade(direction: number) {
    this.enter('dodge', DODGE_FRAMES)
    this.dodgeDir = direction
    this.dodgeCooldown = 42
  }
}

// A script specifies decisions, not forced animations. Range, knockdowns and
// changing guard pressure still determine when a decision can be executed.
// Practice keeps the novice opening, then demonstrates both guard heights.
const PRACTICE: Intent[] = ['heavy', 'wait', 'sweep', 'back', 'airKick', 'wait', 'pair', 'wait']

type Command = 'sealShot'|'sealLow'|DashMove | DirectionMove | 'grab' | 'slot0' | 'slot1' | 'light' | 'heavy' | 'special' | 'left' | 'right' | 'sweep' | 'uppercut'

export function isStartingSuper(f:Fighter){
  return f.mode==='attack'&&!f.frame&&!f.hitIndex&&(f.move==='special'||f.move==='nova')
}

export class Match {
  readonly boundary = new Boundary()
  readonly player: Actor
  readonly enemy: Actor
  readonly options: MatchOptions
  tick = 0
  freeze = 0
  superStop = 0
  private response?:Input
  private chargeReleased=false
  winner: 0 | 1 | null = null
  decision=false
  roundEndTick:number|null=null

  // Only the regular campaign requests this after a simulation step. Drills
  // and mission deadlines keep their existing rules. Equal vitality goes to
  // the defending rival, as advertised before the round.
  judgeRound(){
    if(this.winner!==null||this.options.practice||this.tick<ROUND_TICKS)return false
    this.winner=this.player.hp*this.enemy.maxHp>this.enemy.hp*this.player.maxHp?0:1
    if(this.airHold){
      this.airHold=undefined
      for(const f of [this.player,this.enemy]){
        f.enter('jump')
        f.vy=-3
      }
    }
    for(const f of [this.player,this.enemy]){
      if(f.move==='special'&&(f.mode==='throw'||f.mode==='caught'||f.mode==='attack')){
        f.nextHit=false
        f.enter(f.height?'jump':'idle')
      }
    }
    this.superStop=0
    this.player.seal=this.enemy.seal=undefined
    this.decision=true
    this.roundEndTick=this.tick
    this.clearInput()
    return true
  }

  notice = ''
  private noticeEnd = 0
  private drillReady = 36
  private grabCooldown = 0
  private groundHoldCombo = 0
  private techAttempt = false
  private aiEscape = false
  private airHold?:{attacker:number,defender:number,priorHits:number}
  private landingLink = false
  private events: HitEvent[] = []
  private buffered: Command | null = null
  private bufferTime = 0
  private chargeTicks: number | null = null
  private guardTap = 0
  private jumpBuffer = 0
  private jumpDir = 0
  private lowTap = 0
  private tapSide = 0
  private tapTime = 0
  private planIndex = 0
  private intentTime = 0
  private charging = 0
  private chain = 0
  private airPlan: 'airKick' | 'dive' = 'airKick'
  private antiAirCooldown = 0
  private riposte = false
  private regroup = 0
  enraged = false
  readonly impression?:Impression
  achieved=false
  private reaction=0
  private followSweep=false
  get power(){return this.enraged?OPPONENTS[this.options.rival].sheet?.power:undefined}
  get powerLabel(){return this.power?powers[this.power]:''}
  private warning=0
  get rule(){return this.impression?.rule??'plain'}
  get cue(){
    const e=this.enemy
    if(this.warning)return '강습 예고 · 뒤로 회피'
    if(e.mode==='attack'&&e.move==='airGrab'&&e.frame<MOVES.airGrab.startup)return '공중잡기 · 잡히면 잡기로 풀기'
    if((!this.impression&&!this.options.trialPlan&&!this.options.rematch)||e.mode!=='attack'||e.frame>=moveData(e).startup)return ''
    if(isThrow(e.move))return '잡기 · 점프 / 풀기'
    if(e.move==='counter')return '반격 자세 · 잡기'
    if(e.move==='smash'||e.move==='pierce')return '가드 파괴 · 회피'
    const level=strikeZone(e).level
    if(level==='high'&&e.hero==='staff'&&e.move==='retreatKick')return '상단 · 앉아서 피하기'
    return level==='low'?'하단 · ↓가드':level==='overhead'?'중단 · 서서 가드':''
  }
  private opener?: Move
  private lastAttackTick = 0
  private repetitions = 0
  private seed: number

  constructor(options: MatchOptions) {
    if (!Number.isInteger(options.rival) || !OPPONENTS[options.rival]) throw new RangeError('Invalid rival')
    this.options = { ...options, training:options.practice && options.training ? {...options.training} : undefined }
    const hero = options.hero ?? 'ink'
    const rival=OPPONENTS[options.rival]
    this.impression=rival.sheet?.rounds[options.round??0]
    const stamina=this.impression&&!options.gauntlet?52+Math.min(3,options.assist??0)*30:0
    this.player = new Actor(0, heroes[hero].hp + stamina + (options.gear === 'charm' ? 15 : 0), hero)
    this.enemy = new Actor(1,options.gauntlet&&rival.sheet?Math.round(rival.hp*.65):rival.hp,this.impression?.hero??rival.hero)
    if(options.practice && (options.drill || this.options.training?.stationary)){
      this.player.x=options.drill==='wall'?690:440
      this.enemy.x=this.player.x+80
    }
    if(options.practice&&options.drill==='seal'){
      this.enemy.hero='seal'
      this.player.x=380
      this.enemy.x=580
    }
    this.enemy.meter = 0
    if(this.rule==='torrent')this.enemy.meter=this.player.meter=75
    if(this.rule==='close'){this.player.x=420;this.enemy.x=540}
    this.seed = options.seed ?? 73
    if (options.practice) this.player.meter = options.drill === 'power' ? 0 : 100
  }

  private random() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0
    return this.seed / 4294967296
  }

  private emit(kind: HitEvent['kind'], target: Actor, move: Move, damage = 0, counter = false, impact?: number, phase?:number, armor=false) {
    const feet = kind === 'jump' || kind === 'land' || kind === 'crash'
    const x = feet ? target.x : target.x + 18 * target.face
    const y = feet ? 0 : -(impact ?? target.height + (target.low ? 55 : 99))
    const goal=OPPONENTS[this.options.rival].sheet?.goal
    if(goal&&!this.achieved){
      if(goal==='guard'&&!target.id&&(kind==='parry'||kind==='guard'))this.achieved=true
      if(target.id&&kind==='hit'){
        const p=this.player
        this.achieved=goal==='trip'?strikeZone(p).level==='low':
          goal==='throw'?isThrow(move):goal==='chain'?p.combo>=3:goal==='air'?p.height>0||move==='airGrab':
          goal==='lift'?p.launched&&target.vy>0:goal==='burst'?move==='special'||move==='nova':
          goal==='counter'&&counter
      }
    }
    const source=kind==='swing'?target:target.id?this.player:this.enemy
    const contact=kind==='hit'||kind==='guard'||kind==='break'||kind==='parry'
    const guarded=kind==='guard'||kind==='break'||kind==='parry'
    const weapon=(contact||kind==='swing')&&armed(source.hero)&&!isThrow(move)?source.hero:
      guarded&&armed(target.hero)?target.hero:undefined
    const beat=contact&&move==='special'?superBeat(source):undefined
    if(weapon||beat)phase=source.hitIndex
    this.events.push({ kind, target: target.id, x:weapon&&contact?target.x+12*target.face:x, y, move, damage, counter,
      dir:kind==='swing'?target.face:-target.face as 1|-1,
      ...(contact&&casting(source)?{seal:'contact' as const}:{}),
      ...(beat?{angle:beat.angle}:{}),
      ...(beat&&kind==='hit'&&!armor&&hasSuper(source.hero)?{superHero:source.hero,superHits:superRoute(source).length}:{}),
      ...(weapon?{weapon,angle:weaponStrike(source)?.axis}:{}),
      ...(contact&&casting(source)&&paper(move)?{angle:Math.atan2(sealFlight[source.move].dy,sealFlight[source.move].speed)}:{}),
      ...(contact&&swiftKick(source.hero,move)?.level==='low'?{angle:.06}:{}), ...(phase===undefined?{}:{phase}), ...(armor?{armor:true}:{}) })
  }

  private tip(text:string, duration=36) {
    this.notice = text
    this.noticeEnd = this.tick + duration
  }

  private stopCharge() {
    this.chargeTicks = null
    if (this.player.mode === 'charge') this.player.enter('idle')
  }

  clearInput() {
    this.stopCharge()
    this.response=undefined
    this.chargeReleased=false
    this.techAttempt = false
    this.landingLink = false
    this.buffered = null
    this.bufferTime = this.guardTap = this.tapSide = this.tapTime = 0
    this.jumpBuffer = this.jumpDir = this.lowTap = 0
  }

  // Capture edges even during impact stop. Buffer lifetimes,
  // cooldowns and double-tap windows all use the same non-frozen clock.
  // The interface may offer a high route during the early input buffer,
  // but never on a whiff, block, expired cancel or committed landing.
  get highLink(): 'soar'|'skyPalm'|null {
    const p=this.player,e=this.enemy
    const since=p.frame-p.impactFrame
    if(!p.high||p.mode!=='attack'||!p.height||!e.height||e.mode!=='hurt'||
      e.slamming||this.landingLink||!p.connected||!p.clean||p.nextHit||since<0||since>20)return null
    return p.move==='soar'||p.move==='skyPalm'?p.move:null
  }

  get dashMove():DashMove|undefined {
    const p=this.player
    if(this.winner===null&&p.mode==='dodge'&&!p.height)return p.dodgeDir===p.face?'dashDrive':'dashCheck'
  }

  // Only the clean hit's own stun opens this window. The throw checks it
  // again on contact, without extending stun or pulling a distant target in.
  get grabLink(){
    const p=this.player,d=this.enemy
    if(this.winner!==null||p.hero!=='lock'||p.mode!=='attack'||p.height||p.vy||p.high||p.grabLock||p.invuln||
       !p.connected||!p.clean||p.nextHit||p.combo<1||p.combo>=5||p.frame-p.impactFrame>10||
       d.mode!=='hurt'||d.slamming||d.grabLock||d.invuln||d.high||d.airHits)return
    const gap=Math.abs(d.x-p.x)
    if(p.launched&&d.juggled&&d.vy>0&&p.frame-p.impactFrame<=5&&gap<=MOVES.airGrab.reach)return 'airGrab'
    if(p.combo>=2&&(p.move==='cross'||p.move==='kick'||p.move==='signature')&&
       !d.height&&!d.vy&&gap<=MOVES.clinch.reach&&d.duration-d.frame>MOVES.clinch.startup)return 'clinch'
  }

  private read(input: Input) {
    const { pressed } = input
    const p = this.player
    // An interrupted hold must never re-arm on landing, wakeup or resume.
    const solo = input.held.size === 1 && input.held.has('special') &&
      (pressed.size === 0 || pressed.size === 1 && pressed.has('special'))
    if (!solo || p.meter >= 100 || !(p.free || p.mode === 'charge')) {
      this.stopCharge()
    } else if (pressed.has('special') && !p.height && !this.buffered && !this.jumpBuffer && !this.guardTap && !this.lowTap) {
      this.stopCharge()
      this.chargeTicks = 0
    }
    if (p.mode === 'caught') {
      if (pressed.has('grab') && p.frame < THROW_ESCAPE_TICKS) this.techAttempt = true
      return
    }
    if (p.mode === 'throw' || p.mode === 'down') return
    // Air edges never spill into a grounded attack. A second strike needs
    // an actual aerial hit, and a deliberate chase has a bounded input buffer.
    if (p.height > 0) {
      if (pressed.has('grab') && p.hero==='lock' && p.mode==='jump' && !p.airStrike && !p.high) {
        this.buffered='grab'
        this.bufferTime=1
        return
      }
      if (p.mode === 'attack' && (p.move === 'soar' || p.high && p.move === 'skyPalm')) {
        const command = pressed.has('special') && p.meter >= 100 ? 'special' : pressed.has('tech') ? 'slot0'
          : pressed.has('heavy') ? 'heavy' : pressed.has('light') ? 'light' : null
        if (command) {
          this.buffered = command
          // Allow a tap during take-off. follow still requires a confirmed hit.
          this.bufferTime = p.move === 'soar' ? 21 : 18
        } else if (pressed.has('special')) this.tip('초필살 · 기 100 필요')
        return
      }
      if (p.mode === 'jump' && p.launched && p.frame < 14 && pressed.has('tech')) {
        this.buffered = 'slot0'
        this.bufferTime = 1
        return
      }
      const airLink=p.mode==='attack'&&(p.move==='airKick'||p.move==='skyPalm'||p.move==='airVault')
      if ((p.mode === 'jump' && !p.airStrike) || airLink) {
        const slot=input.held.has('down')?1:0
        if(pressed.has('tech')&&p.move!=='airVault'&&airRoute(this.options.arts?.[slot])){
          this.buffered=slot?'slot1':'slot0'
          this.bufferTime=12
          return
        }
        if (pressed.has('light') || pressed.has('heavy')) {
          this.buffered = pressed.has('heavy') ? 'heavy' : 'light'
          this.bufferTime = 10
        }
      }
      if (pressed.has('tech') || pressed.has('grab')) this.tip('착지 후 사용')
      return
    }
    let command: Command | null = null
    for (const side of ['left', 'right'] as const) {
      if (!pressed.has(side)) continue
      const dir = side === 'right' ? 1 : -1
      if ((input.doubleTap===side||this.tapSide === dir && this.tapTime > 0) && !p.dodgeCooldown) {
        command = side
        this.tapTime = 0
      } else {
        this.tapSide = dir
        this.tapTime = 15
      }
    }
    if (pressed.has('guard')) {
      this.guardTap = 4
      this.buffered = null
      this.jumpBuffer = 0
    }
    if (pressed.has('down')) this.lowTap = 3
    if (pressed.has('up')) {
      this.jumpBuffer = 15
      this.jumpDir = input.jumpAxis ?? (Number(input.held.has('right')) - Number(input.held.has('left')))
      this.tapTime = this.lowTap = 0
      command = null
    }
    const low = !this.jumpBuffer && (input.held.has('down') || this.lowTap)
    const dir=horizontal(p.face,input.held.has('left')||pressed.has('left'),input.held.has('right')||pressed.has('right'))
    // Horizontal variants are openers, not a replacement for existing
    // hitstop/cancel inputs. Up/down continue to win on diagonal chords.
    const directional=p.free&&!this.jumpBuffer&&!low&&!input.held.has('up')
    // Capture the direction before advance() ends the last dodge frame.
    // A chord on the second tap spends the same cooldown as a moving dash.
    const chord=directional&&(command==='left'||command==='right')&&dir!=='neutral'
    const dash=this.dashMove??(chord?(dir==='forward'?'dashDrive':'dashCheck'):undefined)
    if (pressed.has('light')) command = low ? 'sweep' : directional&&dir==='forward'?'advancePalm':directional&&dir==='back'?'retreatHook':'light'
    if (pressed.has('heavy')) command = low ? 'uppercut' : directional&&dir==='forward'?'advanceKick':directional&&dir==='back'?'retreatKick':'heavy'
    if(dash&&(pressed.has('light')||pressed.has('heavy'))&&!this.jumpBuffer&&!low)command=dash
    if (pressed.has('tech')) {
      command = low ? 'slot1' : 'slot0'
      // A repeated chord during recovery must never spend slot A.
      if(p.hero==='seal'&&dir!=='neutral'&&(directional||casting(p)&&!paper(p.move)&&!low&&!this.jumpBuffer)){
        command=dir==='forward'?'sealShot':'sealLow'
      }
    }
    if (pressed.has('grab')) {
      // No speculative grab before impact, or delayed normal throw on recovery.
      if(p.hero==='lock'&&p.mode==='attack'&&!this.grabLink)return
      command = low&&p.free?'tripThrow':directional&&dir==='forward'?'pushThrow':directional&&dir==='back'?'reverseThrow':'grab'
    }
    if (pressed.has('special') && this.player.meter >= 100) command = 'special'
    if (command) {
      this.buffered = command
      this.bufferTime = 12
    }
  }

  private attack(f: Actor, move: Move) {
    f.hitIndex = 0
    f.airConfirm=false
    f.castLead=f.remainingDamage=0
    const m = moveData(f,move)
    // An edge accepted on the final cancel tick must still be a combo for
    // a short grounded follow-up or a full-meter ground finisher.
    if (!f.id && move!=='clinch' && f.mode === 'attack' && f.clean && !f.height && !this.enemy.height &&
        this.enemy.mode === 'hurt' && (m.startup <= 16 || move==='special')) {
      // A confirmed paper still has to travel. Budget only the flight to
      // the current gap, never a block, an opener or an out-of-range shot.
      const sheet=f.hero==='seal'&&paper(move)
      const gap=Math.abs(this.enemy.x-f.x)
      const drift=Math.max(0,this.enemy.velocity*f.face)*.82/(1-.82)
      const travel=sheet&&gap<=m.reach?Math.min(sheet.steps,Math.max(0,Math.ceil((gap+drift-palmOffset-bodyRadius)/sheet.speed))):0
      this.enemy.duration = Math.max(this.enemy.duration, this.enemy.frame + m.startup + travel + 1)
    }
    if (!f.id && (f.free || f.mode === 'jump'||isDashMove(move))) {
      this.repetitions = move === this.opener && this.tick - this.lastAttackTick <= (move === 'sweep' ? 95 : 75) ? this.repetitions + 1 : 1
      this.lastAttackTick = this.tick
      this.opener = move
    }
    f.contact=undefined
    f.enter('attack', m.startup + m.active + m.recovery + weaponRecovery(f.hero,move))
    f.clean = f.nextHit = f.armed = false
    f.impactFrame = 0
    f.connected = false
    f.avoided = false
    f.move = move
    if(f.id)this.followSweep=this.power==='flood'&&move==='heavy'
    f.launched = false
    f.low = move==='tripThrow' || move === 'sweep' || move === 'uppercut' || move === 'slide' || move === 'lowHook'
    // Aim once at windup. Both bodies continue to move under gravity and
    // the normal horizontal and vertical hit tests decide the result.
    if (move === 'soar' || f.high) {
      const target = f.id ? this.player : this.enemy
      f.velocity = f.face * clamp(((target.x - f.x) * f.face - 80) / m.startup, 0.55, 6)
      if (f.high) {
        const offset = move === 'skyFall' || move === 'nova' ? 18 : 0
        f.vy = clamp(target.vy + (target.height + offset - f.height) / m.startup, -12, 16)
      }
    } else if (routeInfo(move)?.air) {
      const target=f.id?this.player:this.enemy
      f.velocity=f.face*clamp(((target.x-f.x)*f.face-84)/m.startup,0,5.5)
      f.vy=target.height>0?clamp((target.height+10-f.height)/m.startup+target.vy*.4,-4.5,3):clamp(f.vy,-1.4,2)
    } else if (move === 'skyPalm') {
      // The second hit floats both players briefly, but cannot add a second launch.
      f.vy = Math.min(1, (101-f.height)*.1)
      f.velocity = f.face*1.1
      const target = f.id ? this.player : this.enemy
      if (target.height && target.mode === 'hurt') target.vy = Math.min(4, (100-target.height)*.1)
    } else if (move === 'skyFall') f.vy = 1
    if (move==='airGrab') {
      f.airStrike=move
      this.tip(f.id?'공중잡기! 잡히면 잡기로 풀기':'공중잡기',18)
    } else if(move==='clinch')this.tip('연계 메치기',18)
    else if(isDashMove(move))this.tip(weaponLabel(f.hero,move)??dashMoves[move],24)
    else if (isThrow(move)) this.tip(f.id ? '잡기!  점프 또는 잡기' : directionInfo(move)?.name??'잡기 시도', 17)
    else if(directionInfo(move))this.tip(swiftKick(f.hero,move)?.name??normalName(f.hero,move)??weaponLabel(f.hero,move)??directionInfo(move)!.name,Math.max(22,m.startup+2))
    if (move === 'airKick' || move === 'dive' || move === 'soar' || routeInfo(move)?.air) f.airStrike = move
    if (move === 'smash' || move === 'special' || move === 'nova') {
      f.meter = 0
      // Scripted boss smashes have their own long, timed parry telegraph.
      if(move!=='smash')this.superStop=SUPER_STOP_TICKS
      this.emit('special', f, move)
    }
  }

  private speed(f:Actor) {
    return 3.5 * (f.id ? 1 : heroes[f.hero].speed * (this.options.gear === 'boots' ? 1.2 : 1))
  }

  private jump(f: Actor, dir: number) {
    f.enter('jump')
    f.move = 'jab' // clear the previous aerial attack for a plain landing
    f.vy = JUMP_VELOCITY
    f.velocity = dir * this.speed(f)
    f.airStrike = null
    this.emit('jump', f, f.move)
  }

  private cast(slot:0|1, airborne=false) {
    const p = this.player
    const id = this.options.arts ? this.options.arts[slot] : slot===0 ? 'rush' : 'rise'
    if (!id) return this.tip('빈 기술 슬롯')
    const move=airborne?airRoute(id):id
    if(!move)return this.tip('이 기술은 착지 후 사용')
    if(airborne&&p.height<18)return this.tip('조금 더 높이 점프하세요')
    if (p.cooldowns[slot]) return this.tip('재사용 '+Math.ceil(p.cooldowns[slot]/60)+'초')
    if (p.artChain.has(id)) return this.tip('같은 기술은 한 연계에 한 번')
    p.artChain.add(id)
    p.cooldowns[slot] = arts[id].cooldown/(this.rule==='spring'?2:1)
    this.attack(p,move)
    this.emit('cast',p,move)
    this.tip(weaponLabel(p.hero,move)??routeInfo(move)?.name??arts[id].name,22)
  }

  private ground(command:Command) {
    const p = this.player
    if(command==='sealShot'||command==='sealLow'){
      if(p.sealWait){this.tip('부적 준비 중 · '+Math.ceil(p.sealWait/6)/10+'초',22);return}
      p.sealWait=sealCooldown
      this.attack(p,command)
      this.tip(sealFlight[command].name+(command==='sealLow'?' · 하단':' · 직선'),24)
    }
    else if (command==='left'||command==='right') p.evade(command==='left'?-1:1)
    else if(command==='slot0'||command==='slot1') this.cast(command==='slot0'?0:1)
    else this.attack(p, command==='light'?'jab':command)
  }

  private follow(command:Command) {
    const p=this.player, move=p.move
    const since=p.frame-p.impactFrame
    if(command==='grab'&&p.hero==='lock'){
      const link=this.grabLink
      if(!link){this.buffered=null;return}
      if(since<2)return
      this.buffered=null
      if(link==='airGrab')this.jump(p,p.face)
      this.attack(p,link)
      return
    }
    if (command==='left'||command==='right'||isThrow(command)||!p.connected||p.nextHit||since<2) return
    const canChain = move==='jab' || move==='cross' || move==='lowHook' || move==='sweep' ||
      move==='soar' || move==='airKick' || move==='skyPalm' || move==='signature' && p.hero==='ink' ||
      move==='rush' || move==='reel' || move==='slide' || move==='flurry' || move==='airVault'||move==='advancePalm'||move==='retreatHook'
    if (!canChain) return
    if (since>(p.high?20:10)) {
      this.tip('연계 늦음')
      this.buffered=null
      return
    }
    const light=command==='light'||command==='sweep'
    const heavy=command==='heavy'||command==='uppercut'
    const tech=command==='slot0'||command==='slot1'
    if (!p.clean && !light) {
      this.buffered = null
      return
    }
    let next:Move|undefined
    if (p.height) {
      if (!p.clean || !this.enemy.height || this.enemy.mode!=='hurt') return
      if (p.high) {
        // Let the ascent develop even when the next input arrives in hitstop.
        if (this.landingLink || this.enemy.slamming || since < (move === 'soar' ? 14 : 8)) return
        if (light && move === 'soar') next = 'skyPalm'
        else if (heavy) next = 'skyFall'
        else if (tech) next = 'eject'
        else if (command === 'special' && p.meter === 100) next = 'nova'
        else if (light && move === 'skyPalm') {
          this.landingLink = true
          p.vy = -25
          this.enemy.vy = -22
          this.buffered = null
          this.tip('착지 추격')
          return
        }
      } else if (tech && (move==='airKick'||move==='skyPalm') && airRoute(this.options.arts?.[command==='slot0'?0:1])) {
        this.cast(command==='slot0'?0:1,true)
        this.buffered=null
        return
      } else if (move==='airKick') next=light?'skyPalm':heavy?'skyFall':undefined
      else if ((move==='skyPalm'||move==='airVault') && heavy) next='skyFall'
      else if (move==='skyPalm' && light && !this.landingLink) {
        // Trade a spike for a quick descent and a single grounded follow-up.
        this.landingLink=true
        p.vy=-14
        this.enemy.vy=-5
        this.enemy.duration=this.enemy.frame+30
        this.buffered=null
        this.tip('착지 추격')
        return
      }
    } else if (move==='jab'||move==='cross'||p.clean && (move==='lowHook'||move==='sweep')) {
      if (tech) {
        this.cast(command==='slot0'?0:1)
        this.buffered=null
        return
      }
      if (command==='special') next='special'
      else if (move==='sweep') next=light?'lowHook':'uppercut'
      else if (move==='lowHook') next=light?'heel':'uppercut'
      else if (command==='light') next=move==='jab'?'cross':'kick'
      else if (command==='sweep') next='sweep'
      else if (command==='uppercut') next='uppercut'
      else if (command==='heavy') next=move==='jab'?'signature':'heavy'
    } else if (p.clean) {
      if (move==='signature' && p.hero==='ink' && light) next='cross'
      if (move==='rush'||move==='reel'||move==='slide') {
        if (light) next=move==='slide'?'lowHook':'jab'
        if (heavy) next=command==='uppercut'?'uppercut':move==='slide'?'slideEnd':'heavy'
      }
      if (move==='flurry' && p.hitIndex===2 && heavy) next='flurryEnd'
      if(move==='advancePalm'||move==='retreatHook'){
        if(light)next=move==='advancePalm'?'cross':'jab'
        if(heavy)next=command==='uppercut'?'uppercut':'signature'
      }
    }
    if (next) {
      this.attack(p,next)
      if(move==='airVault'&&next==='skyFall'&&!p.high){
        const target=this.enemy, frames=MOVES.skyFall.startup
        p.vy=clamp((target.height+target.vy*frames+24-p.height)/frames,1,12)
      }
      if(routeInfo(next))this.tip(weaponLabel(p.hero,next)??routeInfo(next)!.name,22)
      this.buffered=null
    }
  }

  private control(input: Input) {
    const p = this.player
    if (this.chargeTicks !== null && ++this.chargeTicks > 12) {
      if (p.mode !== 'charge') {
        p.enter('charge')
        this.emit('charge', p, 'special')
      }
      p.charge(1)
      if (p.meter === 100) {
        this.stopCharge()
        this.emit('full', p, 'special')
        this.tip('기 완충 · 필살 다시 탭')
      }
    }
    const command = this.buffered
    const chase = p.mode === 'attack' && p.launched && this.enemy.height > 0
    if (this.jumpBuffer && (p.free || chase)) {
      this.jump(p, this.jumpDir || (chase ? p.face : 0))
      p.launched = chase
      this.jumpBuffer = 0
      this.tapTime = 0
    }
    if(command&&isDashMove(command)){
      this.buffered=null
      if(p.mode==='dodge'||p.free){
        if(!p.dodgeCooldown)p.evade(command==='dashDrive'?p.face:-p.face)
        this.attack(p,command)
      }
    } else if (p.mode === 'jump' && !p.airStrike && command) {
      if (command==='grab' && p.hero==='lock' && p.height && !p.high) this.attack(p,'airGrab')
      if (command === 'light' || command === 'sweep') this.attack(p, 'airKick')
      if (command === 'heavy' || command === 'uppercut') this.attack(p, 'dive')
      if (command==='slot0'||command==='slot1') {
        if(p.launched&&p.frame<=14&&this.enemy.height&&this.enemy.mode==='hurt')this.attack(p,'soar')
        else this.cast(command==='slot0'?0:1,true)
      }
      this.buffered = null
    } else if (p.mode==='attack' && command) {
      this.follow(command)
    } else if (p.free) {
      if (command) this.ground(command)
      else if (input.held.has('guard') || this.guardTap) {
        p.defend(this.guardTap === 4, !!this.lowTap || input.held.has('down'))
        this.repetitions = 0
      } else if (this.lowTap || input.held.has('down')) {
        if (p.mode !== 'crouch') p.enter('crouch')
      } else {
        const dir = Number(input.held.has('right')) - Number(input.held.has('left'))
        p.walk(dir * this.speed(p)*(this.rule==='wind'?1.25:1))
      }
      this.buffered = null
    }
    if (this.bufferTime > 0 && --this.bufferTime === 0) this.buffered = null
    if (this.guardTap) this.guardTap--
    if (this.jumpBuffer) this.jumpBuffer--
    if (this.lowTap) this.lowTap--
    if (this.tapTime) this.tapTime--
  }

  // Drills always pass through the normal attack, movement and defence code.
  private spar(drill:NonNullable<MatchOptions['drill']>,gap:number) {
    const e=this.enemy
    if(drill==='seal'){
      if(--this.drillReady>0||e.sealWait)e.walk(0)
      else{
        this.drillReady=48
        e.sealWait=sealCooldown
        this.attack(e,'sealShot')
        this.tip('꽃인! 앞 대시로 회피',16)
      }
    }else if (drill==='guard'||drill==='lowGuard') {
      if (gap>123 && this.player.hero!=='seal') e.walk(e.face*2)
      else e.defend(false,drill==='lowGuard')
    } else if (drill==='idle' || drill==='sky' || drill==='power' || drill==='wall') {
      e.walk(gap>84?e.face*2:0)
    } else if (gap>84) e.walk(e.face*2.6)
    else if (--this.drillReady>0) e.walk(0)
    else {
      this.drillReady=72
      if(drill==='jump') this.jump(e,0)
      else this.attack(e,drill==='strike'?'heavy':'grab')
    }
  }

  private think() {
    const e = this.enemy, id = this.options.rival
    if(this.grabCooldown)this.grabCooldown--
    // The dummy still reacts to launches, throws, knockback and wall travel.
    if(this.options.training?.stationary){
      if(e.free)e.walk(0)
      return
    }
    if(this.options.practice&&this.options.drill){
      if(e.free)this.spar(this.options.drill,Math.abs(e.x-this.player.x))
      return
    }
    if (this.antiAirCooldown) this.antiAirCooldown--
    // A rising jump is a read, not a guarantee. No homing or mid-air
    // course correction. Armoured schools that share Titan stay grounded.
    const opponent=this.player
    if(this.canAirGrab(e)&&!this.grabCooldown&&!this.charging&&!this.warning&&!this.regroup &&
       opponent.height>20&&opponent.mode==='jump'&&!opponent.high){
      const gap=Math.abs(e.x-opponent.x)
      if(e.free&&opponent.vy>5&&gap<=115){
        this.jump(e,gap>91?e.face:0)
        return
      }
      if(e.mode==='jump'&&!e.airStrike&&e.frame>=4&&gap<=100&&Math.abs(e.height-opponent.height)<46){
        this.attack(e,'airGrab')
        this.grabCooldown=210
        return
      }
    }
    if (e.mode === 'jump' && !e.airStrike && e.frame >= (this.airPlan === 'dive' ? 10 : this.player.low ? 25 : 15)) {
      this.attack(e, this.airPlan)
      return
    }
    if (this.chain && e.linkable) {
      this.attack(e, e.move === 'jab' ? 'cross' : 'kick')
      this.chain--
      return
    }
    if(this.reaction)this.reaction--
    if(!e.free){
      if(e.mode!=='attack')this.followSweep=false
      this.warning=0
      return
    }
    const rematch=this.options.rematch
    if ((rematch||isBoss(id)) && !this.enraged && e.hp <= e.maxHp / 2) {
      this.enraged = true
      if(rematch)this.tip('후반 · '+rematch.shift+' 주의',72)
      if(this.impression){
        this.tip('두 번째 자세 · '+OPPONENTS[id].name,48)
        this.reaction=60
        this.regroup=this.charging=0
      }
      this.planIndex = this.intentTime = 0
    }
    const diff = Math.abs(e.x - this.player.x)
    const p = this.player
    // Respond to visible travel, not the input. Distant shots invite a
    // jump-in. A committed action cannot be cancelled into this read.
    if(p.seal&&!this.warning&&!this.charging&&!this.regroup){
      const distance=(e.x-p.seal.x)*p.seal.dir
      if(distance>0&&distance<215&&p.seal.age>=(id===0?6:3)){
        if(e.mode==='guard'){e.defend(false,e.low);return}
        if(!this.reaction){
          this.reaction=68
          const read=this.random()
          if(read<.26&&distance>150){this.jump(e,e.face);return}
          if(read<(id===0?.48:.74)){e.defend(false,strikeZone(p).level==='low');return}
        }
      }
    }
    if(this.followSweep){
      this.followSweep=false
      if(diff<141&&!p.height){
        this.attack(e,'sweep')
        return
      }
    }
    // Reactions are committed actions with recovery. Spacing and stance
    // matter, and baiting a read opens a window before the next one.
    if(this.impression&&!this.reaction&&!this.regroup&&!this.charging&&!this.warning){
      const punish=p.mode==='attack'&&p.frame>=6
      let response:Move|undefined
      if(e.hero==='lock'&&diff<114&&!p.height&&p.mode==='guard'&&p.frame>8)response='reverseThrow'
      if(e.hero==='staff'&&diff>147&&diff<200)response=p.low?'heavy':'signature'
      if(e.hero==='crane'&&diff<125&&punish)response='retreatKick'
      if(e.hero==='blade'&&diff<144&&punish)response='counter'
      if(e.hero==='kite'&&p.height>45&&diff<125)response='rise'
      if(e.hero==='reed'&&diff>165&&diff<220)response='palm'
      if(e.hero==='swift'&&diff>126&&diff<185&&p.mode==='walk')response='slide'
      if(e.hero==='titan'&&diff<109&&punish)response='signature'
      if(e.hero==='ink'&&diff<165&&p.mode==='guard')response=p.low?'advanceKick':'quake'
      if(response){
        this.reaction=this.enraged?125:195
        this.attack(e,response)
        return
      }
    }
    // Punish a prolonged passive guard. Walk into throw range first, then
    // commit to the same wind-up and escape window available to the player.
    if (!this.options.practice && id>0 && !this.grabCooldown && p.mode==='guard' && p.frame>=24 && diff<=136) {
      if (diff>90) e.walk(e.face*OPPONENTS[id].speed)
      else {
        this.attack(e,'grab')
        this.grabCooldown=185
      }
      return
    }
    if(this.options.round===2&&this.impression&&!this.reaction&&!this.regroup&&diff<112&&
      p.mode==='walk'&&p.velocity*p.face>0&&!e.dodgeCooldown&&e.x>LEFT+105&&e.x<RIGHT-105){
      this.reaction=185
      e.evade(-e.face)
      return
    }
    if (this.riposte) {
      this.riposte = false
      this.attack(e, 'heavy')
      return
    }
    // The sentinel and boss can punish obvious jump-ins. The short reaction
    // delay lets quick kicks stuff a late uppercut, and a feint bait a miss.
    if (id >= 2 && !this.antiAirCooldown && p.height > 65 && diff < 134 && p.vy > 0
      && (!p.airStrike || this.repetitions < 2)) {
      this.antiAirCooldown = 93
      this.attack(e, 'uppercut')
      return
    }
    // A pause, blocking or varying the opener defeats this prediction.
    const moonSweep=swiftKick(p.hero,p.move)===swiftKicks.retreatKick
    const jumpIn = this.opener === 'airKick' || this.opener === 'dive'
    const predictAt = id === 0 ? (this.opener === 'jab' ? 5 : 4) : jumpIn || this.opener === 'sweep' ? 2 : 3
    if (this.repetitions >= predictAt && p.mode === 'attack' && p.move === this.opener) {
      const m = moveData(p)
      const remainingStep = withdrawsEarly(m) ? 0 : m.step
      if (diff <= m.reach + remainingStep + (jumpIn ? 25 : 0) && p.frame >= m.startup - 5 && p.frame < m.startup + m.active) {
        e.defend(true, p.move === 'sweep' || moonSweep)
        this.regroup = 0
        return
      }
      if (p.move === 'jab' && diff > 116 && diff <= 145 && p.frame <= 11) {
        this.attack(e, 'heavy')
        this.repetitions = 0
        return
      }
    }
    const lowGuard = p.mode === 'attack' && (moonSweep || STRIKES[p.move].level === 'low') && p.frame >= (id === 0 ? 11 : 7)
    if (this.regroup) {
      this.regroup--
      e.defend(false, lowGuard)
      return
    }
    // Full ink announces a lunge. Hold a visible wind-up before committing,
    // then return to the interrupted plan rather than repeating the special.
    if(this.warning){
      if(!--this.warning)this.attack(e,'special')
      else e.walk(0)
      return
    }
    if (e.meter >= 100 && (diff <= 213 || this.charging)) {
      if (this.charging < OPPONENTS[id].charge) {
        this.charging++
        e.defend(false, lowGuard)
      } else {
        this.charging = 0
        if(this.impression)this.warning=18
        else this.attack(e, id === 3||id===11 ? 'smash' : 'special')
      }
      return
    }
    const plan = rematch ? (this.enraged?rematch.phase:rematch.opening)
      : this.options.practice && !id ? PRACTICE
      : this.enraged ? OPPONENTS[id].phase! : this.options.trialPlan??this.impression?.plan??OPPONENTS[id].plan
    const intent = plan[this.planIndex]
    const speed = (OPPONENTS[id].speed + (this.enraged ? 0.45 : 0))*
      (this.impression?heroes[e.hero].speed:1)*(this.rule==='wind'?1.25:1)
    const leap = intent === 'airKick' || intent === 'dive'
    const range = this.impression&&intent==='heavy'?(normalStyle(e.hero,'heavy')?.reach??140)-4
      :this.impression&&intent==='signature'?SIGNATURES[e.hero].reach-3
      :isThrow(intent)&&(this.impression||rematch)?(e.hero==='lock'?109:84)
      :intent==='quake'||intent==='reel'?180:intent==='meteor'?194:intent==='pierce'?163
      :intent === 'smash' ? 224 : intent === 'heavy' ? 136
      : intent === 'rush' || leap ? 190 : intent === 'sweep' ? 121 : intent==='palm'?205:intent==='grab'?84:intent==='signature'&&e.hero==='reed'?158:intent==='retreatHook'?114:intent==='advanceKick'?145:intent==='slide'?170:104
    if (intent === 'cover' || intent === 'back' || intent === 'wait') {
      if (id === 2 && intent === 'cover' && !this.intentTime && diff > 132) {
        e.walk(e.face*speed)
        return
      }
      if (this.intentTime === 0) {
        this.intentTime = (intent === 'cover' ? (id === 2 ? 43 : 20) : intent === 'back' ? 15 : (id === 0 ? 44 : 25))
          + Math.floor(this.random() * 9)
      }
      if (intent === 'cover') e.defend(false, lowGuard)
      else e.walk(intent === 'back' ? -e.face*speed : 0)
      if (--this.intentTime) return
    } else if (diff > range) {
      e.walk(e.face*speed)
      return
    } else if (intent === 'airKick' || intent === 'dive') {
      this.airPlan = intent
      this.jump(e, e.face)
    } else if (intent === 'rush') {
      if (diff > 120 && !e.dodgeCooldown) e.evade(e.face)
    } else {
      this.chain = intent === 'flurry' ? 2 : intent === 'pair' ? 1 : 0
      if (p.low && (intent === 'jab' || intent === 'pair' || intent === 'flurry')) this.attack(e, 'heavy')
      else this.attack(e, intent==='pair'||intent==='flurry'?'jab':intent)
    }
    this.planIndex = (this.planIndex + 1) % plan.length
  }

  private advance(f: Actor) {
    f.frame++
    if(f.sealWait)f.sealWait--
    if (f.invuln) f.invuln--
    if (f.grabLock) f.grabLock--
    if (f.cooldowns[0]) f.cooldowns[0]--
    if (f.cooldowns[1]) f.cooldowns[1]--
    if (f.mode === 'hurt') f.low = false // retain impact stance through hitstop
    if (f.parry) f.parry--
    if (f.parryCooldown) f.parryCooldown--
    if (f.dodgeCooldown) f.dodgeCooldown--
    if (f.pressureDelay) f.pressureDelay--
    else f.pressure = Math.max(0, f.pressure - 0.5)
    if (f.mode === 'attack') {
      if (f.nextHit) {
        f.takeoff=f.height
        f.contact=undefined
        f.hitIndex++
        const beat=superBeat(f)
        f.frame = beat ? 1 : moveData(f).startup - 5
        if(beat)f.duration=beat.startup+beat.active+beat.recovery
        f.nextHit = f.connected = f.clean = false
      }
      const m = moveData(f)
      if(usesWeapon(f)&&f.frame===m.startup-3&&(f.move!=='counter'||f.armed))this.emit('swing',f,f.move)
      // Dip under jabs only while the supporting hand is planted. Mid and
      // low strikes, grabs and the exposed recovery still beat the sweep.
      if (m===swiftKicks.retreatKick) f.low=f.frame>=4 && f.frame<m.startup+m.active+2
      if (f.move === 'uppercut' && f.frame >= m.startup - 4) f.low = false
      if (f.low && f.frame >= m.startup + m.active + 7) f.low = false
      if (!casting(f) && !f.connected && !f.avoided && f.frame === m.startup + m.active) this.emit('whiff', f, f.move)
    }
    if (f.duration && f.frame >= f.duration) {
      if (f.mode === 'down') f.invuln = 10
      if (f.mode === 'down' || f.mode === 'hurt' || f.mode === 'stunned' || f.mode === 'block') f.grabLock = 12
      if (!f.height) f.enter('idle')
      else if (f.mode === 'attack') f.enter('jump')
    }
    if (f.free) {
      f.velocity = 0
      f.airHits = 0
      f.slamming = f.juggled = false
    }
  }

  private integrate(f: Actor) {
    if((this.airHold||f.move==='special')&&(f.mode==='throw'||f.mode==='caught'))return
    const leap = f.mode === 'attack' && (f.move === 'vault' || f.move === 'meteor' ||
      f.move === 'special' && f.hero === 'kite')
    if (leap) {
      const m = moveData(f)
      const end = f.move==='special' ? m.startup+m.active : MOVES[f.move].startup + 3
      // Kite rebounds from the actual contact altitude, even on a late dive.
      const rebound=f.move==='special'&&f.hitIndex>0
      const phase = Math.min(1, f.frame / end)
      const peak = f.move === 'vault' ? 62 : f.move === 'meteor' ? 101 : 104
      const arc=rebound?[0,68,88,138][f.hitIndex]:peak
      const height = 4 * phase * (1 - phase) * arc+(rebound?f.takeoff*(1-phase):0)
      f.vy = phase === 1 ? 0 : height - f.height
      f.height = height
      f.velocity = phase > 0 && phase < 1 ? f.face * m.step / (end - 1) : 0
      if (f.frame === end) this.emit('land',f,f.move)
    } else if (f.height || f.vy) {
      // Momentum is fixed on takeoff. A committed dive accelerates toward
      // the floor. Hitstop skips integration for both actors together.
      const other = f.id ? this.player : this.enemy
      const pursuing = other.mode === 'hurt' && other.height > 0
      if (f.mode === 'attack' && f.move === 'dive' && f.frame >= moveData(f).startup + (pursuing ? 1 : -2)) {
        f.vy = Math.min(f.vy, -4.8)
        f.velocity = f.face * 5.25
      }
      if (!f.high && f.mode === 'attack' && f.move === 'skyFall' && f.frame >= MOVES.skyFall.startup) f.vy = -9
      if(f.mode==='attack'&&routeInfo(f.move)?.air&&f.frame>MOVES[f.move].startup+MOVES[f.move].active)f.velocity*=.72
      if (f.mode === 'hurt' || f.mode === 'ko' || f.mode === 'stunned') f.velocity *= f.impactMove === 'eject' ? 0.98 : 0.88
      f.height += f.vy
      f.vy -= GRAVITY
      if (f.height <= 1e-7) {
        f.height = f.vy = f.velocity = 0
        if (f.mode === 'jump' || f.mode === 'attack') {
          f.enter('land', f.airStrike==='airGrab'?15:f.airStrike === 'dive' ? 12 : f.airStrike ? 8 : 5)
        } else if (f.mode === 'hurt') {
          if (f.slamming) f.enter('down', 30)
          else f.duration = f.frame + (f.airHits > 1 ? 16 : 9)
        }
        if (f.impactMove) {
          this.emit('crash', f, f.impactMove)
          this.freeze = Math.max(this.freeze, f.impactMove === 'nova' ? 6 : 4)
          f.impactMove = null
        }
        f.high = false
        f.airStrike = null
        this.emit('land', f, f.move)
        if (!f.id) {
          this.buffered = null
          if (this.landingLink && f.mode === 'land' && other.mode === 'hurt') {
            // The return jab must meet a grounded opponent even for Swift.
            other.vy=Math.min(other.vy,-other.height/moveData(f,'jab').startup)
            this.attack(f,'jab')
          }
          this.landingLink = false
        }
      }
    } else if (f.mode === 'attack') {
      const m = moveData(f)
      // Plant the leading foot on the first active frame.
      const step = f.hitIndex && f.move!=='special' ? 0 : m.step
      const frames = stepFrames(m,step)
      const plant = withdrawsEarly(m) ? frames : m.startup
      f.velocity = f.frame > plant - frames && f.frame <= plant ? f.face * step / frames : 0
    } else if (f.mode === 'dodge') {
      const length = f.id === 0 && this.options.gear === 'boots' ? 108 : 90
      f.velocity = f.dodgeDir * length * 2 * (DODGE_FRAMES - f.frame) / (DODGE_FRAMES * (DODGE_FRAMES + 1))
    } else if (!f.free) {
      f.velocity *= 0.82
    }
    f.x = clamp(f.x + f.velocity, LEFT, RIGHT)
  }

  private moveBoth() {
    const p = this.player, e = this.enemy
    this.integrate(p)
    this.integrate(e)
    const impact = this.boundary.advance(p, e)
    if (impact) {
      this.events.push(impact)
      if (impact.kind === 'wall') {
        for(const f of [p,e])if(f.seal)this.disperse(f,'fade')
        this.freeze = Math.max(this.freeze, 4)
        this.tip('벽 충돌', 14)
      } else this.tip('장벽 돌파', 30)
    }
    // Ordinary movement cannot cross bodies. Only a completed reverse
    // throw changes side; the same spacing rule applies in either order.
    const left=p.face===1?p:e,right=left===p?e:p
    if (right.x-left.x<MIN_DISTANCE) {
      left.x=clamp((p.x+e.x-MIN_DISTANCE)/2,LEFT,RIGHT-MIN_DISTANCE)
      right.x=left.x+MIN_DISTANCE
    }
  }

  private applyDamage(a:Actor, d:Actor, damage:number) {
    // Retain the hit event and physics; only suppress dummy health loss.
    if(d.id===1 && this.options.training?.infiniteHealth)return
    d.hp = Math.max(0, d.hp - damage)
    if (!d.hp && this.options.practice && d.id === 0) d.hp = d.maxHp
    if (!d.hp) {
      this.player.seal=this.enemy.seal=undefined
      this.winner = a.id
      this.roundEndTick=this.tick
      d.enter('ko')
      d.velocity = 13 * a.face
      this.emit('ko', d, a.move)
      if(a.move==='special')a.nextHit=false
      this.freeze = Math.max(this.freeze,11)
    }
  }

  private canAirGrab(a:Actor){
    return a.hero==='lock'||a.id===1&&!!OPPONENTS[this.options.rival].airGrappler
  }

  private catchAir(a:Actor,d:Actor){
    const followUp=d.mode==='hurt'&&d.juggled&&d.airHits===0&&a.combo>0&&a.combo<5
    if(!this.canAirGrab(a)||a.grabLock||a.high||d.high||a.height<14||d.height<14||
       Math.abs(a.height-d.height)>38||d.grabLock||d.airHits||d.active||
       !(d.mode==='jump'||d.mode==='attack'||followUp))return
    if(d.mode==='attack'&&d.move==='airGrab'&&d.frame<MOVES.airGrab.startup+MOVES.airGrab.active){
      this.escape(a,d)
      return
    }
    this.airHold={attacker:a.height,defender:d.height,priorHits:followUp?a.combo:0}
    a.vy=d.vy=0
    this.hold(a,d)
  }

  private escape(a:Actor,d:Actor) {
    this.clearInput()
    if(a.move==='special'||a.move==='clinch'){a.combo=0;this.groundHoldCombo=0}
    a.enter('stunned',24)
    d.enter('stunned',6)
    a.velocity = -a.face * 5
    d.velocity = -d.face * 2
    if(a.move==='airGrab'){
      this.airHold=undefined
      a.vy=-5
      d.vy=1
      d.enter('jump')
      d.airStrike=null
      d.juggled=false
      d.grabLock=a.grabLock=40
    }
    this.emit('tech', d, a.move==='airGrab'||a.move==='special'||a.move==='clinch'?a.move:'grab')
    this.tip('잡기 풀기 · 반격 기회')
    this.freeze = 5
  }

  private takeHold(a:Actor,d:Actor) {
    // Throws ignore both guard heights, but cannot loop through stun or
    // catch the first airborne, attacking or protected wake-up frame.
    const commandGrab=a.move==='special'&&a.hero==='lock'
    const finisher=a.move==='clinch'
    const confirmed=(commandGrab||finisher)&&a.combo>0&&d.mode==='hurt'
    if(finisher&&(!confirmed||a.hero!=='lock'||a.combo<2||a.combo>=5||a.grabLock||a.invuln||
        a.height||a.vy||a.high||d.high||d.airHits))return
    if (d.grabLock || d.height || d.vy || !(d.free || d.mode === 'attack' || d.mode === 'charge'||confirmed)) return
    if (d.mode === 'attack' && (isThrow(d.move)||d.move==='special'&&d.hero==='lock') && d.frame < moveData(d).startup + moveData(d).active) {
      this.escape(a,d)
      return
    }
    if (d.active || d.mode === 'attack' && d.move === 'smash' && d.frame >= 12) return
    this.hold(a,d)
  }

  private hold(a:Actor,d:Actor){
    const move=a.move
    this.clearInput()
    this.chain = 0
    this.groundHoldCombo=move==='special'||move==='clinch'?a.combo:0
    a.enter('throw',move==='special'?(a.id?40:slamTick+16):36)
    d.enter('caught')
    d.thrower = a.hero
    d.move = move
    a.velocity = d.velocity = 0
    // A predictable grab opener can be broken, but only after a visible
    // attempt. Training opponents keep their selected behaviour.
    this.aiEscape = !this.options.practice && d.id === 1 && this.repetitions >= 2 &&
      this.random() < Math.min(.8,0.32 + this.options.rival * 0.16)
    this.emit('catch',d,move)
    const name=move==='clinch'?'연계 메치기':move==='airGrab'?'공중 메치기':directionInfo(move)?.name??heroes[a.hero].throwName
    this.tip(d.id?(move==='special'?'들소받기 · 붙잡음':name):move==='special'?'들소받기! 잡기로 풀기':move==='airGrab'?'공중잡기! 잡기로 풀기':'잡기!  잡기 눌러 풀기',THROW_ESCAPE_TICKS)
  }

  private resolveThrow(a:Actor,d:Actor) {
    if (a.mode !== 'throw' || d.mode !== 'caught') return
    if (this.techAttempt || this.aiEscape && d.frame === 12) {
      this.escape(a,d)
      return
    }
    const air=this.airHold
    if(air){
      // Match the two altitudes over the squeeze, then accelerate down
      // together. Simulation frames alone advance the arc, even on pause.
      const t=a.frame,blend=Math.min(1,t/7)
      const apex=(air.attacker+air.defender)/2+14
      const drop=Math.max(0,(t-12)/12)**2
      a.height=(air.attacker+(apex-air.attacker)*blend)*(1-drop)
      d.height=(air.defender+(apex-air.defender)*blend)*(1-drop)
      const pull=Math.min(2,Math.max(0,Math.abs(a.x-d.x)-MIN_DISTANCE))
      a.x+=a.face*pull*.5
      d.x+=d.face*pull*.5
    }
    const commandGrab=a.move==='special'&&a.hero==='lock'
    if(commandGrab&&longThrow(a)&&a.frame>THROW_ESCAPE_TICKS){
      // Drag the captured body in, drive forward, then jump as a pair.
      // Keep both roots in bounds and never swap sides at the wall.
      const t=a.frame
      const gap=Math.max(MIN_DISTANCE,Math.abs(a.x-d.x)-2)
      const stride=t<=46 ? 4*Math.sin(Math.PI*(t-15)/31) : t>56 ? .95 : 0
      a.x=clamp(a.x+a.face*stride,LEFT+(a.face<0?gap:0),RIGHT-(a.face>0?gap:0))
      d.x=a.x+a.face*gap
      const u=Math.max(0,(t-56)/(slamTick-56))
      a.height=d.height=4*u*(1-u)*106
    }
    if (a.frame === (commandGrab&&longThrow(a)?slamTick:24)) {
      if(air){
        this.airHold=undefined
        a.airStrike=d.airStrike=null
        a.grabLock=d.grabLock=45
        d.airHits=3
      }
      const move=a.move,variant=directionThrow(move)
      const strength=move==='clinch'?MOVES.clinch.damage:commandGrab?supers.lock[0].damage:air?(air.priorHits?12:MOVES.airGrab.damage)
        :variant?MOVES[move].damage+(a.hero==='lock'?6:a.hero==='titan'?4:0)
        :a.hero==='lock'?25:a.hero==='titan'?23:16
      const base=strength*(this.rule==='close'?1.35:1)
      const damage=a.id?Math.round(base*OPPONENTS[this.options.rival].power):
        Math.round(base*(this.options.gear==='wraps'?1.1:1))
      if(move==='reverseThrow'){
        const x=a.x
        a.x=d.x;d.x=x
        a.face=a.face===1?-1:1;d.face=d.face===1?-1:1
        this.tapTime=this.tapSide=0
      }
      a.combo = (air?.priorHits??this.groundHoldCombo)+1
      this.groundHoldCombo=0
      if(a.id&&this.power==='root')a.hp=Math.min(a.maxHp,a.hp+12)
      if(!commandGrab)a.charge(move==='clinch'?6:18)
      d.charge(9)
      d.slamming = true
      d.enter('down',move==='tripThrow'?42:30)
      d.velocity = a.face * (move==='pushThrow'?24:move==='reverseThrow'?13:move==='tripThrow'?2:a.hero==='reed'?18:a.hero==='titan'?3:9)
      if(air)d.velocity=a.face*5
      if(commandGrab)this.boundary.hit(d,move,damage)
      else if(variant||air)this.boundary.hit(d,move,0)
      this.emit('hit',d,move,damage,false,25)
      if(move==='reverseThrow')this.tip('위치 교대 · 앞/뒤 반전',45)
      this.freeze = commandGrab?superRoute(a)[0].stop:8
      this.applyDamage(a,d,damage)
    }
  }

  private highHit(a: Actor, d: Actor) {
    // No altitude snaps: pick the impulse for a common apex with the same
    // discrete gravity used for jumps. A third aerial contact always ends it.
    const move = a.move
    if (!d.slamming && (move === 'soar' || move === 'skyPalm')) {
      const peak = move === 'soar' ? 340 : 390
      for (const f of [a, d]) {
        f.high = true
        f.vy = Math.sqrt(2 * GRAVITY * Math.max(0, peak - f.height)) - GRAVITY / 2
      }
      a.velocity = a.face * 1.2
      d.velocity = a.face * 4
      this.tip(move === 'soar' ? '고공 추격 · 약' : '약 착지 · 강 강타 · 기술 벽 공격', 25)
    } else if (a.high) {
      d.slamming = true
      d.impactMove = move
      d.vy = move === 'eject' ? -15 : move === 'nova' ? -32 : -24
      d.velocity = a.face * (move === 'eject' ? 30 : 8)
      a.vy = move === 'eject' ? -8 : move === 'nova' ? -27 : -19
      a.velocity = a.face * (move === 'eject' ? 2 : 1)
    }
  }

  private disperse(f:Actor,reason:'clash'|'fade'){
    const shot=f.seal!
    f.seal=undefined
    f.avoided=true
    this.events.push({kind:'whiff',seal:reason,target:f.id,move:shot.move,damage:0,
      dir:shot.dir,x:shot.x,y:-shot.height})
  }

  // A seal stays bound to the casting stance. A punish or throw breaks it.
  // Only live simulation ticks move the head, independently of either body.
  private fly(f:Actor){
    if(!casting(f)||!f.active)return
    const flight=sealFlight[f.move]
    if(this.boundary.fracture&&this.boundary.travel<1){
      if(f.seal)this.disperse(f,'fade')
      f.avoided=true
      return
    }
    if(f.frame===moveData(f).startup){
      const x=f.x+palmOffset*f.face
      const height=superBeat(f)?.height??(f.height+flight.height)
      f.seal={move:f.move,x,previous:x,dir:f.face,age:0,height}
      this.events.push({kind:'cast',seal:'launch',target:f.id,x,y:-height,
        dir:f.face,damage:0,move:f.move})
    }else if(f.seal){
      f.seal.previous=f.seal.x
      f.seal.x=clamp(f.seal.x+flight.speed*f.seal.dir,LEFT,RIGHT)
      f.seal.height+=flight.dy
      f.seal.age++
    }
  }

  private clash(a:Actor,d:Actor){
    const s=a.seal,t=d.seal
    if(!s)return
    const band=strikeZone(a),other=strikeZone(d)
    if(t&&band.bottom+a.height<=other.top+d.height&&band.top+a.height>=other.bottom+d.height&&
       (s.x-t.x)*s.dir>=-20){
      this.disperse(a,'clash')
      this.disperse(d,'clash')
    }else if(!t&&s.move!=='special'&&d.active&&
        (d.move==='palm'||d.move==='dashDrive'||d.move==='dashCheck')&&
        band.bottom+a.height<=other.top+d.height&&band.top+a.height>=other.bottom+d.height&&
        (d.x-s.x)*s.dir<=d.reach&&(d.x-s.previous)*s.dir>=0){
      this.disperse(a,'clash')
    }
  }

  private strike(a: Actor, d: Actor) {
    const move = a.move
    // Several fractional steps can land a few ULPs past an exact boundary.
    const shot=a.seal
    if(casting(a)){
      if(!shot||(d.x-shot.x)*shot.dir>bodyRadius+1e-7||(d.x-shot.previous)*shot.dir< -bodyRadius-1e-7)return
    }else if(Math.abs(a.x-d.x)>a.reach+1e-7)return
    if (!a.active || d.invuln ||
        d.mode === 'down' || d.mode === 'throw' || d.mode === 'caught' || d.slamming) return
    const m = moveData(a)
    const zone = strikeZone(a)
    const path=weaponStrike(a)
    if(path&&Math.abs(a.x-d.x)>path.reach+1e-7)return
    const bottom = Math.max(a.height + (path??zone).bottom, d.height + (d.height ? 12 : 0))
    const top = Math.min(a.height + (path??zone).top, d.height + (d.low ? 91 : 145))
    if (bottom > top) return
    const impact = (bottom + top) / 2
    if(shot)a.seal=undefined
    if (d.mode === 'dodge' && d.frame < 13) {
      this.emit('dodge', d, move)
      a.avoided = true
      return
    }
    if (move==='airGrab') return this.catchAir(a,d)
    if(move==='special'&&a.hero==='lock')return this.takeHold(a,d)
    if (isThrow(move)) return this.takeHold(a,d)
    if(move==='special'&&!a.hitIndex)a.airConfirm=d.height>0
    const beat=superBeat(a)
    if(beat||path||swiftKick(a.hero,move)||normals[a.hero][move])a.contact={distance:Math.abs(d.x-a.x),height:impact-a.height,late:a.frame-m.startup}
    a.connected = true
    a.impactFrame = a.frame
    if (d.mode === 'attack' && d.move === 'counter' && !d.armed &&
        d.frame >= 2 && d.frame < MOVES.counter.startup && move !== 'smash') {
      d.armed = true
      d.frame = MOVES.counter.startup - 3
      a.enter('stunned',25)
      a.velocity = 0
      if (a.height) a.vy = Math.min(-5.5, a.vy)
      if(armed(d.hero))this.emit('swing',d,'counter')
      this.emit('parry',d,move,0,false,impact)
      this.freeze = 5
      return
    }
    const guardPose = d.mode === 'guard' || d.mode === 'block'
    const covers = zone.level === 'low' ? d.low : zone.level === 'mid' || !d.low
    const guarding = guardPose && covers
    if (guarding && d.parry) {
      this.emit('parry', d, move, 0, false, impact)
      d.charge(d.id === 0 && this.options.skill === 'reversal' ? 54 : 26)
      d.pressure = 0
      d.parry = 0
      if (d.id && (move === 'dive' || move === 'airKick' || move === 'sweep' || move === 'uppercut')) {
        this.riposte = true
      }
      a.enter('stunned', 34)
      if (a.height) a.vy = Math.min(-5.5, a.vy)
      a.velocity = -a.face * 2
      a.combo = 0
      this.repetitions = 0
      this.freeze = 7
      return
    }

    // Resolve gear, counter, guard, armor and combo scaling once for each
    // original damage packet. Extra contacts divide only the last packet.
    const packets=baseSupers[a.hero]
    const special=beat?packets[a.hitIndex]:undefined
    // Keep advanced floor-return damage/launch scaling stable at 5+ hits.
    const normal=a.combo>=4?undefined:normalStyle(a.hero,move)
    const strength = special?.damage ?? (move === 'signature' ? SIGNATURES[a.hero].damage : (normal?.damage??m.damage) + (move==='airTrio'&&a.hitIndex===2?3:move==='airMeteor'&&a.hitIndex===1?4:move==='airVault'&&a.hitIndex===1?2:0))
    const pressure = (special?.pressure ?? normal?.pressure ?? m.pressure)*(this.rule==='brittle'||a.id&&this.power==='verdict'?1.5:1)
    const big = strength >= 17
    const counter = !guarding && (d.mode === 'stunned' || d.mode === 'attack' || d.mode === 'charge')
    const armored = d.mode === 'attack' && (
      d.move === 'smash' && d.frame >= 12 && d.frame < MOVES.smash.startup ||
      d.id && this.power==='kiln' && d.move==='heavy' && d.frame>=3 && d.frame<MOVES.heavy.startup ||
      d.hero === 'titan' && d.move === 'signature' && d.frame >= 3 && d.frame < MOVES.signature.startup ||
      normalStyle(d.hero,d.move)?.armor && d.frame>=5 && d.frame<moveData(d).startup-3)
    const power = a.id === 0 ? (this.options.gear === 'wraps' ? 1.1 : 1) : OPPONENTS[this.options.rival].power
    const finisher = a.id === 0 && this.options.skill === 'finisher' && move === 'kick' && a.combo >= 2
    const route=routeInfo(move)
    const routeLast=!!route&&a.hitIndex===route.hits-1
    const launch = !!normal?.launch || move === 'uppercut' || move === 'rise' || move==='slideEnd' || move==='airVault'&&routeLast || move === 'signature' && (a.hero === 'kite'||a.hero==='blade')
    const relaunch = launch && d.juggled
    const count = d.mode === 'hurt' ? a.combo + 1 : 1
    const scale = clamp(1 - (count - 3) * 0.14, 0.45, 1)
    const base = Math.round((strength + (finisher ? 6 : 0)) * power * (this.rule==='sky'&&a.height?1.4:this.rule==='focus'&&counter?1.35:1) * scale * (relaunch ? 0.5 : 1))
    let damage = guarding ? (d.pressure + pressure >= 100 ? Math.ceil(base / 2) : 0)
      : armored ? Math.ceil(base / 4) : Math.round(base * (counter ? 1.2 : 1))
    const beats=superRoute(a)
    const strikes = beat ? beats.length :
      route?.hits??normal?.hits??(move === 'flurry' ? 3 :
      move === 'wheel' || move === 'signature' && (a.hero === 'swift'||a.hero==='crane') ? 2 : 1)
    a.nextHit = !armored && !(beat&&guarding) && a.hitIndex + 1 < strikes && (!route||count<8)
    const pursuit=beat&&a.nextHit&&beats!==packets?beats[a.hitIndex+1]:undefined
    const extraHits=beat?Math.max(0,a.hitIndex+1-packets.length):0
    if(beat&&!guarding&&!armored&&beats.length>packets.length&&a.hitIndex>=packets.length-1){
      if(special)a.remainingDamage=damage
      let weight=0
      for(let i=a.hitIndex;i<beats.length;i++)weight+=beats[i].damage
      damage=Math.round(a.remainingDamage*beat.damage/weight)
      a.remainingDamage-=damage
    }
    d.combo = 0
    if (guarding) {
      if (!a.id) this.tip('막힘')
      d.pressure += pressure
      d.pressureDelay = 54
      d.charge(d.id&&this.power==='mirror'?32:11)
      a.charge(4)
      a.combo = 0
      if (d.pressure >= 100) {
        d.pressure = 0
        d.enter('stunned', 34)
        this.emit('break', d, move, damage, false, impact, route?a.hitIndex:undefined)
        this.freeze = 6
      } else {
        d.enter('block', big ? 13 : 7)
        // The sentinel braces against a second blow, creating an intentional
        // opportunity for the heavy-heavy guard break taught in chapter 3.
        if (d.id === 1 && this.options.rival === 2 && move === 'heavy') this.regroup = 43
        this.emit('guard', d, move, 0, false, impact, route?a.hitIndex:undefined)
        this.freeze = 3
      }
      d.velocity = a.face * (a.nextHit ? 0.3 : big ? 4 : 2)
    } else {
      a.combo = count
      a.clean = !armored
      if (!a.id && count > 1) this.tip(count + '타 연계 성공')
      if (!d.id) {
        this.landingLink = false
        this.stopCharge()
      }
      if(!beat||special)d.charge(a.id&&this.power==='bell'&&a.height?-18:9)
      if (move !== 'special' && move !== 'smash' && move !== 'nova') a.charge(strength + 3)
      if (!armored) {
        const stun = m.stun
        const knockdown = move === 'heel' || move === 'quake' || move === 'meteor' || move === 'skyFall' ||
          move==='flurryEnd'||routeLast&&(move==='airTrio'||move==='airMeteor')||
          (move === 'signature' || beat) && a.hero === 'titan' || count-extraHits>=8
        const push = move==='signature'&&a.hero==='seal'?57:move==='signature'&&a.hero==='lock'?-58:move === 'signature' && a.hero === 'reed' ? 74 : normal?.push??m.push
        d.enter('hurt', stun)
        d.velocity = a.face * (a.nextHit ? 0.2 : relaunch ? 9 : push * (a.id&&this.power==='tide'?.41:.23))
        if(pursuit&&(damage<d.hp||this.options.training?.infiniteHealth)){
          // Ballistic recoil under normal gravity. Land just before the
          // next strike. If it misses, the normal landing recovery expires.
          const flight=pursuit.startup-4
          d.vy=GRAVITY*(flight-1)/2
          d.velocity=a.face*pursuit.recoil!
          d.recoilAngle=beat!.angle
          if(shot)a.castLead=Math.min(shot.age,pursuit.startup-9)
        } else if (d.height > 0) {
          d.airHits++
          d.slamming = !!knockdown || d.airHits >= 3 && !(route?.air&&a.nextHit)
          d.vy = d.slamming ? -13 : route?.air&&a.nextHit ? .8 : move === 'airKick' && d.juggled ? -1
            : move === 'skyPalm' ? -0.6 : Math.min(-5.5, d.vy)
          if(route?.air&&d.slamming)d.impactMove=move
          if (d.juggled && (move === 'airKick' || move === 'skyPalm')) d.velocity = a.face * 1.4
          d.juggled = true
          if (move === 'soar' || a.high) this.highHit(a, d)
        } else if (knockdown) {
          d.enter('down',30)
        } else if (launch && !d.juggled) {
          a.launched = d.juggled = true
          d.vy = 9.02
          d.velocity = a.face * 1.7
        }
        if(route?.air){
          if(a.nextHit){a.vy=.7;a.velocity=a.face*.7}
          else if(move==='airMeteor'||move==='airTrio'){a.vy=-8;a.velocity=a.face*1.3}
          else if(move==='airVault')a.vy=1
        }
        if (d.id === 1) {
          // Defend on waking after a chain. A novice leaves more openings.
          this.regroup = this.options.rival === 0 ? (a.combo >= 3 ? 22 : 0) : this.options.rival === 2 ? 28 : 16
          if (move === 'uppercut') this.regroup = 36
        }
      }
      if (!armored && !a.nextHit) this.boundary.hit(d, move, damage)
      this.emit('hit', d, move, damage, counter && !armored, impact, route?a.hitIndex:undefined, armored)
      this.freeze = beat&&!armored ? beat.stop : big ? 7 : routeLast&&route?.air ? 6 : move === 'kick' ? 5 : 4
    }

    this.applyDamage(a,d,damage)
  }

  step(input: Input): HitEvent[] {
    this.events = []
    // Freeze the entire world between complete ticks. Keep just the latest
    // defender edge, with live holds on thaw. Never replay the caster's tap.
    if(this.superStop){
      if(this.chargeTicks!==null&&(!input.held.has('special')||input.held.size!==1))this.chargeReleased=true
      if(input.pressed.size&&isStartingSuper(this.enemy)&&(this.player.free||this.player.mode==='charge')){
        const side=input.pressed.has('left')?'left':input.pressed.has('right')?'right':undefined
        this.response=side&&this.response?.pressed.has(side)?{...input,doubleTap:side}:input
      }
      this.superStop--
      return this.events
    }
    if(this.chargeReleased){
      this.stopCharge()
      this.chargeReleased=false
    }
    if(this.response){
      if(!input.pressed.size)input={...this.response,held:input.held}
      this.response=undefined
    }
    if (this.winner === null) this.read(input)
    if (this.freeze) {
      this.freeze--
      return this.events
    }
    this.tick++
    if (this.tick >= this.noticeEnd) this.notice = ''
    const p = this.player, e = this.enemy
    this.advance(p)
    this.advance(e)
    if (e.mode !== 'hurt' && e.mode !== 'ko' && !(p.mode==='throw'&&(p.move==='special'||p.move==='clinch'||p.move==='airGrab')&&e.mode==='caught')) {
      p.combo = 0
      if (p.mode !== 'attack') p.artChain.clear()
    }
    if (p.mode !== 'hurt' && p.mode !== 'ko' && !(e.mode==='throw'&&e.move==='special'&&p.mode==='caught')) e.combo = 0
    if (this.winner === null) {
      this.control(input)
      this.think()
      this.moveBoth()
      this.resolveThrow(p,e)
      this.resolveThrow(e,p)
      if (this.freeze) return this.events
      this.fly(p)
      this.fly(e)
      this.clash(p,e)
      this.clash(e,p)
      // Simultaneous hits reward the higher commitment. Exact ties rotate.
      if (e.active && p.active && (priorityDamage(e) - priorityDamage(p) || this.tick % 2) > 0) {
        this.strike(e, p)
        if (this.winner === null) this.strike(p, e)
      } else {
        this.strike(p, e)
        if (this.winner === null) this.strike(e, p)
      }
      for(const f of [p,e]){
        const s=f.seal
        if(s&&(s.height<0||s.age>=sealFlight[s.move].steps||s.x===LEFT||s.x===RIGHT))this.disperse(f,'fade')
      }
      // A same-tick interruption/KO takes priority. Two accepted casts
      // share a single stop and retain the ordinary clash tie-break tick.
      if(this.superStop&&(this.winner!==null||![p,e].some(isStartingSuper)))this.superStop=0
    } else {
      this.moveBoth()
    }
    return this.events
  }
}
