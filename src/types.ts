import type {DashMove,DirectionMove} from './direction'
import type { ArtId, Hero, RouteMove } from './roster'
export type Action = 'up'|'down'|'left'|'right'|'light'|'heavy'|'guard'|'special'|'tech'|'grab'
export type Move = 'sealShot'|'sealLow'|'sweep'|'uppercut'|'airKick'|'dive'|'jab'|'cross'|'kick'|'heavy'|'special'|'smash'
  |'grab'|'airGrab'|'signature'|'lowHook'|'heel'|'skyPalm'|'skyFall'|'soar'|'eject'|'nova'|ArtId|RouteMove|DirectionMove|DashMove|'clinch'
export type Mode = 'crouch'|'jump'|'land'|'idle'|'walk'|'attack'|'guard'|'hurt'|'block'|'dodge'|'ko'|'stunned'|'throw'|'caught'|'down'|'charge'
export type Skin = 'jade'|'gold'|'violet'|'frost'
export type Gear = 'none'|'wraps'|'charm'|'boots'
export type Skill = 'standard'|'reversal'|'finisher'
export type Input = { held: ReadonlySet<Action>, pressed: ReadonlySet<Action>, jumpAxis?:number, doubleTap?:'left'|'right' }
export interface Fighter {
  id: 0|1  // player or CPU
  x: number
  height: number  // foot altitude above the floor
  vy: number      // positive on ascent
  low: boolean    // low hurtbox, including crouch guard
  face: 1|-1
  hp: number
  maxHp: number
  meter: number  // 0..100
  mode: Mode
  frame: number  // ticks since mode started, 0-based
  move: Move
  velocity: number // signed x speed
  combo: number
  seal?:import('./seals').Seal
  hero: Hero
  thrower: Hero
  invuln: number
  cooldowns: [number, number]
  hitIndex: number
  airConfirm?:boolean
  castLead?:number
  recoilAngle?:number
  armed: boolean
  high: boolean    // committed high-altitude pursuit, up to landing
  slamming: boolean
  contact?:{distance:number,height:number,late:number}
  readonly reach: number
}
export type HitEvent = {
  seal?:'launch'|'fade'|'clash'|'contact'
  superHits?:number
  superHero?:import('./supers').SuperHero // clean contact only, including a finishing blow
  weapon?:'staff'|'blade'
  angle?:number
  kind: 'swing'|'jump'|'land'|'hit'|'guard'|'parry'|'dodge'|'whiff'|'special'|'ko'|'break'|'cast'|'tech'|'catch'|'charge'|'full'|'crash'|'wall'|'breach'
  target: 0|1
  x: number
  y: number // NEGATIVE relative to ground
  damage: number
  move: Move
  counter?:boolean
  armor?:boolean // impact absorbed by active armor; audio/visual feedback only
  phase?:number
  dir?:1|-1 // horizontal impact direction, independent of player identity
}
export type TrainingSettings = { infiniteHealth:boolean, stationary:boolean }
export type MatchOptions = {
  rematch?:{shift:string,opening:readonly import('./story').Intent[],phase:readonly import('./story').Intent[]},
  trialPlan?: readonly import('./story').Intent[],
  rival: number, round?:number, assist?:number, gauntlet?:boolean, gear: Gear, skill?:Skill, practice?:boolean, seed?:number,
  hero?:Hero, arts?:[ArtId|null,ArtId|null], training?:TrainingSettings, drill?:'idle'|'sky'|'guard'|'lowGuard'|'grab'|'strike'|'jump'|'power'|'wall'|'seal'
}
