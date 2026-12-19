// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored trusted-host invocation checks; no retail tile grant.
import type {
  JsonObject,
  ScriptCopiedHeader,
  ScriptDefinition,
  ScriptHost,
  ScriptInvocation,
  ScriptPresentation,
  ScriptTransactionDraft,
  ServerHandler,
} from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let Engine: typeof import('../dist-types/shared/scripting/ScriptEngine').default
let flow: typeof import('../dist-types/shared/scripting/ScriptApi').flow
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    stdin: {
      contents:
        "export {default as Engine} from './shared/scripting/ScriptEngine'; export {flow} from './shared/scripting/ScriptApi'",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-copied-script-header.ts',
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
  Engine = compiled.exports.Engine
  flow = compiled.exports.flow
})
const definition = (id: string, handler: ServerHandler, fields: Partial<ScriptDefinition> = {}): ScriptDefinition =>
  ({ id, name: id, realm: 'server', entryPoints: { 0: handler }, ...fields }) as ScriptDefinition
const header = (scriptId = 'owned:tile', flags = 0x80000001, counters = [1, 2, 3, 255]): ScriptCopiedHeader => ({
  scriptId,
  flags,
  counters,
})
const invocation = (scriptId = 'owned:tile', triggererId = 'pc'): ScriptInvocation => ({
  scriptId,
  attachmentPoint: 1,
  triggererId,
  attacheeId: null,
  extraId: null,
  playerId: 'pc',
})
function fixture(definitions: ScriptDefinition[]) {
  const catalog = new Map(definitions.map(value => [value.id, value])),
    messages: ScriptPresentation[] = [],
    off = new Map<string, boolean>()
  const host: ScriptHost = {
    getObject: id =>
      ['pc', 'npc'].includes(id) ? { id, type: id === 'pc' ? 'Pc' : 'Npc', mapId: 'owned', location: [3, 4] } : null,
    isOff: id => off.get(id) ?? false,
    emitPresentation: effect => messages.push(effect),
    prepareObjectWrites: writes => {
      const before = new Map(off)
      return {
        apply() {
          for (const row of writes) off.set(row.targetId, row.off)
        },
        rollback() {
          off.clear()
          for (const [id, value] of before) off.set(id, value)
        },
      }
    },
  }
  const engine = new Engine({
    host,
    resolver: { contentIdentity: 'owned-copied-headers-v1', resolve: id => catalog.get(id) },
    seed: 12345,
  })
  return { engine, host, catalog, messages, off }
}

test('copied headers supply actual bits and byte counters with null attachee and extra for both critter triggerers', () => {
  const seen: (string | number | boolean)[][] = [],
    supplied = header()
  const f = fixture([
    definition(
      'owned:tile',
      ctx => {
        seen.push([
          ctx.triggerer!.id,
          ctx.attachee === null,
          ctx.extra === null,
          ctx.attachment.id,
          ctx.attachment.flag(31).value,
          ctx.attachment.flag(0).value,
          ...[0, 1, 2, 3].map(index => ctx.attachment.counter(index).value),
          Object.hasOwn(ctx.game, 'invokeWithHeader'),
        ])
        return flow.runDefault()
      },
      { template: { flags: 0, counters: [9, 9, 9, 9] } },
    ),
  ])
  for (const id of ['pc', 'npc']) {
    const tx = f.engine.prepareWithHeader(invocation('owned:tile', id), supplied)
    assert.equal(tx.runDefault, true)
    assert.equal(Object.keys(tx.candidate.attachments).length, 0)
    tx.commit()
  }
  assert.equal(seen.length, 2)
  assert.equal(seen[0]!.join('|'), 'pc|true|true||1|1|1|2|3|255|false')
  assert.equal(seen[1]!.join('|'), 'npc|true|true||1|1|1|2|3|255|false')
  assert.equal(supplied.flags, 0x80000001)
  assert.equal(supplied.counters.join(','), '1,2,3,255')
  assert.equal(Object.keys(f.engine.snapshot().attachments).length, 0)
})

test('independent copied calls discard header changes and start fresh attachment-schema data without touching a physical binding', () => {
  const seen: number[][] = [],
    supplied = header()
  const f = fixture([
    definition(
      'owned:tile',
      ctx => {
        seen.push([ctx.attachment.counter(0).value, ctx.attachment.flag(31).value, ctx.attachment.data.owned as number])
        ctx.attachment.counter(0).value = 99
        ctx.attachment.flag(31).value = 0
        ctx.attachment.data.owned = 100
        ctx.attachment.remove()
        return flow.skipDefault()
      },
      {
        attachmentSchema: {
          version: 1,
          defaults: { owned: 7 },
          validate: (value): value is JsonObject =>
            value !== null && typeof value === 'object' && typeof Reflect.get(value, 'owned') === 'number',
        },
      },
    ),
  ])
  f.engine.registerAttachment('npc#1', {
    scriptId: 'owned:tile',
    flags: 8,
    counters: [91, 92, 93, 94],
    data: { owned: 55 },
  })
  const tx = f.engine.prepareDraft(draft => {
    assert.equal(draft.invokeWithHeader(invocation(), supplied), false)
    assert.equal(draft.invokeWithHeader(invocation(), supplied), false)
    return true
  })
  assert.equal(seen.map(row => row.join(',')).join('|'), '1,1,7|1,1,7')
  assert.equal(tx.candidate.attachments['npc#1']!.flags, 8)
  assert.equal(tx.candidate.attachments['npc#1']!.data.owned, 55)
  tx.commit()
  const physical = f.engine.binding('npc#1')!
  assert.equal(physical.scriptId, 'owned:tile')
  assert.equal(physical.counters.join(','), '91,92,93,94')
  assert.equal(physical.flags, 8)
  assert.equal(physical.data.owned, 55)
  assert.equal(supplied.counters[0], 1)
})

test('nested copied invocations have fresh locals and data while seeing earlier shared writes in the same draft', () => {
  const rows: number[][] = [],
    supplied = header(),
    f = fixture([
      definition(
        'owned:tile',
        ctx => {
          const nested = ctx.shared.variable(1).value === 1
          rows.push([
            nested ? 1 : 0,
            ctx.localNumber(0).value,
            ctx.localObject(0).value === null ? 1 : 0,
            ctx.attachment.counter(0).value,
            ctx.attachment.data.owned as number,
          ])
          if (!nested) {
            ctx.localNumber(0).value = 71
            ctx.localObject(0).value = ctx.triggerer
            ctx.attachment.counter(0).value = 88
            ctx.attachment.data.owned = 99
            ctx.shared.variable(1).value = 1
            ctx.game.adjustGold(ctx.triggerer, 1)
            assert.equal(ctx.localNumber(0).value, 71)
            assert.equal(ctx.localObject(0).value!.id, 'pc')
            assert.equal(ctx.attachment.counter(0).value, 88)
            assert.equal(ctx.attachment.data.owned, 99)
          } else ctx.shared.variable(2).value = 42
          return flow.runDefault()
        },
        {
          attachmentSchema: {
            version: 1,
            defaults: { owned: 7 },
            validate: (value): value is JsonObject =>
              value !== null && typeof value === 'object' && typeof Reflect.get(value, 'owned') === 'number',
          },
        },
      ),
    ])
  // Owned draft-aware currency seam only: this is not a retail Gold rule.
  f.host.currency = {
    amount: () => 0,
    transfer() {},
    adjust(_id, _amount, draft) {
      assert.equal(draft.invokeWithHeader(invocation(), supplied), true)
    },
  }
  const tx = f.engine.prepareWithHeader(invocation(), supplied)
  assert.equal(rows.map(row => row.join(',')).join('|'), '0,0,1,1,7|1,0,1,1,7')
  assert.equal(f.engine.snapshot().shared.variables['owned:2'], undefined)
  tx.commit()
  assert.equal(f.engine.snapshot().shared.variables['owned:2'], 42)
  assert.equal(Object.keys(f.engine.snapshot().attachments).length, 0)
})

test('normal nested direct calls retain definition templates rather than inheriting the caller copied header', () => {
  const rows: number[][] = []
  const f = fixture([
    definition('owned:tile', ctx => {
      rows.push([ctx.attachment.counter(0).value, ctx.attachment.flag(1).value])
      ctx.game.call('owned:callee')
      return flow.runDefault()
    }),
    definition(
      'owned:callee',
      ctx => {
        rows.push([ctx.attachment.counter(0).value, ctx.attachment.flag(1).value])
      },
      { template: { flags: 2, counters: [44, 45, 46, 47] } },
    ),
  ])
  f.engine.prepareWithHeader(invocation(), header('owned:tile', 0, [11, 12, 13, 14])).commit()
  assert.equal(rows.map(row => row.join(',')).join('|'), '11,0|44,1')
  assert.equal(Object.keys(f.engine.snapshot().attachments).length, 0)
})

test('shared player module data RNG timers and presentation still commit together while copied data is ephemeral', () => {
  const f = fixture([
    definition(
      'owned:tile',
      ctx => {
        ctx.shared.variable(3).value += 2
        ctx.player.variable(4).value += 3
        ctx.data.calls = (ctx.data.calls as number) + 1
        ctx.attachment.data.ephemeral = 9
        ctx.game.random(1, 100)
        ctx.game.schedule('owned:later', 2)
        ctx.ui.message('committed copied invocation')
        return flow.runDefault()
      },
      {
        dataSchema: {
          version: 1,
          defaults: { calls: 0 },
          validate: (value): value is JsonObject =>
            value !== null && typeof value === 'object' && Number.isInteger(Reflect.get(value, 'calls')),
        },
      },
    ),
    definition('owned:later', () => {}),
  ])
  const before = f.engine.snapshot(),
    tx = f.engine.prepareWithHeader(invocation(), header())
  assert.equal(f.engine.snapshot().rng, before.rng)
  assert.equal(f.messages.length, 0)
  assert.equal(tx.candidate.scheduled.length, 1)
  assert.equal(Object.keys(tx.candidate.scheduled[0]!.invocation!).includes('copiedHeader'), false)
  tx.commit()
  const saved = f.engine.snapshot()
  assert.equal(saved.shared.variables['owned:3'], 2)
  assert.equal(saved.players.pc!.variables['owned:4'], 3)
  assert.equal(saved.data['owned:tile']!.value.calls, 1)
  assert.equal(saved.rng === before.rng, false)
  assert.equal(saved.scheduled.length, 1)
  assert.equal(Object.keys(saved.attachments).length, 0)
  assert.equal(f.messages.length, 0)
  tx.flushEffects()
  assert.equal(f.messages.length, 1)
})

test('late host failure rolls back copied-call shared state RNG timers Off writes and messages atomically', () => {
  const f = fixture([
    definition('owned:tile', ctx => {
      ctx.shared.flag(5).value = 1
      ctx.game.random(1, 100)
      ctx.game.schedule('owned:later', 1)
      ctx.game.toggleOff({ id: 'npc' }, true)
      ctx.ui.message('must not escape')
      return flow.runDefault()
    }),
    definition('owned:later', () => {}),
  ])
  const before = f.engine.snapshot(),
    tx = f.engine.prepareDraft(draft => {
      draft.invokeWithHeader(invocation(), header())
      draft.enlist({
        apply() {
          throw Error('owned late default failure')
        },
        rollback() {},
      })
    })
  assert.throws(() => tx.commit(), /owned late default failure/)
  const after = f.engine.snapshot()
  assert.equal(after.rng, before.rng)
  assert.equal(after.nextCall, before.nextCall)
  assert.equal(after.scheduled.length, 0)
  assert.equal(after.shared.flags['owned:5'], undefined)
  assert.equal(f.off.get('npc'), undefined)
  assert.equal(f.messages.length, 0)
  assert.equal(Object.keys(after.attachments).length, 0)
})

test('caught copied-call faults poison the enclosing draft and preserve earlier installed state', () => {
  const f = fixture([
    definition('owned:tile', ctx => {
      ctx.shared.variable(6).value = 12
      ctx.ui.message('pending')
      throw Error('owned tile fault')
    }),
  ])
  assert.throws(
    () =>
      f.engine.prepareDraft(draft => {
        draft.setSharedFlag('owned', 1, 1)
        try {
          draft.invokeWithHeader(invocation(), header())
        } catch {}
      }),
    /owned tile fault/,
  )
  assert.equal(f.engine.snapshot().shared.flags['owned:1'], undefined)
  assert.equal(f.engine.snapshot().shared.variables['owned:6'], undefined)
  assert.equal(f.messages.length, 0)
})

test('copied header capture rejects malformed counters accessors hidden keys and proxy data without invoking getters', () => {
  let reads = 0,
    calls = 0
  const f = fixture([
      definition('owned:tile', () => {
        calls++
      }),
    ]),
    raw = header()
  const bad: unknown[] = [
    null,
    {},
    { ...raw, flags: -1 },
    { ...raw, flags: 0x100000000 },
    { ...raw, scriptId: '' },
    { ...raw, counters: [1, 2, 3] },
    { ...raw, counters: [1, 2, 3, 4, 5] },
    { ...raw, counters: [1, 2, 3, 256] },
    { ...raw, counters: [1, 2, 3, -1] },
    { ...raw, counters: [1, 2, 3, 0.5] },
    { ...raw, counters: Array(4) },
    Object.defineProperty({ ...raw }, 'hidden', { value: true }),
    {
      ...raw,
      get flags() {
        reads++
        return 1
      },
    },
    new Proxy(raw, {}),
  ]
  const counters = [1, 2, 3, 4]
  Object.defineProperty(counters, '2', {
    get() {
      reads++
      return 3
    },
  })
  bad.push({ ...raw, counters }, { ...raw, counters: new Proxy([1, 2, 3, 4], {}) })
  for (const value of bad) assert.throws(() => f.engine.prepareWithHeader(invocation(), value as ScriptCopiedHeader))
  assert.equal(reads, 0)
  assert.equal(calls, 0)
  assert.equal(Object.keys(f.engine.snapshot().attachments).length, 0)
})

test('copied path rejects every attachmentId field including empty and undefined without changing ordinary attached invocation', () => {
  let calls = 0
  const f = fixture([
    definition('owned:tile', () => {
      calls++
      return flow.runDefault()
    }),
  ])
  f.engine.registerAttachment('npc#1', { scriptId: 'owned:tile', flags: 1, counters: [2, 3, 4, 5] })
  for (const attachmentId of ['', undefined, null, 'npc#1']) {
    assert.throws(
      () => f.engine.prepareWithHeader({ ...invocation(), attachmentId } as ScriptInvocation, header()),
      /physical attachment/,
    )
  }
  const inherited = Object.assign(Object.create({ attachmentId: undefined }), invocation()) as ScriptInvocation
  assert.throws(() => f.engine.prepareWithHeader(inherited, header()), /physical attachment/)
  assert.equal(calls, 0)
  const tx = f.engine.prepare({ ...invocation(), attachmentId: 'npc#1' })
  assert.equal(tx.runDefault, true)
  tx.commit()
  assert.equal(calls, 1)
  assert.equal(f.engine.binding('npc#1')!.counters.join(','), '2,3,4,5')
})

test('header identity missing modules and invalid nested calls cannot leak pending world writes', () => {
  const f = fixture([definition('owned:tile', () => flow.runDefault()), definition('owned:other', () => {})])
  for (const [call, copied] of [
    [invocation(), header('owned:other')],
    [invocation('owned:missing'), header('owned:missing')],
  ] as const) {
    assert.throws(
      () =>
        f.engine.prepareDraft(draft => {
          draft.setSharedFlag('owned', 9, 1)
          try {
            draft.invokeWithHeader(call, copied)
          } catch {}
        }),
      /differs|unavailable/,
    )
    assert.equal(f.engine.snapshot().shared.flags['owned:9'], undefined)
  }
})

test('copied run-default skip-default auto-removal and replacement are discarded rather than persisted', () => {
  const seen: number[] = [],
    finalScripts: string[] = []
  const f = fixture([
    definition(
      'owned:tile',
      ctx => {
        seen.push(ctx.attachment.counter(3).value)
        ctx.attachment.replace('owned:other')
        return ctx.attachment.flag(0).value ? flow.runDefault() : flow.skipDefault()
      },
      { scriptFlags: 4 },
    ),
    definition('owned:other', () => {}),
  ])
  for (const flags of [1, 0]) {
    const copied = header('owned:tile', flags),
      tx = f.engine.prepareDraft(draft =>
        draft.invokeWithHeader(invocation(), copied, final => {
          finalScripts.push(final.scriptId)
        }),
      )
    assert.equal(tx.runDefault, flags === 1)
    tx.commit()
    assert.equal(copied.scriptId, 'owned:tile')
    assert.equal(copied.flags, flags)
    assert.equal(copied.counters[3], 255)
  }
  assert.equal(seen.join(','), '255,255')
  assert.equal(Object.keys(f.engine.snapshot().attachments).length, 0)
  assert.equal(
    finalScripts.join(','),
    'owned:other,owned:other',
    'explicit replacement is observed after automatic removal',
  )
})

test('expired copied invocation capability is rejected and a fresh call retains normal world isolation', () => {
  let retained: ScriptTransactionDraft | undefined
  const definitions = [
      definition('owned:tile', ctx => {
        ctx.shared.variable(10).value++
      }),
    ],
    f = fixture(definitions),
    other = fixture(definitions)
  const tx = f.engine.prepareDraft(draft => {
    retained = draft
    draft.invokeWithHeader(invocation(), header())
  })
  assert.throws(() => retained!.invokeWithHeader(invocation(), header()), /no longer active/)
  tx.commit()
  assert.equal(f.engine.snapshot().shared.variables['owned:10'], 1)
  assert.equal(other.engine.snapshot().shared.variables['owned:10'], undefined)
  other.engine.prepareWithHeader(invocation(), header()).commit()
  assert.equal(other.engine.snapshot().shared.variables['owned:10'], 1)
  assert.equal(f.engine.snapshot().shared.variables['owned:10'], 1)
})

test('trusted final observer sees the detached frozen changed header while all copied bytes remain uninstalled', () => {
  const supplied = header(),
    seen: Readonly<ScriptCopiedHeader>[] = []
  const f = fixture([
    definition('owned:tile', ctx => {
      ctx.attachment.flag(31).value = 0
      ctx.attachment.flag(4).value = 1
      ctx.attachment.counter(0).value = 77
      ctx.attachment.counter(3).value = -1
      ctx.attachment.remove()
      ctx.shared.variable(11).value = 20
      return flow.runDefault()
    }),
  ])
  let dirty = false
  const tx = f.engine.prepareDraft(draft =>
    draft.invokeWithHeader(invocation(), supplied, final => {
      seen.push(final)
      assert.equal(Object.isFrozen(final), true)
      assert.equal(Object.isFrozen(final.counters), true)
      assert.equal(Reflect.set(final, 'flags', 0), false)
      assert.equal(Reflect.set(final.counters, '0', 0), false)
      assert.equal(final.scriptId, '')
      assert.equal(final.flags, 17)
      assert.equal(final.counters.join(','), '77,2,3,255')
      // Owned stand-in for the caller's dirty marker, enlisted in the SAME draft.
      const before = dirty
      draft.enlist({
        apply() {
          dirty = true
        },
        rollback() {
          dirty = before
        },
      })
    }),
  )
  assert.equal(tx.runDefault, true)
  assert.equal(seen.length, 1)
  assert.equal(dirty, false)
  assert.equal(supplied.scriptId, 'owned:tile')
  assert.equal(supplied.flags, 0x80000001)
  assert.equal(supplied.counters.join(','), '1,2,3,255')
  tx.commit()
  assert.equal(dirty, true)
  assert.equal(f.engine.snapshot().shared.variables['owned:11'], 20)
  assert.equal(Object.keys(f.engine.snapshot().attachments).length, 0)
})

test('observer failure or asynchronous result poisons the whole candidate even when the host catches the error', () => {
  for (const mode of ['throw', 'promise', 'value'] as const) {
    const f = fixture([
        definition('owned:tile', ctx => {
          ctx.shared.flag(12).value = 1
          ctx.game.random(1, 100)
          ctx.ui.message('pending observer')
          return flow.skipDefault()
        }),
      ]),
      before = f.engine.snapshot()
    const observe = (() => {
      if (mode === 'throw') throw Error('owned observer failure')
      if (mode === 'promise') return Promise.resolve()
      return true
    }) as unknown as (header: Readonly<ScriptCopiedHeader>) => void
    assert.throws(
      () =>
        f.engine.prepareDraft(draft => {
          try {
            draft.invokeWithHeader(invocation(), header(), observe)
          } catch {}
        }),
      /observer failure|finish synchronously/,
    )
    assert.equal(f.engine.snapshot().rng, before.rng)
    assert.equal(f.engine.snapshot().shared.flags['owned:12'], undefined)
    assert.equal(f.messages.length, 0)
    assert.equal(Object.keys(f.engine.snapshot().attachments).length, 0)
  }
})

test('observer runs after successful skip-default and auto-removal but never after a script fault', () => {
  const seen: string[] = []
  const f = fixture([
    definition('owned:tile', () => flow.skipDefault(), { scriptFlags: 4 }),
    definition('owned:failure', () => {
      throw Error('owned failed before return')
    }),
  ])
  const tx = f.engine.prepareDraft(draft => {
    assert.equal(
      draft.invokeWithHeader(invocation(), header(), final => {
        seen.push(final.scriptId)
      }),
      false,
    )
  })
  tx.commit()
  assert.equal(seen.length, 1)
  assert.equal(seen[0], '')
  assert.throws(
    () =>
      f.engine.prepareDraft(draft => {
        draft.invokeWithHeader(invocation('owned:failure'), header('owned:failure'), () => {
          seen.push('fault returned')
        })
      }),
    /failed before return/,
  )
  assert.equal(seen.length, 1)
})

test('object resolution cannot race a copied invocation into physical attachment writeback', () => {
  let calls = 0
  const f = fixture([
    definition('owned:tile', ctx => {
      calls++
      ctx.attachment.counter(0).value = 90
    }),
  ])
  f.engine.registerAttachment('npc#1', { scriptId: 'owned:tile', flags: 2, counters: [3, 4, 5, 6] })
  const call = invocation(),
    getObject = f.host.getObject
  f.host.getObject = (id, draft) => {
    call.attachmentId = 'npc#1'
    return getObject(id, draft)
  }
  assert.throws(() => f.engine.prepareWithHeader(call, header()), /physical attachment/)
  assert.equal(calls, 0)
  assert.equal(f.engine.binding('npc#1')!.counters.join(','), '3,4,5,6')
})
