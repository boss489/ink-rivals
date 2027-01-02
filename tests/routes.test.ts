import assert from 'node:assert/strict'
import { test } from 'node:test'
import {normals} from '../src/normals'
import { Match, MOVES } from '../src/combat'
import { arts, artIds, heroes, heroIds, type Hero } from '../src/roster'
import type { Action, HitEvent, Input, MatchOptions } from '../src/types'

const drill = (options: Partial<MatchOptions> = {}) =>
  new Match({ gear: 'none', rival: 0, practice: true, drill: 'idle', ...options })
const tap = (...keys: Action[]): Input => ({ held: new Set(keys), pressed: new Set(keys) })
const idle = tap()
function run(m: Match, ticks: number, input = idle) {
  const events: HitEvent[] = []
  for (let i = 0; i < ticks; ++i) events.push(...m.step(input))
  return events
}

// Use a fresh button edge on each confirmed impact, never a forced state
// transition. Delays include hitstop, as they would on a touch screen.
function combo(m: Match, buttons: Action[][], delay = 1) {
  const hits: { frame: number, move: string, count: number, damage: number, height: number }[] = []
  let next = 1
  for (let frame = 1; frame < 240; ++frame) {
    const edge = frame === next && buttons[hits.length]
    for (const ev of m.step(edge ? tap(...edge) : idle)) {
      if (ev.kind !== 'hit' || ev.target !== 1) continue
      hits.push({ frame, move: ev.move, count: m.player.combo, damage: ev.damage, height: m.player.height })
      next = frame + delay
    }
    if (hits.length === buttons.length) break
  }
  return hits
}

const light: Action[] = ['light'], heavy: Action[] = ['heavy'], low: Action[] = ['down', 'light']
const up: Action[] = ['down', 'heavy'], chase: Action[] = ['up', 'light']

test('all ten fighters can return to the floor from a low opener, scale and finish at eight hits', () => {
  for (const hero of heroIds) for (const delay of [1, 8, 14]) {
    const m = drill({ hero })
    const hits = combo(m, [low, light, heavy, chase, light, light, light, light], delay)
    assert.deepEqual(hits.map(x => x.move), ['sweep', 'lowHook', 'uppercut', 'airKick', 'skyPalm', 'jab', 'cross', 'kick'])
    assert.deepEqual(hits.map(x => x.count), [1, 2, 3, 4, 5, 6, 7, 8])
    assert.deepEqual(hits.map(x => x.damage), [12, 7, 12, 12, 5, 5, 4, 6])
    assert.ok(hits[4].height > 0 && hits[5].height === 0)
    assert.equal(m.enemy.mode, 'down')
    assert.match(m.notice, /8타/)
    if (delay === 1) {
      const timings={
        ink:[17,31,49,62,74,91,104,121],swift:[13,27,42,53,65,78,89,103],
        titan:[20,34,55,71,83,104,119,138],reed:[17,31,50,64,76,94,108,126],
        kite:[16,30,46,57,69,84,97,113],crane:[15,29,47,60,72,88,102,119],
        lock:[18,32,50,65,77,96,110,127],staff:[19,33,53,69,81,103,118,138],
        blade:[15,29,46,58,70,86,99,115],seal:[19,35,58,74,86,109,124,142]
      }
      assert.deepEqual(hits.map(x => x.frame),timings[hero])
    }
  }
})

test('air spikes have three airborne contacts, force landing and cannot be relaunched on wake-up', () => {
  for (const hero of heroIds) {
    const m = drill({ hero })
    const hits = combo(m, [light, light, up, chase, light, heavy])
    assert.deepEqual(hits.map(x => x.move), ['jab', 'cross', 'uppercut', 'airKick', 'skyPalm', 'skyFall'])
    assert.equal(m.enemy.airHits, 3)
    assert.equal(m.enemy.slamming, true)
    assert.ok(m.enemy.vy < 0)
    const landing = run(m, 15)
    assert.equal(landing.filter(e => e.kind === 'land').length, 2)
    assert.equal(m.enemy.mode, 'down')
    m.step(tap(...up))
    assert.equal(run(m, 24).filter(e => e.kind === 'hit').length, 0)
    assert.ok(m.enemy.invuln > 0)
    run(m, 14)
    assert.equal(m.enemy.invuln, 0)
    assert.equal(m.player.combo, 0)
  }
})

test('the last cancel tick links a heel or a super, one tick late gives feedback and drops the chain', () => {
  for (const presses of [[low, low, low], [light, light, ['special'] as Action[]]]) {
    const onTime = drill()
    const hits = combo(onTime, presses, 14)
    assert.equal(hits[2].count, 3)
    assert.equal(hits[2].move, presses[0] === low ? 'heel' : 'special')
  }
  const late = drill()
  late.step(tap('light'))
  run(late, MOVES.jab.startup + 14)
  late.step(tap('heavy'))
  assert.match(late.notice, /늦음/)
  assert.equal(run(late, 40).length, 0)
  const blocked = drill({ drill: 'guard' })
  blocked.step(tap('light'))
  assert.equal(run(blocked, MOVES.jab.startup)[0].kind, 'guard')
  assert.match(blocked.notice, /막힘/)
  blocked.step(tap('tech'))
  assert.equal(run(blocked, 60).length, 0)
  assert.deepEqual(blocked.player.cooldowns, [0, 0])
})

test('speed, life, jab reach and signature follow-ups are distinct', () => {
  for (const hero of heroIds) {
    const m = drill({ hero })
    assert.equal(m.player.hp, heroes[hero].hp)
    assert.equal(m.player.reach, normals[hero].jab!.reach)
    const start = m.player.x
    m.step(tap('left'))
    assert.ok(Math.abs(m.player.x - start + 3.5 * heroes[hero].speed) < 1e-7)
    const chain = hero === 'kite' ? [light, heavy, chase] : hero === 'titan' || hero === 'reed' ? [light, heavy] : [light, heavy, light]
    const hits = combo(m, chain)
    assert.equal(hits[1].move, 'signature')
    switch (hero) {
      case 'ink': assert.equal(hits[2].move, 'cross'); break
      case 'swift': assert.equal(hits[2].move, 'signature'); break
      case 'kite': assert.equal(hits[2].move, 'airKick'); break
      case 'titan': assert.equal(m.enemy.mode, 'down'); break
      case 'reed': assert.ok(m.enemy.velocity > 15); break
    }
  }
})

test('supers spend the full meter and have hero-specific range, flight and contact counts', () => {
  const totals: Record<Hero, number[]> = { seal:[6,5,5,11], crane:[13,5,5,9], lock:[35], staff:[11,4,4,8], blade:[14,4,4,8], ink: [7,6,7,11], swift: [12, 12, 12], titan: [10,9,17], reed: [6,5,5,12], kite: [8,6,6,11] }
  const ranges = new Set<number>()
  for (const hero of heroIds) {
    const m = drill({ hero })
    assert.equal(m.step(tap('special'))[0].kind, 'special')
    ranges.add(m.player.reach)
    const events = run(m, 210)
    assert.deepEqual(events.filter(e => e.kind === 'hit').map(e => e.damage), totals[hero])
    assert.equal(events.some(e => !e.target && e.kind === 'land'), hero === 'kite')
    assert.equal(m.player.meter, 0)
    assert.equal(m.player.height, 0)
  }
  assert.equal(ranges.size, heroIds.length)
})

test('all twelve equipped skills really connect and use their own cooldown, never super meter', () => {
  for (const art of artIds) {
    const m = drill({ arts: [art, null], drill: art === 'counter' ? 'strike' : 'idle' })
    if (art === 'counter') run(m, 46)
    const cast = m.step(tap('tech'))
    assert.deepEqual(cast.map(e => [e.kind, e.move, e.target]), [['cast', art, 0]])
    assert.deepEqual(m.player.cooldowns, [arts[art].cooldown, 0])
    const events = run(m, 80)
    const hits = events.filter(e => e.kind === 'hit')
    assert.equal(hits.length, art === 'flurry' ? 3 : art === 'wheel' ? 2 : 1, art)
    assert.ok(hits.every(e => e.target === 1 && e.move === art && e.damage > 0))
    assert.equal(events.some(e => e.kind === 'land' && e.target === 0), art === 'vault' || art === 'meteor')
    assert.equal(m.player.meter, 100)
    assert.equal(m.player.height, 0)
  }
})

test('multi-hit rewind preserves the contact pose during hitstop and does not duplicate the step', () => {
  const m = drill({ arts: ['flurry', null] })
  m.step(tap('tech'))
  run(m, MOVES.flurry.startup)
  const p = m.player
  const pose = () => [p.hitIndex, p.x, p.frame, p.cooldowns[0]]
  const contact = pose()
  assert.equal(m.freeze, 4)
  run(m, m.freeze)
  assert.deepEqual(pose(), contact)
  assert.equal(run(m, 6)[0].kind, 'hit')
  assert.deepEqual(pose(), [1, contact[1], contact[2], contact[3] - 6])
  assert.equal(run(m, 10)[0].kind, 'hit')
  assert.deepEqual(pose(), [2, contact[1], contact[2], contact[3] - 12])
})

test('slot reuse is denied through cooldown, an empty slot cannot fire and the second slot can chase', () => {
  const m = drill()
  m.step(tap('tech'))
  run(m, 65)
  assert.equal(m.step(tap('tech')).length, 0)
  assert.match(m.notice, /재사용/)
  const hits = combo(m, [['down', 'tech'], chase, light, heavy])
  assert.deepEqual(hits.map(x => x.move), ['rise', 'airKick', 'skyPalm', 'skyFall'])
  assert.ok(m.player.cooldowns.every(c => c > 0))
  run(m, m.player.cooldowns[0] + m.freeze - 1)
  assert.equal(m.player.cooldowns[0], 1)
  assert.equal(m.step(tap('tech'))[0].kind, 'cast')
  const empty = drill({ arts: [null, 'rise'] })
  assert.equal(empty.step(tap('tech')).length, 0)
  assert.match(empty.notice, /빈 기술/)
})

test('equipment changes actual movement, guard pressure, launch and counter behaviour', () => {
  for (const art of ['reel', 'palm'] as const) {
    const m = drill({ arts: [art, null] })
    m.enemy.x = m.player.x + 185
    m.step(tap('tech'))
    const hit = run(m, MOVES[art].startup)[0]
    assert.equal(hit.move, art)
    assert.equal(Math.sign(m.enemy.velocity), art === 'reel' ? -1 : 1)
  }
  const guard = drill({ drill: 'guard', arts: ['pierce', null] })
  guard.step(tap('tech'))
  assert.equal(run(guard, MOVES.pierce.startup)[0].kind, 'break')
  const miss = drill({ arts: ['counter', null] })
  miss.step(tap('tech'))
  assert.deepEqual(run(miss, 60).map(e => e.kind), ['whiff'])
  const intercept = drill({ drill: 'strike', arts: ['counter', null] })
  run(intercept, 46)
  intercept.step(tap('tech'))
  assert.deepEqual(run(intercept, 40).map(e => e.kind), ['parry', 'hit'])
  const grab = drill({ drill: 'grab', arts: ['counter', null] })
  run(grab, 40)
  grab.step(tap('tech'))
  assert.deepEqual(run(grab, 40).map(e => e.kind), ['catch', 'hit'])
})

test('a grab beats standing guard, damages once on release and respects grappler range', () => {
  for (const hero of heroIds) {
    const m = drill({ hero, drill: 'guard' })
    m.step(tap('grab'))
    const events = run(m, 13)
    assert.equal(events[0].kind, 'catch')
    assert.equal(m.player.mode, 'throw')
    assert.equal(m.enemy.mode, 'caught')
    assert.equal(m.enemy.thrower, hero)
    assert.equal(m.enemy.hp, m.enemy.maxHp)
    const hit = run(m, 24)
    assert.deepEqual(hit.map(e => [e.kind, e.damage]), [['hit', hero === 'lock' ? 25 : hero === 'titan' ? 23 : 16]])
    assert.equal(m.enemy.mode, 'down')
    assert.equal(run(m, 50).length, 0)
    const reach = drill({ hero, drill: 'guard' })
    reach.enemy.x = reach.player.x + 105
    reach.step(tap('grab'))
    assert.equal(run(reach, 16)[0].kind, hero === 'lock'||hero === 'titan' ? 'catch' : 'whiff')
  }
})

test('grab break accepts the fifteenth tick, rejects the sixteenth, permits a punish and clears queued inputs', () => {
  for (const delay of [1, 15, 16]) {
    const m = drill({ drill: 'grab' })
    assert.equal(run(m, 49)[0].kind, 'catch')
    run(m, delay - 1)
    const escape = m.step(tap('grab'))
    if (delay === 16) {
      assert.equal(escape.length, 0)
      assert.equal(run(m, 10)[0].kind, 'hit')
      assert.equal(m.player.mode, 'down')
    } else {
      assert.deepEqual(escape.map(e => [e.kind, e.target]), [['tech', 0]])
      m.step(tap('light'))
      const response = run(m, 22)
      assert.equal(response[0].move, 'jab')
      assert.equal(response[0].counter, true)
      assert.equal(m.player.hp, m.player.maxHp)
    }
  }
})

test('jump, dodge, interruption and simultaneous grab can each prevent a throw', () => {
  for (const [frame, keys, expected] of [
    [43, ['up'], 'whiff'], [43, ['right'], 'dodge'], [40, ['light'], 'hit'], [44, ['grab'], 'tech']
  ] as const) {
    const m = drill({ drill: 'grab' })
    run(m, frame - 1)
    m.step(tap(...keys))
    if (expected === 'dodge') {
      run(m, 2)
      m.step(tap('right'))
    }
    const result = run(m, 35)
    assert.equal(result[0].kind, expected)
    assert.equal(m.player.hp, m.player.maxHp)
    assert.ok(!result.some(e => e.kind === 'catch'))
  }
})

test('campaign AI commits to a throw against long guard and breaks repeated grab attempts after a delay', () => {
  const guarding = new Match({ rival: 1, gear: 'none', seed: 0 })
  guarding.step(tap('guard'))
  const events = run(guarding, 92, { held: new Set(['guard']), pressed: new Set() })
  assert.ok(events.some(e => e.kind === 'catch' && e.target === 0))
  assert.equal(guarding.step(idle)[0].kind, 'hit')
  const m = new Match({ rival: 2, gear: 'none', seed: 0 })
  let caughtAt = 0, broken = false
  for (let t = 1; t < 700 && !broken; ++t) {
    const gap = m.enemy.x - m.player.x
    const held = new Set<Action>()
    if (gap > 92) held.add('right')
    if (t % 6 === 0 && gap < 95) held.add('grab')
    for (const e of m.step({ held, pressed: new Set(held.has('grab') ? ['grab'] : []) })) {
      if (e.kind === 'catch') caughtAt = t
      if (e.kind === 'tech') {
        assert.equal(e.target, 1)
        assert.equal(t - caughtAt, 12)
        broken = true
      }
    }
  }
  assert.equal(broken, true)
})

test('all fighters have a winning input cadence in act I with empty equipment and slots', () => {
  for (const hero of heroIds) for (let rival = 0; rival < 4; ++rival) {
    let wins = 0
    for (const cadence of [8, 10, 12, 14, 16, 18, 9, 11, 13, 15, 17, 20]) {
      const m = new Match({ hero, rival, gear: 'none', arts: [null, null], seed: 1 })
      const p = m.player, e = m.enemy
      let previous = new Set<Action>()
      for (let t = 0; t < 3600 && m.winner === null; ++t) {
        const held = new Set<Action>()
        if (e.mode === 'attack' && e.frame >= 9 && e.frame < MOVES[e.move].startup) held.add('guard')
        else {
          const gap = e.x - p.x
          if (gap > (hero==='seal'?174:110)) held.add('right')
          if (t % cadence === 0) held.add(p.meter >= 100 ? 'special' : gap > (hero==='seal'?174:108) ? 'heavy' : 'light')
        }
        m.step({ held, pressed: new Set([...held].filter(k => !previous.has(k))) })
        previous = held
      }
      if (m.winner === 0) wins++
    }
    assert.ok(wins > 0, hero + ' could not clear chapter ' + (rival + 1))
  }
})
