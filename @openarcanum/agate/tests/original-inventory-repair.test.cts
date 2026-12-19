// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored scalar candidates; no original game payloads.
import type * as Repair from '../dist-types/server/trade/OriginalInventoryRepair'
import type {
  OriginalInventoryHolder,
  OriginalInventoryInsertResult,
} from '../dist-types/server/trade/OriginalInventoryGrid'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let repair: typeof Repair, Engine: typeof import('../dist-types/shared/scripting/ScriptEngine').default
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    stdin: {
      contents:
        "export * as repair from './server/trade/OriginalInventoryRepair';export {default as Engine} from './shared/scripting/ScriptEngine';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-inventory-repair.ts',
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
  ;({ repair, Engine } = compiled.exports)
})

interface Item {
  found: boolean
  parentId: string | null
  art: number
  location: number
  removeCode: number
  insertion: OriginalInventoryInsertResult
  transfer: boolean
}
interface State {
  holder: OriginalInventoryHolder
  count: number
  list: string[]
  items: Record<string, Item>
  diagnostics: string[]
}
function state(ids: readonly string[], holder: OriginalInventoryHolder = 'Container'): State {
  const items: Record<string, Item> = {}
  for (const id of ids)
    items[id] = {
      found: true,
      parentId: 'owner',
      art: 0x612310af,
      location: 17,
      removeCode: 0,
      insertion: { code: 0, inventoryLocation: 7 },
      transfer: true,
    }
  return { holder, count: ids.length, list: [...ids], diagnostics: [], items }
}
function fixture(candidate: State) {
  const calls: string[] = [],
    countField = candidate.holder === 'Container' ? 0x3b : 0xed,
    arrayField = candidate.holder === 'Container' ? 0x3c : 0xee
  const item = (id: string): Item => {
    const row = candidate.items[id]
    if (!row) throw new Error('unknown scalar item ' + id)
    return row
  }
  const remove = (id: string): void => {
    const index = candidate.list.indexOf(id)
    if (index >= 0) {
      candidate.list.splice(index, 1)
      candidate.count--
    }
    item(id).found = false
    item(id).parentId = null
  }
  const host: Repair.OriginalInventoryRepairHost = {
    guard: action => action(),
    readHolderType(owner) {
      calls.push('holder')
      assert.equal(owner, 'owner')
      return candidate.holder
    },
    readCount(owner, field) {
      assert.equal(owner, 'owner')
      assert.equal(field, countField)
      calls.push('count:' + candidate.count)
      return candidate.count
    },
    readEntry(owner, field, index) {
      assert.equal(owner, 'owner')
      assert.equal(field, arrayField)
      const id = candidate.list[index]
      calls.push(`read:${index}:${id ?? 'absent'}`)
      if (id === undefined) throw new Error('native indexed slot is absent')
      return id
    },
    stageEntry(owner, field, index, id) {
      assert.equal(owner, 'owner')
      assert.equal(field, arrayField)
      calls.push(`write:${index}:${id}`)
      candidate.list[index] = id
    },
    stageArrayLength(owner, field, length) {
      assert.equal(owner, 'owner')
      assert.equal(field, arrayField)
      calls.push('length:' + length)
      candidate.list.length = length
    },
    stageCount(owner, field, count) {
      assert.equal(owner, 'owner')
      assert.equal(field, countField)
      calls.push('write-count:' + count)
      candidate.count = count
    },
    readItemParent(id) {
      calls.push('parent:' + id)
      return item(id).found ? { found: true, parentId: item(id).parentId } : { found: false }
    },
    stageForceRemove(id, owner) {
      assert.equal(owner, 'owner')
      calls.push('force:' + id)
      remove(id)
    },
    readInventoryArt(id) {
      calls.push('art:' + id)
      return item(id).art
    },
    stageInventoryArt(id, raw) {
      calls.push('write-art:' + id)
      item(id).art = raw
    },
    readInventoryLocation(id) {
      calls.push('location:' + id)
      return item(id).location
    },
    checkRemove(id) {
      calls.push('check-remove:' + id)
      return item(id).removeCode
    },
    stageDropNearby(id) {
      calls.push('drop:' + id)
      remove(id)
    },
    stageArrangeInventory(owner, direction) {
      assert.equal(owner, 'owner')
      assert.equal(direction, 'horizontal')
      calls.push('arrange')
      return { kind: 'arranged', locations: [] }
    },
    checkInsert(id, owner) {
      assert.equal(owner, 'owner')
      calls.push('check-insert:' + id)
      return item(id).insertion
    },
    stageTransferEx(id, owner, location) {
      assert.equal(owner, 'owner')
      calls.push(`transfer:${id}:${location}`)
      if (!item(id).transfer) return false
      candidate.list.push(id)
      candidate.count++
      item(id).found = true
      item(id).parentId = owner
      item(id).location = location
      return true
    },
    stageDiagnostic(value) {
      assert.equal(value.ownerId, 'owner')
      assert.ok(Object.isFrozen(value))
      calls.push(`diagnostic:${value.kind}:${value.itemId}`)
      candidate.diagnostics.push(value.kind + ':' + value.itemId)
    },
  }
  return { host, calls, candidate }
}
function run(f: ReturnType<typeof fixture>): void {
  repair.stageOriginalInventoryRepair(f.host, { ownerId: 'owner' })
}
function engine() {
  return new Engine({
    host: {
      getObject: () => null,
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      emitPresentation() {},
    },
    resolver: { contentIdentity: 'owned-inventory-repair', resolve: () => undefined },
  })
}
function activeBranch() {
  const candidate = state(['broken', 'broken', 'ordinary'])
  candidate.items.broken!.found = false
  candidate.items.ordinary!.art = 0x612300af
  return fixture(candidate)
}

test('ART selector is type6 only and repair replaces exactly its two bits', () => {
  for (const selector of [0, 1, 2, 3]) {
    const raw = 0x6abc8def | (selector << 12)
    assert.equal(repair.originalInventoryRepairArtSelector(raw), selector)
    assert.equal(repair.originalInventoryRepairInventoryArt(raw), 0x6abc9def)
  }
  for (const raw of [0, 0x512330af, 0xffffffff, -1, -2147483648]) {
    assert.equal(repair.originalInventoryRepairArtSelector(raw), 0)
    assert.equal(repair.originalInventoryRepairInventoryArt(raw), raw)
  }
  for (const raw of [NaN, 0.5, -2147483649, 4294967296])
    assert.throws(() => repair.originalInventoryRepairInventoryArt(raw), /native ART word/)
})

test('null owner performs only the fault guard, while native fields are pinned once for each holder', () => {
  let guards = 0
  repair.stageOriginalInventoryRepair(
    {
      guard: action => {
        guards++
        return action()
      },
    } as Repair.OriginalInventoryRepairHost,
    { ownerId: null },
  )
  assert.equal(guards, 1)
  for (const holder of ['Container', 'Pc', 'Npc'] as const) {
    const f = fixture(state([], holder))
    run(f)
    assert.deepEqual(f.calls, ['holder', 'count:0'])
  }
})

test('authored28-entry stock and two-entry PC reciprocal selector1 branches have no repair effects', () => {
  for (const [size, holder] of [
    [28, 'Container'],
    [2, 'Pc'],
  ] as const) {
    const candidate = state(
        Array.from({ length: size }, (_, index) => 'item-' + index),
        holder,
      ),
      before = structuredClone(candidate),
      f = fixture(candidate)
    run(f)
    assert.deepEqual(candidate, before)
    assert.equal(f.calls.filter(call => call === 'holder').length, 1)
    assert.equal(f.calls.filter(call => call.startsWith('count:')).length, 1)
    assert.equal(f.calls.filter(call => call.startsWith('parent:')).length, size)
    assert.equal(f.calls.filter(call => call.startsWith('art:')).length, size)
    assert.equal(
      f.calls.filter(call => /^(write|length|force|diagnostic|location|check|drop|arrange|transfer)/.test(call)).length,
      0,
    )
  }
})

test('duplicate compaction preserves anchors and rereads every shifted slot before native truncation/count writes', () => {
  const f = fixture(state(['a', 'a', 'b', 'a', 'c']))
  run(f)
  assert.deepEqual(f.candidate.list, ['a', 'b', 'c'])
  assert.equal(f.candidate.count, 3)
  assert.deepEqual(f.calls.slice(0, 23), [
    'holder',
    'count:5',
    'read:0:a',
    'read:1:a',
    'diagnostic:duplicate-entry:a',
    'read:2:b',
    'write:1:b',
    'read:3:a',
    'write:2:a',
    'read:4:c',
    'write:3:c',
    'length:4',
    'write-count:4',
    'read:1:b',
    'read:2:a',
    'diagnostic:duplicate-entry:a',
    'read:3:c',
    'write:2:c',
    'length:3',
    'write-count:3',
    'read:2:c',
    'read:1:b',
    'read:2:c',
  ])
  assert.deepEqual(f.candidate.diagnostics, ['duplicate-entry:a', 'duplicate-entry:a'])
})

test('compaction reads hook-changed later slots and does not refresh its cached count or type', () => {
  const f = fixture(state(['a', 'a', 'b', 'c'])),
    stage = f.host.stageEntry
  f.host.stageEntry = (owner, field, index, id) => {
    stage(owner, field, index, id)
    if (index === 1) {
      f.candidate.list[3] = 'b'
      f.candidate.holder = 'Npc'
    }
  }
  run(f)
  assert.deepEqual(f.candidate.list, ['a', 'b'])
  assert.equal(f.candidate.count, 2)
  assert.ok(f.calls.includes('read:3:b'))
  assert.equal(f.calls.filter(value => value.startsWith('count:')).length, 1)
  assert.equal(f.calls.filter(value => value === 'holder').length, 1)
})

test('missing Inventory, different parent and null parent warn then force-remove and retry the current slot', () => {
  for (const result of [
    { found: false, parentId: 'owner', diagnostic: 'missing-parent' },
    { found: true, parentId: 'elsewhere', diagnostic: 'different-parent' },
    { found: true, parentId: null, diagnostic: 'different-parent' },
  ]) {
    const f = fixture(state(['bad', 'good']))
    Object.assign(f.candidate.items.bad!, result)
    run(f)
    assert.deepEqual(f.candidate.list, ['good'])
    assert.equal(f.candidate.count, 1)
    assert.deepEqual(f.calls.slice(f.calls.indexOf('parent:bad'), f.calls.indexOf('parent:good') + 1), [
      'parent:bad',
      `diagnostic:${result.diagnostic}:bad`,
      'force:bad',
      'count:1',
      'read:0:good',
      'parent:good',
    ])
  }
})

test('force-remove hooks change the reread list/count; final removal deliberately does not reread', () => {
  const f = fixture(state(['bad', 'good', 'hook'])),
    remove = f.host.stageForceRemove
  f.candidate.items.bad!.found = false
  f.host.stageForceRemove = (id, owner) => {
    remove(id, owner)
    f.candidate.list = ['hook', 'good']
    f.candidate.count = 2
  }
  run(f)
  assert.deepEqual(
    f.calls.filter(value => value.startsWith('parent:')),
    ['parent:bad', 'parent:hook', 'parent:good'],
  )
  const final = fixture(state(['good', 'bad']))
  final.candidate.items.bad!.found = false
  assert.throws(() => run(final), /native indexed slot is absent/)
  assert.equal(final.calls.filter(value => value.startsWith('count:')).length, 1)
  assert.deepEqual(final.calls.slice(-5), [
    'diagnostic:missing-parent:bad',
    'force:bad',
    'read:0:good',
    'art:good',
    'read:1:absent',
  ])
})

test('ART is written before every inclusive equipment/hotkey exemption; nonzero selectors skip it', () => {
  for (const location of [1000, 1008, 2000, 2009]) {
    const f = fixture(state(['special']))
    f.candidate.items.special!.art = 0x612300af
    f.candidate.items.special!.location = location
    run(f)
    assert.equal(f.candidate.items.special!.art, 0x612310af)
    assert.deepEqual(f.calls.slice(-3), ['art:special', 'write-art:special', 'location:special'])
    assert.equal(f.calls.filter(value => value.startsWith('check-')).length, 0)
  }
  for (const selector of [1, 2, 3]) {
    const f = fixture(state(['skip']))
    f.candidate.items.skip!.art = 0x612300af | (selector << 12)
    run(f)
    assert.deepEqual(f.calls.slice(-2), ['read:0:skip', 'art:skip'])
  }
})

test('ordinary ART repair drops, horizontally arranges, checks insertion and transfers, then restarts at zero', () => {
  const f = fixture(state(['bad-art', 'other']))
  f.candidate.items['bad-art']!.art = 0x612300af
  run(f)
  assert.deepEqual(f.candidate.list, ['other', 'bad-art'])
  assert.equal(f.candidate.count, 2)
  assert.equal(f.candidate.items['bad-art']!.location, 7)
  const start = f.calls.indexOf('write-art:bad-art')
  assert.deepEqual(f.calls.slice(start), [
    'write-art:bad-art',
    'location:bad-art',
    'check-remove:bad-art',
    'drop:bad-art',
    'arrange',
    'check-insert:bad-art',
    'transfer:bad-art:7',
    'read:0:other',
    'art:other',
    'read:1:bad-art',
    'art:bad-art',
  ])
  assert.equal(f.calls.filter(value => value.startsWith('count:')).length, 1)
})

test('ordinary boundaries are not exempt, and nonitem ART still receives the native unchanged write', () => {
  for (const location of [999, 1009, 1999, 2010]) {
    const f = fixture(state(['ordinary']))
    f.candidate.items.ordinary!.art = 0x612300af
    f.candidate.items.ordinary!.location = location
    run(f)
    assert.equal(f.calls.includes('drop:ordinary'), true)
    assert.equal(f.candidate.items.ordinary!.location, 7)
  }
  const f = fixture(state(['nonitem-art']))
  f.candidate.items['nonitem-art']!.art = 0x512330af
  f.candidate.items['nonitem-art']!.location = 1000
  run(f)
  assert.equal(f.candidate.items['nonitem-art']!.art, 0x512330af)
  assert.deepEqual(f.calls.slice(-3), ['art:nonitem-art', 'write-art:nonitem-art', 'location:nonitem-art'])
})

test('no-room arrangement is ignored; insertion failure and transfer veto decrease only cached ART count', () => {
  for (const outcome of ['weight', 'space', 'tech', 'transfer'] as const) {
    const f = fixture(state(['bad-art', 'other']))
    f.candidate.items['bad-art']!.art = 0x612300af
    if (outcome === 'transfer') f.candidate.items['bad-art']!.transfer = false
    else f.candidate.items['bad-art']!.insertion = { code: outcome === 'weight' ? 1 : outcome === 'space' ? 2 : 15 }
    f.host.stageArrangeInventory = () => {
      f.calls.push('arrange-no-room')
      return { kind: 'no-room', itemId: 'other' }
    }
    run(f)
    assert.deepEqual(f.candidate.list, ['other'])
    assert.equal(f.candidate.count, 1)
    assert.ok(f.calls.includes('arrange-no-room'))
    assert.ok(f.calls.includes('check-insert:bad-art'))
    assert.equal(f.calls.filter(value => value.startsWith('transfer:')).length, outcome === 'transfer' ? 1 : 0)
    assert.equal(f.calls.filter(value => value === 'art:other').length, 1)
    assert.equal(f.calls.filter(value => value.startsWith('write-count:')).length, 0)
  }
})

test('blocked removal diagnoses after ART write and restarts without drop or insertion', () => {
  const f = fixture(state(['blocked']))
  f.candidate.items.blocked!.art = 0x612300af
  f.candidate.items.blocked!.removeCode = 11
  run(f)
  assert.deepEqual(f.calls.slice(-7), [
    'art:blocked',
    'write-art:blocked',
    'location:blocked',
    'check-remove:blocked',
    'diagnostic:bad-inventory-art-cannot-remove:blocked',
    'read:0:blocked',
    'art:blocked',
  ])
  assert.deepEqual(f.candidate.list, ['blocked'])
  assert.equal(f.candidate.items.blocked!.art, 0x612310af)
})

test('capabilities are pinned before hooks and repeated visits see current candidate fields', () => {
  const f = fixture(state(['first', 'second'])),
    diagnose = f.host.stageDiagnostic,
    writeArt = f.host.stageInventoryArt
  f.candidate.items.first!.art = 0x612300af
  f.candidate.items.first!.removeCode = 11
  f.host.stageDiagnostic = value => {
    diagnose(value)
    f.host.readInventoryArt = () => {
      throw new Error('replaced capability must not run')
    }
    f.candidate.items.second!.art = 0x612300af
    f.candidate.items.second!.location = 2000
  }
  f.host.stageInventoryArt = (id, raw) => {
    writeArt(id, raw)
    if (id === 'second') f.candidate.items.first!.location = 1000
  }
  run(f)
  assert.equal(f.candidate.items.second!.art, 0x612310af)
  assert.deepEqual(
    f.calls.filter(value => value.startsWith('write-art:')),
    ['write-art:first', 'write-art:second'],
  )
})

test('actual ScriptDraft commits all repair effects together and rolls back a late participant fault', () => {
  const script = engine(),
    original = state(['broken', 'broken', 'ordinary'])
  original.items.broken!.found = false
  original.items.ordinary!.art = 0x612300af
  let live = original
  function prepare(fault = false) {
    return script.prepareDraft(draft => {
      const candidate = structuredClone(live),
        f = fixture(candidate),
        before = live
      draft.enlist({
        apply() {
          assert.equal(live === before, true, 'baseline reference')
          live = candidate
        },
        rollback() {
          live = before
        },
      })
      f.host.guard = action => draft.guard(action)
      run(f)
      if (fault)
        draft.enlist({
          apply() {
            throw new Error('late repair participant fault')
          },
          rollback() {},
        })
    })
  }
  const prepared = prepare()
  assert.equal(live === original, true)
  prepared.commit()
  assert.deepEqual(live.list, ['ordinary'])
  assert.equal(live.items.ordinary!.art, 0x612310af)
  assert.deepEqual(live.diagnostics, ['duplicate-entry:broken', 'missing-parent:broken'])
  prepared.rollback()
  assert.equal(live === original, true)
  assert.throws(() => prepare(true).commit(), /late repair participant fault/)
  assert.equal(live === original, true)
})

test('caught slot/ART/transfer failures poison prior staged writes rather than committing a partial repair', () => {
  const failures: ((host: Repair.OriginalInventoryRepairHost) => void)[] = [
    host => {
      host.stageArrayLength = () => {
        throw new Error('native array registration failed')
      }
    },
    host => {
      host.stageInventoryArt = () => {
        throw new Error('ART source changed')
      }
    },
    host => {
      host.stageTransferEx = () => {
        throw new Error('transfer hook failed')
      }
    },
    host => {
      host.stageCount = (() => 1) as unknown as typeof host.stageCount
    },
  ]
  for (const corrupt of failures) {
    const script = engine()
    let committed = false
    assert.throws(
      () =>
        script.prepareDraft(draft => {
          const f = activeBranch()
          f.host.guard = action => draft.guard(action)
          draft.enlist({
            apply() {
              committed = true
            },
            rollback() {
              committed = false
            },
          })
          corrupt(f.host)
          try {
            run(f)
          } catch {
            /* The draft remains poisoned even if gameplay catches it. */
          }
        }),
      /native array registration failed|ART source changed|transfer hook failed|staged effect must return no result/,
    )
    assert.equal(committed, false)
  }
})

test('every read/effect capability rejects thenables, consumes rejection, and poisons the actual draft', async () => {
  const names = [
    'readHolderType',
    'readCount',
    'readEntry',
    'stageEntry',
    'stageArrayLength',
    'stageCount',
    'readItemParent',
    'stageForceRemove',
    'readInventoryArt',
    'stageInventoryArt',
    'readInventoryLocation',
    'checkRemove',
    'stageDropNearby',
    'stageArrangeInventory',
    'checkInsert',
    'stageTransferEx',
    'stageDiagnostic',
  ] as const
  for (const key of names) {
    const script = engine()
    let committed = false
    assert.throws(
      () =>
        script.prepareDraft(draft => {
          const f = activeBranch()
          f.host.guard = action => draft.guard(action)
          draft.enlist({
            apply() {
              committed = true
            },
            rollback() {
              committed = false
            },
          })
          Object.assign(f.host, { [key]: () => Promise.reject(new Error('late async ' + key)) })
          try {
            run(f)
          } catch {
            /* Guard is still poisoned. */
          }
        }),
      /host capability must finish synchronously/,
      key,
    )
    assert.equal(committed, false, key)
  }
  await new Promise<void>(resolve => setImmediate(resolve))
})

test('bounded host validation rejects malformed fields, while revoked draft cannot even read the holder', () => {
  for (const value of [-1, 961, 0.5, NaN]) {
    const f = fixture(state([]))
    f.candidate.count = value
    assert.throws(() => run(f), /reviewed native inventory count/)
    assert.deepEqual(f.calls.slice(0, 1), ['holder'])
  }
  const malformed = fixture(state(['item']))
  malformed.host.readHolderType = () => 'Wall' as OriginalInventoryHolder
  assert.throws(() => run(malformed), /unreviewed inventory holder/)
  const script = engine(),
    f = fixture(state(['item'])),
    prepared = script.prepareDraft(draft => {
      f.host.guard = action => draft.guard(action)
    })
  assert.throws(() => run(f), /no longer active/)
  assert.equal(f.calls.length, 0)
  prepared.commit()
})
