// SPDX-License-Identifier: GPL-3.0-or-later
// Native SCR71: FIRST44B960 twice -> LOCATION441AE0 -> unsigned4B96F0
// -> low DWORD44BB50. Authored ScriptEngine host tests; no retail scene claim.
import type {
  ScriptDefinition,
  ScriptHost,
  ScriptObject,
  ScriptOperand,
  NumberReference,
  ServerScriptContext,
} from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let Engine: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    out = await build({
      stdin: {
        contents: "export {default as Engine} from './@openarcanum/agate/src/shared/scripting/ScriptEngine'",
        resolveDir: root,
        sourcefile: 'owned-native-distance.ts',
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
  Engine = compiled.exports.Engine
})
type Pose = { type: 'Pc' | 'Npc'; mapId?: string; location?: readonly [number, number] }
function fixture() {
  const player: Pose = { type: 'Pc', mapId: 'owned', location: [84132, 90220] },
    first: Pose = { type: 'Npc', mapId: 'owned', location: [84164, 90219] },
    second: Pose = { type: 'Npc', mapId: 'owned', location: [84183, 90240] },
    models = new Map<string, Pose>([
      ['0', player],
      ['16086.json', player],
      ['first', first],
      ['second', second],
    ]),
    selections = new Map<number, string[]>(),
    trace: string[] = [],
    effects: unknown[] = []
  let handler: (ctx: ServerScriptContext) => void = () => {},
    travelApplications = 0
  const view = (id: string): ScriptObject | null => {
    const row = models.get(id)
    return row
      ? {
          id,
          type: row.type,
          ...(row.mapId === undefined ? {} : { mapId: row.mapId }),
          ...(row.location === undefined ? {} : { location: row.location }),
        }
      : null
  }
  const host: ScriptHost = {
    getObject(id) {
      trace.push(id)
      return view(id)
    },
    isOff() {
      return false
    },
    select(selector) {
      return (selections.get(selector) ?? []).map(id => view(id)!)
    },
    prepareObjectWrites() {
      return { apply() {}, rollback() {} }
    },
    prepareTeleports(writes) {
      const rows = writes.map(write => ({ row: models.get(write.targetId)!, write }))
      return {
        apply() {
          for (const { row, write } of rows) {
            row.mapId = String(write.mapId)
            row.location = [...write.location] as [number, number]
          }
          travelApplications++
        },
        rollback() {},
      }
    },
    emitPresentation(value) {
      effects.push(value)
    },
  }
  const definition: ScriptDefinition = {
      id: 'owned:distance',
      name: 'Native distance',
      realm: 'server',
      entryPoints: {
        0(ctx) {
          ctx.at(5, 'distanceBetween', 71)
          handler(ctx)
        },
      },
    },
    engine = new Engine({
      host,
      seed: 7,
      randomProfile: 'original-lcg15-v1',
      resolver: {
        contentIdentity: 'owned-native-distance',
        resolve: (id: string) => (id === definition.id ? definition : undefined),
      },
    })
  const invoke = (body: typeof handler) => {
    handler = body
    return engine.prepare({ scriptId: definition.id, attacheeId: 'first', triggererId: 'second', playerId: '0' })
  }
  const prime = invoke(() => {})
  prime.commit()
  prime.flushEffects()
  return {
    engine,
    models,
    player,
    first,
    second,
    selections,
    trace,
    effects,
    view,
    invoke,
    travelApplications: () => travelApplications,
  }
}
function publish(tx: any) {
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
}
function destination(onWrite: (value: number) => void): NumberReference {
  return {
    kind: 'number-reference',
    get value() {
      throw Error('destination must not be read')
    },
    set value(value: number) {
      onWrite(value)
    },
  }
}
const source71 = (error: unknown) => {
  const e = error as { source?: { line?: number; operation?: string; opcode?: number } }
  return e.source?.line === 5 && e.source?.operation === 'distanceBetween' && e.source?.opcode === 71
}

test('SCR71 and named API return native tile distances with independent expected constants and no query state', () => {
  const f = fixture()
  try {
    const saved = f.engine.snapshot(),
      results: number[] = []
    publish(
      f.invoke(ctx => {
        ctx.game.actions.distanceBetween(
          ctx.playerObject,
          ctx.attachee,
          destination(value => results.push(value)),
        )
        results.push(ctx.game.distanceBetween(ctx.playerObject, ctx.attachee))
      }),
    )
    assert.deepEqual(results, [32, 32])
    f.player.location = [84163, 90219]
    publish(f.invoke(ctx => assert.equal(ctx.game.distanceBetween(ctx.playerObject, ctx.attachee), 1)))
    for (const [a, b, expected] of [
      [[0, 0], [3, 4], 4],
      [[8, 9], [8, 9], 0],
      [[100, 200], [104, 197], 4],
      [[104, 197], [100, 200], 4],
    ] as const) {
      f.first.location = a
      f.second.location = b
      publish(f.invoke(ctx => assert.equal(ctx.game.distanceBetween(ctx.attachee, ctx.triggerer), expected)))
    }
    assert.deepEqual(f.engine.snapshot(), saved)
    assert.deepEqual(f.effects, [])
  } finally {
    f.engine.dispose()
  }
})

test('SCR71 retains the signed low DWORD of unsigned native coordinate differences and ignores map equality', () => {
  const f = fixture()
  try {
    f.first.mapId = 'left'
    f.second.mapId = 'right'
    for (const [a, b, expected] of [
      [[0, 0], [0xffffffff, 0], -1],
      [[0x80000000, 0], [0, 0], -2147483648],
      [[0xffffffff, 0xffffffff], [0, 1], -1],
      [[0, 0], [0x7fffffff, 0x7ffffffe], 2147483647],
      [[0xffffffff, 0xffffffff], [0xfffffffe, 0xfffffffc], 3],
    ] as const) {
      f.first.location = a
      f.second.location = b
      publish(
        f.invoke(ctx => {
          const result = ctx.localNumber(0)
          ctx.game.actions.distanceBetween(ctx.attachee, ctx.triggerer, result)
          assert.equal(ctx.number(result), expected)
          assert.equal(ctx.game.distanceBetween(ctx.attachee, ctx.triggerer), expected)
        }),
      )
    }
  } finally {
    f.engine.dispose()
  }
})

test('SCR71 uses FIRST for both ANY and ALL without reading later members poses or supplied metadata', () => {
  const f = fixture()
  try {
    f.models.set('unposed', { type: 'Npc' })
    for (const selector of [2, 3, 13, 14]) {
      f.selections.set(selector, ['first', 'unposed'])
      publish(
        f.invoke(ctx => {
          ctx.game.actions.distanceBetween(
            ctx.game.select(selector),
            ctx.playerObject,
            destination(value => assert.equal(value, 32)),
          )
          ctx.game.actions.distanceBetween(
            ctx.playerObject,
            ctx.game.select(selector),
            destination(value => assert.equal(value, 32)),
          )
        }),
      )
    }
    publish(
      f.invoke(ctx =>
        assert.equal(
          ctx.game.distanceBetween(
            { id: 'first', type: 'Pc', mapId: 'spoof', location: [0, 0] },
            { id: 'second', location: [0, 0] },
          ),
          21,
        ),
      ),
    )
  } finally {
    f.engine.dispose()
  }
})

test('SCR71 captures both identities before reading current LOCATIONs and writes only after both reads', () => {
  const f = fixture()
  try {
    const left = { id: 'first' },
      trace: string[] = [],
      right: ScriptOperand = {
        kind: 'object-reference',
        get value() {
          trace.push('right')
          left.id = 'second'
          f.first.location = [41, 70]
          return f.view('second')
        },
        set value(_v: ScriptObject | null) {
          throw Error('operand write')
        },
      }
    f.second.location = [45, 78]
    f.trace.length = 0
    publish(
      f.invoke(ctx =>
        ctx.game.actions.distanceBetween(
          left,
          right,
          destination(value => {
            trace.push('write')
            assert.equal(value, 8)
            assert.deepEqual(f.trace.slice(-2), ['first', 'second'])
          }),
        ),
      ),
    )
    assert.deepEqual(trace, ['right', 'write'])
    assert.equal(left.id, 'second')
  } finally {
    f.engine.dispose()
  }
})

test('SCR71 refuses NULL empty invalid scalar and oversized producers without changing the numeric destination', () => {
  const f = fixture()
  try {
    const saved = f.engine.snapshot()
    let writes = 0
    for (const operand of [
      null,
      { id: 'missing' },
      { kind: 'selection', selector: 3, any: true, objects: [] },
      { kind: 'selection', selector: 1, any: false, objects: [f.view('first')!, f.view('second')!] },
      { kind: 'selection', selector: 3, any: true, objects: Array.from({ length: 101 }, () => f.view('first')!) },
    ] as ScriptOperand[]) {
      assert.throws(
        () =>
          f.invoke(ctx => {
            ctx.shared.variable(8).value = 9
            try {
              ctx.game.actions.distanceBetween(
                operand,
                ctx.triggerer,
                destination(() => writes++),
              )
            } catch {}
          }),
        source71,
      )
      assert.deepEqual(f.engine.snapshot(), saved)
    }
    assert.equal(writes, 0)
  } finally {
    f.engine.dispose()
  }
})

test('SCR71 refuses absent malformed fractional signed or overflowing LOCATION words with native diagnostics', () => {
  const f = fixture()
  try {
    const saved = f.engine.snapshot()
    for (const patch of [
      { mapId: undefined },
      { location: undefined },
      { location: [1.5, 2] as const },
      { location: [NaN, 2] as const },
      { location: [Infinity, 2] as const },
      { location: [-1, 2] as const },
      { location: [0x100000000, 2] as const },
    ]) {
      f.first.mapId = 'owned'
      f.first.location = [84164, 90219]
      Object.assign(f.first, patch)
      assert.throws(() => f.invoke(ctx => ctx.game.distanceBetween(ctx.attachee, ctx.triggerer)), source71)
      assert.deepEqual(f.engine.snapshot(), saved)
    }
  } finally {
    f.engine.dispose()
  }
})

test('distance faults roll back earlier shared state RNG and presentation, including a swallowed destination error', () => {
  const f = fixture()
  try {
    const saved = f.engine.snapshot()
    let caught = false
    assert.throws(
      () =>
        f.invoke(ctx => {
          ctx.shared.flag(8).value = 1
          ctx.game.random(1, 100)
          ctx.ui.message('must roll back')
          try {
            ctx.game.actions.distanceBetween(ctx.attachee, ctx.triggerer, 0)
          } catch {
            caught = true
          }
        }),
      source71,
    )
    assert.equal(caught, true)
    assert.deepEqual(f.engine.snapshot(), saved)
    assert.deepEqual(f.effects, [])
  } finally {
    f.engine.dispose()
  }
})

test('distance refuses pending travel through either PC alias and unrelated pending travel without publishing it', () => {
  const f = fixture()
  try {
    const saved = f.engine.snapshot()
    for (const id of ['0', '16086.json', 'second']) {
      assert.throws(
        () =>
          f.invoke(ctx => {
            ctx.game.teleport({ id }, 'next', [1, 2])
            try {
              ctx.game.distanceBetween(ctx.playerObject, ctx.attachee)
            } catch {}
          }),
        source71,
      )
      assert.deepEqual(f.engine.snapshot(), saved)
      assert.equal(f.travelApplications(), 0)
    }
  } finally {
    f.engine.dispose()
  }
})

test('named distance capability expires with the invocation and cannot access a later world', () => {
  const f = fixture()
  let saved: ServerScriptContext['game']['distanceBetween'] | undefined
  try {
    publish(
      f.invoke(ctx => {
        saved = ctx.game.distanceBetween
        assert.equal(saved(ctx.attachee, ctx.triggerer), 21)
      }),
    )
    const before = f.engine.snapshot()
    assert.throws(() => saved!({ id: 'first' }, { id: 'second' }))
    assert.deepEqual(f.engine.snapshot(), before)
  } finally {
    f.engine.dispose()
  }
})
