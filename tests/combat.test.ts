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

test('cancel recovery on contact into signature or special, never on a miss', () => {
  for (const action of ['heavy', 'special'] as const) {
    const m = closeJab()
    m.player.meter = 100
    m.step(input([action]))
    run(m, m.freeze + 2)
    assert.equal(m.player.move, action === 'heavy' ? 'signature' : action)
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
      const armor = run(m, m.superStop + MOVES.special.startup)[0]
      assert.equal(armor.damage, Math.ceil(MOVES.special.damage / 4))
      assert.equal(armor.armor,true,'armored impact is tagged separately for the audio engine')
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
  for (const id of [-1, 2.5, 68]) assert.throws(() => match(id), RangeError)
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
        assert.equal(run(m, m.superStop + MOVES.special.startup)[0].move, 'special')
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

test('jump has fixed momentum, an apex and a single landing, with no double jumps', () => {
  for (const gear of ['none', 'boots'] as const) {
    const m = match(0, gear)
    const p = m.player
    const start = p.x
    const takeoff = m.step(input(['left', 'up']))[0]
    assert.deepEqual([takeoff.kind, takeoff.target, takeoff.x, takeoff.y], ['jump', 0, start, 0])
    const heights = [p.height]
    const events: HitEvent[] = []
    for (let tick = 1; tick < 44; tick++) {
      events.push(...m.step(tick === 12 ? input(['up', 'right']) : none))
      heights.push(p.height)
    }
    assert.equal(heights[43], 0)
    assert.ok(heights[21] > 106 && heights[21] < 107)
    assert.equal(heights[21], Math.max(...heights))
    assert.ok(Math.abs(start - p.x - (gear === 'boots' ? 4.2 : 3.5) * 43) < 1e-6)
    assert.equal(p.vy, 0)
    assert.equal(p.mode, 'land')
    assert.deepEqual(events.map(e => [e.kind, e.y, e.target]), [['land', 0, 0]])
    run(m, 5)
    assert.equal(p.mode, 'idle')
  }
})

test('one strike per flight, no buffered air input spills into ground attacks after landing or pause', () => {
  const m = match()
  m.step(input(['up', 'light']))
  assert.equal(m.player.move, 'airKick')
  run(m, 39)
  m.step(input(['up', 'heavy']))
  run(m, 16)
  assert.equal(m.player.mode, 'idle')
  assert.equal(m.player.move, 'airKick')
  assert.equal(m.player.height, 0)
  for (const action of ['up', 'down'] as const) {
    const frozen = match()
    frozen.freeze = 2
    frozen.step(input([action, 'light']))
    frozen.clearInput()
    run(frozen, 5)
    assert.equal(frozen.player.mode, 'idle')
  }
})

test('ducking a high jab prevents follow-ups, crouching guard still covers mid body blows', () => {
  const duck = match(1)
  run(duck, 55)
  duck.step(input(['down']))
  assert.equal(duck.player.mode, 'crouch')
  const miss = run(duck, 16, input(['down'], []))
  assert.deepEqual(miss.map(e => [e.kind, e.move]), [['whiff', 'jab']])
  assert.equal(duck.player.hp, 100)
  duck.step(none)
  assert.equal(duck.player.low, false)

  const block = match(1)
  run(block, 40)
  block.step(input(['guard']))
  assert.equal(run(block, 20, input(['guard'], []))[0].kind, 'guard')
  const body = run(block, 35, input(['guard', 'down'], []))
  assert.deepEqual(body.map(e => [e.kind, e.move]), [['guard', 'cross'], ['guard', 'kick']])
  assert.equal(block.player.hp, 100)
  assert.equal(block.player.low, true)
})

test('overheads punish low guard, a sweep beats standing guard but loses to low guard and jump', () => {
  for (const low of [true, false]) {
    const defense: Action[] = low ? ['down', 'guard'] : ['guard']
    for (const [rival, start, move] of [[0, 80, 'heavy'], [1, 240, 'airKick'], [1, 320, 'sweep']] as const) {
      const m = match(rival)
      run(m, start)
      m.step(input(defense))
      const impact = run(m, 36, input(defense, [])).find(e => e.move === move && e.target === 0)
      assert.equal(impact?.kind, (move === 'sweep') === low ? 'guard' : 'hit')
      if (move === 'sweep') assert.ok(impact && impact.y < 0 && impact.y >= -36)
    }
  }
  const m = match(1)
  run(m, 330)
  m.step(input(['up']))
  assert.deepEqual(run(m, 22).map(e => [e.kind, e.move]), [['whiff', 'sweep']])
})

test('a buffered uppercut chase supports a four-hit route from the actual starting positions', () => {
  for (const finish of ['light', 'heavy'] as const) {
    const m = match()
    run(m, 37, input(['right'], []))
    m.step(input(['light']))
    const hits = run(m, 9)
    m.step(input(['light']))
    hits.push(...run(m, 10))
    m.step(input(['down', 'heavy']))
    hits.push(...run(m, 17))
    assert.ok(m.enemy.vy > 0)
    assert.ok(m.freeze > 0)
    // Right thumb can arrive one tick before the left thumb during hitstop.
    m.step(input([finish]))
    m.step(input(['up']))
    hits.push(...run(m, finish === 'light' ? 11 : 16))
    assert.deepEqual(hits.filter(e => e.kind === 'hit').map(e => e.move),
      ['jab', 'cross', 'uppercut', finish === 'light' ? 'airKick' : 'dive'])
    assert.equal(m.player.combo, 4)
    assert.ok(m.player.height > 0 && m.enemy.height > 0)
    assert.ok(m.enemy.vy < 0)
    const pose = [m.player.height, m.enemy.height, m.player.vy, m.enemy.vy]
    run(m, m.freeze)
    assert.deepEqual([m.player.height, m.enemy.height, m.player.vy, m.enemy.vy], pose)
    const lands = run(m, 48).filter(e => e.kind === 'land')
    assert.equal(lands.length, 2)
    assert.equal(m.enemy.height + m.player.height, 0)
  }
})

test('a blocked or missed launcher cannot jump-cancel, the sentinel can punish an obvious jump-in', () => {
  for (const block of [true, false]) {
    const m = match(2)
    run(m, 33, block ? input(['right'], []) : none)
    m.step(none)
    m.step(input(['down', 'heavy']))
    const events = run(m, 17)
    assert.equal(events[0].kind, block ? 'guard' : 'whiff')
    m.step(input(['up', 'light']))
    assert.ok(run(m, 25).every(e => e.kind !== 'jump'))
  }
  const m = match(2)
  run(m, 50)
  m.step(input(['up', 'right']))
  const antiAir = run(m, 21)[0]
  assert.deepEqual([antiAir.target, antiAir.kind, antiAir.move], [0, 'hit', 'uppercut'])
  assert.ok(m.player.height > 0 && m.player.vy < 0)
})

test('an aerial parry forces descent before stun ends and gives the defender a real punish', () => {
  const m = match(2)
  const events: string[] = []
  for (let tick = 0; tick < 80; tick++) {
    const taps: Action[] = tick % 12 === 0 ? ['up', 'heavy'] : []
    for (const e of m.step(input(['right', ...taps], taps))) {
      if (e.kind === 'parry') {
        assert.equal(m.player.mode, 'stunned')
        assert.ok(m.player.height > 0 && m.player.vy < 0)
      }
      if (e.kind === 'land' && events.includes('parry')) {
        assert.equal(m.player.mode, 'stunned')
        assert.equal(m.player.height, 0)
      }
      events.push(e.kind)
    }
  }
  assert.deepEqual(events.slice(-3), ['parry', 'land', 'hit'])
  assert.ok(m.player.hp < m.player.maxHp)
})

test('predictable sweeps and dives have counters, even at a wall a launcher cannot loop on wakeup', () => {
  for (const [rival, actions] of [[1, ['down', 'light']], [2, ['up', 'heavy']]] as const) {
    for (const cadence of [8, 12, 16, 20]) {
      const m = match(rival)
      for (let t = 0; t < 2400 && m.winner === null; t++) {
        const taps = t % cadence === 0 ? [...actions] : []
        m.step(input(['right', ...taps], taps))
      }
      assert.equal(m.winner, 1)
    }
  }
  for (const rival of [0, 1, 2, 3]) {
    for (const cadence of [8, 10, 12, 14, 16, 18, 20]) {
      for (let seed = 0; seed < 4; seed++) {
        const m = new Match({ rival, gear: 'none', seed })
        m.enemy.x = 891
        m.player.x = 812
        for (let t = 0; t < 1600 && m.winner === null; t++) {
          const taps: Action[] = t % cadence === 0 ? ['down', 'heavy'] : []
          m.step(input(['right', ...taps], taps))
          assert.ok(m.player.combo <= 2)
          assert.ok(m.enemy.height >= 0 && m.enemy.height < 107)
        }
        if (rival !== 0) assert.equal(m.winner, 1)
      }
    }
  }
})

test('practice teaches the new guard heights after the familiar opening while campaign one stays simple', () => {
  const practice = new Match({ rival: 0, gear: 'none', practice: true })
  const first = run(practice, 400).filter(e => e.kind === 'hit')
  assert.deepEqual(first.slice(0, 3).map(e => e.move), ['heavy', 'sweep', 'airKick'])
  assert.ok(run(match(), 400).every(e => e.move !== 'sweep' && e.move !== 'airKick'))
})

test('at the tip of a jab, the body blow connects but the shorter launcher can miss', () => {
  for (const steps of [34, 35]) {
    const m = match()
    run(m, steps, input(['right'], []))
    let taps: Action[] = ['light']
    const result: string[] = []
    for (let t = 0; t < 55; t++) {
      const events = m.step(input(taps))
      taps = []
      for (const e of events) {
        if (e.kind === 'whiff' && e.target === 0) result.push('miss-' + e.move)
        if (e.kind !== 'hit' || e.target !== 1) continue
        result.push(e.move)
        if (e.move === 'jab') taps = ['light']
        if (e.move === 'cross') taps = ['down', 'heavy']
      }
    }
    assert.deepEqual(result, ['jab', 'cross', steps === 34 ? 'miss-uppercut' : 'uppercut'])
  }
})
