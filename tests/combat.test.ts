import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Match, MOVES } from '../src/combat'
import type { Action, Gear, HitEvent, Input } from '../src/types'

const match = (rival = 0, gear: Gear = 'none') => new Match({ rival, gear })
const input = (held: Action[] = [], pressed: Action[] = held): Input =>
  ({ held: new Set(held), pressed: new Set(pressed) })
const none = input()

function run(m: Match, count: number, state = none) {
  const events: HitEvent[] = []
  for (let i = 0; i < count; ++i) events.push(...m.step(state))
  return events
}

test('opposing directions cancel, movement stops on release, boots give 20% more travel', () => {
  for (const [gear, speed] of [['none', 3.5], ['boots', 4.2]] as const) {
    const m = match(0, gear)
    const start = m.player.x
    m.step(input(['left', 'right'], []))
    assert.equal(m.player.x, start)
    run(m, 10, input(['left'], []))
    m.step(none)
    assert.equal(m.player.mode, 'idle')
    assert.ok(Math.abs(m.player.x - start + 10 * speed) < 1e-6)
    run(m, 100, input(['left'], []))
    assert.ok(m.player.x >= 0 && m.player.x < 100)
  }
})

test('double taps dodge in the selected direction, held movement does not retrigger', () => {
  for (const [gear, travel] of [['none', 90], ['boots', 108]] as const) {
    const m = match(0, gear)
    m.step(input(['left']))
    run(m, 7)
    const x = m.player.x
    m.step(input(['left']))
    assert.equal(m.player.mode, 'dodge')
    run(m, 19)
    assert.ok(Math.abs(x - m.player.x - travel) < 1e-6)
    run(m, 40, input(['left'], []))
    assert.equal(m.player.mode, 'walk')
  }
})

test('startup, active and recovery are distinct, with exact reach and one contact per move', () => {
  const jab = MOVES.jab
  for (const gap of [0, 0.1]) {
    const m = match()
    // An immobilized target lets us measure hitbox boundaries independently of AI movement.
    m.enemy.enter('stunned', 50)
    m.enemy.x = m.player.x + jab.step + jab.reach + gap
    m.step(input(['light']))
    assert.deepEqual(run(m, jab.startup - 1), [])
    const impact = m.step(none)
    assert.deepEqual(impact.map(e => e.kind), gap ? [] : ['hit'])
    const remaining = run(m, m.freeze + jab.active + jab.recovery - 1)
    assert.deepEqual(remaining.map(e => e.kind), gap ? ['whiff'] : [])
    assert.equal(m.player.mode, 'attack')
    m.step(none)
    assert.equal(m.player.mode, 'idle')
  }
})

test('missing the first active frame can still hit a target entering range before recovery', () => {
  const m = match()
  m.enemy.enter('stunned', 50)
  m.enemy.x = m.player.x + MOVES.jab.reach + MOVES.jab.step + 1
  m.step(input(['light']))
  assert.equal(run(m, MOVES.jab.startup).length, 0)
  m.enemy.x -= 2
  assert.equal(m.step(none)[0].kind, 'hit')
})

function closeJab() {
  const m = match()
  m.enemy.x = m.player.x + 96
  m.step(input(['light']))
  assert.equal(run(m, MOVES.jab.startup)[0].move, 'jab')
  return m
}

test('hitstop freezes both poses and positions while accepting a buffered three-hit chain', () => {
  const m = closeJab()
  const pose = () => [m.player.frame, m.enemy.frame, m.player.x, m.enemy.x, m.tick]
  const impact = pose()
  assert.ok(m.freeze > 1)
  m.step(input(['light']))
  run(m, m.freeze)
  assert.deepEqual(pose(), impact)
  assert.equal(run(m, 2 + MOVES.cross.startup)[0].move, 'cross')
  assert.equal(m.player.combo, 2)
  m.step(input(['light']))
  assert.equal(run(m, m.freeze + 2 + MOVES.kick.startup)[0].move, 'kick')
  assert.equal(m.player.combo, 3)
  const x = m.enemy.x
  run(m, m.freeze + MOVES.kick.stun)
  assert.equal(m.player.combo, 0)
  assert.ok(m.enemy.x > x + 30)
})

test('cancel recovery on contact into heavy or special, never on a miss', () => {
  for (const action of ['heavy', 'special'] as const) {
    const m = closeJab()
    m.player.meter = 100
    m.step(input([action]))
    run(m, m.freeze + 2)
    assert.equal(m.player.move, action)
    assert.equal(m.player.meter, action === 'special' ? 0 : 100)
  }
  const m = match()
  m.step(input(['light']))
  run(m, 8)
  m.step(input(['heavy']))
  assert.equal(run(m, 22).filter(e => e.kind === 'whiff').length, 1)
  assert.equal(m.player.mode, 'idle')
  assert.equal(m.player.move, 'jab')
})

test('pause and cancellation clear all pending attacks, queued guard and double-tap history', () => {
  for (const action of ['guard', 'light'] as const) {
    const m = closeJab()
    m.step(input([action]))
    m.clearInput()
    run(m, m.freeze + 5)
    assert.equal(m.player.move, 'jab')
    assert.equal(m.player.mode, 'attack')
  }
  const m = match()
  m.step(input(['left']))
  m.clearInput()
  m.step(input(['left']))
  assert.equal(m.player.mode, 'walk')
  m.freeze = 2
  m.step(input(['guard']))
  m.clearInput()
  run(m, 2)
  assert.equal(m.player.mode, 'idle')
})

test('ordinary guard takes pressure, release drops guard, a seven-frame parry creates a punish', () => {
  for (const guardFrames of [7, 8]) {
    const m = match()
    run(m, 94 - guardFrames)
    const events = m.step(input(['guard']))
    events.push(...run(m, guardFrames - 1, input(['guard'], [])))
    assert.equal(events[0].kind, guardFrames === 7 ? 'parry' : 'guard')
    assert.equal(m.player.hp, 100)
    assert.equal(m.player.pressure, guardFrames === 7 ? 0 : MOVES.heavy.pressure)
    if (guardFrames === 7) {
      m.step(input(['heavy']))
      const punish = run(m, m.freeze + 1 + MOVES.heavy.startup)[0]
      assert.equal(punish.counter, true)
      assert.ok(punish.damage > MOVES.heavy.damage)
    }
  }
  const m = match()
  m.step(input(['guard']))
  run(m, 85, input(['guard'], []))
  assert.equal(run(m, 10)[0].kind, 'hit')
  assert.equal(m.player.hp, 100 - Math.round(MOVES.heavy.damage * 0.65))
})

test('two heavy strikes visibly break the sentinel guard and expose a stun window', () => {
  const m = match(2)
  run(m, 65)
  m.step(input(['heavy']))
  assert.equal(run(m, 49)[0].kind, 'guard')
  m.step(input(['heavy']))
  const brk = run(m, 21)[0]
  assert.equal(brk.kind, 'break')
  assert.ok(brk.damage > 0 && brk.damage < MOVES.heavy.damage)
  assert.equal(m.enemy.mode, 'stunned')
  assert.equal(m.enemy.pressure, 0)
})

test('boss windup is readable, armored after 12 ticks, dodgeable and vulnerable to parry', () => {
  for (const response of ['guard', 'parry', 'dodge', 'attack'] as const) {
    const m = match(3)
    const first = run(m, 26)[0]
    assert.equal(first.kind, 'special')
    assert.equal(first.move, 'smash')
    assert.equal(m.enemy.frame, 0)
    if (response === 'attack') {
      run(m, 14)
      m.player.meter = 100
      m.step(input(['special']))
      const armor = run(m, MOVES.special.startup)[0]
      assert.equal(armor.damage, Math.ceil(MOVES.special.damage / 4))
      assert.equal(m.enemy.move, 'smash')
      assert.equal(m.enemy.mode, 'attack')
      assert.equal(run(m, 40)[0].move, 'smash')
      continue
    }
    if (response === 'guard') {
      m.step(input(['guard']))
      assert.equal(run(m, MOVES.smash.startup - 1, input(['guard'], []))[0].kind, 'break')
      assert.equal(m.player.mode, 'stunned')
      continue
    }
    run(m, MOVES.smash.startup - 5)
    if (response === 'parry') m.step(input(['guard']))
    else m.step(input(['right']))
    m.step(none)
    if (response === 'dodge') m.step(input(['right']))
    else m.step(input(['guard'], []))
    const result = run(m, 2, response === 'parry' ? input(['guard'], []) : none)
    assert.equal(result[0].kind, response)
    assert.equal(m.player.hp, 100)
    assert.deepEqual(run(m, 10), [])
  }
})

test('gear bonuses and full-meter threshold affect gameplay, an early special consumes nothing', () => {
  const m = match(0, 'charm')
  assert.equal(m.player.hp, 115)
  m.player.meter = 99
  assert.deepEqual(m.step(input(['special'])), [])
  assert.equal(m.player.meter, 99)
  assert.equal(m.player.mode, 'idle')
  m.player.meter = 100
  assert.equal(m.step(input(['special']))[0].kind, 'special')
  assert.equal(m.player.meter, 0)
  const g = match(0, 'wraps')
  g.enemy.x = g.player.x + 94
  g.enemy.enter('hurt', 50)
  g.step(input(['heavy']))
  assert.equal(run(g, MOVES.heavy.startup)[0].damage, Math.round(MOVES.heavy.damage * 1.1))
})

test('four enemy opening sequences have distinct timing and moves', () => {
  for (const id of [-1, 2.5, 4]) assert.throws(() => match(id), RangeError)
  const signature = [0, 1, 2, 3].map(id => run(match(id), 235).filter(e => e.kind === 'hit').map(e => e.move))
  assert.deepEqual(signature, [
    ['heavy', 'jab', 'cross'], ['jab', 'cross', 'kick', 'jab', 'cross'], ['heavy'], ['smash', 'jab', 'cross']
  ])
})

test('at half health the boss switches from a pair to a rushing three-hit follow-up', () => {
  const attacks = (extraHp: number) => {
    const m = match(3)
    m.enemy.hp = m.enemy.maxHp / 2 + extraHp
    return run(m, 220).filter(e => e.kind === 'hit').map(e => e.move)
  }
  assert.deepEqual(attacks(1), ['smash', 'jab', 'cross'])
  assert.deepEqual(attacks(0), ['smash', 'jab', 'cross', 'kick'])
})

test('full enemy meter signals a visible guard, a single lunge and a full spend', () => {
  for (const rival of [0, 1, 2]) {
    const m = match(rival)
    let charged = false, guarded = false, spent = false
    for (let t = 0; t < 900; t++) {
      const events = m.step(none)
      if (m.enemy.meter === 100) {
        charged = true
        if (m.enemy.mode === 'guard') guarded = true
      }
      const event = events.find(e => e.kind === 'special')
      if (event) {
        assert.ok(charged && guarded)
        assert.equal(event.target, 1)
        assert.equal(event.move, 'special')
        assert.equal(m.enemy.meter, 0)
        assert.equal(run(m, MOVES.special.startup)[0].move, 'special')
        spent = true
        break
      }
    }
    assert.ok(spent)
  }
})

test('a passive fighter loses once, KO animation continues, practice instead restores health', () => {
  const m = match()
  run(m, 900)
  assert.equal(m.winner, null)
  const events = run(m, 300)
  assert.equal(m.winner, 1)
  assert.equal(m.player.mode, 'ko')
  assert.equal(m.player.hp, 0)
  assert.equal(events.filter(e => e.kind === 'ko').length, 1)
  const koFrame = m.player.frame
  run(m, 60, input(['light']))
  assert.equal(m.player.frame, koFrame + 60)
  assert.equal(m.player.hp, 0)
  const training = new Match({ rival: 0, gear: 'none', practice: true })
  assert.equal(training.player.meter, 100)
  assert.equal(run(training, 1200).filter(e => e.kind === 'ko').length, 0)
  assert.equal(training.winner, null)
  assert.ok(training.player.hp > 0)
})

// One input per tick at real move timings; never modify health, position or AI.
// A short reaction delay, a tap cadence, and guarding telegraphs are enough.
type Tactic = 'jab-only' | 'parry' | 'approach' | 'block-and-approach'
function bout(rival: number, tactic: Tactic, seed: number, cadence = 12, reaction = 7) {
  const m = new Match({ rival, gear: 'none', seed })
  const p = m.player, e = m.enemy
  let previous = new Set<Action>()
  for (let t = 0; m.winner === null && t < 3600; t++) {
    const held = new Set<Action>()
    const distance = e.x - p.x
    if (tactic === 'jab-only') {
      if (t % cadence === 0) held.add('light')
    } else if (tactic !== 'approach' && e.mode === 'attack' && e.frame >= reaction && e.frame < MOVES[e.move].startup) {
      if (tactic === 'block-and-approach' || MOVES[e.move].startup - e.frame <= 4) held.add('guard')
    } else {
      if (distance > 110) held.add('right')
      const canPunish = e.mode !== 'walk' && e.mode !== 'idle' && e.mode !== 'dodge'
      if (t % cadence === 0 && (tactic !== 'parry' || canPunish)) {
        held.add(p.meter >= 100 ? 'special' : distance > 108 ? 'heavy' : 'light')
      }
    }
    m.step({ held, pressed: new Set([...held].filter(key => !previous.has(key))) })
    previous = held
    assert.ok(p.x >= 0 && e.x <= 960 && e.x - p.x >= 66.99)
    for (const actor of [p, e]) {
      assert.ok(actor.hp >= 0 && actor.hp <= actor.maxHp)
      assert.ok(actor.meter >= 0 && actor.meter <= 100)
    }
  }
  return [m.winner, m.tick, p.hp, e.hp]
}

test('all chapters are beatable with no purchases or equipment and repeated jabs are punishable', () => {
  for (let id = 0; id < 4; id++) {
    const results = [0, 1, 2, 3, 4].map(seed => bout(id, 'parry', seed))
    assert.deepEqual(results[0], bout(id, 'parry', 0))
    assert.ok(results.some(row => row[0] === 0), 'chapter ' + (id + 1))
    assert.equal(bout(id, 'jab-only', 0)[0], 1)
  }
})

test('varying attack cadence and reaction delay: defense improves late-chapter outcomes', t => {
  for (const id of [0, 1, 2, 3]) {
    let offense = 0, defense = 0, rounds = 0
    for (let seed = 0; seed < 4; seed++) {
      for (let cadence = 8; cadence <= 20; cadence += 2) {
        for (let reaction = 5; reaction <= 13; reaction += 2) {
          if (bout(id, 'approach', seed, cadence, reaction)[0] === 0) offense++
          if (bout(id, 'block-and-approach', seed, cadence, reaction)[0] === 0) defense++
          rounds++
        }
      }
    }
    t.diagnostic(`chapter ${id + 1} scripted wins: offense ${offense}/${rounds}, with guard ${defense}/${rounds}`)
    if (id === 0) assert.ok(offense > rounds * 0.7)
    if (id >= 2) assert.ok(defense > offense && defense > rounds * 0.5)
  }
})

test('reversal rewards a timed parry and finisher boosts only the third connected light', () => {
  const guard = new Match({rival:0, gear:'none', skill:'reversal'})
  run(guard,90)
  guard.step(input(['guard']))
  assert.equal(run(guard,3,input(['guard'],[]))[0].kind,'parry')
  assert.equal(guard.player.meter,74)

  const m = new Match({rival:0, gear:'none', skill:'finisher'})
  m.enemy.x=m.player.x+96
  m.step(input(['light']))
  run(m,MOVES.jab.startup)
  m.step(input(['light']))
  assert.equal(run(m,m.freeze+2+MOVES.cross.startup)[0].damage,MOVES.cross.damage)
  m.step(input(['light']))
  assert.equal(run(m,m.freeze+2+MOVES.kick.startup)[0].damage,MOVES.kick.damage+6)
})
