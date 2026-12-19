// SPDX-License-Identifier: GPL-3.0-or-later
// Owned scalar identities/poses and actual shared ScriptEngine guard; no retail payloads.
import type * as Drop from '../dist-types/server/trade/OriginalWholeItemDrop'
import type { ScriptTransactionDraft } from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: typeof Drop, Engine: typeof import('../dist-types/shared/scripting/ScriptEngine').default
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    stdin: {
      contents:
        "export * as api from './server/trade/OriginalWholeItemDrop';export {default as Engine} from './shared/scripting/ScriptEngine';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-whole-item-drop.ts',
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
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  ;({ api, Engine } = compiled.exports)
})
function fixture() {
  const trace: unknown[] = [],
    state = {
      parent: 'original-pc' as string | null,
      position: [10, 20] as [number, number],
      holderType: 15,
      itemType: 9,
      flags: 4,
      hookEffects: 0,
    }
  const host: Drop.OriginalWholeItemDropHost = {
    guard: action => action(),
    executionFlags() {
      trace.push('flags')
      return 0
    },
    defer(request) {
      trace.push(request)
    },
    parent(id) {
      assert.equal(id, 'item')
      trace.push('capture-parent')
      return state.parent
    },
    invoke(request) {
      trace.push(request)
      state.hookEffects++
      return true
    },
    checkRemove(id) {
      assert.equal(id, 'item')
      trace.push(['check-remove', state.parent])
      return 0
    },
    objectType(id) {
      trace.push(['type', id])
      return id === 'item' ? state.itemType : state.holderType
    },
    removalRejected(holder, code) {
      trace.push(['rejected', holder, code])
    },
    currentLocation(holder) {
      trace.push(['location', holder])
      return state.position
    },
    nearbyLocation(holder, radius) {
      trace.push(['nearby', holder, radius])
      return null
    },
    forceRemove(id) {
      trace.push(['remove', id, state.parent])
      state.parent = null
    },
    fullRedrop(id, location) {
      trace.push(['full466E50', id, [...location], Object.isFrozen(location)])
    },
    critterFlags(holder) {
      trace.push(['critter-flags', holder])
      return state.flags
    },
    writeCritterFlags(holder, flags) {
      trace.push(['write-critter-flags', holder, flags])
      state.flags = flags
    },
  }
  return { trace, state, host }
}
test('ordinary UI radius0 Drop preserves exact captured-holder Drop5 roles and native reached order', () => {
  const f = fixture()
  assert.deepEqual(api.dropOriginalWholeItem(f.host, 'item'), { ok: true, deferred: false })
  assert.deepEqual(f.trace, [
    'flags',
    'capture-parent',
    { attachmentPoint: 5, triggererId: 'original-pc', attacheeId: 'item', extraObjectId: null },
    ['check-remove', 'original-pc'],
    ['type', 'original-pc'],
    ['location', 'original-pc'],
    ['remove', 'item', 'original-pc'],
    ['full466E50', 'item', [10, 20], true],
  ])
  assert.equal(f.state.parent, null)
  assert.equal(f.state.hookEffects, 1)
})
test('Drop5 reparenting uses fresh removal while original holder LOCATION is captured after the hook and before Remove28', () => {
  const f = fixture(),
    invoke = f.host.invoke,
    remove = f.host.forceRemove
  f.host.invoke = request => {
    invoke(request)
    f.state.parent = 'hook-recipient'
    f.state.position = [30, 40]
    return true
  }
  f.host.forceRemove = id => {
    remove(id)
    f.state.position[0] = 99
    f.state.position[1] = 98
    return false
  }
  f.host.fullRedrop = (id, point) => {
    f.trace.push(['full466E50', id, [...point], Object.isFrozen(point)])
    return false
  }
  assert.deepEqual(api.dropOriginalWholeItem(f.host, 'item'), { ok: true, deferred: false })
  assert.deepEqual(f.trace[2], {
    attachmentPoint: 5,
    triggererId: 'original-pc',
    attacheeId: 'item',
    extraObjectId: null,
  })
  assert.deepEqual(f.trace.slice(3), [
    ['check-remove', 'hook-recipient'],
    ['type', 'original-pc'],
    ['location', 'original-pc'],
    ['remove', 'item', 'hook-recipient'],
    ['full466E50', 'item', [30, 40], true],
  ])
})
test('Drop5 veto retains preceding hook effects and does not reach removal checks or LOCATION', () => {
  const f = fixture(),
    invoke = f.host.invoke
  f.host.invoke = request => {
    invoke(request)
    f.state.parent = 'hook-recipient'
    return false
  }
  assert.deepEqual(api.dropOriginalWholeItem(f.host, 'item'), { ok: false, reason: 'script-veto' })
  assert.equal(f.state.hookEffects, 1)
  assert.equal(f.state.parent, 'hook-recipient')
  assert.equal(f.trace.length, 3)
})
test('a removal rejection still reads captured holder TYPE, reports only PC15 and performs no placement', () => {
  for (const holderType of [15, 16, 2]) {
    const f = fixture()
    f.state.holderType = holderType
    f.host.checkRemove = () => {
      f.trace.push('NoDrop-current-item')
      return 11
    }
    assert.deepEqual(api.dropOriginalWholeItem(f.host, 'item'), { ok: false, reason: 'cannot-remove', code: 11 })
    assert.deepEqual(f.trace.slice(3), [
      'NoDrop-current-item',
      ['type', 'original-pc'],
      ...(holderType === 15 ? [['rejected', 'original-pc', 11]] : []),
    ])
    assert.equal(f.state.parent, 'original-pc')
    assert.equal(f.state.hookEffects, 1)
  }
})
test('positive radius uses only the supplied native nearby capability, at most ten attempts, retaining the pre-search fallback', () => {
  for (const successAt of [3, 0]) {
    const f = fixture()
    let attempts = 0
    const chosen: [number, number] = [60, 70]
    f.host.nearbyLocation = (holder, radius) => {
      assert.equal(holder, 'original-pc')
      assert.equal(radius, 4)
      attempts++
      f.state.position = [80 + attempts, 90]
      return attempts === successAt ? chosen : null
    }
    f.host.forceRemove = () => {
      chosen[0] = 123
      f.state.parent = null
    }
    api.dropOriginalWholeItem(f.host, 'item', 4)
    assert.equal(attempts, successAt || 10)
    assert.deepEqual(f.trace.at(-1), ['full466E50', 'item', successAt ? [60, 70] : [10, 20], true])
  }
  const f = fixture()
  api.dropOriginalWholeItem(f.host, 'item', -1)
  assert.equal(
    f.trace.some(row => Array.isArray(row) && row[0] === 'nearby'),
    false,
  )
})
test('raw execution flags defer operation26 before any local read, and bit1 restores the local path', () => {
  const deferred = fixture()
  deferred.host.executionFlags = () => 1
  deferred.host.defer = request => {
    assert.equal(Object.isFrozen(request), true)
    deferred.trace.push(request)
    return false
  }
  assert.deepEqual(api.dropOriginalWholeItem(deferred.host, 'item', 3), { ok: true, deferred: true })
  assert.deepEqual(deferred.trace, [{ operation: 0x1a, itemId: 'item', radius: 3 }])
  assert.equal(deferred.state.hookEffects, 0)
  const local = fixture()
  local.host.executionFlags = () => 3
  assert.deepEqual(api.dropOriginalWholeItem(local.host, 'item'), { ok: true, deferred: false })
  assert.equal(local.state.hookEffects, 1)
})
test('NPC16 equipment tail reads fresh item TYPE after full redrop and preserves captured holder type and other flags', () => {
  for (const itemType of [5, 7, 9]) {
    const f = fixture(),
      redrop = f.host.fullRedrop
    f.state.holderType = 16
    f.state.itemType = 9
    f.state.flags = 0x80000004
    f.host.fullRedrop = (id, point) => {
      redrop(id, point)
      f.state.holderType = 15
      f.state.itemType = itemType
    }
    api.dropOriginalWholeItem(f.host, 'item')
    const expected = itemType === 5 ? 0x82000004 : itemType === 7 ? 0x84000004 : 0x80000004
    assert.equal(f.state.flags, expected)
    assert.deepEqual(f.trace.slice(8), [
      ['type', 'item'],
      ...(itemType === 9
        ? []
        : [
            ['critter-flags', 'original-pc'],
            ['write-critter-flags', 'original-pc', expected],
          ]),
    ])
  }
})
test('malformed or asynchronous capabilities refuse instead of silently granting drop or substituting a random/deferred path', () => {
  const corruptions: ((host: Drop.OriginalWholeItemDropHost) => void)[] = [
    host => {
      host.executionFlags = () => NaN
    },
    host => {
      host.parent = () => null
    },
    host => {
      host.invoke = (() => Promise.resolve(true)) as unknown as typeof host.invoke
    },
    host => {
      host.checkRemove = () => NaN
    },
    host => {
      host.objectType = () => 1.5
    },
    host => {
      host.currentLocation = () => [-1, 0]
    },
    host => {
      host.forceRemove = () => Promise.resolve()
    },
    host => {
      host.fullRedrop = () => Promise.resolve()
    },
  ]
  for (const corrupt of corruptions) {
    const f = fixture()
    corrupt(f.host)
    assert.throws(() => api.dropOriginalWholeItem(f.host, 'item'), /Original whole-item drop/)
  }
  const nearby = fixture()
  nearby.host.nearbyLocation = (() => Promise.resolve([1, 2])) as unknown as typeof nearby.host.nearbyLocation
  assert.throws(() => api.dropOriginalWholeItem(nearby.host, 'item', 1), /synchronously/)
  const deferred = fixture()
  deferred.host.executionFlags = () => 1
  deferred.host.defer = () => {
    throw Error('owned unsupported deferral')
  }
  assert.throws(() => api.dropOriginalWholeItem(deferred.host, 'item'), /owned unsupported deferral/)
  assert.equal(deferred.trace.length, 0)
})
test('a caught late full-redrop fault poisons the actual shared ScriptEngine draft and cannot publish earlier Drop5 effects', () => {
  const engine = new Engine({
    host: {
      getObject: () => null,
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      emitPresentation() {},
    },
    resolver: { contentIdentity: 'owned-whole-drop-guard', resolve: () => undefined },
  })
  let committed = 0
  assert.throws(
    () =>
      engine.prepareDraft((draft: ScriptTransactionDraft) => {
        let candidate = 0
        const f = fixture()
        f.host.guard = draft.guard
        draft.enlist({
          apply() {
            committed = candidate
          },
          rollback() {
            committed = 0
          },
        })
        f.host.invoke = () => {
          candidate++
          return true
        }
        f.host.fullRedrop = () => {
          throw Error('owned full466E50 fault')
        }
        try {
          api.dropOriginalWholeItem(f.host, 'item')
        } catch {
          /* Editable driver catches; genuine draft stays poisoned. */
        }
      }),
    /owned full466E50 fault/,
  )
  assert.equal(committed, 0)
})
