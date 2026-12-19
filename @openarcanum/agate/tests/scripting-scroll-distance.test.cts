// SPDX-License-Identifier: GPL-3.0-or-later
// Owned numeric/native and SDK boundaries, not retail-world acceptance.
import type { ServerScriptContext, ScriptHost } from '../src/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
let api: any, privateDefinition: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents:
        "export {readOriginalScrollDistance} from './server/authority/OriginalScrollDistance';export {default as Engine} from './shared/scripting/ScriptEngine';export {flow} from './shared/scripting/ScriptApi'",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-scroll-distance.ts',
    },
    bundle: true,
    write: false,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
  })
  const mod = new Module(__filename + '.bundle.cjs', module) as any
  mod.filename = __filename + '.bundle.cjs'
  mod.paths = module.paths
  mod._compile(built.outputFiles[0].text, mod.filename)
  api = mod.exports
  if (process.env.OPENARCANUM_DEPARTURE_MANIFEST) {
    const fs = require('node:fs') as typeof import('node:fs'),
      { createHash } = require('node:crypto') as typeof import('node:crypto')
    const manifestPath = path.resolve(process.env.OPENARCANUM_DEPARTURE_MANIFEST),
      manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
    const entry = manifest.scripts.find((row: any) => row.id === 'arcanum:1338'),
      filename = path.resolve(path.dirname(manifestPath), entry.compiled)
    assert.equal(createHash('sha256').update(fs.readFileSync(filename)).digest('hex'), entry.sha256)
    privateDefinition = require(filename).default
  }
})
test('native40E8B0 uses the enable/controlled-object/stat order and signed truncation', () => {
  const actor = {},
    trace: string[] = [],
    host = {
      guard: (body: () => number) => body(),
      enabled: () => {
        trace.push('enabled')
        return 1
      },
      controlledObject: () => {
        trace.push('controlled')
        return actor
      },
      perception: (who: object) => {
        assert.equal(who === actor, true)
        trace.push('perception')
        return 8
      },
    }
  assert.equal(api.readOriginalScrollDistance(host), 7)
  assert.deepEqual(trace, ['enabled', 'controlled', 'perception'])
  for (const [value, expected] of [
    [-2147483648, -1073741821],
    [-7, 0],
    [-1, 3],
    [0, 3],
    [1, 3],
    [7, 6],
    [8, 7],
    [20, 13],
    [2147483647, 1073741826],
  ]) {
    assert.equal(api.readOriginalScrollDistance({ ...host, perception: () => value }), expected)
  }
})
test('native disabled and null-controlled branches skip later suppliers; nonzero DWORDs enable', () => {
  const guard = (body: () => number) => body(),
    unused = () => assert.fail('unreached supplier')
  assert.equal(
    api.readOriginalScrollDistance({ guard, enabled: () => 0, controlledObject: unused, perception: unused }),
    0,
  )
  assert.equal(
    api.readOriginalScrollDistance({ guard, enabled: () => 1, controlledObject: () => null, perception: unused }),
    0,
  )
  assert.equal(
    api.readOriginalScrollDistance({
      guard,
      enabled: () => 0xffffffff,
      controlledObject: () => ({}),
      perception: () => 20,
    }),
    13,
  )
})
test('native ports refuse malformed and asynchronous values and an expired or replayed guard', () => {
  const base = {
    guard: (body: () => number) => body(),
    enabled: () => 1,
    controlledObject: () => ({}),
    perception: () => 8,
  }
  for (const value of [NaN, Infinity, true, -1, 0x100000000, Promise.resolve(1)])
    assert.throws(() => api.readOriginalScrollDistance({ ...base, enabled: () => value }))
  for (const value of [NaN, Infinity, null, 1.5, -2147483649, 2147483648, Promise.resolve(8)])
    assert.throws(() => api.readOriginalScrollDistance({ ...base, perception: () => value }))
  assert.throws(() => api.readOriginalScrollDistance({ ...base, controlledObject: () => undefined }))
  assert.throws(() => api.readOriginalScrollDistance({ ...base, guard: () => 7 }))
  assert.throws(() =>
    api.readOriginalScrollDistance({
      ...base,
      guard: (body: () => number) => {
        body()
        return 99
      },
    }),
  )
  assert.throws(() =>
    api.readOriginalScrollDistance({
      ...base,
      guard: (body: () => number) => {
        body()
        return body()
      },
    }),
  )
  let retained: (() => number) | undefined
  assert.equal(
    api.readOriginalScrollDistance({
      ...base,
      guard: (body: () => number) => {
        retained = body
        return body()
      },
    }),
    7,
  )
  assert.throws(() => retained!(), /expired or replayed/)
})
function fixture(scriptDefinition?: any) {
  let handler: (ctx: ServerScriptContext) => void = () => {},
    value: unknown = 7
  let off = false,
    playerDistance = 17
  const effects: unknown[] = [],
    reads: unknown[] = []
  const host: ScriptHost = {
    getObject: id => ({
      id,
      type: id === 'pc' ? 'Pc' : 'Npc',
      mapId: 'owned',
      location: [id === 'pc' ? playerDistance : 0, 0],
    }),
    isOff: () => off,
    prepareObjectWrites: writes => {
      const before = off
      return {
        apply() {
          for (const row of writes) {
            assert.equal(row.targetId, 'npc')
            off = row.off
          }
        },
        rollback() {
          off = before
        },
      }
    },
    emitPresentation: effect => effects.push(effect),
    scrollDistance: {
      read(draft) {
        engine.assertDraft(draft)
        reads.push(draft)
        return value as number
      },
    },
  }
  const definition = scriptDefinition ?? {
    id: 'owned:scroll',
    name: 'Owned scroll',
    realm: 'server',
    entryPoints: {
      0(ctx: ServerScriptContext) {
        ctx.at(3, 'getScrollDistance', 90)
        handler(ctx)
        return api.flow.runDefault()
      },
    },
  }
  const engine = new api.Engine({
    host,
    seed: 7,
    resolver: { contentIdentity: 'owned-scroll', resolve: () => definition },
  })
  return {
    engine,
    host,
    effects,
    reads,
    setValue(next: unknown) {
      value = next
    },
    setDistance(next: number) {
      playerDistance = next
    },
    setOff(next: boolean) {
      off = next
    },
    isOff: () => off,
    invoke(body: typeof handler = () => {}) {
      handler = body
      return engine.prepare({
        scriptId: definition.id,
        triggererId: 'npc',
        attacheeId: 'npc',
        playerId: scriptDefinition ? 'pc' : 'npc',
      })
    },
  }
}
test('SCR90 and named API read fresh control data independently of invocation player targets', () => {
  const f = fixture()
  try {
    const values: number[] = [],
      tx = f.invoke(ctx => {
        const destination = ctx.localNumber(5)
        ctx.game.actions.getScrollDistance(destination)
        values.push(ctx.number(destination))
        f.setValue(8)
        values.push(ctx.game.scrollDistance())
      })
    tx.commit()
    tx.flushEffects()
    assert.deepEqual(values, [7, 8])
    assert.equal(f.reads.length, 2)
    assert.deepEqual(f.effects, [])
  } finally {
    f.engine.dispose()
  }
})
test('SCR90 reads control before writing its numeric destination and does not read the destination', () => {
  const f = fixture(),
    order: string[] = []
  try {
    f.host.scrollDistance!.read = draft => {
      f.engine.assertDraft(draft)
      order.push('read')
      return 7
    }
    const tx = f.invoke(ctx =>
      ctx.game.actions.getScrollDistance({
        kind: 'number-reference',
        get value(): number {
          return assert.fail('write-only destination')
        },
        set value(value: number) {
          order.push('write')
          assert.equal(value, 7)
        },
      }),
    )
    tx.commit()
    assert.deepEqual(order, ['read', 'write'])
  } finally {
    f.engine.dispose()
  }
})
const original90 = (error: any) =>
  error.source?.scriptId === 'owned:scroll' &&
  error.source?.line === 3 &&
  error.source?.operation === 'getScrollDistance' &&
  error.source?.opcode === 90
test('a caught SCR90 destination fault poisons earlier scope RNG and presentation effects', () => {
  const f = fixture(),
    before = f.engine.snapshot()
  let pending: any
  try {
    assert.throws(() => {
      pending = f.invoke(ctx => {
        ctx.shared.flag(4).value = 1
        ctx.game.random(1, 100)
        ctx.ui.message('unpublished')
        try {
          ctx.game.actions.getScrollDistance({
            kind: 'number-reference',
            get value(): number {
              return assert.fail('destination read')
            },
            set value(_value: number) {
              throw Error('Owned destination fault')
            },
          })
        } catch {}
      })
    }, original90)
    assert.deepEqual(f.engine.snapshot(), before)
    assert.deepEqual(f.effects, [])
  } finally {
    pending?.rollback()
    f.engine.dispose()
  }
})
test('SCR90 missing or invalid hosts poison caught faults and roll back scopes RNG and presentation', () => {
  const f = fixture(),
    before = f.engine.snapshot()
  try {
    for (const value of [NaN, null, 1.5, 2147483648, Promise.resolve(7)]) {
      f.setValue(value)
      assert.throws(
        () =>
          f.invoke(ctx => {
            ctx.shared.flag(4).value = 1
            ctx.game.random(1, 100)
            ctx.ui.message('unpublished')
            try {
              ctx.game.scrollDistance()
            } catch {}
          }),
        original90,
      )
      assert.deepEqual(f.engine.snapshot(), before)
      assert.deepEqual(f.effects, [])
    }
    delete f.host.scrollDistance
    assert.throws(() => f.invoke(ctx => ctx.game.scrollDistance()), original90)
  } finally {
    f.engine.dispose()
  }
})
test('the named scroll capability expires with its invocation before another host read', () => {
  const f = fixture()
  let retained: (() => number) | undefined
  try {
    const tx = f.invoke(ctx => {
      retained = ctx.game.scrollDistance
    })
    assert.throws(() => retained!())
    assert.equal(f.reads.length, 0)
    tx.commit()
    assert.throws(() => retained!())
    assert.equal(f.reads.length, 0)
  } finally {
    f.engine.dispose()
  }
})
const privateOptions = { skip: !process.env.OPENARCANUM_DEPARTURE_MANIFEST }
test(
  'editable private1338 retains all entries and allows default at the original Perception-range boundary',
  privateOptions,
  () => {
    assert.deepEqual(Object.keys(privateDefinition.entryPoints).map(Number), [0, 1, 2, 3, 4, 5, 6, 7])
    const f = fixture(privateDefinition)
    try {
      const tx = f.invoke()
      assert.equal(tx.runDefault, true)
      tx.commit()
      tx.flushEffects()
      assert.equal(f.isOff(), false)
      assert.equal(f.reads.length, 1)
    } finally {
      f.engine.dispose()
    }
  },
)
test(
  'editable private1338 reaches original row6 outside that boundary and rolls back its preceding Off change',
  privateOptions,
  () => {
    const f = fixture(privateDefinition)
    f.setDistance(18)
    const before = f.engine.snapshot()
    try {
      assert.throws(
        () => f.invoke(),
        (error: any) =>
          error.code === 'UNSUPPORTED_OPERATION' &&
          error.source?.scriptId === 'arcanum:1338' &&
          error.source?.line === 6 &&
          error.source?.operation === 'destroy',
      )
      assert.equal(f.isOff(), false)
      assert.deepEqual(f.engine.snapshot(), before)
    } finally {
      f.engine.dispose()
    }
  },
)
test('editable private1338 still attempts destruction when the distant agent is already Off', privateOptions, () => {
  const f = fixture(privateDefinition)
  f.setDistance(18)
  f.setOff(true)
  const before = f.engine.snapshot()
  try {
    assert.throws(() => f.invoke(), /destruction is unavailable/)
    assert.equal(f.isOff(), true)
    assert.deepEqual(f.engine.snapshot(), before)
  } finally {
    f.engine.dispose()
  }
})
