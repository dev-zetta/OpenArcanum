// SPDX-License-Identifier: GPL-3.0-or-later
import type { AuthorityEntity, AuthorityMap } from '../dist-types/server/authority/AuthorityTypes'
import type {
  ScriptDefinition,
  ScriptResolver,
  ScriptObject,
  PreparedScriptParticipant,
} from '../dist-types/shared/scripting/ScriptApi'
import type { PreparedScriptTransaction } from '../dist-types/shared/scripting/ScriptEngine'
import type { AuthorityScriptSnapshot, PreparedAuthorityRestore } from '../dist-types/server/authority/AuthorityScripts'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
const { EventEmitter } = require('node:events') as typeof import('node:events')
interface Slots {
  [slot: string]: { scriptId: string | null; flags: number; counters: number[] }
}
interface Universe {
  objects: AuthorityEntity[]
  attachments: { objectId: string; slots: Slots }[]
  entityRegistry: Map<string, AuthorityEntity>
}
type Transaction = PreparedScriptTransaction & { preflightRollback(): void }
interface Registration extends PreparedScriptParticipant {
  preflightRollback(): void
  publish(): void
  discard(): void
}
type Runtime = Omit<import('../dist-types/server/authority/AuthorityScripts').default, 'prepareRestore'> & {
  prepareGeneratedRegistration(value: Universe): Registration
  prepareRestore(
    value: unknown,
    resolve?: (id: string) => ScriptObject | null,
    generated?: Universe,
  ): PreparedAuthorityRestore
}
interface AttachmentRow {
  id: string
  binding: { scriptId: string; flags: number; counters: number[] }
}
interface ScriptWorld {
  manager: { entities: Map<string, AuthorityEntity> }
  map: AuthorityMap
  player: AuthorityEntity
  fixed: AuthorityEntity
}
const generatedItemTypes = ['Armor', 'Weapon', 'Food', 'Food', 'Scroll', 'Scroll', 'Ammo']
type Engine = import('../dist-types/shared/scripting/ScriptEngine').default & {
  prepareAttachmentUniverse(
    rows: AttachmentRow[],
    options?: {
      restoreSnapshot?: unknown
      restoreObject?: (id: string) => ScriptObject | null
      inactiveObjectIds?: string[]
      activatedObjectIds?: readonly string[]
      activationOff?: Readonly<Record<string, boolean>>
    },
  ): Transaction
}
let api: { AuthorityScripts: Function; Manager: typeof import('../dist-types/shared/entity/Manager').default }
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export {default as AuthorityScripts} from './server/authority/AuthorityScripts'; export {default as Manager} from './shared/entity/Manager';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-dynamic-script-registration.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
function fixture(world?: ScriptWorld) {
  const manager = world?.manager ?? { entities: new Map<string, AuthorityEntity>() }
  const map = world?.map ?? ({ id: 'Owned', entityManager: manager } as unknown as AuthorityMap)
  const make = (id: string, type: string, parent?: string) =>
    ({
      id,
      sourcePath: id,
      map,
      base: {
        type,
        prototype: type === 'Npc' ? 17139 : 1,
        location: { x: 12, y: 18 },
        flags: { has: () => false, hasAny: () => false },
      },
      ...(['Pc', 'Npc'].includes(type) ? { critter: { inventory: [], inventoryIndex: 0 } } : { item: { parent } }),
    }) as unknown as AuthorityEntity
  const player = world?.player ?? make('0', 'Pc'),
    fixed = world?.fixed ?? make('fixed-npc', 'Npc')
  if (!world) {
    manager.entities.set(player.id, player)
    manager.entities.set(fixed.id, fixed)
  }
  const calls: string[] = [],
    effects: unknown[] = []
  const definitions: ScriptDefinition[] = [
    {
      id: 'owned:fixed',
      name: 'Owned fixed timer',
      realm: 'server',
      entryPoints: {
        0(ctx) {
          ctx.shared.variable(5).value = 41
          ctx.game.random(1, 100)
          ctx.game.schedule('owned:fixed', 10, 1)
          return { kind: 'run-default' }
        },
        1(ctx) {
          ctx.shared.variable(5).value++
          ctx.ui.message('fixed timer')
        },
      },
    },
    {
      id: 'arcanum:2816',
      name: 'Owned copied dialogue witness',
      realm: 'server',
      entryPoints: {
        0(ctx) {
          calls.push(ctx.attachee!.id)
          assert.equal(ctx.localNumber(0).value, 0)
          ctx.localNumber(0).value = 123
          ctx.attachment.counter(0).value++
          ctx.shared.variable(6).value++
          ctx.game.toggleOff(ctx.attachee!, true)
          ctx.game.schedule('arcanum:2816', 20, 1)
          return { kind: 'run-default' }
        },
        1(ctx) {
          calls.push(ctx.attachee!.id)
          ctx.ui.message('copied timer')
        },
        2(ctx) {
          ctx.attachment.remove()
          return { kind: 'run-default' }
        },
      },
    },
  ]
  const resolver: ScriptResolver = {
    contentIdentity: 'owned-dynamic-registration-v1',
    resolve: id => definitions.find(row => row.id === id),
  }
  const runtime = Reflect.construct(api.AuthorityScripts, [
    map,
    player,
    resolver,
    undefined,
    (effect: unknown) => effects.push(effect),
  ]) as Runtime
  runtime.bindings.set(fixed.id, new Map([[9, { scriptId: 'owned:fixed', flags: 0, counters: [0, 0, 0, 0] }]]))
  runtime.engine.registerAttachment(`${fixed.id}#9`, { scriptId: 'owned:fixed' })
  const engine = runtime.engine as Engine
  const graph = (number = 1): Universe => {
    const npc = make(`generated-${number}`, 'Npc')
    const objects = [npc, ...generatedItemTypes.map((kind, index) => make(`${npc.id}#child:${index}`, kind, npc.id))]
    const entityRegistry = new Map(manager.entities)
    for (const entity of objects) entityRegistry.set(entity.id, entity)
    return {
      objects,
      entityRegistry,
      attachments: objects.map((entity, index) => {
        const slots: Slots = {}
        if (index === 0) {
          slots['9'] = { scriptId: 'arcanum:2816', flags: 7, counters: [1, 2, 3, 4] }
          slots['10'] = { scriptId: null, flags: 31, counters: [4, 3, 2, 1] }
        }
        if (index === 3) slots['1'] = { scriptId: null, flags: 5, counters: [4, 0, 0, 1] }
        return { objectId: entity.id, slots }
      }),
    }
  }
  const merge = (...values: Universe[]): Universe => ({
    objects: values.flatMap(value => value.objects),
    attachments: values.flatMap(value => value.attachments),
    entityRegistry: new Map([...manager.entities, ...values.flatMap(value => [...value.entityRegistry])]),
  })
  const commit = (value: Universe) => {
    const tx = runtime.prepareGeneratedRegistration(value)
    manager.entities = value.entityRegistry
    tx.apply()
    return tx
  }
  const invoke = (id: string) =>
    engine.prepare({
      scriptId: 'arcanum:2816',
      attachmentId: `${id}#9`,
      attacheeId: id,
      triggererId: player.id,
      playerId: player.id,
    })
  return { runtime, engine, manager, map, player, fixed, graph, merge, commit, invoke, calls, effects }
}
function empty(f: ReturnType<typeof fixture>): Universe {
  return { objects: [], attachments: [], entityRegistry: new Map(f.manager.entities) }
}

test('staged objects validate before registration; exact empty slots survive without hooks, heartbeat or RNG changes', () => {
  const f = fixture(),
    graph = f.graph(),
    before = f.runtime.snapshot(),
    registry = f.manager.entities
  const tx = f.runtime.prepareGeneratedRegistration(graph)
  assert.deepEqual(f.runtime.snapshot(), before)
  assert.equal(f.runtime.hasDialogHook(graph.objects[0]!.id), false)
  assert.equal(f.calls.length, 0)
  f.manager.entities = graph.entityRegistry
  tx.apply()
  assert.deepEqual(f.runtime.bindings.get(graph.objects[0]!.id)?.get(10), {
    scriptId: null,
    flags: 31,
    counters: [4, 3, 2, 1],
  })
  assert.deepEqual(f.runtime.bindings.get(graph.objects[3]!.id)?.get(1), {
    scriptId: null,
    flags: 5,
    counters: [4, 0, 0, 1],
  })
  assert.equal(f.engine.binding(`${graph.objects[0]!.id}#10`), undefined)
  assert.equal(f.runtime.hasDialogHook(graph.objects[0]!.id), true)
  const after = f.runtime.snapshot()
  assert.equal(after.rng, before.rng)
  assert.equal(after.engine.rng, before.engine.rng)
  assert.deepEqual(after.heartbeats, before.heartbeats)
  assert.deepEqual(after.aiPermissions, before.aiPermissions)
  assert.equal(f.runtime.canRunAi(graph.objects[0]!.id), true)
  tx.preflightRollback()
  tx.rollback()
  f.manager.entities = registry
  assert.deepEqual(f.runtime.snapshot(), before)
  assert.equal(f.runtime.bindings.has(graph.objects[0]!.id), false)
  assert.throws(() => tx.apply(), /already used/)
  tx.discard()
  f.runtime.dispose()
})
test('public Off projection excludes private copied children even from direct trusted engine metadata', () => {
  const f = fixture(),
    graph = f.graph()
  f.commit(graph).publish()
  const snapshot = f.engine.snapshot()
  snapshot.off['generated-1'] = false
  for (const child of graph.objects.slice(1)) snapshot.off[child.id] = false
  // Direct Engine restore is trusted machinery; the Authority restore wrapper
  // rejects these item overrides. Projection must still expose only NPC state.
  f.engine.prepareRestore(snapshot).commit()
  assert.deepEqual(f.runtime.publicObjects(), [{ id: 'generated-1', off: false }])
  for (const child of graph.objects.slice(1))
    assert.equal(JSON.stringify(f.runtime.publicObjects()).includes(child.id), false)
  f.runtime.dispose()
})
test('later births preserve fixed timers, globals, RNG, copied counters and fresh invocation locals', () => {
  const f = fixture(),
    fixed = f.engine.prepare({ scriptId: 'owned:fixed', attachmentId: `${f.fixed.id}#9`, attacheeId: f.fixed.id })
  fixed.commit()
  fixed.flushEffects()
  const first = f.graph(),
    initial = f.commit(first)
  initial.publish()
  f.invoke(first.objects[0]!.id).commit()
  f.invoke(first.objects[0]!.id).commit()
  const before = f.runtime.snapshot(),
    second = f.merge(first, f.graph(2)),
    tx = f.commit(second)
  assert.equal(f.engine.binding(`${first.objects[0]!.id}#9`)!.counters[0], 3)
  const after = f.runtime.snapshot()
  assert.deepEqual(after.engine.scheduled, before.engine.scheduled)
  assert.deepEqual(after.engine.shared, before.engine.shared)
  assert.equal(after.engine.rng, before.engine.rng)
  assert.equal(after.engine.nextCall, before.engine.nextCall)
  assert.deepEqual(f.calls, ['generated-1', 'generated-1'])
  tx.rollback()
  assert.deepEqual(f.runtime.snapshot(), before)
  f.runtime.dispose()
})
test('fresh checkpoint registration validates staged Off and scheduled targets, then restores exact state', () => {
  const source = fixture(),
    graph = source.graph(),
    birth = source.commit(graph)
  birth.publish()
  source.invoke(graph.objects[0]!.id).commit()
  const saved = source.runtime.snapshot(),
    target = fixture(),
    fresh = target.graph(),
    before = target.runtime.snapshot()
  const prepared = target.runtime.prepareRestore(saved, undefined, fresh)
  assert.deepEqual(target.runtime.snapshot(), before)
  assert.equal(fresh.objects[0]!.scriptOff, undefined)
  target.manager.entities = fresh.entityRegistry
  target.runtime.restore(prepared)
  assert.deepEqual(target.runtime.snapshot(), saved)
  assert.equal(fresh.objects[0]!.scriptOff, true)
  target.runtime.rollbackRestore(prepared)
  assert.deepEqual(target.runtime.snapshot(), before)
  assert.equal(fresh.objects[0]!.scriptOff, undefined)
  source.runtime.dispose()
  target.runtime.dispose()
})
test('prebirth rewind removes active copied bindings/objects and rejects saved calls targeting inactive copies', () => {
  const f = fixture(),
    prebirth = f.runtime.snapshot(),
    graph = f.graph()
  f.commit(graph).publish()
  f.invoke(graph.objects[0]!.id).commit()
  const afterbirth = f.runtime.snapshot(),
    inactive = empty(f),
    prepared = f.runtime.prepareRestore(prebirth, undefined, inactive)
  f.manager.entities = inactive.entityRegistry
  f.runtime.restore(prepared)
  assert.deepEqual(f.runtime.snapshot(), prebirth)
  assert.equal(f.runtime.hasDialogHook(graph.objects[0]!.id), false)
  assert.equal(f.engine.host.getObject(graph.objects[0]!.id), null)
  assert.equal(f.runtime.bindings.has(graph.objects[0]!.id), false)
  const forged = structuredClone(prebirth)
  forged.engine.scheduled = afterbirth.engine.scheduled
  forged.engine.nextCall = afterbirth.engine.nextCall
  assert.throws(() => f.runtime.prepareRestore(forged, undefined, inactive), /unavailable/)
  const activeAgain = f.runtime.prepareRestore(afterbirth, undefined, graph)
  f.manager.entities = graph.entityRegistry
  f.runtime.restore(activeAgain)
  assert.deepEqual(f.runtime.snapshot(), afterbirth)
  assert.equal(f.engine.host.getObject(graph.objects[0]!.id)?.id, graph.objects[0]!.id)
  f.runtime.dispose()
})
test('reactivating a retained copy restores its original visibility when the saved script state has no Off override', () => {
  const f = fixture(),
    prebirth = f.runtime.snapshot(),
    graph = f.graph()
  f.commit(graph).publish()
  const bornVisible = f.runtime.snapshot()
  f.invoke('generated-1').commit()
  assert.equal(graph.objects[0]!.scriptOff, true)
  const inactive = empty(f),
    rewind = f.runtime.prepareRestore(prebirth, undefined, inactive)
  f.manager.entities = inactive.entityRegistry
  f.runtime.restore(rewind)
  assert.equal(graph.objects[0]!.scriptOff, true, 'retained hidden graph is owned by the world coordinator')
  const replay = f.runtime.prepareRestore(bornVisible, undefined, graph)
  f.manager.entities = graph.entityRegistry
  f.runtime.restore(replay)
  assert.equal(graph.objects[0]!.scriptOff, false)
  assert.deepEqual(f.runtime.snapshot(), bornVisible)
  f.runtime.dispose()
})
test('cold inactive checkpoint copies use source visibility on rebirth and roll back to their actual hidden host state', () => {
  const f = fixture(),
    inactiveSave = f.runtime.snapshot(),
    graph = f.graph(),
    npc = graph.objects[0]!
  // Fresh-host retained graph admission hides the copy without registering it
  // in the active script universe. No earlier script baseline exists here.
  npc.scriptOff = true
  f.manager.entities = graph.entityRegistry
  const inactiveUniverse = empty(f),
    inactive = f.runtime.prepareRestore(inactiveSave, undefined, inactiveUniverse)
  f.manager.entities = inactiveUniverse.entityRegistry
  f.runtime.restore(inactive)
  graph.entityRegistry = f.manager.entities
  assert.equal(npc.scriptOff, true)
  assert.equal(f.runtime.hasDialogHook(npc.id), false)
  const before = f.runtime.snapshot(),
    birth = f.runtime.prepareGeneratedRegistration(graph)
  assert.equal(npc.scriptOff, true, 'preparing does not reveal retained objects')
  birth.apply()
  assert.equal(npc.scriptOff, false)
  assert.equal(f.runtime.hasDialogHook(npc.id), true)
  birth.preflightRollback()
  birth.rollback()
  assert.equal(npc.scriptOff, true)
  assert.deepEqual(f.runtime.snapshot(), before)
  const replay = f.runtime.prepareGeneratedRegistration(graph)
  replay.apply()
  replay.publish()
  assert.equal(npc.scriptOff, false)
  f.runtime.dispose()
})
test('cold restore activation uses source baseline unless the saved script supplies an explicit Off override', () => {
  for (const savedOff of [undefined, true, false]) {
    const source = fixture(),
      sourceGraph = source.graph()
    source.commit(sourceGraph).publish()
    const saved = source.runtime.snapshot()
    if (savedOff !== undefined) saved.engine.off['generated-1'] = savedOff
    const f = fixture(),
      graph = f.graph(),
      npc = graph.objects[0]!
    npc.scriptOff = true
    f.manager.entities = graph.entityRegistry
    const restored = f.runtime.prepareRestore(saved, undefined, graph)
    f.runtime.restore(restored)
    assert.equal(npc.scriptOff, savedOff ?? false)
    assert.deepEqual(f.runtime.snapshot(), saved)
    f.runtime.rollbackRestore(restored)
    assert.equal(npc.scriptOff, true)
    source.runtime.dispose()
    f.runtime.dispose()
  }
})
test('trusted activation Off baselines are exact, boolean, captured and do not replace established baselines', () => {
  const f = fixture(),
    id = f.fixed.id
  f.fixed.scriptOff = true
  const options = { activatedObjectIds: [id], activationOff: { [id]: false } }
  const prepared = f.engine.prepareAttachmentUniverse([], options)
  options.activationOff[id] = true
  assert.deepEqual(prepared.objectWrites, [{ targetId: id, off: false }])
  assert.equal(f.fixed.scriptOff, true)
  prepared.commit()
  prepared.rollback()
  assert.equal(f.fixed.scriptOff, true)
  // The trusted source baseline is retained; later overrides cannot reset it.
  const repeated = f.engine.prepareAttachmentUniverse([], { activatedObjectIds: [id], activationOff: { [id]: true } })
  assert.deepEqual(repeated.objectWrites, [{ targetId: id, off: false }])
  repeated.rollback()
  const invalid: unknown[] = [
    { activatedObjectIds: [id], activationOff: {} },
    { activatedObjectIds: [], activationOff: { [id]: false } },
    { activatedObjectIds: [id], activationOff: { [id]: 0 } },
    { activatedObjectIds: [id, id], activationOff: { [id]: false } },
    {
      activatedObjectIds: [id],
      activationOff: Object.defineProperty({}, id, {
        get() {
          throw new Error('untrusted getter invoked')
        },
        enumerable: true,
      }),
    },
  ]
  for (const value of invalid)
    assert.throws(() => f.engine.prepareAttachmentUniverse([], value as typeof options), /activation|activated/)
  f.runtime.dispose()
})
test('malformed graphs, omitted metadata, unsupported heartbeats and unavailable compiled code fail without changes', () => {
  const changes: ((value: Universe) => void)[] = [
    value => {
      value.objects.pop()
    },
    value => {
      value.attachments.pop()
    },
    value => {
      value.attachments[1]!.objectId = value.attachments[0]!.objectId
    },
    value => {
      value.attachments[0]!.slots['19'] = { scriptId: 'arcanum:2816', flags: 0, counters: [0, 0, 0, 0] }
    },
    value => {
      value.attachments[0]!.slots['9']!.scriptId = 'arcanum:999999'
    },
    value => {
      value.attachments[0]!.slots['10']!.counters[0] = 256
    },
    value => {
      value.entityRegistry.delete(value.objects[2]!.id)
    },
    value => {
      value.objects[2]!.item!.parent = 'private-unrelated'
    },
  ]
  for (const change of changes) {
    const f = fixture(),
      value = f.graph(),
      before = f.runtime.snapshot()
    change(value)
    assert.throws(() => f.runtime.prepareGeneratedRegistration(value))
    assert.deepEqual(f.runtime.snapshot(), before)
    assert.equal(f.calls.length, 0)
    f.runtime.dispose()
  }
})
test('wrong registry rejects apply without changing service state; preparation and disposal are one use', () => {
  const f = fixture(),
    value = f.graph(),
    before = f.runtime.snapshot(),
    tx = f.runtime.prepareGeneratedRegistration(value)
  assert.throws(() => tx.apply(), /committed ECS registry/)
  assert.deepEqual(f.runtime.snapshot(), before)
  assert.throws(() => tx.apply(), /already used/)
  tx.discard()
  const unused = f.runtime.prepareGeneratedRegistration(value)
  unused.discard()
  unused.discard()
  assert.throws(() => unused.apply(), /already used/)
  f.runtime.dispose()
})
test('stale script commits and replaced object identities reject registration before metadata appears', () => {
  const f = fixture(),
    graph = f.graph(),
    tx = f.runtime.prepareGeneratedRegistration(graph)
  f.engine.prepareAdvance(1).commit()
  const before = f.runtime.snapshot()
  f.manager.entities = graph.entityRegistry
  assert.throws(() => tx.apply(), /no longer current/)
  assert.deepEqual(f.runtime.snapshot(), before)
  assert.equal(f.runtime.hasDialogHook('generated-1'), false)
  const again = f.runtime.prepareGeneratedRegistration(graph)
  graph.objects[0]!.sourcePath = 'replacement'
  assert.throws(() => again.apply(), /identity changed/)
  again.discard()
  f.runtime.dispose()
})
test('rollback preflights detached maps and binding contents before any engine state rewinds', () => {
  for (const mutate of ['original', 'replacement', 'binding'] as const) {
    const f = fixture(),
      graph = f.graph(),
      oldBindings = f.runtime.bindings,
      tx = f.commit(graph),
      before = f.runtime.snapshot()
    if (mutate === 'original') oldBindings.set('later', new Map())
    if (mutate === 'replacement') f.manager.entities.set('later', f.fixed)
    if (mutate === 'binding') f.runtime.bindings.get('generated-1')!.get(10)!.counters[0] = 99
    assert.throws(() => tx.preflightRollback(), /contents changed|registry/)
    assert.throws(() => tx.rollback(), /contents changed|registry/)
    assert.deepEqual(f.runtime.snapshot(), before)
    assert.equal(f.runtime.hasDialogHook('generated-1'), true)
    f.runtime.dispose()
  }
})
test('newer script work prevents registration rollback and published registration is irreversible', () => {
  const f = fixture(),
    graph = f.graph(),
    tx = f.commit(graph)
  f.invoke(graph.objects[0]!.id).commit()
  const before = f.runtime.snapshot()
  assert.throws(() => tx.rollback(), /no longer reversible/)
  assert.deepEqual(f.runtime.snapshot(), before)
  const second = f.commit(f.merge(graph, f.graph(2)))
  second.publish()
  assert.throws(() => second.rollback(), /Published/)
  f.runtime.dispose()
})
test('explicit engine rollback preflight rejects reentrant script commits without changing either candidate', () => {
  const f = fixture(),
    before = f.runtime.snapshot()
  let reenter = true
  const tx = f.engine.prepareDraft(draft => {
    draft.enlist({
      apply() {},
      rollback() {},
      preflightRollback() {
        if (reenter) f.engine.prepareAdvance(1).commit()
      },
    })
  }) as Transaction
  tx.commit()
  const committed = f.runtime.snapshot()
  assert.throws(() => tx.preflightRollback(), /while rolling-back/)
  assert.deepEqual(f.runtime.snapshot(), committed)
  reenter = false
  tx.preflightRollback()
  tx.rollback()
  assert.deepEqual(f.runtime.snapshot(), before)
  f.runtime.dispose()
})
test('restoration rejects missing/foreign copied attachments, stale source declarations and inactive Off overrides', () => {
  const f = fixture(),
    graph = f.graph()
  f.commit(graph).publish()
  const saved = f.runtime.snapshot()
  const missing = structuredClone(saved)
  delete missing.engine.attachments['generated-1#9']
  assert.throws(() => f.runtime.prepareRestore(missing, undefined, graph), { code: 'INVALID_SNAPSHOT' })
  const foreign = structuredClone(saved)
  foreign.engine.attachments['unknown-copy#10'] = {
    scriptId: 'arcanum:2816',
    flags: 0,
    counters: [0, 0, 0, 0],
    data: {},
  }
  assert.throws(() => f.runtime.prepareRestore(foreign, undefined, graph), { code: 'OBJECT_NOT_FOUND' })
  // The recovered nil slot10 is now a valid optional physical installation.
  // It must retain its own mutable header rather than become a requirement.
  const installed = structuredClone(saved)
  installed.engine.attachments['generated-1#10'] = {
    scriptId: 'arcanum:2816',
    flags: 31,
    counters: [4, 3, 2, 1],
    data: {},
  }
  const restored = f.runtime.prepareRestore(installed, undefined, graph)
  f.runtime.restore(restored)
  assert.equal(f.engine.binding('generated-1#10')!.flags, 31)
  f.runtime.restore(f.runtime.prepareRestore(saved, undefined, graph))
  assert.equal(f.engine.binding('generated-1#10') === undefined, true)
  const modified = { ...graph, attachments: structuredClone(graph.attachments) }
  modified.attachments[0]!.slots['9']!.flags = 0
  assert.throws(() => f.runtime.prepareGeneratedRegistration(modified), /source changed/)
  const before = fixture().runtime.snapshot()
  before.engine.off['generated-1'] = true
  assert.throws(() => f.runtime.prepareRestore(before, undefined, empty(f)), /unavailable/)
  f.runtime.dispose()
})
test('direct trusted engine registration cannot remove fixed attachments and captures caller metadata', () => {
  const f = fixture(),
    row: AttachmentRow = { id: 'extra#9', binding: { scriptId: 'arcanum:2816', flags: 1, counters: [1, 2, 3, 4] } }
  const tx = f.engine.prepareAttachmentUniverse([row])
  row.binding.counters[0] = 99
  tx.commit()
  assert.equal(f.engine.binding('extra#9')!.counters[0], 1)
  assert.equal(f.engine.binding('fixed-npc#9')!.scriptId, 'owned:fixed')
  const invalid = f.engine.snapshot()
  delete invalid.attachments['fixed-npc#9']
  assert.throws(
    () =>
      f.engine.prepareAttachmentUniverse(
        [{ id: 'extra#9', binding: { scriptId: 'arcanum:2816', flags: 1, counters: [1, 2, 3, 4] } }],
        { restoreSnapshot: invalid },
      ),
    /identities differ/,
  )
  tx.preflightRollback()
  tx.rollback()
  f.runtime.dispose()
})
test('removed copied scripts remain removed when another graph is registered', () => {
  const f = fixture(),
    graph = f.graph()
  f.commit(graph).publish()
  f.engine
    .prepare({ scriptId: 'arcanum:2816', entryLine: 2, attachmentId: 'generated-1#9', attacheeId: 'generated-1' })
    .commit()
  const before = f.engine.binding('generated-1#9')
  assert.equal(before?.scriptId, '')
  f.commit(f.merge(graph, f.graph(2))).publish()
  assert.deepEqual(f.engine.binding('generated-1#9'), before)
  assert.equal(f.runtime.hasDialogHook('generated-1'), false)
  assert.equal(f.runtime.hasDialogHook('generated-2'), true)
  f.runtime.dispose()
})
test('existing heartbeat deadlines and permission state survive births and continue independently', () => {
  const f = fixture(),
    binding = { scriptId: 'owned:fixed', flags: 0, counters: [0, 0, 0, 0] }
  f.runtime.bindings.get(f.fixed.id)!.set(19, binding)
  f.engine.registerAttachment(`${f.fixed.id}#19`, binding)
  ;(Reflect.get(f.runtime, 'enabledHeartbeatScripts') as Set<string>).add(binding.scriptId)
  Reflect.set(f.runtime, 'heartbeats', [{ objectId: f.fixed.id, attachmentId: `${f.fixed.id}#19`, remainingMs: 1000 }])
  Reflect.set(f.runtime, 'aiPermissions', { [f.fixed.id]: { scriptId: binding.scriptId, allowed: false } })
  const before = f.runtime.snapshot()
  f.commit(f.graph()).publish()
  const after = f.runtime.snapshot()
  assert.deepEqual(after.heartbeats, before.heartbeats)
  assert.deepEqual(after.aiPermissions, before.aiPermissions)
  assert.equal(after.rng, before.rng)
  f.runtime.tick(125, f.player)
  assert.equal(f.runtime.snapshot().aiPermissions[f.fixed.id]!.allowed, true)
  assert.equal(f.runtime.snapshot().heartbeats[0]!.remainingMs, 250)
  assert.equal(f.runtime.snapshot().engine.shared.variables['owned:5'], 41)
  f.runtime.dispose()
})
test('candidate resolver null remains authoritative for unrelated private inactive objects', () => {
  const f = fixture(),
    saved = f.runtime.snapshot()
  const getObject = f.engine.host.getObject
  f.engine.host.getObject = id => (id === 'private-old' ? { id, type: 'Gold', prototype: 9076 } : getObject(id))
  saved.engine.scheduled = [
    { id: 'call:1', dueMs: 100, invocation: { scriptId: 'owned:fixed', attacheeId: 'private-old' } },
  ]
  saved.engine.nextCall = 2
  assert.throws(() => f.runtime.prepareRestore(saved, () => null, empty(f)), /unavailable/)
  assert.deepEqual(f.runtime.snapshot().engine.scheduled, [])
  f.runtime.dispose()
})
test('discard after service teardown is harmless and a consumed preparation cannot later apply', () => {
  const f = fixture(),
    graph = f.graph(),
    tx = f.runtime.prepareGeneratedRegistration(graph)
  f.runtime.dispose()
  tx.discard()
  tx.discard()
  assert.throws(() => tx.apply(), /already used/)
  assert.throws(() => f.runtime.prepareGeneratedRegistration(graph), /disposed/)
})
test('restore rollback rejects a newer Off property before restoring engine or object metadata', () => {
  const source = fixture(),
    graph = source.graph()
  source.commit(graph).publish()
  source.invoke('generated-1').commit()
  const f = fixture(),
    fresh = f.graph(),
    prepared = f.runtime.prepareRestore(source.runtime.snapshot(), undefined, fresh)
  f.manager.entities = fresh.entityRegistry
  f.runtime.restore(prepared)
  fresh.objects[0]!.scriptOff = false
  const before = f.runtime.snapshot()
  assert.throws(() => f.runtime.rollbackRestore(prepared), /superseded/)
  assert.deepEqual(f.runtime.snapshot(), before)
  assert.equal(fresh.objects[0]!.scriptOff, false)
  assert.equal(f.runtime.hasDialogHook('generated-1'), true)
  source.runtime.dispose()
  f.runtime.dispose()
})
test('real ECS allocation publication observes all copied script objects and rollback releases reservations', async () => {
  const documents = new Map<string, Record<string, unknown>>()
  const rawActor = (type: 'Pc' | 'Npc', prototype: number) => ({
    Base: { type, prototype, location: [12, 18], offset: [0, 0], flags: [] },
    Critter: { inventory: [], inventoryIndex: 0 },
    [type]: { flags: [] },
  })
  const raws = [
    rawActor('Npc', 100),
    ...generatedItemTypes.map((type, slot) => ({
      Base: { type, prototype: slot + 101, location: [12, 18], offset: [0, 0], flags: ['Inventory'] },
      Item: { parent: 'generated-1', invLocation: slot },
      [type]: {},
    })),
  ]
  documents.set('1', rawActor('Pc', 1))
  documents.set('17139', rawActor('Npc', 17139))
  raws.forEach(raw => documents.set(String(raw.Base.prototype), raw))
  const manager = new api.Manager({
    options: { headless: true },
    events: new EventEmitter(),
    assetLoader: {
      async loadJsonFile(key: string) {
        return structuredClone(documents.get(key))
      },
    },
  } as unknown as ConstructorParameters<typeof api.Manager>[0])
  for (const key of documents.keys()) await manager.loadPrototype(key, key)
  const map = { id: 'Owned', entityManager: manager } as unknown as AuthorityMap
  const player = (await manager.newEntity('0', { Base: { prototype: 1 } })) as unknown as AuthorityEntity
  const fixed = (await manager.newEntity('fixed-npc', { Base: { prototype: 17139 } })) as unknown as AuthorityEntity
  for (const actor of [player, fixed]) {
    actor.sourcePath = actor.id
    actor.map = map
  }
  const f = fixture({ manager: manager as unknown as ScriptWorld['manager'], map, player, fixed }),
    graph = f.graph()
  const allocations = raws.map((raw, index) => manager.stageEntity(graph.objects[index]!.id, raw))
  for (const allocation of allocations) {
    allocation.entity.sourcePath = allocation.entity.id
    allocation.entity.map = f.map as unknown as typeof allocation.entity.map
  }
  const ecs = manager.prepareStagedEntities(allocations),
    value: Universe = {
      ...graph,
      objects: allocations.map(row => row.entity as unknown as AuthorityEntity),
      entityRegistry: ecs.entityRegistry as unknown as Map<string, AuthorityEntity>,
    }
  const script = f.runtime.prepareGeneratedRegistration(value),
    events: string[] = []
  manager.messenger.listenTo(api.Manager.ENTITY_CREATED, (entity: unknown) => {
    events.push((entity as { id: string }).id)
    assert.equal(f.runtime.hasDialogHook('generated-1'), true)
    for (const object of value.objects) assert.equal(f.engine.host.getObject(object.id)?.id, object.id)
  })
  ecs.apply()
  script.apply()
  script.publish()
  ecs.publish()
  assert.equal(events.length, 8)
  const next = f.graph(2),
    nextRaws = raws.map((raw, index) => ({
      ...raw,
      ...(index ? { Item: { parent: next.objects[0]!.id, invLocation: index - 1 } } : {}),
    }))
  const pending = nextRaws.map((raw, index) => manager.stageEntity(next.objects[index]!.id, raw))
  for (const allocation of pending) {
    allocation.entity.sourcePath = allocation.entity.id
    allocation.entity.map = f.map as unknown as typeof allocation.entity.map
  }
  const nextEcs = manager.prepareStagedEntities(pending),
    nextValue = {
      objects: [...value.objects, ...pending.map(row => row.entity as unknown as AuthorityEntity)],
      attachments: [...value.attachments, ...next.attachments],
      entityRegistry: nextEcs.entityRegistry as unknown as Map<string, AuthorityEntity>,
    }
  const nextScript = f.runtime.prepareGeneratedRegistration(nextValue),
    oldRegistry = manager.entities
  nextEcs.apply()
  nextScript.apply()
  nextScript.preflightRollback()
  nextScript.rollback()
  nextEcs.rollback()
  for (const allocation of pending) allocation.dispose()
  assert.equal(manager.entities, oldRegistry)
  assert.equal(f.runtime.hasDialogHook('generated-2'), false)
  assert.equal(events.length, 8)
  f.runtime.dispose()
})
