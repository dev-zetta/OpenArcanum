// SPDX-License-Identifier: GPL-3.0-or-later
import type { ScriptTransactionDraft } from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, afterEach, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export {default as Combat} from './server/authority/AuthorityCombat';
    export {default as Manager} from './shared/entity/Manager'; export {default as Engine} from './shared/scripting/ScriptEngine';
    export * from './shared/scripting/ScriptApi'; export {parseCombatRules} from './shared/combat/Combat';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-combat-resources.ts',
      loader: 'ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
afterEach(() => new Promise<void>(resolve => setImmediate(resolve)))
const npcId = 'owned/resource-partner.mob.json'
const attributes = (extra: Record<string, number> = {}) => ({
  strength: 8,
  dexterity: 8,
  constitution: 8,
  beauty: 8,
  intelligence: 8,
  perception: 8,
  willpower: 8,
  charisma: 8,
  ...extra,
})
function rules() {
  return api.parseCombatRules({
    format: 'openarcanum-combat',
    version: 1,
    actorId: '16086.json',
    seed: 2,
    actors: [
      { id: '0', label: 'Player', side: 'player', meleeSkill: 7, dodgeSkill: 0, normalResistance: 0 },
      {
        id: npcId,
        label: 'Partner',
        side: 'hostile',
        meleeSkill: 7,
        dodgeSkill: 0,
        normalResistance: 0,
        armorClass: 0,
        attributes: attributes(),
        level: 1,
      },
    ],
    animations: [{ weapon: 'Unarmed', frameCount: 6, actionFrame: 3 }],
    criticalEffects: {
      profile: 'owned-mundane',
      damage: [{ chance: 100, percent: 50 }],
      stunChance: 0,
      stunDurationMs: 8000,
      knockdownChance: 0,
      knockdownDurationMs: 8000,
      knockoutChance: 0,
    },
    encounters: [{ id: 'resources:partner', hostileIds: [npcId], experiencePoints: 50 }],
  })
}
async function fixture() {
  const documents: any = {
    900001: {
      Base: {
        type: 'Pc',
        prototype: 900001,
        location: [3, 5],
        offset: [0, 0],
        flags: ['Dynamic'],
        health: { points: 123, adjustment: 4, damage: 41 },
      },
      Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0, combatSupported: true, flags: [] },
    },
    900002: {
      Base: {
        type: 'Npc',
        prototype: 900002,
        location: [4, 5],
        offset: [0, 0],
        flags: ['Dynamic'],
        health: { points: 77, adjustment: 2, damage: 31 },
      },
      Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0, combatSupported: true, flags: [] },
      Npc: { flags: [] },
    },
    900003: {
      Base: { type: 'Scenery', prototype: 900003, location: [6, 5], offset: [0, 0], flags: [] },
      Scenery: { flags: [] },
    },
  }
  const events = new EventEmitter(),
    manager = new api.Manager({
      options: { headless: true },
      events,
      assetLoader: {
        async loadJsonFile(id: string) {
          return structuredClone(documents[id])
        },
      },
    })
  for (const id of Object.keys(documents)) await manager.loadPrototype(id, id)
  const map: any = {
    id: 'OwnedResources',
    width: 2,
    height: 2,
    entityManager: manager,
    world: { events },
    getTile: () => ({ type: 'Grass' }),
  }
  const player = await manager.newEntity('0', { Base: { prototype: 900001 } }),
    npc = await manager.newEntity('npc-allocation', { Base: { prototype: 900002 } }),
    scenery = await manager.newEntity('scenery-allocation', { Base: { prototype: 900003 } })
  player.sourcePath = '16086.json'
  npc.sourcePath = npcId
  scenery.sourcePath = 'owned/resource-station.json'
  for (const entity of [player, npc, scenery]) entity.map = map
  let character: any = { attributes: attributes(), level: 1 },
    combat: any,
    finalizations = 0
  const builds = new WeakMap<ScriptTransactionDraft, { before: any; after: any }>(),
    definitions = new Map<string, any>()
  // The owned detached canonical reader controls only this fixture's build.
  // The Server integration suite exercises the actual CharacterProgression.
  const progression: any = {
    actor: player,
    supported: true,
    validateCurrent: () => character,
    combatStats: () => character,
    stateForDraft: (draft?: ScriptTransactionDraft) => (draft ? (builds.get(draft)?.after ?? character) : character),
  }
  const equipment: any = {
    supported: true,
    validateCurrent() {},
    view: () => ({ supported: true, combatMode: true, armorClass: 0 }),
  }
  const engine = new api.Engine({
    host: {
      getObject(id: string) {
        const entity = [...manager.entities.values()].find((row: any) => row.id === id || row.sourcePath === id) as any
        return entity
          ? {
              id,
              type: entity.base.type,
              prototype: entity.base.prototype,
              mapId: map.id,
              location: [entity.base.location.x, entity.base.location.y],
            }
          : null
      },
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      emitPresentation() {},
      resources: {
        read: (id: string | null, draft: ScriptTransactionDraft) => combat.readResources(id, draft),
        healHp: (id: string | null, amount: number, draft: ScriptTransactionDraft) => combat.healHp(id, amount, draft),
        healFatigue: (id: string | null, amount: number, draft: ScriptTransactionDraft) =>
          combat.healFatigue(id, amount, draft),
      },
      finalizeDraft(draft: ScriptTransactionDraft) {
        finalizations++
        combat.finalizeDraft(draft)
      },
    },
    resolver: { contentIdentity: 'owned-combat-resource-fixture', resolve: (id: string) => definitions.get(id) },
  })
  combat = new api.Combat(map, player, progression, equipment, rules(), {
    canAttackActor: () => true,
    rewardWrites: () => [],
    assertDraft: (draft: ScriptTransactionDraft) => engine.assertDraft(draft),
  })
  const f: any = {
    manager,
    map,
    player,
    npc,
    scenery,
    combat,
    engine,
    definitions,
    progression,
    get character() {
      return character
    },
    get finalizations() {
      return finalizations
    },
    prepare(action: (draft: ScriptTransactionDraft) => void) {
      return engine.prepareDraft(action)
    },
    actor(id = '0') {
      return {
        ...combat.snapshot().actors.find((row: any) => row.id === id),
        ...combat.resources.snapshot().actors.find((row: any) => row.id === id),
      }
    },
    checkpoint() {
      return { combat: combat.snapshot(), resources: combat.resources.snapshot() }
    },
    restore(saved: any) {
      const resources = combat.resources.prepareRestore(saved.resources, saved.resources.clockMs),
        actions = combat.prepareRestore(saved.combat, saved.combat.clockMs, undefined, undefined, undefined, resources)
      resources.preflightApply()
      resources.apply()
      actions.apply()
      actions.publish()
      actions.discard()
      resources.publish()
      resources.discard()
    },
    publicActor(id = '0') {
      return combat.publicView().actors.find((row: any) => row.id === id)
    },
    seed(id: string, hp: number, fatigue: number) {
      const snapshot = combat.snapshot(),
        resources = combat.resources.snapshot(),
        actor = resources.actors.find((row: any) => row.id === id),
        actions = snapshot.actors.find((row: any) => row.id === id)
      actor.healthDamage = hp
      actor.fatigueDamage = fatigue
      actor.fatigueRecoveryAtMs = fatigue && hp < 30 ? resources.clockMs + 80000 : null
      actions.action = null
      actions.stunUntilMs = 0
      actions.knockdownUntilMs = 0
      actions.hitUntilMs = 0
      snapshot.completedEncounterIds =
        resources.actors.find((row: any) => row.id === npcId).healthDamage >= 30 ? ['resources:partner'] : []
      f.restore({ combat: snapshot, resources })
    },
    stageBuild(draft: ScriptTransactionDraft, extra: Record<string, number>) {
      const row = { before: character, after: { ...character, attributes: attributes(extra) } }
      builds.set(draft, row)
      let applied = false
      draft.enlist({
        apply() {
          assert.equal(character === row.before, true)
          character = row.after
          applied = true
        },
        rollback() {
          if (applied) {
            assert.equal(character === row.after, true)
            character = row.before
            applied = false
          }
        },
      })
    },
    define(id: string, entryPoints: Record<number, (ctx: any) => unknown>) {
      definitions.set(id, api.defineScript({ id, name: 'owned resources', realm: 'server', entryPoints }))
    },
    close() {
      engine.dispose()
      combat.clear()
      for (const entity of [...manager.entities.values()]) manager.removeEntity(entity)
      definitions.clear()
      // Completed t.after callbacks may retain f; never retain this world via
      // the returned fixture shell across the remaining rich Manager cases.
      for (const key of Reflect.ownKeys(f)) Reflect.deleteProperty(f, key)
    },
  }
  return f
}

test('current resources are immutable draft reads of the canonical damage ledger', async t => {
  const f = await fixture()
  t.after(() => f.close())
  f.seed('0', 9, 4)
  const source = [f.player.base.health.points, f.player.base.health.adjustment, f.player.base.health.damage],
    flags = [...f.player.base.flags],
    before = f.combat.snapshot()
  let read: any
  const transaction = f.prepare((draft: ScriptTransactionDraft) => {
    read = f.combat.readResources('0', draft)
    assert.equal(Object.isFrozen(read), true)
  })
  assert.deepEqual([read.hitPoints, read.maxHitPoints, read.fatiguePoints, read.maxFatigue], [21, 30, 26, 30])
  assert.equal(Reflect.ownKeys(read).length, 4)
  assert.deepEqual(f.combat.snapshot(), before)
  transaction.commit()
  transaction.rollback()
  assert.deepEqual(f.combat.snapshot(), before)
  assert.deepEqual([f.player.base.health.points, f.player.base.health.adjustment, f.player.base.health.damage], source)
  assert.deepEqual([...f.player.base.flags], flags)
})

test('HP healing clamps to full, ignores nonpositive amounts and never resurrects', async t => {
  const f = await fixture()
  t.after(() => f.close())
  f.seed('0', 12, 3)
  const tx = f.prepare((draft: ScriptTransactionDraft) => {
    f.combat.healHp('0', -5, draft)
    f.combat.healHp('0', 0, draft)
    assert.equal(f.combat.readResources('0', draft).hitPoints, 18)
    f.combat.healHp('0', 7, draft)
    assert.equal(f.combat.readResources('0', draft).hitPoints, 25)
    f.combat.healHp('0', 2147483647, draft)
    assert.equal(f.combat.readResources('0', draft).hitPoints, 30)
  })
  tx.commit()
  tx.flushEffects()
  assert.equal(f.actor().healthDamage, 0)
  assert.equal(f.actor().fatigueDamage, 3)
  f.seed('0', 31, 4)
  const dead = f.prepare((draft: ScriptTransactionDraft) => {
    f.combat.healHp('0', 1000, draft)
  })
  dead.commit()
  dead.flushEffects()
  assert.equal(f.player.combatLife, 'dead')
  assert.equal(f.actor().healthDamage, 31)
})

test('fatigue uses native signed32 subtraction and the explicit owned deadline policy', async t => {
  const f = await fixture()
  t.after(() => f.close())
  f.seed('0', 2, 5)
  let tx = f.prepare((draft: ScriptTransactionDraft) => {
    f.combat.healFatigue('0', -9, draft)
    assert.equal(f.combat.readResources('0', draft).fatiguePoints, 16)
  })
  tx.commit()
  tx.flushEffects()
  assert.equal(f.actor().fatigueDamage, 14)
  assert.equal(f.actor().fatigueRecoveryAtMs, 80000)
  tx = f.prepare((draft: ScriptTransactionDraft) => {
    f.combat.healFatigue('0', 0, draft)
  })
  tx.commit()
  tx.flushEffects()
  assert.equal(f.actor().fatigueRecoveryAtMs, 80000, 'zero request does not invent native timer reset parity')
  tx = f.prepare((draft: ScriptTransactionDraft) => {
    f.combat.healFatigue('0', -2147483648, draft)
  })
  tx.commit()
  tx.flushEffects()
  assert.equal(f.actor().fatigueDamage, 0)
  assert.equal(f.actor().fatigueRecoveryAtMs, null)
  assert.equal(f.actor().healthDamage, 2)
  assert.throws(
    () =>
      f.prepare((draft: ScriptTransactionDraft) => {
        f.combat.healFatigue('0', -100000001, draft)
      }),
    /owned ledger bound/,
  )
})

test('fatigue knockout and waking update the one combatLife projection without source flag writes', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const flags = [...f.player.base.flags]
  let tx = f.prepare((draft: ScriptTransactionDraft) => {
    f.combat.healFatigue('0', -40, draft)
  })
  tx.commit()
  tx.flushEffects()
  assert.equal(f.player.combatLife, 'unconscious')
  assert.equal(f.actor().fatigueRecoveryAtMs, 80000)
  tx = f.prepare((draft: ScriptTransactionDraft) => {
    f.combat.healFatigue('0', 11, draft)
  })
  tx.commit()
  tx.flushEffects()
  assert.equal(f.player.combatLife, 'conscious')
  assert.equal(f.actor().fatigueDamage, 29)
  assert.deepEqual([...f.player.base.flags], flags)
  assert.equal(f.actor().healthDamage, 0)
})

test('unsupported reads are null, genuine noncritters heal as no-ops and unknown critters never enroll', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const extra = await f.manager.newEntity('other-npc', {
    Base: { prototype: 900002 },
    Critter: { combatSupported: false },
  })
  extra.sourcePath = 'owned/other-npc.json'
  extra.map = f.map
  const before = f.combat.snapshot(),
    tx = f.prepare((draft: ScriptTransactionDraft) => {
      assert.equal(f.combat.readResources(null, draft), null)
      assert.equal(f.combat.readResources(extra.sourcePath, draft), null)
      assert.equal(f.combat.readResources(f.scenery.sourcePath, draft), null)
      f.combat.healHp(f.scenery.sourcePath, 10, draft)
      f.combat.healFatigue(f.scenery.sourcePath, 10, draft)
    })
  tx.commit()
  tx.flushEffects()
  assert.deepEqual(f.combat.snapshot(), before)
  assert.throws(
    () =>
      f.prepare((draft: ScriptTransactionDraft) => {
        f.combat.healHp(null, 10, draft)
      }),
    /null resource target/,
  )
  assert.throws(
    () =>
      f.prepare((draft: ScriptTransactionDraft) => {
        f.combat.healFatigue(extra.sourcePath, 10, draft)
      }),
    /no admitted canonical resource profile/,
  )
  assert.throws(
    () =>
      f.prepare((draft: ScriptTransactionDraft) => {
        f.combat.healHp('missing', 1, draft)
      }),
    /target unavailable/,
  )
})

test('nested actual ScriptEngine calls share resource writes while retaining independent locals', async t => {
  const f = await fixture()
  t.after(() => f.close())
  f.seed('0', 15, 9)
  f.define('resource:inner', {
    0(ctx: any) {
      assert.equal(ctx.localNumber(0).value, 0)
      ctx.localNumber(0).value = 4
      ctx.game.healHp(ctx.extra, 4)
      assert.equal(ctx.game.hitPoints(ctx.extra).current, 19)
      return api.flow.runDefault()
    },
  })
  f.define('resource:outer', {
    0(ctx: any) {
      ctx.localNumber(0).value = 11
      ctx.game.call('resource:inner', 0, { extraId: '0' })
      assert.equal(ctx.localNumber(0).value, 11)
      ctx.game.healHp(ctx.extra, 11)
      ctx.game.healFatigue(ctx.extra, 9)
      assert.deepEqual(ctx.game.hitPoints(ctx.extra), { current: 30, maximum: 30 })
      return api.flow.runDefault()
    },
  })
  const count = f.finalizations,
    before = f.combat.snapshot(),
    tx = f.engine.prepare({ scriptId: 'resource:outer', extraId: '0' })
  assert.equal(f.finalizations, count + 1)
  assert.deepEqual(f.combat.snapshot(), before)
  tx.commit()
  tx.flushEffects()
  assert.equal(f.actor().healthDamage, 0)
  assert.equal(f.actor().fatigueDamage, 0)
})

test('unsupported retail FX after healing rolls back resources, script state and RNG', async t => {
  const f = await fixture()
  t.after(() => f.close())
  f.seed('0', 12, 7)
  f.define('resource:unsupported', {
    0(ctx: any) {
      ctx.shared.variable(1).value = ctx.game.random(1, 100)
      ctx.game.healHp(ctx.extra, 10)
      ctx.game.healFatigue(ctx.extra, 5)
      ctx.game.actions.playScriptEyeCandy(35, ctx.extra)
      return api.flow.runDefault()
    },
  })
  const before = f.checkpoint(),
    scripts = f.engine.snapshot()
  assert.throws(
    () => f.engine.prepare({ scriptId: 'resource:unsupported', extraId: '0' }),
    /playScriptEyeCandy.*not implemented/,
  )
  assert.deepEqual(f.checkpoint(), before)
  assert.deepEqual(f.engine.snapshot(), scripts)
  assert.equal(Reflect.get(f.combat, 'pendingResources').size, 0)
})

test('a later apply fault rolls back already installed resource changes and script RNG', async t => {
  const f = await fixture()
  t.after(() => f.close())
  f.seed('0', 11, 5)
  const before = f.checkpoint(),
    scripts = f.engine.snapshot()
  const tx = f.prepare((draft: ScriptTransactionDraft) => {
    f.combat.healHp('0', 10, draft)
    draft.random(1, 100)
    draft.enlist({
      apply() {
        throw new Error('owned later participant fault')
      },
      rollback() {},
    })
  })
  assert.throws(() => tx.commit(), /owned later participant fault/)
  assert.deepEqual(f.checkpoint(), before)
  assert.deepEqual(f.engine.snapshot(), scripts)
  assert.equal(f.player.combatLife, 'conscious')
  assert.equal(Reflect.get(f.combat, 'pendingResources').size, 0)
})

test('copied, foreign and revoked drafts reject before invoking a forged guard', async t => {
  const f = await fixture(),
    foreign = await fixture()
  t.after(() => f.close())
  t.after(() => foreign.close())
  let touched = 0,
    retained!: ScriptTransactionDraft
  const tx = f.prepare((draft: ScriptTransactionDraft) => {
    retained = draft
    const copy = { ...draft }
    Object.defineProperty(copy, 'guard', {
      get() {
        touched++
        throw new Error('forged guard invoked')
      },
    })
    assert.throws(() => f.combat.healHp('0', 1, copy), /this engine's active draft/)
    f.combat.readResources('0', draft)
  })
  assert.equal(touched, 0)
  assert.throws(() => f.combat.readResources('0', retained), /this engine's active draft/)
  tx.rollback()
  const other = foreign.prepare((draft: ScriptTransactionDraft) => {
    assert.throws(() => f.combat.healFatigue('0', 1, draft), /this engine's active draft/)
  })
  other.commit()
  other.flushEffects()
})

test('component and canonical prototype changes reject both new and prepared resource calls', async t => {
  const f = await fixture()
  t.after(() => f.close())
  f.seed('0', 9, 0)
  const base = f.player.base
  f.player.base = Object.create(base)
  assert.throws(
    () =>
      f.prepare((draft: ScriptTransactionDraft) => {
        f.combat.healHp('0', 1, draft)
      }),
    /allocation|seed|content changed/,
  )
  f.player.base = base
  const tx = f.prepare((draft: ScriptTransactionDraft) => {
    f.combat.healHp('0', 1, draft)
  })
  const prototype = f.manager.prototypes.get('900001')
  f.manager.prototypes.set('900001', f.manager.prototypes.get('900002'))
  assert.throws(() => tx.commit(), /allocation|seed|content changed|prototype changed/)
  f.manager.prototypes.set('900001', prototype)
  assert.equal(f.actor().healthDamage, 9)
})

test('a removed or reused real allocation cannot inherit the prior combat resource authority', async t => {
  const f = await fixture()
  t.after(() => f.close())
  const old = f.player,
    lease = f.manager.captureEntityAllocation(old)
  f.manager.removeEntity(old)
  const replacement = await f.manager.newEntity('0', { Base: { prototype: 900001 } })
  replacement.sourcePath = '16086.json'
  replacement.map = f.map
  assert.equal(lease.isCurrent(), false)
  assert.throws(
    () =>
      f.prepare((draft: ScriptTransactionDraft) => {
        f.combat.healHp('0', 5, draft)
      }),
    /allocation|seed|content changed/,
  )
  replacement.combatLife = 'replacement-owned'
  f.combat.clear()
  assert.equal(replacement.combatLife, 'replacement-owned')
})

test('scheduled healing does not advance combat time or skip an unresolved impact', async t => {
  const f = await fixture()
  t.after(() => f.close())
  f.seed('0', 10, 8)
  f.combat.attack('0', npcId).apply()
  const before = f.combat.snapshot(),
    action = { ...f.actor().action }
  f.define('resource:scheduled', {
    0(ctx: any) {
      ctx.game.healHp(ctx.extra, 4)
      ctx.game.healFatigue(ctx.extra, 1)
      return api.flow.runDefault()
    },
  })
  f.prepare((draft: ScriptTransactionDraft) => {
    // Use a real scheduled callback rather than manufacturing a clock object.
    f.definitions.set(
      'resource:queue',
      api.defineScript({
        id: 'resource:queue',
        name: 'queue owned heal',
        realm: 'server',
        entryPoints: {
          0(ctx: any) {
            ctx.game.schedule('resource:scheduled', 0.001, 0, { extraId: '0' })
            return api.flow.runDefault()
          },
        },
      }),
    )
    draft.invoke({ scriptId: 'resource:queue' })
  }).commit()
  const due = f.engine.prepareAdvance(1000)
  due.commit()
  due.flushEffects()
  assert.ok(f.engine.clockMs > before.clockMs)
  assert.equal(f.actor().healthDamage, 6)
  assert.equal(f.actor().fatigueDamage, 7)
  assert.equal(f.combat.snapshot().clockMs, before.clockMs)
  assert.equal(f.combat.snapshot().rngState, before.rngState)
  assert.equal(f.actor().fatigueRecoveryAtMs, 80000)
  assert.deepEqual(f.actor().action, action)
  const tick = f.combat.tick(f.engine.clockMs)
  tick.transaction.apply()
  assert.ok(f.actor(npcId).healthDamage > 0, 'the original pending impact still resolves exactly once')
})

test('same and fresh checkpoint restoration preserve healed damage and future healing', async t => {
  const f = await fixture(),
    fresh = await fixture()
  t.after(() => f.close())
  t.after(() => fresh.close())
  f.seed('0', 14, 9)
  const baseline = f.checkpoint(),
    tx = f.prepare((draft: ScriptTransactionDraft) => {
      f.combat.healHp('0', 5, draft)
      f.combat.healFatigue('0', 4, draft)
    })
  tx.commit()
  tx.flushEffects()
  const healed = f.checkpoint()
  assert.equal(healed.resources.actors[0].healthDamage, 9)
  assert.equal(healed.resources.actors[0].fatigueDamage, 5)
  f.restore(baseline)
  assert.equal(f.actor().healthDamage, 14)
  f.restore(healed)
  fresh.restore(healed)
  assert.equal(f.player === fresh.player, false)
  assert.deepEqual(fresh.combat.snapshot(), f.combat.snapshot())
  const next = fresh.prepare((draft: ScriptTransactionDraft) => {
    fresh.combat.healHp('0', 100, draft)
  })
  next.commit()
  next.flushEffects()
  assert.equal(fresh.actor().healthDamage, 0)
})

test('staged build reads are current but a changed combat build is rejected atomically at sealing', async t => {
  const f = await fixture()
  t.after(() => f.close())
  f.seed('0', 9, 0)
  const before = f.combat.snapshot()
  assert.throws(
    () =>
      f.prepare((draft: ScriptTransactionDraft) => {
        f.stageBuild(draft, { strength: 9 })
        assert.equal(f.combat.readResources('0', draft).maxHitPoints, 32)
        f.combat.healHp('0', 1, draft)
      }),
    /changed canonical maximum|changed canonical|build coordinator/,
  )
  assert.equal(f.character.attributes.strength, 8)
  assert.deepEqual(f.combat.snapshot(), before)
  const unchanged = f.prepare((draft: ScriptTransactionDraft) => {
    f.stageBuild(draft, {})
    f.combat.healHp('0', 1, draft)
  })
  unchanged.commit()
  unchanged.flushEffects()
  assert.equal(f.actor().healthDamage, 8)
})

test('publication and teardown release reversible resource candidates without GC-dependent assertions', async t => {
  const f = await fixture()
  t.after(() => f.close())
  f.seed('0', 3, 0)
  const tx = f.prepare((draft: ScriptTransactionDraft) => {
    f.combat.healHp('0', 1, draft)
  })
  assert.equal(Reflect.get(f.combat, 'pendingResources').size, 1)
  tx.commit()
  tx.flushEffects()
  assert.equal(Reflect.get(f.combat, 'pendingResources').size, 0)
  const retained = f.prepare((draft: ScriptTransactionDraft) => {
    f.combat.healHp('0', 1, draft)
  })
  f.combat.clear()
  assert.equal(Reflect.get(f.combat, 'pendingResources').size, 0)
  assert.throws(() => retained.commit(), /participant expired|owner ended/)
})
