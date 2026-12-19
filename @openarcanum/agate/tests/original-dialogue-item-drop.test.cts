// SPDX-License-Identifier: GPL-3.0-or-later
// Owned scalar orchestration fixtures only. Actual ScriptEngine transactions
// exercise poisoning/reentrancy; no retail source or runtime drop admission.
import type * as Drop from '../src/server/trade/OriginalDialogueItemDrop'
import type * as GroundOrder from '../src/server/authority/OriginalGroundObjectOrder'
import type { OriginalDialogueItemLocation } from '../src/server/trade/OriginalDialogueItemTransfer'
import type { ScriptTransactionDraft, ServerScriptDefinition } from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: typeof Drop &
    typeof GroundOrder &
    Pick<typeof import('../dist-types/shared/scripting/ScriptApi'), 'defineScript' | 'flow'>,
  Engine: typeof import('../dist-types/shared/scripting/ScriptEngine').default
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const built = await build({
    stdin: {
      contents:
        "export * from './server/trade/OriginalDialogueItemDrop';export * from './server/authority/OriginalGroundObjectOrder';export {defineScript,flow} from './shared/scripting/ScriptApi';export {default as Engine} from './shared/scripting/ScriptEngine';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-dialogue-item-drop.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
  Engine = compiled.exports.Engine
})
type Host = Drop.OriginalDialogueItemDropHost
interface State {
  flags: number
  containers: string[]
  groundIds: string[]
  basics: Record<string, number>
  slots: Record<string, number>
  creation: { result: number; id: string | null }
  parents: Record<string, string | null>
  creates: number
  transfers: number
  inserts: number
  grounded: number
  scheduled: number
  deferred: number
}
interface Settings {
  onCreate?: (state: State) => void
  onTransfer?: (state: State, id: string, recipient: string) => void
  onInsert?: (state: State, id: string, recipient: string) => void
}
const target = (): OriginalDialogueItemLocation => [80, 81]
function initial(): State {
  return {
    flags: 0,
    containers: [],
    groundIds: [],
    basics: { pile: 3023, full: 3023, unrelated: 3043 },
    slots: { 'incoming:pile': 5, 'incoming:full': -1, 'incoming:new-pile': 8, 'inner:pile': 12 },
    creation: { result: 1, id: 'new-pile' },
    parents: { incoming: null, inner: null, old1: null, old2: null },
    creates: 0,
    transfers: 0,
    inserts: 0,
    grounded: 0,
    scheduled: 0,
    deferred: 0,
  }
}
function model(
  state: State = initial(),
  settings: Settings = {},
  calls: string[] = [],
  guard: Host['guard'] = action => action(),
) {
  const host: Host = {
    guard,
    executionFlags() {
      calls.push(`flags:${state.flags}`)
      return state.flags
    },
    defer(request) {
      assert.deepEqual(Object.keys(request).sort(), ['itemId', 'location', 'operation'])
      assert.equal(request.operation, 0x1b)
      assert.equal(Object.isFrozen(request), true)
      assert.equal(Object.isFrozen(request.location), true)
      calls.push(`defer:${request.itemId}:${request.operation}:${request.location.join(',')}`)
      state.deferred++
    },
    queryContainers(location, filter) {
      assert.equal(filter, 4)
      assert.deepEqual(location, [80, 81])
      calls.push(`containers:${filter}`)
      return state.containers
    },
    basicPrototype(id) {
      calls.push(`basic:${id}`)
      return state.basics[id]!
    },
    freeSlot(itemId, containerId) {
      calls.push(`slot:${itemId}:${containerId}`)
      return state.slots[`${itemId}:${containerId}`] ?? -1
    },
    directInsert(id, recipient, slot) {
      calls.push(`insert:${id}:${recipient}:${slot}`)
      state.inserts++
      state.parents[id] = recipient
      settings.onInsert?.(state, id, recipient)
    },
    groundItems(location, filter) {
      assert.equal(filter, 0x7fe0)
      assert.deepEqual(location, [80, 81])
      calls.push(`items:${filter}`)
      return state.groundIds
    },
    create(basic, location) {
      assert.equal(basic, 3023)
      assert.deepEqual(location, [80, 81])
      calls.push(`create:${basic}`)
      state.creates++
      settings.onCreate?.(state)
      return { ...state.creation }
    },
    transfer(id, recipient) {
      calls.push(`transfer:${id}:${recipient}`)
      state.transfers++
      if (settings.onTransfer) settings.onTransfer(state, id, recipient)
      else state.parents[id] = recipient
    },
    ground(id, location) {
      calls.push(`ground:${id}:${location.join(',')}`)
      state.grounded++
      state.parents[id] = null
    },
    scheduleDecay(id, delay) {
      assert.equal(delay, 172800000)
      calls.push(`schedule:${id}:${delay}`)
      state.scheduled++
    },
  }
  return { host, state, settings, calls }
}
function realFixture(configure?: (state: State) => void) {
  let live = initial()
  configure?.(live)
  const calls: string[] = [],
    messages: string[] = [],
    publications: string[] = []
  const controls = {
    allowTransfer: true,
    onTransfer: undefined as undefined | ((state: State, id: string) => void),
    onInsert: undefined as undefined | ((state: State, id: string, host: Host) => void),
  }
  let active: { state: State; host: Host } | undefined
  const objects = new Map(
    ['incoming', 'inner', 'old1', 'old2', 'pile', 'full', 'unrelated', 'new-pile'].map(id => [
      id,
      Object.freeze({ id, type: ['pile', 'full', 'unrelated', 'new-pile'].includes(id) ? 'Container' : 'Generic' }),
    ]),
  )
  const definition: ServerScriptDefinition = api.defineScript({
    id: 'drop:owned',
    name: 'Owned drop hooks',
    realm: 'server',
    entryPoints: {
      0(ctx) {
        ctx.shared.variable(0).value = ctx.game.random(1, 100)
        ctx.ui.message('earlier drop effect')
      },
      4(ctx) {
        calls.push(`hook4:${ctx.attachee!.id}`)
        assert.ok(ctx.extra === null, 'Get4 EXTRA is nil')
        ctx.shared.variable(1).value++
        controls.onTransfer?.(active!.state, ctx.attachee!.id)
        return controls.allowTransfer ? api.flow.runDefault() : api.flow.skipDefault()
      },
      32(ctx) {
        calls.push(`hook32:${ctx.extra!.id}`)
        ctx.shared.variable(1).value++
        controls.onTransfer?.(active!.state, ctx.extra!.id)
        return controls.allowTransfer ? api.flow.runDefault() : api.flow.skipDefault()
      },
      21(ctx) {
        calls.push(`hook21:${ctx.attachee!.id}`)
        assert.ok(ctx.extra === null, 'Insert21 EXTRA is nil')
        controls.onInsert?.(active!.state, ctx.attachee!.id, active!.host)
        return api.flow.skipDefault()
      },
    },
  })
  const engine = new Engine({
    seed: 123,
    randomProfile: 'original-lcg15-v1',
    host: {
      getObject: id => objects.get(id) ?? null,
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      emitPresentation: value => {
        assert.ok(value.type === 'message')
        messages.push(value.text)
      },
    },
    resolver: { contentIdentity: 'owned-dlg-drop', resolve: id => (id === definition.id ? definition : undefined) },
  })
  function prepare(action: (host: Host, draft: ScriptTransactionDraft, state: State) => void, lateFault = false) {
    return engine.prepareDraft(draft => {
      const previous = live,
        candidate = structuredClone(live)
      let applied = false
      draft.enlist({
        apply() {
          assert.ok(live === previous, 'owned drop baseline remains current')
          live = candidate
          applied = true
        },
        preflightRollback() {
          if (applied) assert.ok(live === candidate, 'owned drop state remains current')
        },
        rollback() {
          if (applied) {
            live = previous
            applied = false
          }
        },
        publish() {
          publications.push('drop-state')
        },
      })
      const settings: Settings = {
        onTransfer(state, id, recipient) {
          const source = state.parents[id] ?? null
          const allowed = draft.invoke(
            source === null
              ? {
                  scriptId: definition.id,
                  entryLine: 4,
                  attachmentPoint: 4,
                  attacheeId: id,
                  triggererId: recipient,
                  extraId: null,
                }
              : {
                  scriptId: definition.id,
                  entryLine: 32,
                  attachmentPoint: 32,
                  attacheeId: recipient,
                  triggererId: source,
                  extraId: id,
                },
          )
          if (allowed) state.parents[id] = recipient
        },
        onInsert(state, id, recipient) {
          draft.invoke({
            scriptId: definition.id,
            entryLine: 21,
            attachmentPoint: 21,
            attacheeId: id,
            triggererId: recipient,
            extraId: null,
          })
        },
      }
      const f = model(candidate, settings, calls, draft.guard.bind(draft))
      active = { state: candidate, host: f.host }
      try {
        draft.invoke({ scriptId: definition.id, entryLine: 0 })
        action(f.host, draft, candidate)
        if (lateFault)
          draft.enlist({
            apply() {
              throw Error('owned late drop failure')
            },
            rollback() {},
          })
      } finally {
        active = undefined
      }
    })
  }
  return { engine, prepare, controls, calls, messages, publications, live: () => live }
}

test('initial execution mask0x1&&!0x2 defers exactly0x1b without queries, placement or scheduling', () => {
  for (const flags of [1, 5, 0x80000001, -2147483647]) {
    const f = model()
    f.state.flags = flags
    api.dropOriginalDialogueItem(f.host, 'incoming', target())
    assert.deepEqual(f.calls, [`flags:${flags}`, 'defer:incoming:27:80,81'])
    assert.equal(f.state.deferred, 1)
    assert.equal(f.state.grounded, 0)
    assert.equal(f.state.scheduled, 0)
  }
  for (const flags of [0, 2, 3, 0x80000003, -2147483645]) {
    const f = model()
    f.state.flags = flags
    api.dropOriginalDialogueItem(f.host, 'incoming', target())
    assert.deepEqual(f.calls, [
      `flags:${flags}`,
      'containers:4',
      'items:32736',
      'ground:incoming:80,81',
      'schedule:incoming:172800000',
    ])
  }
})

test('existing containers retain native order, compare basic3023, skip only -1 and directly insert the first accepted pile', () => {
  const f = model()
  f.state.containers = ['unrelated', 'full', 'pile']
  f.state.slots['incoming:pile'] = -2
  api.dropOriginalDialogueItem(f.host, 'incoming', target())
  assert.deepEqual(f.calls, [
    'flags:0',
    'containers:4',
    'basic:unrelated',
    'basic:full',
    'slot:incoming:full',
    'basic:pile',
    'slot:incoming:pile',
    'insert:incoming:pile:-2',
    'schedule:incoming:172800000',
  ])
  assert.equal(f.state.creates, 0)
  assert.equal(f.state.transfers, 0)
  assert.equal(f.state.parents.incoming, 'pile')
})

test('drop selects its pile after full-type native insertion, including intervening Wall and Portal nodes', () => {
  const row = (
    id: string,
    type: number,
    offsetY: number,
    currentArtId: number | null = null,
  ): GroundOrder.OriginalGroundOrderObject => ({ id, type, baseFlags: 0, screenOffset: [0, offsetY], currentArtId })
  const bucket = api.orderOriginalGroundObjects([
    row('portal', 1, 0, 0x30000800),
    row('pile-a', 2, 10),
    row('wall', 0, 0, 0x10002800),
    row('pile-b', 2, 15),
  ])
  assert.deepEqual(
    bucket.map(object => object.id),
    ['pile-b', 'wall', 'portal', 'pile-a'],
  )
  const f = model()
  f.state.basics['pile-a'] = 3023
  f.state.basics['pile-b'] = 3023
  f.state.slots['incoming:pile-a'] = 2
  f.state.slots['incoming:pile-b'] = 1
  f.host.queryContainers = (_location, filter) => {
    f.calls.push(`containers:${filter}`)
    return api.queryOriginalLoadedGroundObjects(bucket, filter, 3)
  }
  api.dropOriginalDialogueItem(f.host, 'incoming', target())
  assert.equal(f.state.parents.incoming, 'pile-b')
  assert.deepEqual(f.calls, [
    'flags:0',
    'containers:4',
    'basic:pile-b',
    'slot:incoming:pile-b',
    'insert:incoming:pile-b:1',
    'schedule:incoming:172800000',
  ])
})

test('native item query snapshot survives collection hooks unlinking later members and inserting new objects', () => {
  const row = (id: string, type: number, baseFlags = 0): GroundOrder.OriginalGroundOrderObject => ({
    id,
    type,
    baseFlags,
    screenOffset: [0, 0],
    currentArtId: null,
  })
  let bucket = api.orderOriginalGroundObjects([row('old2', 14), row('old1', 12), row('excluded', 14, 2)])
  const f = model(initial(), {
    onTransfer(state, id, recipient) {
      state.parents[id] = recipient
      if (id === 'old2')
        bucket = api.insertOriginalGroundObject(
          bucket.filter(object => object.id !== 'old1'),
          row('late', 14),
        )
    },
  })
  f.host.queryContainers = (_location, filter) => {
    f.calls.push(`containers:${filter}`)
    return api.queryOriginalLoadedGroundObjects(bucket, filter, 3)
  }
  f.host.groundItems = (_location, filter) => {
    f.calls.push(`items:${filter}`)
    const snapshot = api.queryOriginalLoadedGroundObjects(bucket, filter, 3)
    assert.equal(Object.isFrozen(snapshot), true)
    return snapshot
  }
  api.dropOriginalDialogueItem(f.host, 'incoming', target())
  assert.deepEqual(f.calls, [
    'flags:0',
    'containers:4',
    'items:32736',
    'create:3023',
    'transfer:old2:new-pile',
    'transfer:old1:new-pile',
    'slot:incoming:new-pile',
    'insert:incoming:new-pile:8',
    'schedule:incoming:172800000',
  ])
  assert.equal(f.state.parents.old1, 'new-pile')
  assert.equal(f.state.transfers, 2)
})

test('an empty materialized item list never creates a pile, even when an existing pile is full', () => {
  const f = model()
  f.state.containers = ['full']
  api.dropOriginalDialogueItem(f.host, 'incoming', target())
  assert.deepEqual(f.calls, [
    'flags:0',
    'containers:4',
    'basic:full',
    'slot:incoming:full',
    'items:32736',
    'ground:incoming:80,81',
    'schedule:incoming:172800000',
  ])
  assert.equal(f.state.creates, 0)
})

test('creation is lazy and normal transfers visit every materialized ground node despite veto or source-list mutation', () => {
  const f = model(initial(), {
    onTransfer(state, id) {
      state.groundIds.length = 0
      state.parents[id] = 'veto-owner'
    },
  })
  f.state.groundIds = ['old2', 'old1']
  api.dropOriginalDialogueItem(f.host, 'incoming', target())
  assert.deepEqual(f.calls, [
    'flags:0',
    'containers:4',
    'items:32736',
    'create:3023',
    'transfer:old2:new-pile',
    'transfer:old1:new-pile',
    'slot:incoming:new-pile',
    'insert:incoming:new-pile:8',
    'schedule:incoming:172800000',
  ])
  assert.equal(f.state.creates, 1)
  assert.equal(f.state.transfers, 2)
  assert.equal(f.state.parents.old1, 'veto-owner')
})

test('nonzero signed creation codes are successful; the incoming id is not removed from the native item list', () => {
  for (const result of [-2147483648, -1, 1, 2147483647]) {
    const f = model()
    f.state.creation.result = result
    f.state.groundIds = ['incoming']
    api.dropOriginalDialogueItem(f.host, 'incoming', target())
    assert.deepEqual(f.calls, [
      'flags:0',
      'containers:4',
      'items:32736',
      'create:3023',
      'transfer:incoming:new-pile',
      'slot:incoming:new-pile',
      'insert:incoming:new-pile:8',
      'schedule:incoming:172800000',
    ])
  }
})

test('incoming no-room after collection retains the created pile and prior transfers, then grounds and schedules', () => {
  const f = model()
  f.state.groundIds = ['old1']
  f.state.slots['incoming:new-pile'] = -1
  api.dropOriginalDialogueItem(f.host, 'incoming', target())
  assert.deepEqual(f.calls, [
    'flags:0',
    'containers:4',
    'items:32736',
    'create:3023',
    'transfer:old1:new-pile',
    'slot:incoming:new-pile',
    'ground:incoming:80,81',
    'schedule:incoming:172800000',
  ])
  assert.equal(f.state.parents.old1, 'new-pile')
  assert.equal(f.state.creates, 1)
  assert.equal(f.state.parents.incoming, null)
})

test('creation failure rereads execution flags, stops collection and preserves native result/out-handle distinctions', () => {
  for (const flags of [0, 1, 2, 3])
    for (const out of [null, 'new-pile'])
      for (const slot of [-1, 8]) {
        const f = model(initial(), {
          onCreate(state) {
            state.flags = flags
          },
        })
        f.state.groundIds = ['old1', 'old2']
        f.state.creation = { result: 0, id: out }
        f.state.slots['incoming:new-pile'] = slot
        api.dropOriginalDialogueItem(f.host, 'incoming', target())
        const accepted = out !== null && slot !== -1,
          deferredFailure = (flags & 1) !== 0 && (flags & 2) === 0
        assert.deepEqual(f.calls, [
          'flags:0',
          'containers:4',
          'items:32736',
          'create:3023',
          `flags:${flags}`,
          ...(out === null ? [] : ['slot:incoming:new-pile']),
          ...(accepted ? ['insert:incoming:new-pile:8'] : []),
          ...(!accepted && !deferredFailure ? ['ground:incoming:80,81'] : []),
          'schedule:incoming:172800000',
        ])
        assert.equal(f.state.transfers, 0)
        assert.equal(f.state.creates, 1)
      }
})

test('direct insertion hooks can move the incoming object; there is no extra parent check or ordinary-transfer permission', () => {
  const f = model(initial(), {
    onInsert(state, id) {
      state.parents[id] = 'hook-other-owner'
    },
  })
  f.state.containers = ['pile']
  api.dropOriginalDialogueItem(f.host, 'incoming', target())
  assert.equal(f.state.parents.incoming, 'hook-other-owner')
  assert.equal(f.state.grounded, 0)
  assert.equal(f.state.transfers, 0)
  assert.deepEqual(f.calls, [
    'flags:0',
    'containers:4',
    'basic:pile',
    'slot:incoming:pile',
    'insert:incoming:pile:5',
    'schedule:incoming:172800000',
  ])
})

test('container identities and input LOCATION are copied before callbacks mutate the supplied arrays', () => {
  const f = model(),
    source = [80, 81] as [number, number],
    basic = f.host.basicPrototype
  f.state.containers = ['full', 'pile']
  f.host.basicPrototype = id => {
    f.state.containers.length = 0
    source[0] = 99
    return basic(id)
  }
  api.dropOriginalDialogueItem(f.host, 'incoming', source)
  assert.deepEqual(f.calls, [
    'flags:0',
    'containers:4',
    'basic:full',
    'slot:incoming:full',
    'basic:pile',
    'slot:incoming:pile',
    'insert:incoming:pile:5',
    'schedule:incoming:172800000',
  ])
})

test('real script hook reentrancy shares the same draft and completes nested decay before outer decay', () => {
  const f = realFixture(state => {
    state.containers = ['pile']
  })
  f.controls.onInsert = (_state, id, host) => {
    if (id === 'incoming') api.dropOriginalDialogueItem(host, 'inner', target())
  }
  const previous = f.live(),
    snapshot = JSON.stringify(f.engine.snapshot())
  const tx = f.prepare(host => {
    api.dropOriginalDialogueItem(host, 'incoming', target())
  })
  assert.deepEqual(f.calls, [
    'flags:0',
    'containers:4',
    'basic:pile',
    'slot:incoming:pile',
    'insert:incoming:pile:5',
    'hook21:incoming',
    'flags:0',
    'containers:4',
    'basic:pile',
    'slot:inner:pile',
    'insert:inner:pile:12',
    'hook21:inner',
    'schedule:inner:172800000',
    'schedule:incoming:172800000',
  ])
  assert.ok(f.live() === previous, 'nested drop leaves live state unchanged during preparation')
  tx.commit()
  assert.equal(f.live().parents.incoming, 'pile')
  assert.equal(f.live().parents.inner, 'pile')
  assert.equal(f.live().scheduled, 2)
  assert.deepEqual(f.messages, [])
  tx.rollback()
  assert.ok(f.live() === previous, 'nested drop rollback restores exact baseline')
  assert.equal(JSON.stringify(f.engine.snapshot()), snapshot)
})

test('actual normal-transfer veto still collects later nodes and commits its permitted script effects', () => {
  const f = realFixture(state => {
    state.groundIds = ['old2', 'old1']
  })
  f.controls.allowTransfer = false
  f.controls.onTransfer = (state, id) => {
    state.parents[id] = 'hook-owner'
    state.groundIds.length = 0
  }
  const tx = f.prepare(host => {
    api.dropOriginalDialogueItem(host, 'incoming', target())
  })
  assert.deepEqual(f.calls, [
    'flags:0',
    'containers:4',
    'items:32736',
    'create:3023',
    'transfer:old2:new-pile',
    'hook4:old2',
    'transfer:old1:new-pile',
    'hook4:old1',
    'slot:incoming:new-pile',
    'insert:incoming:new-pile:8',
    'hook21:incoming',
    'schedule:incoming:172800000',
  ])
  tx.commit()
  assert.equal(f.live().parents.old1, 'hook-owner')
  assert.equal(f.engine.snapshot().shared.variables['drop:1'], 2)
  tx.rollback()
  assert.equal(f.live().parents.old1, null)
})

test('late failure rolls back pile creation, prior collection, insertion and original RNG before publication', () => {
  const f = realFixture(state => {
      state.groundIds = ['old1']
    }),
    previous = f.live(),
    snapshot = JSON.stringify(f.engine.snapshot())
  const tx = f.prepare(host => {
    api.dropOriginalDialogueItem(host, 'incoming', target())
  }, true)
  assert.throws(() => tx.commit(), /owned late drop failure/)
  assert.ok(f.live() === previous, 'late failure restores exact baseline')
  assert.equal(JSON.stringify(f.engine.snapshot()), snapshot)
  assert.deepEqual(f.messages, [])
  assert.deepEqual(f.publications, [])
})

test('all reached asynchronous capabilities poison the actual draft even when the caller catches the fault', async () => {
  const cases: { field: keyof Host; setup?: (state: State) => void; value: unknown }[] = [
    { field: 'executionFlags', value: 0 },
    { field: 'queryContainers', value: [] },
    {
      field: 'basicPrototype',
      setup: state => {
        state.containers = ['pile']
      },
      value: 3023,
    },
    {
      field: 'freeSlot',
      setup: state => {
        state.containers = ['pile']
      },
      value: 5,
    },
    { field: 'groundItems', value: [] },
    {
      field: 'create',
      setup: state => {
        state.groundIds = ['old1']
      },
      value: { result: 1, id: 'new-pile' },
    },
    {
      field: 'defer',
      setup: state => {
        state.flags = 1
      },
      value: undefined,
    },
    {
      field: 'transfer',
      setup: state => {
        state.groundIds = ['old1']
      },
      value: undefined,
    },
    {
      field: 'directInsert',
      setup: state => {
        state.containers = ['pile']
      },
      value: undefined,
    },
    { field: 'ground', value: undefined },
    { field: 'scheduleDecay', value: undefined },
  ]
  for (const row of cases) {
    const f = realFixture(row.setup),
      previous = f.live(),
      snapshot = JSON.stringify(f.engine.snapshot())
    assert.throws(
      () =>
        f.prepare(host => {
          Reflect.set(host, row.field, () =>
            row.field === 'transfer'
              ? Promise.reject(new Error('owned invalid asynchronous transfer'))
              : Promise.resolve(row.value),
          )
          try {
            api.dropOriginalDialogueItem(host, 'incoming', target())
          } catch {
            /* Guard remains poisoned. */
          }
        }),
      /synchronous/,
      `async ${row.field}`,
    )
    assert.ok(f.live() === previous, `async ${row.field} retains exact state`)
    assert.equal(JSON.stringify(f.engine.snapshot()), snapshot)
    assert.deepEqual(f.messages, [])
    assert.deepEqual(f.publications, [])
  }
  await new Promise<void>(resolve => setImmediate(resolve))
})

test('nonvoid and ScriptFlow mutation results cannot be mistaken for native veto/continuation decisions', () => {
  for (const field of ['defer', 'transfer', 'directInsert', 'ground', 'scheduleDecay'] as const)
    for (const result of [false, { kind: 'next' }]) {
      const f = realFixture(state => {
          if (field === 'defer') state.flags = 1
          if (field === 'transfer') state.groundIds = ['old1']
          if (field === 'directInsert') state.containers = ['pile']
        }),
        previous = f.live(),
        snapshot = JSON.stringify(f.engine.snapshot())
      assert.throws(
        () =>
          f.prepare(host => {
            const original = host[field] as (...args: unknown[]) => void
            Reflect.set(host, field, (...args: unknown[]) => {
              original.apply(host, args)
              return result
            })
            try {
              api.dropOriginalDialogueItem(host, 'incoming', target())
            } catch {
              /* Keep first fault. */
            }
          }),
        /without a result/,
      )
      assert.ok(f.live() === previous, `nonvoid ${field} retains exact state`)
      assert.equal(JSON.stringify(f.engine.snapshot()), snapshot)
      assert.deepEqual(f.messages, [])
      assert.deepEqual(f.publications, [])
    }
})

test('creation result/out-handle data guards reject nil success, invalid status and accessors without calling them', () => {
  let getters = 0
  const accessor = { id: 'new-pile' }
  Object.defineProperty(accessor, 'result', {
    get() {
      getters++
      return 1
    },
  })
  for (const value of [
    { result: 1, id: null },
    { result: 0.5, id: null },
    { result: 0, id: undefined },
    { result: 1, id: '' },
    accessor,
  ]) {
    const f = realFixture(state => {
        state.groundIds = ['old1']
      }),
      previous = f.live(),
      snapshot = JSON.stringify(f.engine.snapshot())
    assert.throws(
      () =>
        f.prepare(host => {
          Reflect.set(host, 'create', () => value)
          try {
            api.dropOriginalDialogueItem(host, 'incoming', target())
          } catch {
            /* Remain poisoned. */
          }
        }),
      /Original dialogue item drop/,
    )
    assert.ok(f.live() === previous, 'malformed creation retains exact state')
    assert.equal(JSON.stringify(f.engine.snapshot()), snapshot)
  }
  assert.equal(getters, 0)
})

test('list bounds/accessors/sparse/duplicate/extra fields reject before callbacks and never enumerate oversized arrays', () => {
  let getters = 0,
    enumerations = 0
  const accessor = ['full', 'pile']
  Object.defineProperty(accessor, '0', {
    get() {
      getters++
      accessor.length = 0
      return 'full'
    },
  })
  const oversized = new Proxy(new Array(4097), {
    ownKeys(value) {
      enumerations++
      return Reflect.ownKeys(value)
    },
  })
  const extra = ['pile']
  Reflect.set(extra, 'unused', true)
  for (const value of [accessor, new Array(1), ['pile', 'pile'], extra, oversized]) {
    const f = model()
    f.state.containers = value
    assert.throws(() => api.dropOriginalDialogueItem(f.host, 'incoming', target()), /object list/)
    assert.deepEqual(f.calls, ['flags:0', 'containers:4'])
  }
  assert.equal(getters, 0)
  assert.equal(enumerations, 0)
})

test('invalid identities, flags, basic prototypes, free slots and LOCATION values are explicitly unsupported', () => {
  for (const itemId of ['', 'x\u0000y', 'x'.repeat(2049)]) {
    const f = model()
    assert.throws(() => api.dropOriginalDialogueItem(f.host, itemId, target()), /identity/)
    assert.deepEqual(f.calls, [])
  }
  let getters = 0
  const accessor = [80, 81]
  Object.defineProperty(accessor, '0', {
    get() {
      getters++
      return 80
    },
  })
  for (const value of [accessor, [80], [80, 81, 82], [-1, 81], [80, 0x100000000], [0.5, 81]]) {
    const f = model()
    assert.throws(
      () => api.dropOriginalDialogueItem(f.host, 'incoming', value as unknown as OriginalDialogueItemLocation),
      /LOCATION/,
    )
    assert.deepEqual(f.calls, [])
  }
  assert.equal(getters, 0)
  for (const [field, value] of [
    ['executionFlags', 0x100000000],
    ['basicPrototype', NaN],
    ['freeSlot', 0x80000000],
  ] as const) {
    const f = realFixture(state => {
        state.containers = ['pile']
      }),
      previous = f.live()
    assert.throws(
      () =>
        f.prepare(host => {
          Reflect.set(host, field, () => value)
          try {
            api.dropOriginalDialogueItem(host, 'incoming', target())
          } catch {
            /* Fault is retained. */
          }
        }),
      /Original dialogue item drop/,
    )
    assert.ok(f.live() === previous, `invalid ${field} retains baseline`)
  }
})

test('a thrown required native leaf poisons prior work; retained callbacks cannot run after the draft closes', () => {
  const f = realFixture(),
    previous = f.live(),
    snapshot = JSON.stringify(f.engine.snapshot())
  assert.throws(
    () =>
      f.prepare(host => {
        host.ground = () => {
          throw Error('owned native ground capability unavailable')
        }
        try {
          api.dropOriginalDialogueItem(host, 'incoming', target())
        } catch {
          /* Not an invented successful drop. */
        }
      }),
    /native ground capability unavailable/,
  )
  assert.ok(f.live() === previous, 'failed native leaf retains exact baseline')
  assert.equal(JSON.stringify(f.engine.snapshot()), snapshot)
  let retained: Host | undefined
  const tx = f.prepare(host => {
      retained = host
    }),
    count = f.calls.length
  assert.throws(() => api.dropOriginalDialogueItem(retained!, 'incoming', target()), /no longer active/)
  assert.equal(f.calls.length, count)
  tx.rollback()
})
