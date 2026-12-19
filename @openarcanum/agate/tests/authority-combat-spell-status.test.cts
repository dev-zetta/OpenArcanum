// SPDX-License-Identifier: GPL-3.0-or-later
// Genuine read-only owned action status; full backend effect permission remains
// independently guarded by the unchanged full Combat/Equipment/Ownership path.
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
        "export {default as Combat} from './server/authority/AuthorityCombat'",
        "export * from './server/authority/AuthorityCombat'",
        "export {readAuthorityResourceActor,readAuthorityResourceRevision} from './server/authority/AuthorityResources'",
        "export {default as Manager} from './shared/entity/Manager'",
        "export {default as Engine} from './shared/scripting/ScriptEngine'",
        "export {default as Progression} from './server/authority/CharacterProgression'",
        "export {default as Ownership} from './server/authority/InventoryOwnership'",
        "export {default as Equipment} from './server/authority/AuthorityEquipment'",
        "export {parseCombatRules} from './shared/combat/Combat'",
        "export {parseEquipmentRules} from './shared/equipment/Equipment'",
      ].join('\n'),
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'authority-combat-spell-status-tests.ts',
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
const status = (f: any, actor = f.npc, draft?: any) => api.readAuthorityCombatSpellActor(f.combat, actor, draft)
function commit(tx: any) {
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
}
function commitCombat(tx: any) {
  tx.apply()
  tx.publish()
  tx.discard()
}

test('genuine committed action and injury statuses retain native clock and detached action data', async t => {
  const f = await world(api, t)
  assert.deepEqual(status(f), { clockMs: 0, stunned: false, prone: false, hit: false, action: null })
  commitCombat(f.combat.attack(f.npcId, '0'))
  const attack = status(f)
  assert.equal(attack.action.targetId, '0')
  assert.equal(Object.isFrozen(attack) && Object.isFrozen(attack.action), true)
  assert.equal(Reflect.set(attack.action, 'targetId', 'forged'), false)
  assert.equal(attack.action.targetId, '0')
  const saved = f.combat.snapshot(),
    row = saved.actors.find((value: any) => value.id === f.npcId)
  row.action = null
  row.stunUntilMs = 4000
  row.knockdownUntilMs = 5000
  row.hitUntilMs = 1000
  f.restoreCombat(saved)
  assert.deepEqual(status(f), { clockMs: 0, stunned: true, prone: true, hit: true, action: null })
  assert.deepEqual([f.npc.base.health.damage, f.npc.critter.fatigue.damage], [0, 0])
})
test('actual pending healing status reads staged resources and leaves committed HP unchanged until apply', async t => {
  const f = await world(api, t)
  f.wound(f.npcId, 7)
  const before = f.resources.readCurrent(f.npcId),
    tx = f.prepare((draft: any) => {
      f.combat.healHp(f.npcId, 7, draft)
      assert.equal(api.readAuthorityResourceActor(f.resources, f.npc, draft).hitPoints, before.maxHitPoints)
      assert.deepEqual(status(f, f.npc, draft), { clockMs: 0, stunned: false, prone: false, hit: false, action: null })
      assert.equal(f.resources.readCurrent(f.npcId).hitPoints, before.hitPoints)
    })
  assert.equal(f.resources.readCurrent(f.npcId).hitPoints, before.hitPoints)
  commit(tx)
  assert.equal(f.resources.readCurrent(f.npcId).hitPoints, before.maxHitPoints)
})
test('real apply and undo observe installed action state with no fabricated epoch increment', async t => {
  const f = await world(api, t)
  f.wound(f.npcId, 7)
  const phases: string[] = [],
    before = f.resources.readCurrent(f.npcId).hitPoints,
    tx = f.prepare((draft: any) => {
      f.combat.healHp(f.npcId, 7, draft)
      draft.enlist({
        preflightApply() {
          status(f)
          phases.push('preflight')
        },
        apply() {
          status(f)
          phases.push('applied')
        },
        preflightRollback() {
          status(f)
          phases.push('undo-preflight')
        },
        rollback() {
          status(f)
          phases.push('undo')
        },
        publish() {},
        discard() {},
      })
      draft.enlist({
        apply() {
          throw Error('controlled status late fault')
        },
        rollback() {},
      })
    })
  assert.throws(() => tx.commit(), /controlled status late fault/)
  assert.equal(phases.includes('applied') && phases.includes('undo'), true)
  assert.equal(f.resources.readCurrent(f.npcId).hitPoints, before)
  assert.deepEqual(status(f), { clockMs: 0, stunned: false, prone: false, hit: false, action: null })
})
test('read-only status omits unrelated inventory permission while full Combat rejects raw inventory drift', async t => {
  const f = await world(api, t),
    count = f.player.critter.inventoryIndex
  try {
    f.player.critter.inventoryIndex = count + 1
    assert.equal(status(f).action, null)
    assert.throws(() => f.combat.validateCurrent(), /inventory|ownership|count|source/i)
  } finally {
    f.player.critter.inventoryIndex = count
  }
  f.combat.validateCurrent()
})
test('foreign actors copied drafts and expired actual invocation capabilities never yield status', async t => {
  const f = await world(api, t),
    other = await world(api, t)
  let reads = 0,
    expired: any
  const forged = Object.defineProperty({}, 'guard', {
    get() {
      reads++
      throw Error('must not read')
    },
  })
  assert.throws(() => status(f, f.npc, forged), /active draft|capability|invocation/i)
  assert.equal(reads, 0)
  assert.throws(() => status(f, other.npc), /resource owner allocation|authored combat actor/)
  commit(
    f.prepare((draft: any) => {
      expired = draft
      status(f, f.npc, draft)
    }),
  )
  assert.throws(() => status(f, f.npc, expired), /active draft|capability|invocation/i)
  commit(
    other.prepare((draft: any) => {
      assert.throws(() => status(f, f.npc, draft), /active draft|capability|invocation/i)
    }),
  )
})
test('current Manager allocation canonical prototype and component bindings remain mandatory', async t => {
  for (const mode of ['canonical', 'component', 'allocation']) {
    const f = await world(api, t),
      canonical = f.manager.prototypes.get('901002'),
      critter = f.npc.critter
    try {
      if (mode === 'canonical') f.manager.prototypes.set('901002', f.manager.prototypes.get('901001'))
      if (mode === 'component') f.npc.critter = f.player.critter
      if (mode === 'allocation') {
        const id = f.npc.id
        f.manager.removeEntity(f.npc)
        const replacement = await f.manager.newEntity(id, { Base: { prototype: 901002 } })
        replacement.sourcePath = f.npcId
        replacement.map = f.map
      }
      assert.throws(() => status(f), /changed|allocation|binding|immutable seed/)
    } finally {
      if (mode === 'canonical') f.manager.prototypes.set('901002', canonical)
      if (mode === 'component') f.npc.critter = critter
    }
  }
})
test('progression providers cannot revoke Combat state epoch registry or canonical life during a status read', async t => {
  for (const mode of ['state', 'epoch', 'registry', 'life', 'owner', 'resourceEpoch']) {
    const f = await world(api, t),
      original = f.progression.validateCurrent,
      registry = f.manager.entities,
      saved = f.combat.snapshot(),
      other = mode === 'owner' ? await world(api, t) : null
    let once = false
    f.progression.validateCurrent = function () {
      const value = original.call(this)
      if (!once) {
        once = true
        if (mode === 'state') f.combat.clear()
        if (mode === 'epoch') f.restoreCombat(saved)
        if (mode === 'registry') f.manager.entities = new Map(registry)
        if (mode === 'life') f.wound(f.npcId, 1000000)
        if (mode === 'resourceEpoch') {
          const saved = f.resources.snapshot(),
            tx = f.resources.prepareRestore(saved, saved.clockMs)
          tx.apply()
          tx.publish()
          tx.discard()
        }
        if (mode === 'owner') Reflect.set(f.combat, 'resources', other.resources)
      }
      return value
    }
    try {
      assert.throws(() => status(f), /status review|ended|changed|stale|unavailable/i)
    } finally {
      f.progression.validateCurrent = original
      f.manager.entities = registry
      Reflect.set(f.combat, 'resources', f.resources)
    }
  }
})
test('providers cannot replace a captured pending token mutate its after row or alter its apply phase', async t => {
  for (const mode of ['token', 'after', 'phase']) {
    const f = await world(api, t)
    f.wound(f.npcId, 7)
    const tx = f.prepare((draft: any) => {
      f.combat.healHp(f.npcId, 7, draft)
      const tokens = Reflect.get(f.combat, 'resourceDrafts'),
        pending = Reflect.get(f.combat, 'pendingResources'),
        token = tokens.get(draft),
        row = pending.get(token),
        original = f.progression.validateCurrent,
        hit = row.after.actors[0].hitUntilMs
      let once = false
      f.progression.validateCurrent = function () {
        const value = original.call(this)
        if (!once) {
          once = true
          if (mode === 'token') pending.delete(token)
          if (mode === 'after') row.after.actors[0].hitUntilMs = 1000
          if (mode === 'phase') row.applied = true
        }
        return value
      }
      try {
        assert.throws(() => status(f, f.npc, draft), /Action draft changed during status review/)
      } finally {
        f.progression.validateCurrent = original
        pending.set(token, row)
        row.after.actors[0].hitUntilMs = hit
        row.applied = false
      }
      assert.equal(status(f, f.npc, draft).action, null)
    })
    commit(tx)
    assert.equal(f.resources.readCurrent(f.npcId).hitPoints, f.resources.readCurrent(f.npcId).maxHitPoints)
  }
})

test('the genuine pure resource revision fence invokes no providers and rejects forged owners', async t => {
  const f = await world(api, t),
    revision = api.readAuthorityResourceRevision(f.resources),
    original = f.progression.validateCurrent
  let reads = 0
  f.progression.validateCurrent = () => {
    reads++
    throw Error('must not validate progression for a pure revision read')
  }
  try {
    assert.equal(api.readAuthorityResourceRevision(f.resources), revision)
    assert.equal(reads, 0)
  } finally {
    f.progression.validateCurrent = original
  }
  const fake = Object.defineProperty({}, 'epoch', {
    get() {
      reads++
      throw Error('must not read forged payload')
    },
  })
  for (const owner of [fake, new Proxy(f.resources, {}), Object.create(Object.getPrototypeOf(f.resources))])
    assert.throws(() => api.readAuthorityResourceRevision(owner), /genuine resource revision owner/)
  assert.equal(reads, 0)
  const saved = f.resources.snapshot(),
    tx = f.resources.prepareRestore(saved, saved.clockMs)
  tx.apply()
  tx.publish()
  tx.discard()
  assert.notEqual(api.readAuthorityResourceRevision(f.resources), revision)
})
