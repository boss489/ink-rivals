import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Match } from '../src/combat'
import { heroIds } from '../src/roster'
import type { Action, Input, HitEvent, MatchOptions, Move } from '../src/types'

const drill = (options: Partial<MatchOptions> = {}) =>
  new Match({ practice: true, drill: 'idle', rival: 0, gear: 'none', ...options })
const tap = (...keys: Action[]): Input => ({ held: new Set(keys), pressed: new Set(keys) })
const hold: Input = { held: new Set(['special']), pressed: new Set() }
const idle = tap()
function run(m: Match, steps: number, input = idle) {
  const events: HitEvent[] = []
  for (let i = 0; i < steps; i++) events.push(...m.step(input))
  return events
}

test('empty and full practice presets share the same rules and can be restarted', () => {
  const empty = drill({ drill:'power' })
  const wall = drill({ drill:'wall' })
  assert.deepEqual([empty.player.x, empty.enemy.x, empty.player.meter], [440, 520, 0])
  assert.deepEqual([wall.player.x, wall.enemy.x, wall.player.meter], [690, 770, 100])
  empty.step(tap('special'))
  run(empty, 16, hold)
  assert.equal(empty.player.meter, 5)
  assert.equal(new Match(empty.options).player.meter, 0)
  assert.equal(drill().player.meter, 100)
  assert.equal(drill({practice:false}).player.meter, 20)
})

test('charge needs 12 setup ticks, stops at 100 and never casts without a new press', () => {
  const m = drill({drill:'power'})
  m.step(tap('special'))
  run(m, 11, hold)
  assert.equal(m.player.meter, 0)
  assert.notEqual(m.player.mode, 'charge')
  const events = run(m, 99, hold)
  assert.equal(m.player.mode, 'charge')
  assert.equal(m.player.meter, 99)
  assert.deepEqual(events.map(x => x.kind), ['charge'])
  assert.deepEqual(m.step(hold).map(x => x.kind), ['full'])
  assert.equal(run(m, 50, hold).length, 0)
  assert.equal(m.player.meter, 100)
  assert.equal(m.player.mode, 'idle')
  m.step(idle)
  assert.equal(m.step(tap('special'))[0]?.kind, 'special')
  assert.equal(m.player.meter, 0)
  assert.deepEqual(run(m, 210, hold).filter(x => x.kind === 'hit').map(x => x.move), Array(4).fill('special'))
  assert.equal(m.player.meter, 0)
})

test('release, pause, movement, guard, crouch, jump and attack cancel without automatic restart', () => {
  for (const cancel of ['release', 'pause', 'left', 'right', 'guard', 'down', 'up', 'light', 'tech', 'grab'] as const) {
    const m = drill({drill:'power'})
    m.step(tap('special'))
    run(m, 15, hold)
    assert.equal(m.player.meter, 4)
    if (cancel === 'pause') m.clearInput()
    else if (cancel === 'release') m.step(idle)
    else m.step({held:new Set(['special',cancel]), pressed:new Set([cancel])})
    assert.notEqual(m.player.mode, 'charge', cancel)
    assert.equal(m.player.meter, 4)
    const events = run(m, 95, hold)
    assert.ok(!events.some(e => e.kind === 'charge' || e.kind === 'special'), cancel)
    if (cancel === 'light') assert.ok(events.some(e => e.kind === 'hit' && e.move === 'jab'))
  }
})

test('a short tap and a hold started mid-air cannot bank a charge', () => {
  const m = drill({drill:'power'})
  m.step(tap('special'))
  run(m, 11, hold)
  run(m, 24)
  m.step(tap('up'))
  m.step(tap('special'))
  run(m, 80, hold)
  assert.equal(m.player.meter, 0)
  assert.equal(m.player.mode, 'idle')
})

test('charging is vulnerable to both a counter hit and a throw', () => {
  for (const type of ['strike', 'grab'] as const) {
    const m = drill({drill:type})
    m.player.meter = 0
    m.step(tap('special'))
    const events = run(m, 100, hold)
    const hit = events.find(e => e.kind === 'hit' && e.target === 0)
    assert.ok(hit)
    if (type === 'strike') assert.ok(hit.counter)
    else assert.ok(events.some(e => e.kind === 'catch'))
    assert.equal(events.filter(e => e.kind === 'charge').length, 1)
    assert.notEqual(m.player.mode, 'charge')
  }
})

const upper: Action[] = ['down', 'heavy']
const chase: Action[] = ['up', 'tech']
const palm: Action[] = ['light']

// Schedule buttons from real hits, including frozen frames, and record the
// actual joint heights and combo counter rather than assuming a route worked.
function route(m: Match, commands: Action[][], delay = 12) {
  const hits: {move:Move, height:number, target:number, count:number}[] = []
  let next = 0
  for (let frame = 0; frame < 240 && hits.length < commands.length; frame++) {
    const input = frame === next ? tap(...commands[hits.length]) : idle
    for (const e of m.step(input)) {
      if (e.kind !== 'hit' || !e.target) continue
      hits.push({move:e.move, height:m.player.height, target:m.enemy.height, count:m.player.combo})
      next = frame + delay
    }
  }
  return hits
}

test('all heroes can chase, re-lift, then spike, eject or spend meter on the final cancel tick', () => {
  for (const hero of heroIds) for (const delay of [1, 12, 24]) {
    for (const [button, move] of [['heavy','skyFall'], ['tech','eject'], ['special','nova']] as const) {
      const m = drill({hero, arts:[null,null]})
      const hits = route(m, [upper, chase, palm, [button]], delay)
      assert.deepEqual(hits.map(x => x.move), ['uppercut','soar','skyPalm',move])
      assert.deepEqual(hits.map(x => x.count), [1,2,3,4])
      assert.ok(hits[1].height < hits[2].height && hits[2].height < hits[3].height)
      assert.ok(hits[3].target > 300 && hits[3].height < 415)
      assert.ok(m.player.high && m.enemy.high && m.enemy.slamming)
      assert.ok(m.enemy.vy < 0 && m.player.vy < 0)
      assert.equal(m.enemy.airHits, 3)
      assert.equal(m.player.meter, move === 'nova' ? 0 : 100)
      assert.deepEqual(m.player.cooldowns, [0,0])
    }
  }
})

test('up then tech also works with a 14 tick gap, but an ordinary jump cannot launch', () => {
  const m = drill()
  route(m, [upper])
  run(m, 8)
  m.step(tap('up'))
  run(m, 13)
  m.step(tap('tech'))
  assert.equal(m.player.move, 'soar')
  assert.ok(run(m, 10).some(e => e.kind === 'hit' && e.move === 'soar'))
  const plain = drill()
  plain.step(tap(...chase))
  assert.ok(!run(plain, 60).some(e => e.kind === 'hit' || e.kind === 'cast'))
  assert.equal(plain.player.height, 0)
})

test('a guarded or missed uppercut grants no aerial pursuit', () => {
  for (const guard of [true, false]) {
    const m = drill({drill:guard?'guard':'idle'})
    if (!guard) m.player.x = 190
    m.step(tap(...upper))
    const events = run(m, 18)
    assert.ok(events.some(e => e.kind === (guard ? 'guard' : 'whiff')))
    m.step(tap(...chase))
    assert.ok(!run(m, 65).some(e => e.kind === 'hit' || e.kind === 'jump'))
    assert.equal(m.player.high, false)
  }
})

test('a lone pursuit follows gravity through a full apex and lands without a forced finisher', () => {
  const m = drill()
  route(m, [upper, chase])
  let peak = 0
  const events: HitEvent[] = []
  for (let i = 0; i < 112; i++) {
    const before = m.player.height
    const speed = m.player.vy
    const frozen = !!m.freeze
    events.push(...m.step(idle))
    if (before) assert.ok(Math.abs(m.player.height - Math.max(0, before + (frozen ? 0 : speed))) < 1e-6)
    peak = Math.max(peak, m.player.height)
  }
  assert.ok(peak > 339 && peak < 341)
  assert.equal(events.filter(e => e.kind === 'land').length, 2)
  assert.ok(!events.some(e => e.kind === 'crash' || e.kind === 'hit'))
  assert.ok(!m.player.high && !m.enemy.high)
})

test('crash occurs once on physical landing without damage, and wakeup cannot be relaunched', () => {
  const m = drill()
  route(m, [upper, chase, palm, ['heavy']])
  const hp = m.enemy.hp
  for (let i = 0; i < 50 && m.enemy.height; i++) {
    const events = m.step(idle)
    if (m.enemy.height) assert.ok(!events.some(e => e.kind === 'crash'))
    else {
      const crashes = events.filter(e => e.kind === 'crash')
      assert.equal(crashes.length, 1)
      assert.deepEqual([crashes[0].target, crashes[0].x, crashes[0].y, crashes[0].damage], [1, m.enemy.x, 0, 0])
    }
  }
  assert.equal(m.enemy.mode, 'down')
  assert.equal(m.enemy.hp, hp)
  run(m, 16)
  m.step(tap(...upper))
  assert.ok(!run(m, 22).some(e => e.kind === 'hit' || e.kind === 'crash'))
  assert.ok(m.enemy.invuln > 0)
})

test('light after the palm dives into a grounded jab, and the eight hit cap still holds', () => {
  for (const hero of heroIds) {
    const m = drill({hero})
    const hits = route(m, [['down','light'], palm, ['heavy'], chase, palm, palm, palm, palm], 10)
    assert.deepEqual(hits.map(h => h.move), ['sweep','lowHook','uppercut','soar','skyPalm','jab','cross','kick'])
    assert.ok(hits[4].height > 240 && !hits[5].height && !hits[5].target)
    assert.equal(hits[7].count, 8)
    assert.equal(m.enemy.mode, 'down')
  }
})

test('late follow-ups drop the chain, and an empty meter cannot cast an air super', () => {
  const m = drill()
  route(m, [upper, chase])
  run(m, 24)
  m.step(tap('light'))
  assert.match(m.notice, /늦음/)
  assert.ok(!run(m, 90).some(e => e.kind === 'hit'))
  const poor = drill({drill:'power'})
  route(poor, [upper, chase, palm])
  const meter = poor.player.meter
  assert.ok(meter > 0 && meter < 100)
  assert.ok(!poor.step(tap('special')).some(e => e.kind === 'special'))
  assert.ok(!run(poor, 120, hold).some(e => e.kind === 'hit' || e.kind === 'charge'))
  assert.equal(poor.player.meter, meter)
})

test('a buffered palm waits for contact and the pursuit never steps away from a close target', () => {
  const m = drill()
  route(m, [upper])
  run(m, 7)
  const x = m.player.x
  m.step(tap(...chase))
  run(m, 2)
  m.step(tap(...palm))
  assert.ok(m.player.x >= x)
  assert.equal(m.player.move, 'soar')
  assert.deepEqual(run(m, 50).filter(e => e.kind === 'hit').map(e => e.move), ['soar', 'skyPalm'])
})

test('nova aims on windup, spends meter and can still miss if the target moves out of range', () => {
  const m = drill()
  route(m, [upper, chase, palm])
  run(m, 14)
  assert.ok(m.step(tap('special')).some(e => e.kind === 'special' && e.move === 'nova'))
  assert.equal(m.player.meter, 0)
  const hp = m.enemy.hp
  // Displace the target after the aim was fixed, before the strike is active.
  m.enemy.x = 860
  const events = run(m, 110)
  assert.ok(events.some(e => e.kind === 'whiff' && e.move === 'nova'))
  assert.ok(!events.some(e => e.kind === 'hit' || e.kind === 'crash'))
  assert.equal(m.enemy.hp, hp)
  assert.equal(m.player.meter, 0)
  assert.ok(!m.player.high && !m.enemy.high)
})

test('a lethal aerial hit settles both bodies without a second KO or a new attack', () => {
  const m = drill()
  m.enemy.hp = 40
  route(m, [upper, chase, palm])
  run(m, 14)
  assert.ok(m.step(tap('special')).some(e => e.move === 'nova'))
  const events = run(m, 150, tap('light'))
  assert.equal(m.winner, 0)
  assert.equal(m.enemy.hp, 0)
  assert.equal(m.enemy.mode, 'ko')
  assert.equal(m.player.height + m.enemy.height, 0)
  assert.ok(!m.player.high && !m.enemy.high)
  assert.deepEqual(events.filter(e => e.kind === 'hit' || e.kind === 'ko' || e.kind === 'crash')
    .map(e => e.kind), ['hit','ko','crash'])
})
