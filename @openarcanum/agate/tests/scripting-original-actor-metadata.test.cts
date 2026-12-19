// SPDX-License-Identifier: GPL-3.0-or-later
// Real ScriptEngine with an explicitly owned transactional metadata host.
// This tests SDK dispatch, not Source actor/catalog/lease admission; the latter
// is covered separately by authority-original-actor-metadata.test.cts.
import type {
  ScriptDefinition,
  ScriptHost,
  ScriptTransactionDraft,
  ServerHandler,
} from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let Engine: typeof import('../dist-types/shared/scripting/ScriptEngine').default,
  api: typeof import('../dist-types/shared/scripting/ScriptApi')
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const out = await build({
    stdin: {
      contents: `
    export {default as Engine} from './@openarcanum/agate/src/shared/scripting/ScriptEngine';
    export * as api from './@openarcanum/agate/src/shared/scripting/ScriptApi';`,
      resolveDir: root,
      sourcefile: 'owned-scripting-actor-metadata.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(out.outputFiles[0]!.text, compiled.filename)
  ;({ Engine, api } = compiled.exports)
})
type Point = [number, number]
interface State {
  day: Point
  night: Point
  writes: { id: string; kind: 'day' | 'night'; first: number; second: number }[]
}
function fixture(
  handler: ServerHandler,
  options: {
    missing?: boolean
    result?: unknown
    reputationResult?: unknown
    lateFailure?: boolean
    child?: ServerHandler
  } = {},
) {
  const objects = new Map([
      ['pc', { id: 'pc', type: 'Pc' }],
      ['npc', { id: 'npc', type: 'Npc' }],
      ['scenery', { id: 'scenery', type: 'Scenery' }],
    ]),
    trace: string[] = [],
    messages: string[] = [],
    drafts: ScriptTransactionDraft[] = []
  let state: State = { day: [8, 9], night: [10, 11], writes: [] },
    engine: InstanceType<typeof Engine>
  const pending = new WeakMap<ScriptTransactionDraft, { before: State; after: State }>()
  const change = (draft: ScriptTransactionDraft) => {
    engine.assertDraft(draft)
    drafts.push(draft)
    let candidate = pending.get(draft)
    if (!candidate) {
      candidate = { before: state, after: structuredClone(state) }
      pending.set(draft, candidate)
      const selected = candidate
      let applied = false
      draft.enlist({
        preflightApply() {
          assert.equal(state === selected.before, true, 'owned metadata candidate is current')
        },
        apply() {
          state = selected.after
          applied = true
        },
        rollback() {
          if (applied) state = selected.before
        },
      })
    }
    return candidate.after
  }
  const metadata: NonNullable<ScriptHost['actorMetadata']> = {
    hasReputation(id, reputationId, draft) {
      engine.assertDraft(draft)
      drafts.push(draft)
      trace.push(`reputation:${id}:${reputationId}`)
      if (Object.hasOwn(options, 'reputationResult')) return options.reputationResult as boolean
      return id === 'pc' && reputationId === 1050
    },
    setStandpoint(id, kind, first, second, draft) {
      trace.push(`write:${id}:${kind}`)
      const candidate = change(draft)
      candidate.writes.push({ id, kind, first, second })
      // Owned host encodes the native words so dispatch and rollback can be
      // observed as bounded scalar state. Genuine Source cell packing has its
      // independent authoritative service tests; this is not an admission DTO.
      if (objects.get(id)?.type === 'Npc') candidate[kind] = [(second | (first >> 31)) >>> 0, first >>> 0]
      return options.result as void
    },
  }
  const definitions: ScriptDefinition[] = [
    { id: 'owned:1', name: 'Owned metadata dispatch', realm: 'server', entryPoints: { 0: handler } },
    ...(options.child
      ? [{ id: 'owned:2', name: 'Owned nested metadata', realm: 'server' as const, entryPoints: { 0: options.child } }]
      : []),
  ]
  engine = new Engine({
    seed: 12,
    resolver: { contentIdentity: 'owned-actor-metadata-sdk', resolve: id => definitions.find(row => row.id === id) },
    host: {
      getObject(id) {
        trace.push(`object:${id}`)
        return objects.get(id) ?? null
      },
      isOff: () => false,
      select: selector =>
        selector === 2 || selector === 3
          ? [objects.get('pc')!, objects.get('npc')!, objects.get('scenery')!]
          : selector === 6
            ? [objects.get('scenery')!]
            : [],
      ...(!options.missing ? { actorMetadata: metadata } : {}),
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      emitPresentation: effect => {
        assert.ok(effect.type === 'message')
        messages.push(effect.text)
      },
      ...(options.lateFailure
        ? {
            prepareFinalizedWorld: () => ({
              apply() {
                throw Error('owned late actor metadata failure')
              },
              rollback() {},
            }),
          }
        : {}),
    },
  })
  return {
    engine,
    trace,
    messages,
    drafts,
    get state() {
      return state
    },
    run: () => engine.prepare({ scriptId: 'owned:1', attacheeId: 'npc', playerId: 'pc' }),
  }
}
function publish(transaction: ReturnType<InstanceType<typeof Engine>['prepare']>) {
  transaction.commit()
  transaction.flushEffects()
}

test('raw45/46 resolve scalar object then both signed operands before forwarding every actual type in order', t => {
  let f: ReturnType<typeof fixture>
  f = fixture(ctx => {
    f.trace.length = 0
    const first = {
        kind: 'number-reference' as const,
        get value() {
          f.trace.push('first')
          return -3
        },
      },
      second = {
        kind: 'number-reference' as const,
        get value() {
          f.trace.push('second')
          return 17
        },
      }
    ctx.game.actions.setDayStandpoint(ctx.attachee, first, second)
    assert.deepEqual(f.trace, ['object:npc', 'first', 'second', 'write:npc:day'])
    const scenery = ctx.game.select(6).objects[0]!
    f.trace.length = 0
    ctx.game.actions.setNightStandpoint(ctx.playerObject, 90121, 84168)
    ctx.game.actions.setNightStandpoint(ctx.attachee, 90121, 84168)
    ctx.game.actions.setNightStandpoint(scenery, 90121, 84168)
    assert.deepEqual(f.trace, [
      'object:pc',
      'write:pc:night',
      'object:npc',
      'write:npc:night',
      'object:scenery',
      'write:scenery:night',
    ])
    return api.flow.runDefault()
  })
  t.after(() => f.engine.dispose())
  const before = f.state,
    script = f.engine.snapshot(),
    tx = f.run()
  assert.equal(f.state === before, true)
  assert.deepEqual(f.state.day, [8, 9])
  tx.commit()
  assert.deepEqual(f.state.day, [0xffffffff, 0xfffffffd])
  assert.deepEqual(f.state.night, [84168, 90121])
  assert.deepEqual(
    f.state.writes.map(row => [row.id, row.kind, row.first, row.second]),
    [
      ['npc', 'day', -3, 17],
      ['pc', 'night', 90121, 84168],
      ['npc', 'night', 90121, 84168],
      ['scenery', 'night', 90121, 84168],
    ],
  )
  assert.equal(
    f.drafts.every(draft => draft === f.drafts[0]),
    true,
  )
  tx.rollback()
  assert.equal(f.state === before, true)
  assert.deepEqual(f.engine.snapshot(), script)
})

test('the typed standpoint SDK maps [high,low] to raw signed operands and nested scripts keep one active draft', t => {
  const f = fixture(
    ctx => {
      ctx.game.setStandpoint(ctx.attachee!, 'day', [84168, 90122])
      ctx.game.call('owned:2')
      assert.equal(ctx.game.hasReputation(ctx.playerObject, 1050), true)
      return api.flow.runDefault()
    },
    {
      child: ctx => {
        ctx.game.setStandpoint(ctx.attachee!, 'night', [17, -3])
        return api.flow.runDefault()
      },
    },
  )
  t.after(() => f.engine.dispose())
  publish(f.run())
  assert.deepEqual(
    f.state.writes.map(row => [row.kind, row.first, row.second]),
    [
      ['day', 90122, 84168],
      ['night', -3, 17],
    ],
  )
  assert.deepEqual(
    [f.state.day, f.state.night],
    [
      [84168, 90122],
      [0xffffffff, 0xfffffffd],
    ],
  )
  assert.equal(f.drafts.length, 3)
  assert.equal(
    f.drafts.every(draft => draft === f.drafts[0]),
    true,
  )
})

test('raw standpoint NULL/nil/empty refuse after numeric operands and multiple objects are explicitly unsupported', t => {
  for (const mode of ['null', 'focus', 'empty'] as const) {
    let f: ReturnType<typeof fixture>
    f = fixture(ctx => {
      f.trace.length = 0
      const first = {
          kind: 'number-reference' as const,
          get value() {
            f.trace.push('first')
            return 1
          },
        },
        second = {
          kind: 'number-reference' as const,
          get value() {
            f.trace.push('second')
            return 2
          },
        }
      ctx.game.actions.setDayStandpoint(
        mode === 'null' ? null : ctx.game.select(mode === 'focus' ? 10 : 4),
        first,
        second,
      )
    })
    t.after(() => f.engine.dispose())
    assert.throws(() => f.run(), /standpoints are unavailable/)
    assert.deepEqual(f.trace, ['first', 'second'])
    assert.deepEqual(f.state.writes, [])
  }
  const multiple = fixture(ctx => {
    ctx.game.actions.setNightStandpoint(ctx.game.select(2), 91, 84)
  })
  t.after(() => multiple.engine.dispose())
  assert.throws(() => multiple.run(), /one object, not a quantified set/)
  assert.deepEqual(multiple.state.writes, [])
  const invalid = fixture(
    ctx => {
      ctx.shared.variable(1).value = 7
      try {
        ctx.game.actions.setDayStandpoint(ctx.game.select(4), {} as any, 2)
      } catch {
        /* invalid operands poison even an empty producer */
      }
      return api.flow.runDefault()
    },
    { missing: true },
  )
  t.after(() => invalid.engine.dispose())
  const before = invalid.engine.snapshot()
  assert.throws(() => invalid.run(), /numeric operand/)
  assert.deepEqual(invalid.engine.snapshot(), before)
})

test('condition33 preserves nonempty all/any semantics, forwards non-PC false facts and never invents null reputation', t => {
  const f = fixture(ctx => {
    assert.equal(ctx.game.conditions.objHasReputation(ctx.playerObject, 1050), true)
    assert.equal(ctx.game.conditions.objHasReputation(ctx.attachee, 1050), false)
    assert.equal(ctx.game.conditions.objHasReputation(ctx.game.select(2), 1050), false)
    assert.equal(ctx.game.conditions.objHasReputation(ctx.game.select(3), 1050), true)
    assert.equal(ctx.game.conditions.objHasReputation(ctx.game.select(4), 1050), false)
    assert.equal(ctx.game.conditions.objHasReputation(ctx.game.select(5), 1050), false)
    return api.flow.runDefault()
  })
  t.after(() => f.engine.dispose())
  publish(f.run())
  assert.equal(f.trace.includes('reputation:npc:1050'), true)
  assert.equal(f.trace.includes('reputation:scenery:1050'), true)
  const nil = fixture(ctx => {
    ctx.game.conditions.objHasReputation(ctx.game.select(10), 1050)
  })
  t.after(() => nil.engine.dispose())
  assert.throws(() => nil.run(), /reputation is unavailable/)
  const numeric = fixture(ctx => {
    ctx.game.conditions.objHasReputation(ctx.game.select(4), {} as any)
  })
  t.after(() => numeric.engine.dispose())
  assert.throws(() => numeric.run(), /numeric operand/)
})

test('missing capabilities and typed SDK operand/result guards poison caught attempts and discard earlier effects', t => {
  const handlers: { action: ServerHandler; options?: Parameters<typeof fixture>[1]; error: RegExp }[] = [
    {
      action: ctx => {
        ctx.game.actions.setDayStandpoint(ctx.playerObject, 1, 2)
      },
      options: { missing: true },
      error: /standpoints are unavailable/,
    },
    {
      action: ctx => {
        ctx.game.hasReputation(ctx.attachee, 1050)
      },
      options: { missing: true },
      error: /reputation is unavailable/,
    },
    {
      action: ctx => {
        ctx.game.setStandpoint(ctx.attachee!, 'dawn' as any, [1, 2])
      },
      error: /day\/night standpoint/,
    },
    {
      action: ctx => {
        ctx.game.setStandpoint(ctx.attachee!, 'day', [1] as any)
      },
      error: /day\/night standpoint/,
    },
    {
      action: ctx => {
        ctx.game.setStandpoint(ctx.attachee!, 'day', [1, 0x80000000])
      },
      error: /integer|32|range/i,
    },
    {
      action: ctx => {
        ctx.game.setStandpoint(null as any, 'day', [1, 2])
      },
      error: /present object/,
    },
    {
      action: ctx => {
        ctx.game.actions.setDayStandpoint(ctx.attachee, 1, 2)
      },
      options: { result: true },
      error: /synchronously without a result/,
    },
    {
      action: ctx => {
        ctx.game.hasReputation(ctx.playerObject, 1050)
      },
      options: { reputationResult: 1 },
      error: /boolean/,
    },
  ]
  for (const row of handlers) {
    const f = fixture(ctx => {
      ctx.shared.variable(1).value = 8
      ctx.game.random(1, 100)
      ctx.ui.message('pending metadata')
      try {
        row.action(ctx)
      } catch {
        /* script authors cannot rescue host/SDK faults */
      }
      return api.flow.runDefault()
    }, row.options)
    t.after(() => f.engine.dispose())
    const before = f.state,
      script = f.engine.snapshot()
    assert.throws(() => f.run(), row.error)
    assert.equal(f.state === before, true)
    assert.deepEqual(f.engine.snapshot(), script)
    assert.deepEqual(f.messages, [])
  }
})

test('asynchronous metadata results are rejected synchronously and cannot commit staged writes or readings', async t => {
  for (const kind of ['write', 'read'] as const) {
    const f = fixture(
      ctx => {
        if (kind === 'write') ctx.game.actions.setNightStandpoint(ctx.attachee, 7, 6)
        else ctx.game.hasReputation(ctx.playerObject, 1050)
        return api.flow.runDefault()
      },
      kind === 'write' ? { result: Promise.resolve() } : { reputationResult: Promise.resolve(true) },
    )
    t.after(() => f.engine.dispose())
    const before = f.state,
      script = f.engine.snapshot()
    assert.throws(() => f.run(), /synchron|boolean/i)
    assert.equal(f.state === before, true)
    assert.deepEqual(f.engine.snapshot(), script)
  }
  await Promise.resolve()
})

test('a late common participant failure reverses metadata, RNG/script data and messages together', t => {
  const f = fixture(
    ctx => {
      ctx.game.actions.setDayStandpoint(ctx.attachee, 90121, 84168)
      ctx.game.setStandpoint(ctx.attachee!, 'night', [84169, 90122])
      ctx.shared.variable(2).value = 99
      ctx.game.random(1, 100)
      ctx.ui.message('pending metadata')
      return api.flow.runDefault()
    },
    { lateFailure: true },
  )
  t.after(() => f.engine.dispose())
  const before = f.state,
    script = f.engine.snapshot(),
    tx = f.run()
  assert.throws(() => tx.commit(), /owned late actor metadata failure/)
  assert.equal(f.state === before, true)
  assert.deepEqual(f.engine.snapshot(), script)
  assert.deepEqual(f.messages, [])
})
