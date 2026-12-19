// SPDX-License-Identifier: GPL-3.0-or-later
// Owned ScriptEngine/provider and DATA boundary checks; original-world behavior
// is witnessed separately through the recovered pamphlet Insert attachment.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as any
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: [
          "export {default as Engine} from './shared/scripting/ScriptEngine'",
          "export {defineScript,flow} from './shared/scripting/ScriptApi'",
          "export {default as Owner,readOriginalWrittenStarts} from './server/authority/AuthorityOriginalWrittenStarts'",
        ].join('\n'),
        resolveDir: path.join(root, '@openarcanum/agate/src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
      external: ['electron', 'workerpool'],
      loader: { '.glsl': 'text' },
    })
  const mod = new Module(__filename + '.bundle.cjs', module)
  mod.filename = __filename + '.bundle.cjs'
  mod.paths = Module._nodeModulePaths(root)
  mod._compile(built.outputFiles[0]!.text, mod.filename)
  api = mod.exports
})
function fixture(handler: (ctx: any) => any, options: any = {}) {
  const calls: any[] = [],
    objects = new Map([
      ['pc', { id: 'pc', type: 'Pc' }],
      ['npc', { id: 'npc', type: 'Npc' }],
      ['written', { id: 'written', type: 'Written' }],
    ]),
    pending = new WeakMap<object, Map<string, number>>()
  let state = new Map([['written', 1000]]),
    engine: any
  const definition = api.defineScript({
    apiVersion: 1,
    id: 'owned:written-start',
    name: 'Owned Written field',
    realm: 'server',
    entryPoints: { 0: handler },
  })
  const written = {
    prepare() {
      return null
    },
    readStart(id: string, draft: any) {
      engine.assertDraft(draft)
      calls.push(['read', id])
      return options.read ? options.read(id, draft) : (pending.get(draft) ?? state).get(id)
    },
    setStart(id: string, value: number, draft: any) {
      engine.assertDraft(draft)
      calls.push(['set', id, value])
      if (options.set) return options.set(id, value, draft)
      let rows = pending.get(draft)
      if (!rows) {
        const before = state
        rows = new Map(state)
        const next = rows
        pending.set(draft, rows)
        draft.enlist({
          apply() {
            state = next
          },
          rollback() {
            state = before
          },
          discard() {
            pending.delete(draft)
          },
          publish() {
            pending.delete(draft)
          },
        })
      }
      rows.set(id, value)
    },
  }
  engine = new api.Engine({
    host: {
      getObject: (id: string) => objects.get(id) ?? null,
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      ...(options.noHost ? {} : { written }),
    },
    resolver: {
      contentIdentity: 'owned-written-start',
      resolve: (id: string) => (id === definition.id ? definition : undefined),
    },
    seed: 1,
  })
  return {
    engine,
    calls,
    value: () => state.get('written'),
    run: () =>
      engine.prepare({
        scriptId: definition.id,
        attacheeId: 'written',
        triggererId: 'pc',
        extraId: 'npc',
        playerId: 'pc',
      }),
  }
}
test('SCR94 uses FIRST rather than EVERY and canonical registered object types', () => {
  const f = fixture(ctx => {
    ctx.game.actions.setWrittenStart(
      { kind: 'selection', selector: 77, objects: [{ id: 'written', type: 'Npc' }, ctx.triggerer], any: false },
      1090,
    )
    ctx.game.actions.setWrittenStart(
      { kind: 'selection', selector: 77, objects: [ctx.extra, ctx.attachee], any: true },
      1130,
    )
    return api.flow.runDefault()
  })
  const tx = f.run()
  assert.deepEqual(f.calls, [['set', 'written', 1090]])
  assert.equal(f.value(), 1000)
  tx.commit()
  assert.equal(f.value(), 1090)
  tx.flushEffects()
  f.engine.dispose()
})
test('named Written API observes same-draft writes and applied rollback restores the provider', () => {
  const f = fixture(ctx => {
    assert.equal(ctx.game.writtenStart(ctx.attachee), 1000)
    ctx.game.setWrittenStart(ctx.attachee, 1120)
    assert.equal(ctx.game.writtenStart(ctx.attachee), 1120)
    return api.flow.runDefault()
  })
  const tx = f.run()
  assert.equal(f.value(), 1000)
  tx.commit()
  assert.equal(f.value(), 1120)
  tx.rollback()
  assert.equal(f.value(), 1000)
  f.engine.dispose()
})
test('non-Written targets do not call a field owner but numeric validation still precedes the type guard', () => {
  const f = fixture(
    ctx => {
      ctx.game.setWrittenStart(ctx.extra, 1090)
      assert.equal(ctx.game.writtenStart(ctx.triggerer), null)
      return api.flow.runDefault()
    },
    { noHost: true },
  )
  const tx = f.run()
  tx.commit()
  tx.flushEffects()
  assert.deepEqual(f.calls, [])
  f.engine.dispose()
  const bad = fixture(
    ctx => {
      ctx.game.actions.setWrittenStart(ctx.extra, 'not-number')
      return api.flow.runDefault()
    },
    { noHost: true },
  )
  assert.throws(() => bad.run(), /number|numeric|operand/i)
  bad.engine.dispose()
})
test('SCR94 resolves the target before a failing numeric operand', () => {
  const f = fixture(ctx => {
    ctx.game.actions.setWrittenStart({ kind: 'selection', selector: 77, objects: [], any: false }, 'bad')
    return api.flow.runDefault()
  })
  assert.throws(
    () => f.run(),
    (e: any) => e.code === 'UNSUPPORTED_SELECTOR' && e.source?.opcode === 94,
  )
  assert.deepEqual(f.calls, [])
  f.engine.dispose()
})
test('unverified native null-handle writes fault explicitly instead of inventing state', () => {
  const f = fixture(ctx => {
    ctx.game.actions.setWrittenStart(null, 1090)
    return api.flow.runDefault()
  })
  assert.throws(
    () => f.run(),
    (e: any) => e.code === 'UNSUPPORTED_OPERATION' && e.source?.opcode === 94,
  )
  assert.deepEqual(f.calls, [])
  f.engine.dispose()
})
test('full signed32 Written values are allowed without requiring a current text row', () => {
  const f = fixture(ctx => {
    ctx.game.setWrittenStart(ctx.attachee, -2147483648)
    ctx.game.setWrittenStart(ctx.attachee, 2147483647)
    return api.flow.runDefault()
  })
  const tx = f.run()
  tx.commit()
  tx.flushEffects()
  assert.equal(f.value(), 2147483647)
  f.engine.dispose()
  for (const value of [-2147483649, 2147483648, 1.5, NaN]) {
    const f = fixture(ctx => {
      ctx.game.setWrittenStart(ctx.attachee, value)
      return api.flow.runDefault()
    })
    assert.throws(() => f.run())
    assert.deepEqual(f.calls, [])
    f.engine.dispose()
  }
})
test('missing, asynchronous and malformed field owners fault with SCR94 source identity', () => {
  for (const options of [{ noHost: true }, { set: () => Promise.resolve() }, { set: () => 1 }]) {
    const f = fixture(ctx => {
        ctx.at(18, 'setWrittenStart', 94)
        ctx.shared.variable(7).value = 9
        ctx.game.actions.setWrittenStart(ctx.attachee, 1100)
        return api.flow.runDefault()
      }, options),
      before = f.engine.snapshot()
    assert.throws(
      () => f.run(),
      (e: any) => e.source?.line === 18 && e.source?.operation === 'setWrittenStart' && e.source?.opcode === 94,
    )
    assert.deepEqual(f.engine.snapshot(), before)
    assert.equal(f.value(), 1000)
    f.engine.dispose()
  }
  for (const value of [null, Promise.resolve(1100), 2147483648]) {
    const f = fixture(
      ctx => {
        ctx.game.writtenStart(ctx.attachee)
        return api.flow.runDefault()
      },
      { read: () => value },
    )
    assert.throws(() => f.run())
    f.engine.dispose()
  }
})
test('late script failures discard both scoped state and staged Written changes', () => {
  const f = fixture(ctx => {
      ctx.game.setWrittenStart(ctx.attachee, 1130)
      ctx.shared.variable(2).value = 1
      throw Error('owned Written failure')
    }),
    before = f.engine.snapshot()
  assert.throws(() => f.run(), /owned Written failure/)
  assert.equal(f.value(), 1000)
  assert.deepEqual(f.engine.snapshot(), before)
  f.engine.dispose()
})
function row(id = 'written', textStartLine = 1090) {
  return {
    id,
    textStartLine,
    source: { subtype: 0, textStartLine: 0, itemFlags: 128, spellManaStore: 0, prototypeId: 14089 },
  }
}
function image(items: any[] = [row()]) {
  return { profile: 'original-written-starts-v1', version: 1, items }
}
test('Written save DATA is detached and immutable with explicit original source identity', () => {
  const input = image(),
    result = api.readOriginalWrittenStarts(input)
  input.items[0].textStartLine = 1120
  input.items[0].source.textStartLine = 7
  assert.equal(result.items[0].textStartLine, 1090)
  assert.equal(result.items[0].source.textStartLine, 0)
  assert.equal(Object.isFrozen(result.items[0].source), true)
  assert.equal(Object.isFrozen(result.items), true)
  for (const value of [
    { ...image(), extra: 1 },
    { ...image(), version: 2 },
    image([row('b'), row('a')]),
    image([row(), row()]),
    image([row('', 1)]),
    image([row('a', 1.5)]),
    image(Array.from({ length: 4097 }, (_, i) => row(String(i)))),
  ])
    assert.throws(() => api.readOriginalWrittenStarts(value))
})
test('Written save intake rejects accessors, proxies, sparse rows and foreign owners before callbacks', () => {
  let reads = 0
  const bad = {
    ...image(),
    get items() {
      reads++
      return []
    },
  }
  assert.throws(() => api.readOriginalWrittenStarts(bad))
  assert.equal(reads, 0)
  assert.throws(() =>
    api.readOriginalWrittenStarts(
      new Proxy(image(), {
        get() {
          assert.fail('proxy read')
        },
      }),
    ),
  )
  const sparse: any[] = []
  sparse.length = 1
  assert.throws(() => api.readOriginalWrittenStarts(image(sparse)))
  assert.throws(() => new api.Owner({}, {}, {}))
})
