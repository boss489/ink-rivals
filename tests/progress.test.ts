import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  decode, equip, fresh, fulfill, MockBilling, products, Profiles, SAVE_KEY, LEGACY_SAVE_KEY, settle, buyArt, slotArt, selectHero,
  type Sku
} from '../src/progress'
import { heroes, arts, type ArtId } from '../src/roster'

function memoryStorage() {
  const values = new Map<string, string>()
  return {
    values,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value) }
  }
}

const [starter, crystals] = products
const receipt = (sku: Sku, transactionId: string) =>
  ({ status: 'success', receipt: { sku, transactionId } } as const)

test('fresh profiles have independent inventories and initialize only the game namespace', () => {
  const store = memoryStorage()
  store.setItem('other-game', 'unrelated')
  const profile = new Profiles(store, true)
  assert.deepEqual(profile.current, { ...fresh(), reduced: true, controls: 'dpad' })
  assert.equal(store.values.size, 1)
  profile.update(p => {
    p.sound = false
    settle(p, 0, true, false)
    equip(p, 'wraps')
  })
  assert.deepEqual([...store.values.keys()], ['other-game', SAVE_KEY])
  assert.equal(store.getItem('other-game'), 'unrelated')
  assert.deepEqual(fresh().ownedGear, ['none'])
  const reload = new Profiles(store, false)
  assert.equal(reload.temporary, false)
  assert.deepEqual(reload.current, {
    ...fresh(), reduced: true, sound: false, cleared: 1, wins: 1, coins: 10, crystals: 10,
    ownedGear: ['none', 'wraps'], gear: 'wraps'
  })
})

test('invalid versions, progress, balances, settings, inventories and receipts are rejected', () => {
  const a = receipt(starter.sku, 'tx-1').receipt
  const patches = [
    { version: 4 }, { cleared: 1, wins: 0 }, { cleared: 69, wins: 69 }, { wins: -1 },
    { coins: 1.25 }, { coins: Number.MAX_SAFE_INTEGER + 1 }, { crystals: '10' },
    { crystals: -1 }, { sound: null }, { reduced: 0 },
    { hero:'titan' }, { ownedHeroes:['ink'] }, { ownedHeroes:['ink','swift','swift'] },
    { ownedHeroes:['ink','swift','toString'] }, { ownedArts:['rise'] }, { ownedArts:['rush','rise','rush'] },
    { ownedArts:['rush','rise','__proto__'] }, { arts:['wheel',null] }, { arts:['rise','rise'] },
    { arts:['rise'] }, { completed:null }, { completed:['jab','jab'] }, { completed:['unknown'] },
    { hero:undefined }, { completed:undefined },
    { gear: 'wraps' }, { ownedGear: ['none', 'constructor'] },
    { ownedGear: ['none', 'none'] }, { ownedSkins: ['jade', 'jade'] },
    { gear: 'boots', ownedGear: ['boots'] }, { skin: 'gold' },
    { ownedSkins: ['jade', '__proto__'] }, { ownedSkins: [] },
    { receipts: null }, { receipts: [null] }, { receipts: [{ ...a, sku: 'missing' }] },
    { receipts: [{ ...a, transactionId: 'x'.repeat(129) }] },
    { receipts: [a, { ...a, transactionId: 'tx-2' }] },
    { receipts: [a, { ...a, sku: crystals.sku }] }
  ]
  for (const patch of patches) {
    const raw = JSON.stringify({ ...fresh(), ...patch })
    assert.throws(() => decode(raw), JSON.stringify(patch))
  }
})

test('corrupt and incompatible saves remain untouched while session progress works', () => {
  for (const raw of ['{broken', 'null', '{"version":2}']) {
    const store = memoryStorage()
    store.setItem(SAVE_KEY, raw)
    const profile = new Profiles(store)
    assert.equal(profile.temporary, true)
    profile.update(p => settle(p, 0, true, false))
    profile.update(p => equip(p, 'wraps'))
    assert.equal(profile.current.gear, 'wraps')
    assert.equal(profile.current.coins, 10)
    assert.equal(store.getItem(SAVE_KEY), raw)
  }
})

test('a denied read or failed write switches to an in-memory session', () => {
  for (const failure of ['getItem', 'setItem'] as const) {
    const store = memoryStorage()
    store[failure] = () => { throw Error('storage unavailable') }
    const profile = new Profiles(store)
    profile.update(p => settle(p, 0, true, false))
    profile.update(p => settle(p, 0, true, false))
    assert.equal(profile.temporary, true)
    assert.equal(profile.current.coins, 130)
    assert.equal(store.values.size, 0)
  }
})

test('invalid updates cannot partially overwrite current or stored progress', () => {
  const store = memoryStorage()
  const profile = new Profiles(store)
  profile.update(p => settle(p, 0, true, false))
  const raw = store.getItem(SAVE_KEY)!
  assert.throws(() => profile.update(p => {
    equip(p, 'wraps')
    p.coins = -1
  }))
  assert.deepEqual(profile.current, decode(raw))
  assert.equal(store.getItem(SAVE_KEY), raw)
})

test('practice, losses and invalid or locked fights cannot pay out', () => {
  const p = fresh()
  for (const args of [[0, true, true], [0, false, false], [1, true, false],
    [-1, true, false], [0.5, true, false], [99, true, false]] as const) {
    const [id, won, practice] = args
    assert.deepEqual(settle(p, id, won, practice), { coins: 0, crystals: 0, first: false })
    assert.deepEqual(p, fresh())
  }
})

test('one campaign pays for the crystal skin with no purchases, replays pay coins only', () => {
  const p = fresh()
  for (const [id, coins, gems] of [[0, 90, 10], [1, 110, 10], [2, 130, 10], [3, 180, 20]]) {
    assert.deepEqual(settle(p, id, true, false), { coins, crystals: gems, first: true })
    assert.equal(p.cleared, id + 1)
  }
  assert.equal(p.coins, 510)
  assert.equal(p.crystals, 50)
  equip(p, 'frost')
  assert.equal(p.crystals, 0)
  assert.equal(p.skin, 'frost')
  assert.deepEqual(p.receipts, [])
  for (const rival of [0, 3]) {
    assert.deepEqual(settle(p, rival, true, false), { coins: 40, crystals: 0, first: false })
  }
  assert.equal(p.cleared, 4)
  assert.equal(p.wins, 6)
  assert.equal(p.coins, 590)
  assert.equal(p.crystals, 0)
})

test('insufficient funds and unknown items leave selection, inventory and balances intact', () => {
  const p = { ...fresh(), coins: 79, crystals: 49 }
  const before = structuredClone(p)
  for (const id of ['wraps', 'charm', 'gold', 'frost', 'constructor', 'unknown']) {
    equip(p, id)
    assert.deepEqual(p, before)
  }
})

test('unlocking spends the correct currency once, re-equipping after reload is free', () => {
  const store = memoryStorage()
  const profile = new Profiles(store)
  profile.update(p => {
    p.coins = 200
    p.crystals = 50
    for (const id of ['wraps', 'gold', 'frost', 'none', 'jade']) equip(p, id)
  })
  const reload = new Profiles(store)
  reload.update(p => {
    equip(p, 'wraps')
    equip(p, 'gold')
    equip(p, 'frost')
  })
  assert.deepEqual(reload.current, {
    ...fresh(), gear: 'wraps', skin: 'frost',
    wardrobe:{base:'jade',owned:[],looks:{ink:{dye:'frost'}}},
    ownedGear: ['none', 'wraps'], ownedSkins: ['jade', 'gold', 'frost']
  })
})

test('cancellation, failure and malformed receipts grant no currency or entitlement', async () => {
  const p = fresh()
  for (const status of ['cancel', 'failure'] as const) {
    const result = await new MockBilling(status).purchase(starter.sku)
    assert.equal(result.status, status)
    fulfill(p, result)
    assert.deepEqual(p, fresh())
  }
  for (const result of [receipt('unknown' as Sku, 'tx-valid'), receipt(starter.sku, ''),
    receipt(starter.sku, 'bad id'), receipt(starter.sku, 'x'.repeat(129))]) {
    fulfill(p, result)
    assert.deepEqual(p, fresh())
  }
})

test('mock purchases survive reload and reject duplicate SKUs or transaction IDs', async () => {
  const store = memoryStorage()
  const profile = new Profiles(store)
  const secondView = new Profiles(store)
  const provider = new MockBilling('success')
  const first = await provider.purchase(starter.sku)
  if (first.status !== 'success') assert.fail('expected starter receipt')
  profile.update(p => fulfill(p, first))
  assert.deepEqual(profile.current, { ...fresh(), coins: 150, crystals: 20, receipts: [first.receipt] })
  secondView.update(p => fulfill(p, first))
  assert.deepEqual(secondView.current, profile.current)

  const reload = new Profiles(store)
  for (const replay of [first, receipt(starter.sku, 'different-id'),
    receipt(crystals.sku, first.receipt.transactionId)]) {
    reload.update(p => fulfill(p, replay))
    assert.deepEqual(reload.current, profile.current)
  }
  const second = await provider.purchase(crystals.sku)
  if (second.status !== 'success') assert.fail('expected crystal receipt')
  reload.update(p => fulfill(p, second))
  reload.update(p => equip(p, 'frost'))
  const afterSpend = new Profiles(store)
  afterSpend.update(p => fulfill(p, second))
  assert.deepEqual(afterSpend.current, {
    ...fresh(), coins: 150, crystals: 20, receipts: [first.receipt, second.receipt],
    wardrobe:{base:'jade',owned:[],looks:{ink:{dye:'frost'}}},
    skin: 'frost', ownedSkins: ['jade', 'frost']
  })
})

test('older v1 saves retain progression and new technique selections cost coins once',()=>{
  const store=memoryStorage()
  const {skill,ownedSkills,controls,...early}=fresh()
  store.setItem(LEGACY_SAVE_KEY,JSON.stringify({...early,version:1,coins:150,cleared:1,wins:1}))
  const profiles=new Profiles(store)
  assert.equal(profiles.current.controls,controls)
  assert.equal(profiles.current.skill,skill)
  assert.deepEqual(profiles.current.ownedSkills,ownedSkills)
  profiles.update(p=>equip(p,'finisher'))
  const restored=new Profiles(store)
  restored.update(p=>equip(p,'standard'))
  restored.update(p=>equip(p,'finisher'))
  restored.update(p=>equip(p,'reversal'))
  assert.equal(restored.current.coins,10)
  assert.equal(restored.current.skill,'finisher')
  assert.equal(restored.current.cleared,1)
  assert.throws(()=>decode(JSON.stringify({...early,version:1,skill:'finisher'})))
})

test('missing or unsupported controls keep v1 progress intact and migrate only on write', () => {
  const saved = fresh()
  settle(saved, 0, true, false)
  fulfill(saved, receipt(starter.sku, 'starter-1'))
  equip(saved, 'wraps')
  equip(saved, 'finisher')
  for (const controls of [undefined, null, 1, 'unknown', ['joystick']]) {
    const store = memoryStorage()
    const raw = JSON.stringify({ ...saved, controls })
    store.setItem(SAVE_KEY, raw)
    const profile = new Profiles(store)
    assert.equal(profile.temporary, false)
    assert.deepEqual(profile.current, saved)
    assert.equal(store.getItem(SAVE_KEY), raw)
    profile.update(p => { p.sound = false })
    assert.deepEqual(JSON.parse(store.getItem(SAVE_KEY)!), { ...saved, sound: false, controls: 'dpad' })
  }
})

test('both control choices survive reloads, rewards and duplicate receipt checks', () => {
  const store = memoryStorage()
  const settings = new Profiles(store)
  const other = new Profiles(store)
  const purchase = receipt(starter.sku, 'starter-1')
  settings.update(p => { p.controls = 'joystick' })
  other.update(p => {
    settle(p, 0, true, false)
    fulfill(p, purchase)
    equip(p, 'gold')
  })
  const loaded = new Profiles(store)
  assert.equal(loaded.current.controls, 'joystick')
  assert.equal(loaded.current.skin, 'gold')
  assert.equal(loaded.current.coins, 120)
  settings.update(p => {
    p.controls = 'dpad'
    fulfill(p, purchase)
  })
  assert.deepEqual(new Profiles(store).current, { ...loaded.current, controls: 'dpad' })
})

test('existing deployed v1 gains the starter kit in memory without changing any stored field on load',()=>{
  const store=memoryStorage()
  const saved=fresh()
  saved.controls='joystick'
  saved.reduced=true
  for(let n=0;n<4;n++)settle(saved,n,true,false)
  fulfill(saved,receipt(starter.sku,'old-starter'))
  fulfill(saved,receipt(crystals.sku,'old-crystals'))
  for(const item of ['wraps','boots','reversal','finisher','frost'])equip(saved,item)
  // The deployed v1 had only the global colour.
  const {hero,ownedHeroes,arts:slots,ownedArts,completed,wardrobe,...old}=saved
  const raw=JSON.stringify({...old,version:1})
  store.setItem(LEGACY_SAVE_KEY,raw)
  const profiles=new Profiles(store)
  assert.equal(profiles.temporary,false)
  assert.equal(store.getItem(LEGACY_SAVE_KEY),raw)
  assert.deepEqual(profiles.current,{...old,hero:'ink',ownedHeroes:fresh().ownedHeroes,arts:['rush','rise'],ownedArts:['rush','rise'],completed:[]})
  profiles.update(p=>selectHero(p,'swift'))
  const reload=new Profiles(store)
  assert.deepEqual(reload.current,{...old,hero:'swift',ownedHeroes,arts:slots,ownedArts,completed})
  assert.equal(hero,'ink')
})

test('heroes unlock for exact cost, persist selection and never spend twice',()=>{
  const store=memoryStorage()
  const saved=new Profiles(store)
  saved.update(p=>selectHero(p,'titan'))
  assert.deepEqual(saved.current,fresh())
  saved.update(p=>{
    p.coins=heroes.titan.cost
    selectHero(p,'titan')
    selectHero(p,'swift')
    selectHero(p,'titan')
  })
  const reloaded=new Profiles(store)
  assert.equal(reloaded.current.coins,0)
  assert.equal(reloaded.current.hero,'titan')
  assert.deepEqual(reloaded.current.ownedHeroes,[...fresh().ownedHeroes,'titan'])
})

test('each art is a deterministic single purchase, switching and removing slots is free',()=>{
  for(const id of Object.keys(arts) as ArtId[]){
    const p=fresh()
    if(p.ownedArts.includes(id))continue
    const art=arts[id]
    const currency=art.gems?'crystals':'coins'
    const other=art.gems?'coins':'crystals'
    p[other]=1000
    p[currency]=art.cost-1
    assert.match(buyArt(p,id),/부족/)
    slotArt(p,0,id)
    assert.deepEqual(p.arts,['rush','rise'])
    p[currency]=art.cost
    buyArt(p,id)
    assert.equal(p[currency],0)
    assert.equal(p[other],1000)
    assert.deepEqual(p.arts,['rush','rise'])
    p[currency]=art.cost
    buyArt(p,id)
    slotArt(p,0,id)
    slotArt(p,1,id)
    assert.deepEqual(p.arts,['rise',id])
    slotArt(p,0,null)
    assert.deepEqual(decode(JSON.stringify(p)).arts,[null,id])
    slotArt(p,0,id)
    assert.deepEqual(p.arts,[id,null])
    slotArt(p,0,null)
    assert.deepEqual(p.arts,[null,null])
    assert.equal(p[currency],art.cost)
    assert.deepEqual(p.ownedArts,['rush','rise',id])
  }
})
