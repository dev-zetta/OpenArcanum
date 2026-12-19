// SPDX-License-Identifier: GPL-3.0-or-later
// Genuine owned activity observation only. Native peaceful-target/assist policy
// is independently proved by its adapter, never granted by these receipts.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { authorityActivityWorld: world } = require('./fixtures/authority-activity-world.cts') as {
  authorityActivityWorld(api: any, t: import('node:test').TestContext, options?: any): Promise<any>
}
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: [
        "export {default as Ai} from './server/authority/AuthorityAi'",
        "export * from './server/authority/AuthorityAi'",
        "export {default as Combat} from './server/authority/AuthorityCombat'",
        "export * from './server/authority/AuthorityCombat'",
        "export {default as Manager} from './shared/entity/Manager'",
        "export {default as Engine} from './shared/scripting/ScriptEngine'",
        "export {default as Progression} from './server/authority/CharacterProgression'",
        "export {default as Ownership} from './server/authority/InventoryOwnership'",
        "export {default as Equipment} from './server/authority/AuthorityEquipment'",
        "export {parseCombatRules} from './shared/combat/Combat'",
        "export {parseEquipmentRules} from './shared/equipment/Equipment'",
      ].join('\n'),
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'authority-activity-readers-tests.ts',
      loader: 'ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const aiReceipt = (f: any) => api.captureAuthorityAiActivity(f.ai, f.npc),
  combatReceipt = (f: any, draft?: any) => api.captureAuthorityCombatActivity(f.combat, f.npc, draft)
const readAi = (f: any, value: any) => api.readAuthorityAiActivity(value, f.ai),
  readCombat = (f: any, value: any) => api.readAuthorityCombatActivity(value, f.combat)
function commit(tx: any) {
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
}

test('a genuine enrolled idle brain and ordinary patrol dwell are observed without combat callbacks', async t => {
  const f = await world(api, t),
    before = { ...f.calls },
    first = aiReceipt(f),
    value = readAi(f, first)
  assert.deepEqual(
    [value.managed, value.selection, value.movement, value.pendingDoor, value.combatTargetId],
    [true, null, null, false, null],
  )
  assert.equal(Object.isFrozen(value) && Object.isFrozen(value.location) && Object.isFrozen(value.home), true)
  assert.deepEqual(f.calls, before, 'activity observation does not execute facts/available/busy/strike callbacks')
  f.ai.tick(0, () => true, null)
  assert.throws(() => readAi(f, first), /stale|changed/)
  const next = readAi(f, aiReceipt(f))
  assert.deepEqual(
    [next.selection?.intentId, next.selection?.target, next.movement, next.pendingDoor],
    ['patrol', [5, 5], null, false],
  )
  f.ai.tick(80, () => true, null)
  assert.equal(readAi(f, aiReceipt(f)).managed, true)
})
test('ordinary navigation has literal movement without inventing a native combat mode', async t => {
  const f = await world(api, t, { waypoints: [[6, 5]] })
  f.ai.tick(0, () => true, null)
  const token = aiReceipt(f),
    value = readAi(f, token)
  assert.deepEqual(
    [value.selection?.intentId, value.combatTargetId, value.lastSeen, value.visible],
    ['patrol', null, null, false],
  )
  assert.deepEqual(value.movement, { from: [5, 5], to: [6, 5], startedAtMs: 0 })
  f.ai.tick(80, () => true, null)
  assert.throws(() => readAi(f, token), /stale|changed/)
  assert.deepEqual(readAi(f, aiReceipt(f)).location, [6, 5])
})
test('real authored perception and attack expose the actual PC focus and Combat action', async t => {
  const f = await world(api, t, { perception: true })
  f.ai.tick(0, () => true, null)
  const value = readAi(f, aiReceipt(f)),
    combat = readCombat(f, combatReceipt(f)),
    calls = { ...f.calls }
  assert.deepEqual(
    [
      value.combatTargetId,
      value.visible,
      value.lastSeen?.targetId,
      value.lastSeen?.expiresAtMs,
      value.home,
      value.leash,
    ],
    ['0', true, '0', 8000, [5, 5], 4],
  )
  assert.equal(combat.action?.targetId, '0')
  assert.equal(f.calls.strike, 1)
  assert.equal(Object.isFrozen(combat) && Object.isFrozen(combat.action) && Object.isFrozen(combat.resources), true)
  readAi(f, aiReceipt(f))
  readCombat(f, combatReceipt(f))
  assert.deepEqual(f.calls, calls)
})
test('private receipts reject copies proxies foreign owners and forged getters without reading payloads', async t => {
  const f = await world(api, t),
    other = await world(api, t),
    a = aiReceipt(f),
    c = combatReceipt(f)
  let reads = 0
  const fake = Object.defineProperty({}, 'profile', {
    get() {
      reads++
      throw Error('must not read')
    },
  })
  for (const value of [fake, { ...a }, new Proxy(a, {})])
    assert.throws(() => api.readAuthorityAiActivity(value), /genuine/)
  for (const value of [fake, { ...c }, new Proxy(c, {})])
    assert.throws(() => api.readAuthorityCombatActivity(value), /Genuine/)
  assert.throws(() => api.readAuthorityAiActivity(a, other.ai), /same-owner/)
  assert.throws(() => api.readAuthorityCombatActivity(c, other.combat), /same-owner/)
  assert.throws(() => api.captureAuthorityAiActivity(Object.create(api.Ai.prototype), f.npc), /genuine/)
  assert.throws(() => api.captureAuthorityCombatActivity(Object.create(api.Combat.prototype), f.npc), /Genuine/)
  assert.equal(reads, 0)
})
test('actual Manager removal and same-id allocation cannot revive either activity receipt', async t => {
  const f = await world(api, t),
    a = aiReceipt(f),
    c = combatReceipt(f),
    id = f.npc.id
  f.manager.removeEntity(f.npc)
  const replacement = await f.manager.newEntity(id, { Base: { prototype: 901002 } })
  replacement.sourcePath = f.npcId
  replacement.map = f.map
  assert.throws(() => readAi(f, a), /stale|changed/)
  assert.throws(() => readCombat(f, c), /changed|stale|allocation/)
  assert.throws(() => api.captureAuthorityAiActivity(f.ai, replacement), /allocation|profile/)
})
test('canonical prototype or current component replacement invalidates an existing actor receipt', async t => {
  const f = await world(api, t),
    a = aiReceipt(f),
    c = combatReceipt(f),
    canonical = f.manager.prototypes.get('901002')
  f.manager.prototypes.set('901002', f.manager.prototypes.get('901001'))
  assert.throws(() => readAi(f, a), /stale/)
  assert.throws(() => readCombat(f, c), /changed/)
  f.manager.prototypes.set('901002', canonical)
  const npc = f.npc.npc
  f.npc.npc = { flags: npc.flags, aiProfile: npc.aiProfile }
  assert.throws(() => readAi(f, a), /stale/)
  f.npc.npc = npc
})
test('a first receipt cannot bless a canonical or component prototype replaced after AI admission', async t => {
  const f = await world(api, t),
    canonical = f.manager.prototypes.get('901002')
  f.manager.prototypes.set('901002', f.manager.prototypes.get('901001'))
  assert.throws(() => aiReceipt(f), /admitted allocation|changed/)
  f.manager.prototypes.set('901002', canonical)
  const before = Reflect.get(f.npc.npc, '_prototype')
  Reflect.set(f.npc.npc, '_prototype', f.player.critter)
  assert.throws(() => aiReceipt(f), /AI activity allocation\/profile differs/)
  Reflect.set(f.npc.npc, '_prototype', before)
})
test('map pose source identity and previously absent profile binding remain fenced', async t => {
  const f = await world(api, t),
    a = aiReceipt(f),
    c = combatReceipt(f),
    x = f.npc.base.location.x
  f.npc.base.location.x = x + 1
  assert.throws(() => readAi(f, a), /stale/)
  assert.throws(() => readCombat(f, c), /stale/)
  f.npc.base.location.x = x
  const map = f.npc.map
  f.npc.map = { ...map }
  assert.throws(() => readAi(f, a), /stale/)
  assert.throws(() => readCombat(f, c), /stale/)
  f.npc.map = map
  const source = f.npc.sourcePath
  f.npc.sourcePath = 'owned/replaced-source.json'
  assert.throws(() => readAi(f, a), /stale/)
  f.npc.sourcePath = source
  const unbound = await world(api, t, { managed: false }),
    negative = aiReceipt(unbound)
  assert.equal(readAi(unbound, negative).managed, false)
  unbound.npc.npc.aiProfile = 'activity:practice'
  assert.throws(() => readAi(unbound, negative), /stale/)
})
test('a genuinely staged born unmanaged NPC needs no loader document and its receipt expires on rollback and reuse', async t => {
  const f = await world(api, t, { managed: false }),
    id = 'owned/runtime-born-npc.json'
  const stage = () => {
    const allocation = f.manager.stageEntity(id, {
        Base: { prototype: 901002, location: [8, 8], offset: [0, 0], flags: ['Dynamic'] },
        Critter: { combatSupported: false },
      }),
      entity = allocation.entity
    entity.sourcePath = id
    entity.map = f.map
    return { allocation, entity, registration: f.manager.prepareStagedEntities([allocation]) }
  }
  const first = stage()
  assert.throws(() => api.captureAuthorityAiActivity(f.ai, first.entity), /not registered/)
  first.registration.preflight()
  first.registration.apply()
  assert.throws(() => f.manager.sourceDocumentIdentity(first.entity), /no loader-time source document/)
  const receipt = api.captureAuthorityAiActivity(f.ai, first.entity),
    reading = readAi(f, receipt)
  assert.deepEqual(
    [reading.managed, reading.location, reading.home, reading.movement, reading.selection],
    [false, [8, 8], null, null, null],
  )
  first.entity.npc.aiProfile = 'unadmitted:profile'
  assert.throws(() => api.captureAuthorityAiActivity(f.ai, first.entity), /declared profile/)
  assert.throws(() => readAi(f, receipt), /stale|profile/)
  delete first.entity.npc.aiProfile
  const originalNpc = first.entity.npc
  first.entity.npc = { flags: originalNpc.flags }
  assert.throws(() => readAi(f, receipt), /stale/)
  first.entity.npc = originalNpc
  first.registration.rollback()
  assert.throws(() => readAi(f, receipt), /stale/)
  first.allocation.dispose()
  const next = stage()
  next.registration.preflight()
  next.registration.apply()
  next.registration.publish()
  const tile = f.map.getTile(8, 8)
  tile.Npc ??= Object.create(null)
  tile.Npc[id] = next.entity
  assert.throws(() => f.manager.sourceDocumentIdentity(next.entity), /no loader-time source document/)
  const nextReceipt = api.captureAuthorityAiActivity(f.ai, next.entity)
  assert.equal(readAi(f, nextReceipt).managed, false)
  assert.throws(() => readAi(f, receipt), /stale/)
  f.manager.removeEntity(next.entity)
  delete tile.Npc[id]
  assert.throws(() => readAi(f, nextReceipt), /stale/)
})
test('activity and spell status omit equipment permission work while full Combat validation retains it', async t => {
  const f = await world(api, t),
    prior = f.equipment.validateCurrent
  f.equipment.validateCurrent = () => {
    throw Error('equipment permission sentinel')
  }
  try {
    assert.equal(readCombat(f, combatReceipt(f)).action, null)
    assert.equal(api.readAuthorityCombatSpellActor(f.combat, f.npc).action, null)
    assert.throws(() => f.combat.validateCurrent(), /equipment permission sentinel/)
  } finally {
    f.equipment.validateCurrent = prior
  }
})
test('current canonical health and statuses are observed without changing immutable raw seeds', async t => {
  const f = await world(api, t)
  f.wound(f.npcId, 7)
  const value = readCombat(f, combatReceipt(f))
  assert.deepEqual(
    [value.resources.maxHitPoints - value.resources.hitPoints, f.npc.base.health.damage, value.resources.profile],
    [7, 0, 'owned-combat'],
  )
  const saved = f.combat.snapshot(),
    row = saved.actors.find((v: any) => v.id === f.npcId)
  row.stunUntilMs = 4000
  row.knockdownUntilMs = 5000
  row.hitUntilMs = 1000
  f.restoreCombat(saved)
  const status = readCombat(f, combatReceipt(f))
  assert.deepEqual([status.stunned, status.prone, status.hit], [true, true, true])
})
test('same-value Combat or independent canonical resource restore expires old receipts', async t => {
  const f = await world(api, t),
    first = combatReceipt(f)
  f.restoreCombat(f.combat.snapshot())
  assert.throws(() => readCombat(f, first), /stale/)
  const second = combatReceipt(f),
    saved = f.resources.snapshot(),
    tx = f.resources.prepareRestore(saved, saved.clockMs)
  tx.apply()
  tx.publish()
  tx.discard()
  assert.throws(() => readCombat(f, second), /resources changed/)
})
test('copied drafts are rejected before their guard getter is touched', async t => {
  const f = await world(api, t)
  let reads = 0
  const forged = Object.defineProperty({}, 'guard', {
    get() {
      reads++
      throw Error('must not read')
    },
  })
  assert.throws(() => combatReceipt(f, forged), /draft|capability|transaction/i)
  assert.equal(reads, 0)
})
test('real ScriptEngine preflight apply and rollback can read receipts after invocation revocation', async t => {
  const f = await world(api, t),
    phases: string[] = []
  let draft: any
  const tx = f.prepare((active: any) => {
    draft = active
    const a = aiReceipt(f),
      c = combatReceipt(f, active),
      review = (phase: string) => {
        readAi(f, a)
        readCombat(f, c)
        phases.push(phase)
      }
    active.enlist({
      preflightApply() {
        review('preflight')
      },
      apply() {
        review('apply')
      },
      preflightRollback() {
        review('undo-preflight')
      },
      rollback() {
        review('undo')
      },
      publish() {
        review('publish')
      },
      discard() {
        phases.push('discard')
      },
    })
    active.enlist({
      apply() {
        throw Error('controlled late activity fault')
      },
      rollback() {},
    })
  })
  assert.throws(() => f.engine.assertDraft(draft), /draft|capability|transaction/i)
  assert.throws(() => tx.commit(), /controlled late activity fault/)
  assert.equal(phases.includes('preflight') && phases.includes('apply') && phases.includes('undo'), true)
  const published = f.prepare((active: any) => {
    const token = combatReceipt(f, active)
    active.enlist({
      preflightApply() {
        readCombat(f, token)
      },
      apply() {
        readCombat(f, token)
      },
      rollback() {},
      publish() {
        readCombat(f, token)
        phases.push('published')
      },
    })
  })
  commit(published)
  assert.equal(phases.includes('published'), true)
})
test('staged combat or resource changes cannot reuse a committed activity observation', async t => {
  const f = await world(api, t)
  f.wound(f.npcId, 7)
  const hp = f.resources.readCurrent(f.npcId).hitPoints
  const tx = f.prepare((draft: any) => {
    const token = combatReceipt(f, draft)
    draft.enlist({
      preflightApply() {
        readCombat(f, token)
      },
      apply() {},
      rollback() {},
    })
    f.combat.healHp(f.npcId, 1, draft)
  })
  assert.throws(() => tx.commit(), /stale|resources changed/)
  assert.equal(f.resources.readCurrent(f.npcId).hitPoints, hp)
})
test('plain-data activity fences reject Map Set accessor and in-place memory mutations', async t => {
  const f = await world(api, t),
    agent = Reflect.get(f.ai, 'agents').get(f.npcId),
    token = aiReceipt(f),
    prior = agent.brain.memory
  for (const bad of [
    new Map(),
    new Set(),
    Object.defineProperty({}, 'x', {
      get() {
        throw Error('must not invoke')
      },
    }),
  ]) {
    agent.brain.memory = bad
    assert.throws(() => readAi(f, token), /non-plain|accessor|plain saved/)
    agent.brain.memory = prior
  }
  agent.brain.memory.active.injected = { kind: 'wait', untilMs: 80 }
  assert.throws(() => readAi(f, token), /changed/)
  delete agent.brain.memory.active.injected
})
test('state changes performed by an external progression reviewer cannot slip through the capture fence', async t => {
  const f = await world(api, t),
    original = f.progression.validateCurrent
  let once = false
  f.progression.validateCurrent = function () {
    const result = original.call(this)
    if (!once) {
      once = true
      f.combat.clear()
    }
    return result
  }
  assert.throws(() => combatReceipt(f), /Combat|combat|ended|state/)
  f.progression.validateCurrent = original
})
test('a later reviewer cannot change actor pose or replace the world registry between receipt fences', async t => {
  for (const kind of ['pose', 'registry']) {
    const f = await world(api, t),
      token = combatReceipt(f),
      original = f.progression.validateCurrent,
      registry = f.manager.entities,
      x = f.npc.base.location.x
    let once = false
    f.progression.validateCurrent = function () {
      const result = original.call(this)
      if (!once) {
        once = true
        if (kind === 'pose') f.npc.base.location.x++
        else f.manager.entities = new Map(registry)
      }
      return result
    }
    try {
      assert.throws(() => readCombat(f, token), /changed during review|stale/)
    } finally {
      f.progression.validateCurrent = original
      f.manager.entities = registry
      f.npc.base.location.x = x
    }
  }
})
test('disposed real owners revoke retained observations', async t => {
  const f = await world(api, t),
    a = aiReceipt(f),
    c = combatReceipt(f)
  f.ai.dispose()
  f.combat.clear()
  assert.throws(() => readAi(f, a), /stale/)
  assert.throws(() => readCombat(f, c), /stale/)
})
