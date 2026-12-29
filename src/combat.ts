import type { Fighter, HitEvent, Input, MatchOptions, Mode, Move } from './types'

// All timings count simulation frames at 60 Hz, excluding impact freezes.
// Reach is centre to centre (hand/foot extension plus the opposing hurtbox).
export const MOVES = {
  jab:     { startup: 7,  active: 4, recovery: 15, reach: 110, damage: 8,  push: 10, stun: 15, pressure: 18, step: 6 },
  cross:   { startup: 7,  active: 4, recovery: 16, reach: 116, damage: 9,  push: 12, stun: 17, pressure: 21, step: 9 },
  kick:    { startup: 11, active: 4, recovery: 21, reach: 130, damage: 13, push: 41, stun: 21, pressure: 31, step: 14 },
  heavy:   { startup: 19, active: 5, recovery: 25, reach: 143, damage: 17, push: 46, stun: 23, pressure: 60, step: 10 },
  special: { startup: 15, active: 6, recovery: 30, reach: 150, damage: 31, push: 66, stun: 28, pressure: 85, step: 78 },
  smash:   { startup: 54, active: 6, recovery: 42, reach: 150, damage: 28, push: 75, stun: 28, pressure: 100, step: 96 },
} as const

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
  }

  get free() {
    return this.mode === 'idle' || this.mode === 'walk' || this.mode === 'guard'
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

  defend(timed: boolean) {
    if (this.mode !== 'guard') this.enter('guard')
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
type Intent = 'jab' | 'pair' | 'flurry' | 'heavy' | 'wait' | 'cover' | 'back' | 'rush' | 'smash'
const PLANS: Intent[][] = [
  ['heavy', 'wait', 'pair', 'wait', 'cover', 'heavy', 'wait', 'jab', 'back'],
  ['rush', 'flurry', 'back', 'pair', 'cover', 'heavy', 'wait', 'rush', 'pair', 'wait'],
  ['cover', 'heavy', 'back', 'heavy', 'cover', 'pair', 'back', 'cover', 'heavy'],
  ['smash', 'pair', 'cover', 'heavy', 'back', 'smash', 'flurry', 'wait'],
  ['smash', 'rush', 'flurry', 'heavy', 'cover', 'smash', 'pair', 'heavy'],
]

type Command = 'light' | 'heavy' | 'special' | 'left' | 'right'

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
  private tapSide = 0
  private tapTime = 0
  private planIndex = 0
  private intentTime = 0
  private charging = 0
  private chain = 0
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

  private emit(kind: HitEvent['kind'], target: Actor, move: Move, damage = 0, counter = false) {
    const y = move === 'heavy' || move === 'cross' ? -119 : move === 'smash' ? -84 : -99
    this.events.push({ kind, target: target.id, x: target.x + 18 * target.face, y, move, damage, counter })
  }

  clearInput() {
    this.buffered = null
    this.bufferTime = this.guardTap = this.tapSide = this.tapTime = 0
  }

  // Capture edges even while the animation is frozen. Buffer lifetimes,
  // cooldowns and double-tap windows all use the same non-frozen clock.
  private read(input: Input) {
    const { pressed } = input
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
    }
    if (pressed.has('light')) command = 'light'
    if (pressed.has('heavy')) command = 'heavy'
    if (pressed.has('special') && this.player.meter >= 100) command = 'special'
    if (command) {
      this.buffered = command
      this.bufferTime = 12
    }
  }

  private attack(f: Actor, move: Move) {
    const m = MOVES[move]
    if (!f.id && f.free) {
      this.repetitions = move === this.opener && this.tick - this.lastAttackTick <= 75 ? this.repetitions + 1 : 1
      this.lastAttackTick = this.tick
      this.opener = move
    }
    f.enter('attack', m.startup + m.active + m.recovery)
    f.connected = false
    f.avoided = false
    f.move = move
    if (move === 'smash' || move === 'special') {
      f.meter = 0
      this.emit('special', f, move)
    }
  }

  private control(input: Input) {
    const p = this.player
    const command = this.buffered
    if (p.linkable && command && command !== 'left' && command !== 'right') {
      this.attack(p, command === 'light' ? (p.move === 'jab' ? 'cross' : 'kick') : command)
      this.buffered = null
    } else if (p.free) {
      if (command === 'left' || command === 'right') {
        p.evade(command === 'left' ? -1 : 1)
      } else if (command) {
        this.attack(p, command === 'light' ? 'jab' : command)
      } else if (input.held.has('guard') || this.guardTap) {
        p.defend(this.guardTap === 4)
        this.repetitions = 0
      } else {
        const dir = Number(input.held.has('right')) - Number(input.held.has('left'))
        p.walk(dir * (this.options.gear === 'boots' ? 4.2 : 3.5))
      }
      this.buffered = null
    }
    if (this.bufferTime > 0 && --this.bufferTime === 0) this.buffered = null
    if (this.guardTap) this.guardTap--
    if (this.tapTime) this.tapTime--
  }

  private think() {
    const e = this.enemy, id = this.options.rival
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
    // Read repeated openers only after seeing the same rhythm multiple times.
    // A pause, blocking or varying the opener defeats this prediction.
    const p = this.player
    const predictAt = id === 0 ? (this.opener === 'jab' ? 5 : 4) : 3
    if (this.repetitions >= predictAt && p.mode === 'attack' && p.move === this.opener) {
      const m = MOVES[p.move]
      if (diff <= m.reach + m.step && p.frame >= m.startup - 5 && p.frame < m.startup + m.active) {
        e.defend(true)
        this.regroup = 0
        return
      }
      if (p.move === 'jab' && diff > 116 && diff <= 145 && p.frame <= 11) {
        this.attack(e, 'heavy')
        this.repetitions = 0
        return
      }
    }
    if (this.regroup) {
      this.regroup--
      e.defend(false)
      return
    }
    // Full ink announces a lunge. Hold a visible wind-up before committing,
    // then return to the interrupted plan rather than repeating the special.
    if (e.meter >= 100 && (diff <= 213 || this.charging)) {
      if (this.charging < OPPONENTS[id].charge) {
        this.charging++
        e.defend(false)
      } else {
        this.charging = 0
        this.attack(e, id === 3 ? 'smash' : 'special')
      }
      return
    }
    const plan = PLANS[this.enraged ? 4 : id]
    const intent = plan[this.planIndex]
    const speed = OPPONENTS[id].speed + (this.enraged ? 0.45 : 0)
    const range = intent === 'smash' ? 224 : intent === 'heavy' ? 136 : intent === 'rush' ? 190 : 104
    if (intent === 'cover' || intent === 'back' || intent === 'wait') {
      if (id === 2 && intent === 'cover' && !this.intentTime && diff > 132) {
        e.walk(-speed)
        return
      }
      if (this.intentTime === 0) {
        this.intentTime = (intent === 'cover' ? (id === 2 ? 43 : 20) : intent === 'back' ? 15 : (id === 0 ? 44 : 25))
          + Math.floor(this.random() * 9)
      }
      if (intent === 'cover') e.defend(false)
      else e.walk(intent === 'back' ? speed : 0)
      if (--this.intentTime) return
    } else if (diff > range) {
      e.walk(-speed)
      return
    } else if (intent === 'rush') {
      if (diff > 120 && !e.dodgeCooldown) e.evade(-1)
    } else {
      this.chain = intent === 'flurry' ? 2 : intent === 'pair' ? 1 : 0
      this.attack(e, intent === 'heavy' || intent === 'smash' ? intent : 'jab')
    }
    this.planIndex = (this.planIndex + 1) % plan.length
  }

  private advance(f: Actor) {
    f.frame++
    if (f.parry) f.parry--
    if (f.parryCooldown) f.parryCooldown--
    if (f.dodgeCooldown) f.dodgeCooldown--
    if (f.pressureDelay) f.pressureDelay--
    else f.pressure = Math.max(0, f.pressure - 0.5)
    if (f.mode === 'attack') {
      const m = MOVES[f.move]
      if (!f.connected && !f.avoided && f.frame === m.startup + m.active) this.emit('whiff', f, f.move)
    }
    if (f.duration && f.frame >= f.duration) f.enter('idle')
    if (f.free) f.velocity = 0
  }

  private integrate(f: Actor) {
    if (f.mode === 'attack') {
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
    if (d.mode === 'dodge' && d.frame < 13) {
      this.emit('dodge', d, move)
      a.avoided = true
      return
    }
    a.connected = true
    const guarding = d.mode === 'guard' || d.mode === 'block'
    if (guarding && d.parry) {
      this.emit('parry', d, move)
      d.charge(d.id === 0 && this.options.skill === 'reversal' ? 54 : 26)
      d.pressure = 0
      d.parry = 0
      a.enter('stunned', 34)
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
    const base = Math.round((m.damage + (finisher ? 6 : 0)) * power)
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
        this.emit('break', d, move, damage)
        this.freeze = 6
      } else {
        d.enter('block', big ? 13 : 7)
        // The sentinel braces against a second blow, creating an intentional
        // opportunity for the heavy-heavy guard break taught in chapter 3.
        if (d.id === 1 && this.options.rival === 2 && move === 'heavy') this.regroup = 43
        this.emit('guard', d, move)
        this.freeze = 3
      }
      d.velocity = a.face * (big ? 4 : 2)
    } else {
      a.combo = d.mode === 'hurt' ? a.combo + 1 : 1
      d.charge(9)
      if (move !== 'special' && move !== 'smash') a.charge(m.damage + 3)
      if (!armored) {
        d.enter('hurt', m.stun)
        d.velocity = a.face * m.push * 0.23
        if (d.id === 1) {
          // Defend on waking after a chain. A novice leaves more openings.
          this.regroup = this.options.rival === 0 ? (a.combo >= 3 ? 22 : 0) : this.options.rival === 2 ? 28 : 16
        }
      }
      this.emit('hit', d, move, damage, counter && !armored)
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
