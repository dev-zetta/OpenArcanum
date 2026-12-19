// SPDX-License-Identifier: GPL-3.0-or-later
// Owned scalar models and actual ScriptEngine participants test orchestration.
// They do not attest retail allocations, an ECS world, or a runtime drop/junk
// pile implementation. Complete native drop is a required delegated capability.
import type * as Transfer from '../src/server/trade/OriginalDialogueItemTransfer'
import type { ScriptTransactionDraft, ServerScriptDefinition } from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: typeof Transfer & Pick<typeof import('../dist-types/shared/scripting/ScriptApi'), 'defineScript' | 'flow'>,
  Engine: typeof import('../dist-types/shared/scripting/ScriptEngine').default
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const built = await build({
    stdin: {
      contents:
        "export * from './server/trade/OriginalDialogueItemTransfer'; export {defineScript,flow} from './shared/scripting/ScriptApi'; export {default as Engine} from './shared/scripting/ScriptEngine';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-dialogue-item-transfer.ts',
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
type Host = Transfer.OriginalDialogueItemTransferHost
type Request = Transfer.OriginalDialogueItemRequest
interface Item {
  name: number
  parent: string | null
  inventory: boolean
  destroyed: boolean
}
interface State {
  inventories: Record<string, string[]>
  items: Record<string, Item>
  direct: string[]
  npcType: number
  leader: string | null
  substitute: string | null
  distance: number
  pcLeader: string | null
  poses: Record<string, [number, number]>
  ordinaryEffects: number
  destroyEffects: number
  dropped: number
}
interface Settings {
  transfer?: (state: State, itemId: string, destinationId: string) => void
  destroy?: (state: State, itemId: string) => void
  remove?: (state: State, itemId: string, holderId: string | null) => void
  drop?: (state: State, itemId: string, location: Transfer.OriginalDialogueItemLocation) => void
}
const request = (nameId = -4400): Request => ({ pcId: 'pc', npcId: 'npc', nameId })
function initial(owner = 'npc'): State {
  return {
    inventories: {
      pc: [],
      npc: [],
      'follower:a': [],
      'follower:b': [],
      grandchild: [],
      stock: [],
      other: [],
      [owner]: ['parcel'],
    },
    items: {
      parcel: { name: 4400, parent: owner, inventory: true, destroyed: false },
      duplicate: { name: 4400, parent: null, inventory: false, destroyed: false },
    },
    direct: ['follower:b', 'follower:a'],
    npcType: 16,
    leader: null,
    substitute: 'stock',
    distance: 20,
    pcLeader: null,
    poses: { pc: [10, 11], npc: [12, 13] },
    ordinaryEffects: 0,
    destroyEffects: 0,
    dropped: 0,
  }
}
function detach(state: State, itemId: string): void {
  for (const owner of Object.keys(state.inventories))
    state.inventories[owner] = state.inventories[owner]!.filter(id => id !== itemId)
  state.items[itemId]!.parent = null
  state.items[itemId]!.inventory = false
}
function move(state: State, itemId: string, destinationId: string): void {
  detach(state, itemId)
  ;(state.inventories[destinationId] ??= []).push(itemId)
  state.items[itemId]!.parent = destinationId
  state.items[itemId]!.inventory = true
}
function model(
  state: State = initial(),
  settings: Settings = {},
  calls: string[] = [],
  guard: Host['guard'] = action => action(),
) {
  const host: Host = {
    guard,
    findByName(owner, name) {
      calls.push(`find:${owner}:${name}`)
      return state.inventories[owner]?.find(id => state.items[id]!.name === name) ?? null
    },
    directFollowers(pc) {
      calls.push(`followers:${pc}`)
      return state.direct
    },
    objectType(id) {
      calls.push(`type:${id}`)
      return state.npcType
    },
    leaderId(id) {
      calls.push(`leader:${id}`)
      return state.leader
    },
    substituteInventory(id) {
      calls.push(`substitute:${id}`)
      return state.substitute
    },
    distance(first, second) {
      calls.push(`distance:${first}:${second}`)
      return state.distance
    },
    transfer(itemId, destinationId) {
      calls.push(`transfer:${itemId}:${destinationId}`)
      state.ordinaryEffects++
      if (settings.transfer) settings.transfer(state, itemId, destinationId)
      else move(state, itemId, destinationId)
    },
    parent(id) {
      calls.push(`parent:${id}`)
      return state.items[id]!.inventory ? state.items[id]!.parent : null
    },
    pcLeaderId(id) {
      calls.push(`pc-leader:${id}`)
      return state.pcLeader
    },
    destroy(id) {
      calls.push(`destroy:${id}`)
      state.destroyEffects++
      if (settings.destroy) settings.destroy(state, id)
      else {
        detach(state, id)
        state.items[id]!.destroyed = true
      }
    },
    forceRemove(id) {
      const holder = state.items[id]!.inventory ? state.items[id]!.parent : null
      calls.push(`force:${id}:${holder}`)
      detach(state, id)
      settings.remove?.(state, id, holder)
    },
    location(id) {
      calls.push(`location:${id}`)
      return state.poses[id]!
    },
    completeNativeDrop(id, location) {
      calls.push(`drop:${id}:${location[0]}:${location[1]}`)
      state.dropped++
      settings.drop?.(state, id, location)
    },
  }
  return { state, settings, calls, host }
}
function realFixture(owner = 'npc') {
  let live = initial(owner),
    active: { state: State; draft: ScriptTransactionDraft } | undefined
  const calls: string[] = [],
    messages: string[] = [],
    publications: string[] = []
  const controls = {
    ordinaryAllowed: true,
    destroyAllowed: true,
    onTransfer: undefined as undefined | ((state: State) => void),
    onInsert: undefined as undefined | ((state: State) => void),
    onRemove: undefined as undefined | ((state: State) => void),
  }
  const objects = new Map(
    ['pc', 'npc', 'follower:a', 'follower:b', 'grandchild', 'stock', 'other', 'parcel', 'duplicate'].map(id => [
      id,
      Object.freeze({
        id,
        type: id === 'pc' ? 'Pc' : id === 'stock' ? 'Container' : id === 'parcel' || id === 'duplicate' ? 'Key' : 'Npc',
      }),
    ]),
  )
  const definition: ServerScriptDefinition = api.defineScript({
    id: 'owned:dlg-in',
    name: 'Owned DLG transfer hooks',
    realm: 'server',
    entryPoints: {
      0(ctx) {
        ctx.shared.variable(0).value = ctx.game.random(1, 100)
        ctx.ui.message('earlier staged effect')
      },
      32(ctx) {
        calls.push('hook32')
        assert.equal(ctx.extra?.id, 'parcel')
        controls.onTransfer?.(active!.state)
        ctx.shared.variable(1).value++
        return controls.ordinaryAllowed ? api.flow.runDefault() : api.flow.skipDefault()
      },
      21(ctx) {
        calls.push('hook21')
        assert.equal(ctx.attachee?.id, 'parcel')
        assert.ok(ctx.extra === null, 'Insert21 EXTRA is nil')
        controls.onInsert?.(active!.state)
        return api.flow.skipDefault()
      },
      28(ctx) {
        calls.push('hook28')
        assert.equal(ctx.attachee?.id, 'parcel')
        assert.ok(ctx.extra === null, 'Remove28 EXTRA is nil')
        controls.onRemove?.(active!.state)
        return api.flow.skipDefault()
      },
      2(ctx) {
        calls.push('hook2')
        assert.equal(ctx.attachee?.id, 'parcel')
        return controls.destroyAllowed ? api.flow.runDefault() : api.flow.skipDefault()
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
    resolver: { contentIdentity: 'owned-dlg-in-hooks', resolve: id => (id === definition.id ? definition : undefined) },
  })
  function prepare(
    action: (host: Host, draft: ScriptTransactionDraft, state: State) => void,
    options: { earlier?: boolean; lateFault?: boolean } = {},
  ) {
    return engine.prepareDraft(draft => {
      const previous = live,
        candidate = structuredClone(live)
      let applied = false
      draft.enlist({
        apply() {
          assert.ok(live === previous, 'owned DLG model retains its baseline')
          live = candidate
          applied = true
        },
        preflightRollback() {
          if (applied) assert.ok(live === candidate, 'owned DLG model retains its applied state')
        },
        rollback() {
          if (applied) {
            live = previous
            applied = false
          }
        },
        publish() {
          publications.push('owned-dlg-state')
        },
      })
      active = { state: candidate, draft }
      const settings: Settings = {
        transfer(state, itemId, destinationId) {
          const source = state.items[itemId]!.parent
          const allowed = draft.invoke({
            scriptId: definition.id,
            entryLine: 32,
            attachmentPoint: 32,
            attacheeId: destinationId,
            triggererId: source,
            extraId: itemId,
          })
          if (allowed) {
            move(state, itemId, destinationId)
            draft.invoke({
              scriptId: definition.id,
              entryLine: 21,
              attachmentPoint: 21,
              attacheeId: itemId,
              triggererId: destinationId,
              extraId: null,
            })
          }
        },
        destroy(state, itemId) {
          if (draft.invoke({ scriptId: definition.id, entryLine: 2, attachmentPoint: 2, attacheeId: itemId })) {
            detach(state, itemId)
            state.items[itemId]!.destroyed = true
          }
        },
        remove(_state, itemId, holderId) {
          draft.invoke({
            scriptId: definition.id,
            entryLine: 28,
            attachmentPoint: 28,
            attacheeId: itemId,
            triggererId: holderId,
            extraId: null,
          })
        },
      }
      const f = model(candidate, settings, calls, draft.guard.bind(draft))
      try {
        if (options.earlier) draft.invoke({ scriptId: definition.id, entryLine: 0 })
        action(f.host, draft, candidate)
        if (options.lateFault)
          draft.enlist({
            apply() {
              throw new Error('owned late DLG participant fault')
            },
            rollback() {},
          })
      } finally {
        active = undefined
      }
    })
  }
  return { engine, calls, messages, publications, controls, prepare, live: () => live }
}

test('zero NAME uses PC first; successful normal delivery reads fresh parent without fallthrough capabilities', () => {
  const f = model(initial('pc'))
  f.state.items.parcel!.name = 0
  assert.equal(api.transferOriginalDialogueItem(f.host, request(0)), undefined)
  assert.deepEqual(f.calls, ['find:pc:0', 'transfer:parcel:npc', 'parent:parcel'])
  assert.equal(f.state.items.parcel!.parent, 'npc')
  assert.equal(f.state.destroyEffects, 0)
  assert.equal(f.state.dropped, 0)
})

test('positive search preserves direct follower order and retains the first duplicate NAME without recursion', () => {
  const f = model(initial('follower:a'))
  move(f.state, 'duplicate', 'follower:b')
  f.state.direct = ['follower:b', 'follower:a']
  assert.equal(api.findOriginalDialogueItem(f.host, request(4400)), 'duplicate')
  assert.deepEqual(f.calls, ['find:pc:4400', 'followers:pc', 'find:follower:b:4400'])
  f.calls.length = 0
  move(f.state, 'parcel', 'grandchild')
  f.state.direct = []
  assert.equal(
    api.findOriginalDialogueItem(f.host, request(4400)),
    null,
    'a grandchild inventory is outside native direct followers',
  )
  assert.deepEqual(f.calls, ['find:pc:4400', 'followers:pc'])
})

test('direct follower producer is snapshotted before per-follower lookup mutates its source array', () => {
  const f = model(initial('follower:a')),
    lookup = f.host.findByName
  f.host.findByName = (owner, name) => {
    if (owner === 'follower:b') f.state.direct.length = 0
    return lookup(owner, name)
  }
  assert.equal(api.findOriginalDialogueItem(f.host, request(4400)), 'parcel')
  assert.deepEqual(f.calls, ['find:pc:4400', 'followers:pc', 'find:follower:b:4400', 'find:follower:a:4400'])
})

test('no NAME match is a void no-op and leaves later dialogue effects reachable', () => {
  const f = model()
  api.transferOriginalDialogueItem(f.host, request(99))
  f.calls.push('later-effect')
  assert.deepEqual(f.calls, ['find:pc:99', 'followers:pc', 'find:follower:b:99', 'find:follower:a:99', 'later-effect'])
  assert.equal(f.state.ordinaryEffects, 0)
  assert.equal(f.state.destroyEffects, 0)
  assert.equal(f.state.dropped, 0)
})

test('negative own-inventory match bypasses substitute type, leader and distance reads', () => {
  const f = model()
  f.state.npcType = 2
  f.state.leader = 'pc'
  f.state.distance = NaN
  assert.equal(api.findOriginalDialogueItem(f.host, request()), 'parcel')
  assert.deepEqual(f.calls, ['find:npc:4400'])
})

test('negative substitute lookup follows Npc16, immediate leader nil, source field and strict distance20/21 gates', () => {
  for (const distance of [0, 20, 21]) {
    const f = model(initial('stock'))
    f.state.distance = distance
    assert.equal(api.findOriginalDialogueItem(f.host, request()), distance < 21 ? 'parcel' : null)
    assert.deepEqual(f.calls, [
      'find:npc:4400',
      'type:npc',
      'leader:npc',
      'substitute:npc',
      'distance:npc:stock',
      ...(distance < 21 ? ['find:stock:4400'] : []),
    ])
  }
  const rows: [Partial<State>, string[]][] = [
    [{ npcType: 15 }, ['find:npc:4400', 'type:npc']],
    [{ leader: 'follower:a' }, ['find:npc:4400', 'type:npc', 'leader:npc']],
    [{ substitute: null }, ['find:npc:4400', 'type:npc', 'leader:npc', 'substitute:npc']],
  ]
  for (const [fields, expected] of rows) {
    const f = model(initial('stock'))
    Object.assign(f.state, fields)
    assert.equal(api.findOriginalDialogueItem(f.host, request()), null)
    assert.deepEqual(f.calls, expected)
  }
})

test('negative ordinary veto still forces current removal then reads the post-Remove28 PC location and drops', () => {
  const f = model(initial(), {
    transfer() {},
    remove(state) {
      state.poses.pc = [90, 91]
    },
    drop(state, _id, target) {
      state.poses.pc![0] = 99
      assert.deepEqual(target, [90, 91])
      assert.equal(Object.isFrozen(target), true)
    },
  })
  api.transferOriginalDialogueItem(f.host, request())
  f.calls.push('later-effect')
  assert.deepEqual(f.calls, [
    'find:npc:4400',
    'transfer:parcel:pc',
    'parent:parcel',
    'force:parcel:npc',
    'location:pc',
    'drop:parcel:90:91',
    'later-effect',
  ])
  assert.equal(f.state.items.parcel!.parent, null)
  assert.equal(f.state.dropped, 1)
})

test('positive failed delivery reads the ultimate PC leader after hooks and drops at the speaking NPC current location', () => {
  const f = model(initial('pc'), {
    transfer(state) {
      state.pcLeader = 'pc'
    },
    remove(state) {
      state.poses.npc = [40, 41]
    },
  })
  api.transferOriginalDialogueItem(f.host, request(4400))
  assert.deepEqual(f.calls, [
    'find:pc:4400',
    'transfer:parcel:npc',
    'parent:parcel',
    'pc-leader:npc',
    'force:parcel:pc',
    'location:npc',
    'drop:parcel:40:41',
  ])
  assert.equal(f.state.destroyEffects, 0)
})

test('positive unled fallback invokes high Destroy2 once; its ordinary veto continues without force removal or drop', () => {
  const f = model(initial('pc'), { transfer() {}, destroy() {} })
  api.transferOriginalDialogueItem(f.host, request(4400))
  f.calls.push('later-effect')
  assert.deepEqual(f.calls, [
    'find:pc:4400',
    'transfer:parcel:npc',
    'parent:parcel',
    'pc-leader:npc',
    'destroy:parcel',
    'later-effect',
  ])
  assert.equal(f.state.items.parcel!.parent, 'pc')
  assert.equal(f.state.items.parcel!.destroyed, false)
  assert.equal(f.state.destroyEffects, 1)
})

test('nested reparenting retains the original selected object and force removal resolves its new parent, with no duplicate retry', () => {
  const f = model(initial(), {
    transfer(state, itemId) {
      state.items[itemId]!.name = 999
      move(state, itemId, 'other')
    },
  })
  move(f.state, 'duplicate', 'npc')
  api.transferOriginalDialogueItem(f.host, request())
  assert.deepEqual(f.calls, [
    'find:npc:4400',
    'transfer:parcel:pc',
    'parent:parcel',
    'force:parcel:other',
    'location:pc',
    'drop:parcel:10:11',
  ])
  assert.equal(f.state.items.duplicate!.parent, 'npc')
  assert.equal(f.state.items.parcel!.name, 999)
})

test('post-hook parent alone determines delivery; the native Inventory gate can mask a stale parent value', () => {
  const delivered = model(initial(), {
    transfer(state, itemId, destinationId) {
      move(state, itemId, destinationId)
    },
  })
  api.transferOriginalDialogueItem(delivered.host, request())
  assert.deepEqual(delivered.calls, ['find:npc:4400', 'transfer:parcel:pc', 'parent:parcel'])
  const stale = model(initial(), {
    transfer(state, itemId) {
      state.items[itemId]!.parent = 'pc'
      state.items[itemId]!.inventory = false
    },
  })
  api.transferOriginalDialogueItem(stale.host, request())
  assert.equal(stale.calls.includes('force:parcel:null'), true)
  assert.equal(stale.state.dropped, 1)
})

test('hook destruction does not invent a kernel early exit before forced removal and the complete native drop delegate', () => {
  const f = model(initial(), {
    transfer(state, itemId) {
      detach(state, itemId)
      state.items[itemId]!.destroyed = true
    },
    remove(state, itemId) {
      assert.equal(state.items[itemId]!.destroyed, true)
    },
    drop(state, itemId) {
      assert.equal(state.items[itemId]!.destroyed, true)
    },
  })
  api.transferOriginalDialogueItem(f.host, request())
  assert.deepEqual(f.calls, [
    'find:npc:4400',
    'transfer:parcel:pc',
    'parent:parcel',
    'force:parcel:null',
    'location:pc',
    'drop:parcel:10:11',
  ])
})

test('request identity/NAME guards run before source reads and reject accessor fields without calling them', () => {
  for (const name of [NaN, 0.5, -0x80000000, 0x80000000, Infinity]) {
    const f = model()
    assert.throws(() => api.transferOriginalDialogueItem(f.host, request(name)), /NAME/)
    assert.deepEqual(f.calls, [])
  }
  for (const bad of ['', 'x\u0000y', 'x'.repeat(2049)]) {
    const f = model()
    assert.throws(() => api.findOriginalDialogueItem(f.host, { ...request(), npcId: bad }), /identity/)
    assert.deepEqual(f.calls, [])
  }
  let getterCalls = 0
  const input = { ...request() }
  Object.defineProperty(input, 'nameId', {
    get() {
      getterCalls++
      return -4400
    },
  })
  const f = model()
  assert.throws(() => api.findOriginalDialogueItem(f.host, input), /plain.*data/)
  assert.equal(getterCalls, 0)
  assert.deepEqual(f.calls, [])
  for (const name of [-0x7fffffff, 0x7fffffff])
    assert.equal(api.findOriginalDialogueItem(model().host, request(name)), null)
})

test('follower arrays reject accessors, sparse/extra/duplicate/self entries and oversized input before an enumeration', () => {
  let getterCalls = 0,
    enumerations = 0
  const accessor = ['follower:b', 'follower:a']
  Object.defineProperty(accessor, '0', {
    get() {
      getterCalls++
      accessor.length = 1
      return 'follower:b'
    },
    configurable: true,
  })
  const oversized = new Proxy(new Array(4097), {
    ownKeys(target) {
      enumerations++
      return Reflect.ownKeys(target)
    },
  })
  const extra = ['follower:b']
  Reflect.set(extra, 'unused', true)
  for (const direct of [accessor, new Array(1), extra, ['follower:b', 'follower:b'], ['pc'], oversized]) {
    const f = model()
    f.state.direct = direct
    assert.throws(() => api.findOriginalDialogueItem(f.host, request(4400)), /follower/)
    assert.deepEqual(f.calls, ['find:pc:4400', 'followers:pc'])
  }
  assert.equal(getterCalls, 0)
  assert.equal(enumerations, 0)
})

test('real ScriptEngine shares normal hook effects and selected allocation through commit and exact rollback', () => {
  const f = realFixture(),
    previous = f.live(),
    snapshot = JSON.stringify(f.engine.snapshot())
  const tx = f.prepare(
    host => {
      api.transferOriginalDialogueItem(host, request())
    },
    { earlier: true },
  )
  assert.ok(f.live() === previous, 'preparation retains live state')
  assert.equal(JSON.stringify(f.engine.snapshot()), snapshot)
  assert.deepEqual(f.calls, ['find:npc:4400', 'transfer:parcel:pc', 'hook32', 'hook21', 'parent:parcel'])
  tx.commit()
  assert.equal(f.live().items.parcel!.parent, 'pc')
  assert.equal(f.live().ordinaryEffects, 1)
  assert.deepEqual(f.messages, [])
  assert.deepEqual(f.publications, [])
  tx.rollback()
  assert.ok(f.live() === previous, 'rollback restores the exact owned baseline')
  assert.equal(JSON.stringify(f.engine.snapshot()), snapshot)
})

test('actual ordinary veto and Remove28 veto still execute fallback and preserve permitted hook effects transactionally', () => {
  const f = realFixture()
  f.controls.ordinaryAllowed = false
  f.controls.onRemove = state => {
    state.poses.pc = [70, 71]
  }
  const tx = f.prepare(host => {
    api.transferOriginalDialogueItem(host, request())
    f.calls.push('later-effect')
  })
  assert.deepEqual(f.calls, [
    'find:npc:4400',
    'transfer:parcel:pc',
    'hook32',
    'parent:parcel',
    'force:parcel:npc',
    'hook28',
    'location:pc',
    'drop:parcel:70:71',
    'later-effect',
  ])
  tx.commit()
  assert.equal(f.live().dropped, 1)
  assert.equal(f.live().items.parcel!.parent, null)
  assert.equal(f.engine.snapshot().shared.variables['owned:1'], 1)
  tx.rollback()
  assert.equal(f.live().items.parcel!.parent, 'npc')
  assert.equal(f.live().dropped, 0)
})

test('actual Insert21 reparent and Destroy2 veto are observed after hooks rather than inferred from the normal transfer attempt', () => {
  const f = realFixture('pc')
  f.controls.onInsert = state => {
    move(state, 'parcel', 'other')
  }
  f.controls.destroyAllowed = false
  const tx = f.prepare(host => {
    api.transferOriginalDialogueItem(host, request(4400))
    f.calls.push('later-effect')
  })
  assert.deepEqual(f.calls, [
    'find:pc:4400',
    'transfer:parcel:npc',
    'hook32',
    'hook21',
    'parent:parcel',
    'pc-leader:npc',
    'destroy:parcel',
    'hook2',
    'later-effect',
  ])
  tx.commit()
  assert.equal(f.live().items.parcel!.parent, 'other')
  assert.equal(f.live().items.parcel!.destroyed, false)
  tx.rollback()
  assert.equal(f.live().items.parcel!.parent, 'pc')
})

test('late participant failure rolls back ordinary hooks, fallback changes and original RNG without publication', () => {
  const f = realFixture()
  f.controls.ordinaryAllowed = false
  const previous = f.live(),
    snapshot = JSON.stringify(f.engine.snapshot())
  const tx = f.prepare(
    host => {
      api.transferOriginalDialogueItem(host, request())
    },
    { earlier: true, lateFault: true },
  )
  assert.throws(() => tx.commit(), /owned late DLG participant fault/)
  assert.ok(f.live() === previous, 'failed application restores exact owned state')
  assert.equal(JSON.stringify(f.engine.snapshot()), snapshot)
  assert.deepEqual(f.messages, [])
  assert.deepEqual(f.publications, [])
})

test('async reached reads fault the actual draft even when caught, preserving earlier state, RNG and messages', async () => {
  const cases: { field: keyof Host; owner?: string; name?: number; value: unknown }[] = [
    { field: 'findByName', value: 'parcel' },
    { field: 'directFollowers', name: 4400, value: [] },
    { field: 'objectType', owner: 'stock', value: 16 },
    { field: 'leaderId', owner: 'stock', value: null },
    { field: 'substituteInventory', owner: 'stock', value: 'stock' },
    { field: 'distance', owner: 'stock', value: 20 },
    { field: 'parent', value: null },
    { field: 'pcLeaderId', owner: 'pc', name: 4400, value: null },
    { field: 'location', value: [10, 11] },
  ]
  for (const row of cases) {
    const f = realFixture(row.owner)
    f.controls.ordinaryAllowed = false
    const previous = f.live(),
      snapshot = JSON.stringify(f.engine.snapshot())
    assert.throws(
      () =>
        f.prepare(
          host => {
            Reflect.set(host, row.field, () => Promise.resolve(row.value))
            try {
              api.transferOriginalDialogueItem(host, request(row.name))
            } catch {
              /* The actual draft must remain poisoned. */
            }
          },
          { earlier: true },
        ),
      /synchronous/,
      `async ${row.field}`,
    )
    assert.ok(f.live() === previous, `async ${row.field} retains exact baseline`)
    assert.equal(JSON.stringify(f.engine.snapshot()), snapshot)
    assert.deepEqual(f.messages, [])
    assert.deepEqual(f.publications, [])
  }
  await new Promise<void>(resolve => setImmediate(resolve))
})

test('nonvoid, ScriptFlow and asynchronous mutation returns cannot turn a caught fault into a committed gift', async () => {
  for (const field of ['transfer', 'destroy', 'forceRemove', 'completeNativeDrop'] as const) {
    const results: (() => unknown)[] = [
      () => false,
      () => ({ kind: 'skip-default' }),
      () => Promise.resolve(undefined),
      () => Promise.reject(new Error('owned invalid async mutation')),
    ]
    for (const result of results) {
      const f = realFixture(field === 'destroy' ? 'pc' : 'npc')
      f.controls.ordinaryAllowed = false
      const previous = f.live(),
        snapshot = JSON.stringify(f.engine.snapshot())
      assert.throws(
        () =>
          f.prepare(
            host => {
              const original = host[field] as (...args: unknown[]) => void
              Reflect.set(host, field, (...args: unknown[]) => {
                original.apply(host, args)
                return result()
              })
              try {
                api.transferOriginalDialogueItem(host, request(field === 'destroy' ? 4400 : -4400))
              } catch {
                /* Keep fault poisoned. */
              }
            },
            { earlier: true },
          ),
        /synchronous|without a result/,
        `${field} result domain`,
      )
      assert.ok(f.live() === previous, `${field} fault retains exact baseline`)
      assert.equal(JSON.stringify(f.engine.snapshot()), snapshot)
      assert.deepEqual(f.messages, [])
      assert.deepEqual(f.publications, [])
    }
  }
  await new Promise<void>(resolve => setImmediate(resolve))
})

test('malformed reached metadata and LOCATION accessors fail without invoking getters or publishing earlier work', () => {
  let getters = 0
  const target = [10, 11]
  Object.defineProperty(target, '0', {
    get() {
      getters++
      return 10
    },
  })
  const cases: { field: keyof Host; owner?: string; name?: number; value: unknown }[] = [
    { field: 'findByName', value: undefined },
    { field: 'parent', value: undefined },
    { field: 'objectType', owner: 'stock', value: 18 },
    { field: 'distance', owner: 'stock', value: -1 },
    { field: 'leaderId', owner: 'stock', value: '' },
    { field: 'substituteInventory', owner: 'stock', value: false },
    { field: 'pcLeaderId', owner: 'pc', name: 4400, value: false },
    ...[target, [10], [10, 11, 12], [-1, 11], [10, 0x100000000], [10, 0.5]].map(value => ({
      field: 'location' as const,
      value,
    })),
  ]
  for (const row of cases) {
    const f = realFixture(row.owner)
    f.controls.ordinaryAllowed = false
    const previous = f.live(),
      snapshot = JSON.stringify(f.engine.snapshot())
    assert.throws(
      () =>
        f.prepare(
          host => {
            Reflect.set(host, row.field, () => row.value)
            try {
              api.transferOriginalDialogueItem(host, request(row.name))
            } catch {
              /* Guard must preserve this first fault. */
            }
          },
          { earlier: true },
        ),
      /Original dialogue item transfer/,
      `invalid ${row.field}`,
    )
    assert.ok(f.live() === previous, `invalid ${row.field} retains exact baseline`)
    assert.equal(JSON.stringify(f.engine.snapshot()), snapshot)
    assert.deepEqual(f.messages, [])
    assert.deepEqual(f.publications, [])
  }
  assert.equal(getters, 0)
})

test('required drop capability faults instead of silently accepting unsupported fallback and a retained host is revoked after preparation', () => {
  const f = realFixture()
  f.controls.ordinaryAllowed = false
  assert.throws(
    () =>
      f.prepare(host => {
        host.completeNativeDrop = () => {
          throw Error('owned complete native drop unavailable')
        }
        try {
          api.transferOriginalDialogueItem(host, request())
        } catch {
          /* This is explicit unsupported admission, not native success. */
        }
      }),
    /complete native drop unavailable/,
  )
  assert.equal(f.live().items.parcel!.parent, 'npc')
  assert.equal(f.live().dropped, 0)
  let retained: Host | undefined
  const tx = f.prepare(host => {
    retained = host
  })
  const count = f.calls.length
  assert.throws(() => api.transferOriginalDialogueItem(retained!, request()), /no longer active/)
  assert.equal(f.calls.length, count)
  tx.rollback()
})
