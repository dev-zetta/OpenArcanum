// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(p: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents:
        "export {default as Engine} from './shared/scripting/ScriptEngine';export {flow} from './shared/scripting/ScriptApi'",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const mod = new Module(__filename + '.bundle.cjs', module) as any
  mod.filename = __filename + '.bundle.cjs'
  mod.paths = Module._nodeModulePaths(root)
  mod._compile(built.outputFiles[0]!.text, mod.filename)
  api = mod.exports
})
function fixture(handler: (ctx: any) => any, inner: (ctx: any) => any) {
  const definitions = new Map<string, any>(),
    objects = new Map<string, any>([
      ['pc', { id: 'pc', type: 'Pc' }],
      ['item', { id: 'item', type: 'Generic' }],
      ['other', { id: 'other', type: 'Generic' }],
      ['trap', { id: 'trap', type: 'Trap' }],
    ])
  const header = { scriptId: 'owned:inner', flags: 8, counters: [7, 9, 1, 4] },
    emitted: any[] = [],
    calls: any[] = []
  let epoch = 1
  definitions.set('owned:outer', { id: 'owned:outer', name: 'Outer', realm: 'server', entryPoints: { 0: handler } })
  definitions.set('owned:inner', {
    id: 'owned:inner',
    name: 'Inner',
    realm: 'server',
    template: { flags: 0, counters: [0, 0, 2, 5] },
    entryPoints: { 0: inner, 6: inner },
  })
  const host: any = {
    getObject: (id: string) => objects.get(id) ?? null,
    isOff: () => false,
    prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
    emitPresentation: (value: any) => emitted.push(value),
    attachmentSlot(object: any, point: number) {
      calls.push([object.id, point])
      const captured = epoch
      return {
        id: object.id + '#' + point,
        initial: point === 21 ? structuredClone(header) : { scriptId: null, flags: 0, counters: [0, 0, 0, 0] },
        validate() {
          if (epoch !== captured) throw Error('owned source slot superseded')
        },
      }
    },
  }
  const engine = new api.Engine({
    host,
    resolver: { contentIdentity: 'owned-attached-call-v1', resolve: (id: string) => definitions.get(id) },
    seed: 1,
  })
  return {
    engine,
    host,
    objects,
    definitions,
    header,
    calls,
    emitted,
    supersede() {
      epoch++
    },
    run: () =>
      engine.prepare({
        scriptId: 'owned:outer',
        attacheeId: 'item',
        triggererId: 'pc',
        extraId: 'other',
        playerId: 'pc',
      }),
  }
}
test('SCR81 evaluates FIRST attachee, point, entry and FIRST triggerer in native order', () => {
  const events: string[] = [],
    f = fixture(
      ctx => {
        events.length = 0
        ctx.game.actions.callScriptEx(
          { kind: 'selection', selector: 3, any: true, objects: [{ id: 'item' }, { id: 'missing' }] },
          {
            kind: 'number-reference',
            get value() {
              events.push('point')
              return 21
            },
          },
          {
            kind: 'number-reference',
            get value() {
              events.push('entry')
              return 6
            },
          },
          { kind: 'selection', selector: 3, any: false, objects: [{ id: 'pc' }, { id: 'missing' }] },
        )
      },
      ctx => {
        events.push('inner')
        assert.equal(ctx.attachee.id, 'item')
        assert.equal(ctx.triggerer.id, 'pc')
        assert.equal(ctx.extra, null)
        assert.equal(ctx.playerObject.id, 'pc')
      },
    )
  f.host.getObject = (id: string) => {
    events.push('resolve:' + id)
    return f.objects.get(id) ?? null
  }
  f.run().commit()
  assert.deepEqual(events.slice(0, 4), ['resolve:item', 'point', 'entry', 'resolve:pc'])
  assert.equal(events.includes('resolve:missing'), false)
  assert.equal(events.at(-1), 'inner')
  f.engine.dispose()
})
test('named attachment calls share state and physical counters, use fresh locals and ignore the callee default outcome', () => {
  let observed = false
  const f = fixture(
    ctx => {
      ctx.localNumber(0).value = 99
      ctx.shared.variable(1).value = 4
      ctx.game.callAttachedScript(ctx.attachee, 21, 6, ctx.triggerer)
      assert.equal(ctx.localNumber(0).value, 99)
      assert.equal(ctx.shared.variable(1).value, 7)
      return api.flow.runDefault()
    },
    ctx => {
      assert.equal(ctx.localNumber(0).value, 0)
      assert.equal(ctx.attachment.counter(0).value, 7)
      assert.equal(ctx.attachment.counter(2).value, 1)
      assert.equal(ctx.attachment.flag(3).value, 1)
      ctx.attachment.counter(0).value = 12
      ctx.shared.variable(1).value += 3
      observed = true
      return api.flow.skipDefault()
    },
  )
  f.engine.registerAttachment('item#21', structuredClone(f.header))
  const tx = f.run()
  assert.equal(tx.runDefault, true)
  assert.equal(observed, true)
  assert.equal(f.engine.binding('item#21').counters[0], 7)
  tx.commit()
  assert.equal(f.engine.binding('item#21').counters[0], 12)
  f.engine.dispose()
})
test('calls use same-draft replacements and removed slots never resurrect their Source template', () => {
  let old = 0,
    replacement = 0
  const f = fixture(
    ctx => {
      ctx.game.changeScript(ctx.attachee, 21, 'owned:replacement')
      ctx.game.callAttachedScript(ctx.attachee, 21, 0, null)
      ctx.game.callAttachedScript(ctx.attachee, 21, 0, null)
    },
    () => {
      old++
    },
  )
  f.definitions.set('owned:replacement', {
    id: 'owned:replacement',
    name: 'Replacement',
    realm: 'server',
    entryPoints: {
      0(ctx: any) {
        replacement++
        assert.equal(ctx.triggerer, null)
        assert.equal(ctx.extra, null)
        ctx.attachment.remove()
      },
    },
  })
  f.run().commit()
  assert.equal(old, 0)
  assert.equal(replacement, 1)
  assert.equal(f.engine.binding('item#21').scriptId, '')
  f.engine.dispose()
})
test('attested empty slots are no-ops and lazy nonempty slots use original headers', () => {
  let count = 0
  const f = fixture(
    ctx => {
      ctx.game.callAttachedScript(ctx.attachee, 20, 0, null)
      ctx.game.callAttachedScript(ctx.attachee, 21, 6, null)
    },
    ctx => {
      count++
      assert.equal(ctx.attachment.counter(0).value, 7)
    },
  )
  f.run().commit()
  assert.equal(count, 1)
  assert.equal(f.engine.binding('item#20'), undefined)
  assert.equal(f.engine.binding('item#21').counters[0], 7)
  f.engine.dispose()
})
test('a superseded physical header fails commit without publishing pending script effects', () => {
  const f = fixture(
    ctx => {
      ctx.game.callAttachedScript(ctx.attachee, 21, 6, ctx.triggerer)
    },
    ctx => {
      ctx.attachment.counter(0).value = 1
      ctx.ui.message('pending')
    },
  )
  const before = f.engine.snapshot(),
    tx = f.run()
  f.supersede()
  assert.throws(() => tx.commit(), /superseded/)
  assert.deepEqual(f.engine.snapshot(), before)
  assert.deepEqual(f.emitted, [])
  f.engine.dispose()
})
test('missing slot proof, NULL target, Use1, Trap and invalid entry remain source-marked faults', () => {
  for (const variant of ['missing', 'null', 'use', 'trap', 'negative', 'slot']) {
    const f = fixture(
      ctx => {
        ctx.at(17)
        ctx.shared.variable(1).value = 9
        ctx.game.actions.callScriptEx(
          variant === 'null' ? null : variant === 'trap' ? { id: 'trap' } : ctx.attachee,
          variant === 'use' ? 1 : variant === 'slot' ? 36 : 21,
          variant === 'negative' ? -1 : 6,
          ctx.triggerer,
        )
      },
      () => {
        assert.fail('callee')
      },
    )
    if (variant === 'missing') delete f.host.attachmentSlot
    const before = f.engine.snapshot()
    assert.throws(
      f.run,
      (error: any) =>
        error.source?.operation === 'callScriptEx' && error.source.opcode === 81 && error.source.line === 17,
    )
    assert.deepEqual(f.engine.snapshot(), before)
    f.engine.dispose()
  }
})
test('a nested fault rewinds caller variables and physical counters while preserving its callee row', () => {
  const f = fixture(
    ctx => {
      ctx.shared.variable(1).value = 9
      try {
        ctx.game.callAttachedScript(ctx.attachee, 21, 6, ctx.triggerer)
      } catch {}
    },
    ctx => {
      ctx.at(26, 'ownedFault')
      ctx.attachment.counter(0).value = 44
      ctx.ui.message('pending')
      throw Error('owned nested failure')
    },
  )
  f.engine.registerAttachment('item#21', structuredClone(f.header))
  const before = f.engine.snapshot()
  assert.throws(
    f.run,
    (error: any) =>
      error.source?.scriptId === 'owned:inner' &&
      error.source.line === 26 &&
      /owned nested failure/.test(error.message),
  )
  assert.deepEqual(f.engine.snapshot(), before)
  assert.deepEqual(f.emitted, [])
  f.engine.dispose()
})
test('recursive physical calls retain the shared call-depth budget and roll back counters', () => {
  const f = fixture(
    ctx => ctx.game.callAttachedScript(ctx.attachee, 21, 6, null),
    ctx => {
      ctx.attachment.counter(0).value++
      ctx.game.callAttachedScript(ctx.attachee, 21, 6, null)
    },
  )
  const before = f.engine.snapshot()
  assert.throws(f.run, (error: any) => error.code === 'SCRIPT_BUDGET')
  assert.deepEqual(f.engine.snapshot(), before)
  f.engine.dispose()
})
test('reentrant calls read the saved physical header rather than an outer invocation copy', () => {
  const f = fixture(
    ctx => ctx.game.callAttachedScript(ctx.attachee, 21, 0, null),
    ctx => {
      if (ctx.source.line === 0) {
        ctx.attachment.counter(0).value = 10
        ctx.game.callAttachedScript(ctx.attachee, 21, 6, null)
      } else {
        assert.equal(ctx.attachment.counter(0).value, 7)
        ctx.attachment.counter(0).value = 20
      }
      return api.flow.runDefault()
    },
  )
  f.run().commit()
  assert.equal(f.engine.binding('item#21').counters[0], 10, 'native outer header writes back after inner return')
  f.engine.dispose()
})
