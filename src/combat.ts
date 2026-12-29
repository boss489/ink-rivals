import type { Fighter, HitEvent, Input, MatchOptions, Mode, Move } from './types'

// All timings count simulation frames at 60 Hz, excluding impact freezes.
// Reach is centre to centre (hand/foot extension plus the opposing hurtbox).
export const MOVES = {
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

const GRAVITY = 0.44
const JUMP_VELOCITY = 9.46 // 44 ticks, 106.5 units at the apex
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n))
const LEFT = 69, RIGHT = 960 - LEFT, MIN_DISTANCE = 67
const DODGE_FRAMES = 20
const OPPONENTS = [
  { hp: 86,  speed: 2.2,  power: 0.65, charge: 32 },
  { hp: 96,  speed: 3.35, power: 0.85, charge: 14 },
  { hp: 112, speed: 2.65, power: 1,    charge: 22 },
  { hp: 136, speed: 3,    power: 1,    charge: 0 },
] as const

class Actor implements Fighter {
  readonly face: 1 | -1
  readonly id: 0 | 1
  readonly maxHp: number
  x: number
  height = 0
  vy = 0
  low = false
  airStrike: 'airKick' | 'dive' | null = null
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

  constructor(id: 0 | 1, maxHp: number) {
    this.id = id
    this.x = id ? 629 : 331
    this.face = id ? -1 : 1
    this.hp = this.maxHp = maxHp
  }

  enter(mode: Mode, duration = 0) {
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
      && this.frame >= MOVES[this.move].startup + 2
  }

  get active() {
    const m = MOVES[this.move]
    return this.mode === 'attack' && !this.connected && !this.avoided && this.frame >= m.startup && this.frame < m.startup + m.active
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
      this.parry = 7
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
type Intent = 'jab' | 'pair' | 'flurry' | 'heavy' | 'wait' | 'cover' | 'back' | 'rush' | 'smash' | 'sweep' | 'airKick' | 'dive'
const PLANS: Intent[][] = [
  ['heavy', 'wait', 'pair', 'wait', 'cover', 'heavy', 'wait', 'jab', 'back'],
  ['rush', 'flurry', 'back', 'pair', 'cover', 'airKick', 'wait', 'rush', 'sweep', 'wait'],
  ['cover', 'heavy', 'back', 'heavy', 'cover', 'sweep', 'back', 'cover', 'pair'],
  ['smash', 'pair', 'cover', 'sweep', 'back', 'smash', 'flurry', 'wait'],
  ['smash', 'rush', 'flurry', 'heavy', 'cover', 'smash', 'dive', 'sweep'],
]

// Practice keeps the novice opening, then demonstrates both guard heights.
const PRACTICE: Intent[] = ['heavy', 'wait', 'sweep', 'back', 'airKick', 'wait', 'pair', 'wait']

type Command = 'light' | 'heavy' | 'special' | 'left' | 'right' | 'sweep' | 'uppercut'

export class Match {
  readonly player: Actor
  readonly enemy: Actor
  readonly options: MatchOptions
  tick = 0
  freeze = 0
  winner: 0 | 1 | null = null

  private events: HitEvent[] = []
  private buffered: Command | null = null
  private bufferTime = 0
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
  private enraged = false
  private opener?: Move
  private lastAttackTick = 0
  private repetitions = 0
  private seed: number

  constructor(options: MatchOptions) {
    if (!Number.isInteger(options.rival) || !OPPONENTS[options.rival]) throw new RangeError('Invalid rival')
    this.options = { ...options }
    this.player = new Actor(0, options.gear === 'charm' ? 115 : 100)
    this.enemy = new Actor(1, OPPONENTS[options.rival].hp)
    this.enemy.meter = 0
    this.seed = options.seed ?? 73
    if (options.practice) this.player.meter = 100
  }

  private random() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0
    return this.seed / 4294967296
  }

  private emit(kind: HitEvent['kind'], target: Actor, move: Move, damage = 0, counter = false, impact?: number) {
    const feet = kind === 'jump' || kind === 'land'
    const x = feet ? target.x : target.x + 18 * target.face
    const y = feet ? 0 : -(impact ?? target.height + (target.low ? 55 : 99))
    this.events.push({ kind, target: target.id, x, y, move, damage, counter })
  }

  clearInput() {
    this.buffered = null
    this.bufferTime = this.guardTap = this.tapSide = this.tapTime = 0
    this.jumpBuffer = this.jumpDir = this.lowTap = 0
  }

  // Capture edges even while the animation is frozen. Buffer lifetimes,
  // cooldowns and double-tap windows all use the same non-frozen clock.
  private read(input: Input) {
    const { pressed } = input
    // An aerial input belongs only to this flight. Never let another tap
    // become an unrelated ground attack when landing recovery ends.
    if (this.player.height > 0) {
      if (this.player.mode === 'jump' && !this.player.airStrike) {
        if (pressed.has('light')) this.buffered = 'light'
        if (pressed.has('heavy')) this.buffered = 'heavy'
      }
      return
    }
    let command: Command | null = null
    for (const side of ['left', 'right'] as const) {
      if (!pressed.has(side)) continue
      const dir = side === 'right' ? 1 : -1
      if (this.tapSide === dir && this.tapTime > 0 && !this.player.dodgeCooldown) {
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
    if (pressed.has('light')) command = low ? 'sweep' : 'light'
    if (pressed.has('heavy')) command = low ? 'uppercut' : 'heavy'
    if (pressed.has('special') && this.player.meter >= 100) command = 'special'
    if (command) {
      this.buffered = command
      this.bufferTime = 12
    }
  }

  private attack(f: Actor, move: Move) {
    const m = MOVES[move]
    if (!f.id && (f.free || f.mode === 'jump')) {
      this.repetitions = move === this.opener && this.tick - this.lastAttackTick <= 75 ? this.repetitions + 1 : 1
      this.lastAttackTick = this.tick
      this.opener = move
    }
    f.enter('attack', m.startup + m.active + m.recovery)
    f.connected = false
    f.avoided = false
    f.move = move
    f.launched = false
    f.low = move === 'sweep' || move === 'uppercut'
    if (move === 'airKick' || move === 'dive') f.airStrike = move
    if (move === 'smash' || move === 'special') {
      f.meter = 0
      this.emit('special', f, move)
    }
  }

  private jump(f: Actor, dir: number) {
    f.enter('jump')
    f.move = 'jab' // clear the previous aerial attack for a plain landing
    f.vy = JUMP_VELOCITY
    f.velocity = dir * (f.id === 0 && this.options.gear === 'boots' ? 4.2 : 3.5)
    f.airStrike = null
    this.emit('jump', f, f.move)
  }

  private control(input: Input) {
    const p = this.player
    const command = this.buffered
    // On a clean launch the up edge can cancel recovery. Keeping jump and
    // attack edges separate also accepts a two-thumb chord during hitstop.
    const chase = p.mode === 'attack' && p.launched && this.enemy.height > 0
    if (this.jumpBuffer && (p.free || chase)) {
      this.jump(p, this.jumpDir || (chase ? 1 : 0))
      this.jumpBuffer = 0
      this.tapTime = 0
    }
    if (p.mode === 'jump' && !p.airStrike && command) {
      if (command === 'light' || command === 'sweep') this.attack(p, 'airKick')
      if (command === 'heavy' || command === 'uppercut') this.attack(p, 'dive')
      this.buffered = null
    } else if (p.linkable && command && command !== 'left' && command !== 'right') {
      this.attack(p, command === 'light' ? (p.move === 'jab' ? 'cross' : 'kick') : command)
      this.buffered = null
    } else if (p.free) {
      if (command === 'left' || command === 'right') {
        p.evade(command === 'left' ? -1 : 1)
      } else if (command) {
        this.attack(p, command === 'light' ? 'jab' : command)
      } else if (input.held.has('guard') || this.guardTap) {
        p.defend(this.guardTap === 4, !!this.lowTap || input.held.has('down'))
        this.repetitions = 0
      } else if (this.lowTap || input.held.has('down')) {
        if (p.mode !== 'crouch') p.enter('crouch')
      } else {
        const dir = Number(input.held.has('right')) - Number(input.held.has('left'))
        p.walk(dir * (this.options.gear === 'boots' ? 4.2 : 3.5))
      }
      this.buffered = null
    }
    if (this.bufferTime > 0 && --this.bufferTime === 0) this.buffered = null
    if (this.guardTap) this.guardTap--
    if (this.jumpBuffer) this.jumpBuffer--
    if (this.lowTap) this.lowTap--
    if (this.tapTime) this.tapTime--
  }

  private think() {
    const e = this.enemy, id = this.options.rival
    if (this.antiAirCooldown) this.antiAirCooldown--
    if (e.mode === 'jump' && !e.airStrike && e.frame >= (this.airPlan === 'dive' ? 10 : this.player.low ? 25 : 15)) {
      this.attack(e, this.airPlan)
      return
    }
    if (this.chain && e.linkable) {
      this.attack(e, e.move === 'jab' ? 'cross' : 'kick')
      this.chain--
      return
    }
    if (!e.free) return
    if (id === 3 && !this.enraged && e.hp <= e.maxHp / 2) {
      this.enraged = true
      this.planIndex = this.intentTime = 0
    }
    const diff = e.x - this.player.x
    const p = this.player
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
    const jumpIn = this.opener === 'airKick' || this.opener === 'dive'
    const predictAt = id === 0 ? (this.opener === 'jab' ? 5 : 4) : jumpIn || this.opener === 'sweep' ? 2 : 3
    if (this.repetitions >= predictAt && p.mode === 'attack' && p.move === this.opener) {
      const m = MOVES[p.move]
      if (diff <= m.reach + m.step + (jumpIn ? 25 : 0) && p.frame >= m.startup - 5 && p.frame < m.startup + m.active) {
        e.defend(true, p.move === 'sweep')
        this.regroup = 0
        return
      }
      if (p.move === 'jab' && diff > 116 && diff <= 145 && p.frame <= 11) {
        this.attack(e, 'heavy')
        this.repetitions = 0
        return
      }
    }
    const lowGuard = p.mode === 'attack' && p.move === 'sweep' && p.frame >= (id === 0 ? 11 : 7)
    if (this.regroup) {
      this.regroup--
      e.defend(false, lowGuard)
      return
    }
    // Full ink announces a lunge. Hold a visible wind-up before committing,
    // then return to the interrupted plan rather than repeating the special.
    if (e.meter >= 100 && (diff <= 213 || this.charging)) {
      if (this.charging < OPPONENTS[id].charge) {
        this.charging++
        e.defend(false, lowGuard)
      } else {
        this.charging = 0
        this.attack(e, id === 3 ? 'smash' : 'special')
      }
      return
    }
    const plan = this.options.practice && !id ? PRACTICE : PLANS[this.enraged ? 4 : id]
    const intent = plan[this.planIndex]
    const speed = OPPONENTS[id].speed + (this.enraged ? 0.45 : 0)
    const leap = intent === 'airKick' || intent === 'dive'
    const range = intent === 'smash' ? 224 : intent === 'heavy' ? 136
      : intent === 'rush' || leap ? 190 : intent === 'sweep' ? 121 : 104
    if (intent === 'cover' || intent === 'back' || intent === 'wait') {
      if (id === 2 && intent === 'cover' && !this.intentTime && diff > 132) {
        e.walk(-speed)
        return
      }
      if (this.intentTime === 0) {
        this.intentTime = (intent === 'cover' ? (id === 2 ? 43 : 20) : intent === 'back' ? 15 : (id === 0 ? 44 : 25))
          + Math.floor(this.random() * 9)
      }
      if (intent === 'cover') e.defend(false, lowGuard)
      else e.walk(intent === 'back' ? speed : 0)
      if (--this.intentTime) return
    } else if (diff > range) {
      e.walk(-speed)
      return
    } else if (intent === 'airKick' || intent === 'dive') {
      this.airPlan = intent
      this.jump(e, -1)
    } else if (intent === 'rush') {
      if (diff > 120 && !e.dodgeCooldown) e.evade(-1)
    } else {
      this.chain = intent === 'flurry' ? 2 : intent === 'pair' ? 1 : 0
      if (p.low && (intent === 'jab' || intent === 'pair' || intent === 'flurry')) this.attack(e, 'heavy')
      else this.attack(e, intent === 'heavy' || intent === 'smash' || intent === 'sweep' ? intent : 'jab')
    }
    this.planIndex = (this.planIndex + 1) % plan.length
  }

  private advance(f: Actor) {
    f.frame++
    if (f.mode === 'hurt') f.low = false // retain impact stance through hitstop
    if (f.parry) f.parry--
    if (f.parryCooldown) f.parryCooldown--
    if (f.dodgeCooldown) f.dodgeCooldown--
    if (f.pressureDelay) f.pressureDelay--
    else f.pressure = Math.max(0, f.pressure - 0.5)
    if (f.mode === 'attack') {
      const m = MOVES[f.move]
      if (f.move === 'uppercut' && f.frame >= m.startup - 4) f.low = false
      if (f.move === 'sweep' && f.frame >= m.startup + m.active + 7) f.low = false
      if (!f.connected && !f.avoided && f.frame === m.startup + m.active) this.emit('whiff', f, f.move)
    }
    if (f.duration && f.frame >= f.duration) {
      if (!f.height) f.enter('idle')
      else if (f.mode === 'attack') f.enter('jump')
    }
    if (f.free) {
      f.velocity = 0
      f.juggled = false
    }
  }

  private integrate(f: Actor) {
    if (f.height || f.vy) {
      // Momentum is fixed on takeoff. A committed dive accelerates toward
      // the floor. Hitstop skips integration for both actors together.
      const other = f.id ? this.player : this.enemy
      const pursuing = other.mode === 'hurt' && other.height > 0
      if (f.mode === 'attack' && f.move === 'dive' && f.frame >= MOVES.dive.startup + (pursuing ? 1 : -2)) {
        f.vy = Math.min(f.vy, -4.8)
        f.velocity = f.face * 5.25
      }
      if (f.mode === 'hurt' || f.mode === 'ko' || f.mode === 'stunned') f.velocity *= 0.88
      f.height += f.vy
      f.vy -= GRAVITY
      if (f.height <= 1e-7) {
        f.height = f.vy = f.velocity = 0
        if (f.mode === 'jump' || f.mode === 'attack') {
          f.enter('land', f.airStrike === 'dive' ? 12 : f.airStrike ? 8 : 5)
        } else if (f.mode === 'hurt') {
          f.duration = f.frame + 9
        }
        f.airStrike = null
        this.emit('land', f, f.move)
      }
    } else if (f.mode === 'attack') {
      const m = MOVES[f.move]
      // Plant the leading foot on the first active frame.
      const frames = Math.min(m.startup, m.step > 30 ? 10 : 5)
      f.velocity = f.frame > m.startup - frames && f.frame <= m.startup ? f.face * m.step / frames : 0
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
    if (e.x - p.x < MIN_DISTANCE) {
      p.x = clamp((p.x + e.x - MIN_DISTANCE) / 2, LEFT, RIGHT - MIN_DISTANCE)
      e.x = p.x + MIN_DISTANCE
    }
  }

  private strike(a: Actor, d: Actor) {
    const move = a.move, m = MOVES[move]
    // Several fractional steps can land a few ULPs past an exact boundary.
    if (!a.active || Math.abs(a.x - d.x) > m.reach + 1e-7) return
    const zone = STRIKES[move]
    const bottom = Math.max(a.height + zone.bottom, d.height + (d.height ? 12 : 0))
    const top = Math.min(a.height + zone.top, d.height + (d.low ? 91 : 145))
    if (bottom > top) return
    const impact = (bottom + top) / 2
    if (d.mode === 'dodge' && d.frame < 13) {
      this.emit('dodge', d, move)
      a.avoided = true
      return
    }
    a.connected = true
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

    const big = m.damage >= 17
    const counter = !guarding && (d.mode === 'stunned' || d.mode === 'attack')
    const armored = d.mode === 'attack' && d.move === 'smash' && d.frame >= 12 && d.frame < MOVES.smash.startup
    const power = a.id === 0 ? (this.options.gear === 'wraps' ? 1.1 : 1) : OPPONENTS[this.options.rival].power
    const finisher = a.id === 0 && this.options.skill === 'finisher' && move === 'kick' && a.combo >= 2
    const relaunch = move === 'uppercut' && d.juggled
    const base = Math.round((m.damage + (finisher ? 6 : 0)) * power * (relaunch ? 0.5 : 1))
    const damage = guarding ? (d.pressure + m.pressure >= 100 ? Math.ceil(base / 2) : 0)
      : armored ? Math.ceil(base / 4) : Math.round(base * (counter ? 1.2 : 1))
    d.combo = 0
    if (guarding) {
      d.pressure += m.pressure
      d.pressureDelay = 54
      d.charge(11)
      a.charge(4)
      a.combo = 0
      if (d.pressure >= 100) {
        d.pressure = 0
        d.enter('stunned', 34)
        this.emit('break', d, move, damage, false, impact)
        this.freeze = 6
      } else {
        d.enter('block', big ? 13 : 7)
        // The sentinel braces against a second blow, creating an intentional
        // opportunity for the heavy-heavy guard break taught in chapter 3.
        if (d.id === 1 && this.options.rival === 2 && move === 'heavy') this.regroup = 43
        this.emit('guard', d, move, 0, false, impact)
        this.freeze = 3
      }
      d.velocity = a.face * (big ? 4 : 2)
    } else {
      a.combo = d.mode === 'hurt' ? a.combo + 1 : 1
      d.charge(9)
      if (move !== 'special' && move !== 'smash') a.charge(m.damage + 3)
      if (!armored) {
        d.enter('hurt', m.stun)
        d.velocity = a.face * (relaunch ? 9 : m.push * 0.23)
        if (d.height > 0) {
          // An air hit sends the target down. No infinite launches at the wall.
          d.vy = Math.min(-5.5, d.vy)
          d.juggled = true
        } else if (move === 'uppercut' && !d.juggled) {
          a.launched = d.juggled = true
          d.vy = 9.02
          d.velocity = a.face * 1.7
        }
        if (d.id === 1) {
          // Defend on waking after a chain. A novice leaves more openings.
          this.regroup = this.options.rival === 0 ? (a.combo >= 3 ? 22 : 0) : this.options.rival === 2 ? 28 : 16
          if (move === 'uppercut') this.regroup = 36
        }
      }
      this.emit('hit', d, move, damage, counter && !armored, impact)
      this.freeze = big ? 7 : move === 'kick' ? 5 : 4
    }

    d.hp = Math.max(0, d.hp - damage)
    if (!d.hp && this.options.practice && d.id === 0) d.hp = d.maxHp
    if (!d.hp) {
      this.winner = a.id
      d.enter('ko')
      d.velocity = 13 * a.face
      this.emit('ko', d, move)
      this.freeze = 11
    }
  }

  step(input: Input): HitEvent[] {
    this.events = []
    if (this.winner === null) this.read(input)
    if (this.freeze) {
      this.freeze--
      return this.events
    }
    this.tick++
    const p = this.player, e = this.enemy
    this.advance(p)
    this.advance(e)
    if (e.mode !== 'hurt' && e.mode !== 'ko') p.combo = 0
    if (p.mode !== 'hurt' && p.mode !== 'ko') e.combo = 0
    if (this.winner === null) {
      this.control(input)
      this.think()
      this.moveBoth()
      // Simultaneous hits reward the higher commitment. Exact ties rotate.
      if (e.active && p.active && (MOVES[e.move].damage - MOVES[p.move].damage || this.tick % 2) > 0) {
        this.strike(e, p)
        if (this.winner === null) this.strike(p, e)
      } else {
        this.strike(p, e)
        if (this.winner === null) this.strike(e, p)
      }
    } else {
      this.moveBoth()
    }
    return this.events
  }
}
