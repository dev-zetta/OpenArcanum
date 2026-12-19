// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents: [
          "export {default as Engine} from './@openarcanum/agate/src/shared/scripting/ScriptEngine'",
          "export {defineScript,flow} from './@openarcanum/agate/src/shared/scripting/ScriptApi'",
        ].join('\n'),
        resolveDir: root,
        loader: 'ts',
        sourcefile: 'scripting-item-use-controls.ts',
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
  compiled._compile(r.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
function fixture(handler: (ctx: any) => any, installed = true) {
  const objects = new Map<string, any>([
      ['actor', { id: 'actor', type: 'Pc' }],
      ['tool', { id: 'tool', type: 'Generic' }],
      ['target', { id: 'target', type: 'Portal' }],
    ]),
    calls: any[] = [],
    effects: any[] = [],
    drafts: object[] = [],
    definition = api.defineScript({
      id: 'owned:item-use',
      name: 'item use',
      realm: 'server',
      entryPoints: { 0: handler },
    })
  let result: unknown = undefined,
    hook: ((draft: any) => void) | undefined
  const engine = new api.Engine({
    host: {
      getObject: (id: string) => objects.get(id) ?? null,
      isOff() {
        return false
      },
      prepareObjectWrites() {
        return { apply() {}, rollback() {} }
      },
      emitPresentation(effect: any) {
        effects.push(effect)
      },
      ...(installed
        ? {
            queuedItemUse: {
              useItem(
                actorId: string | null,
                itemId: string | null,
                targetId: string,
                skill: number,
                adjustment: number,
                draft: any,
              ) {
                calls.push({ actorId, itemId, targetId, skill, adjustment })
                drafts.push(draft)
                hook?.(draft)
                return result
              },
            },
          }
        : {}),
    },
    resolver: {
      contentIdentity: 'owned-item-use',
      resolve(id: string) {
        return id === definition.id ? definition : undefined
      },
    },
  })
  return {
    objects,
    calls,
    drafts,
    effects,
    engine,
    setHook(value: typeof hook) {
      hook = value
    },
    setResult(value: unknown) {
      result = value
    },
    prepare: () =>
      engine.prepare({ scriptId: definition.id, triggererId: 'actor', attacheeId: 'tool', extraId: 'target' }),
  }
}
test('SCR79 captures three FIRST identities then both signed numbers in original order', () => {
  const order: string[] = [],
    a = { id: 'actor' },
    i = { id: 'tool' },
    t = { id: 'target' }
  const f = fixture(ctx => {
    ctx.at(24)
    ctx.game.actions.actionUseItem(
      {
        kind: 'object-reference',
        get value() {
          order.push('actor')
          return a
        },
      },
      {
        kind: 'object-reference',
        get value() {
          order.push('item')
          a.id = 'target'
          return i
        },
      },
      {
        kind: 'object-reference',
        get value() {
          order.push('target')
          i.id = 'actor'
          return t
        },
      },
      {
        kind: 'number-reference',
        get value() {
          order.push('skill')
          t.id = 'tool'
          return 14
        },
      },
      {
        kind: 'number-reference',
        get value() {
          order.push('adjustment')
          return -5
        },
      },
    )
    return api.flow.skipDefault()
  })
  try {
    const tx = f.prepare()
    assert.equal(tx.runDefault, false)
    assert.deepEqual(order, ['actor', 'item', 'target', 'skill', 'adjustment'])
    assert.deepEqual(f.calls, [{ actorId: 'actor', itemId: 'tool', targetId: 'target', skill: 14, adjustment: -5 }])
    tx.commit()
    tx.flushEffects()
  } finally {
    f.engine.dispose()
  }
})
test('SCR79 quantified every operands select FIRST and preserve NULL actor or item without inferring ownership', () => {
  const f = fixture(ctx => {
    const all = (first: any) => ({ kind: 'selection', selector: 3, any: false, objects: [first, ctx.triggerer] })
    ctx.game.actions.actionUseItem(all(ctx.triggerer), all(ctx.attachee), all(ctx.extra), 14, 5)
    ctx.game.actions.actionUseItem(null, null, ctx.extra, -0x80000000, 0x7fffffff)
    return api.flow.runDefault()
  })
  try {
    const tx = f.prepare()
    tx.commit()
    assert.deepEqual(f.calls, [
      { actorId: 'actor', itemId: 'tool', targetId: 'target', skill: 14, adjustment: 5 },
      { actorId: null, itemId: null, targetId: 'target', skill: -0x80000000, adjustment: 0x7fffffff },
    ])
    assert.equal(f.drafts[0] === f.drafts[1], true)
  } finally {
    f.engine.dispose()
  }
})
test('SCR79 NULL target evaluates both numbers and returns normally without requiring a host', () => {
  const order: string[] = [],
    f = fixture(ctx => {
      ctx.game.actions.actionUseItem(
        ctx.triggerer,
        ctx.attachee,
        null,
        {
          kind: 'number-reference',
          get value() {
            order.push('skill')
            return 14
          },
        },
        {
          kind: 'number-reference',
          get value() {
            order.push('adjustment')
            return 5
          },
        },
      )
      return api.flow.skipDefault()
    }, false)
  try {
    const tx = f.prepare()
    tx.commit()
    assert.equal(tx.runDefault, false)
    assert.deepEqual(order, ['skill', 'adjustment'])
    assert.deepEqual(f.calls, [])
  } finally {
    f.engine.dispose()
  }
})
test('SCR79 refuses empty producers invalid numeric operands and missing execution owners with source diagnostics', () => {
  for (const kind of ['empty', 'number', 'missing']) {
    const f = fixture(ctx => {
      ctx.at(29)
      ctx.game.actions.actionUseItem(
        kind === 'empty' ? { kind: 'selection', selector: 3, any: false, objects: [] } : ctx.triggerer,
        ctx.attachee,
        ctx.extra,
        14,
        kind === 'number' ? NaN : 5,
      )
      return api.flow.runDefault()
    }, kind !== 'missing')
    try {
      assert.throws(
        () => f.prepare(),
        (e: any) => e.source?.operation === 'actionUseItem' && e.source?.opcode === 79 && e.source?.line === 29,
      )
      assert.deepEqual(f.calls, [])
      assert.equal(f.engine.phase, 'idle')
    } finally {
      f.engine.dispose()
    }
  }
})
test('caught SCR79 faults poison the actual draft and restore prior staged effects shared state RNG and presentation', () => {
  let caught = false,
    installed = 0
  const f = fixture(ctx => {
    ctx.shared.variable(0).value = 7
    ctx.game.random(0, 99)
    ctx.ui.message('discard')
    ctx.game.actions.actionUseItem(ctx.triggerer, ctx.attachee, ctx.extra, 14, 5)
    ctx.at(11)
    try {
      ctx.game.actions.actionUseItem(ctx.triggerer, ctx.attachee, ctx.extra, 14, 10)
    } catch {
      caught = true
    }
    return api.flow.runDefault()
  })
  f.setHook(draft => {
    if (f.calls.length === 2) throw Error('host failure')
    draft.enlist({
      apply() {
        installed++
      },
      rollback() {
        if (installed) installed--
      },
    })
  })
  const before = f.engine.snapshot()
  try {
    assert.throws(
      () => f.prepare(),
      (e: any) => e.source?.line === 11 && e.source?.opcode === 79,
    )
    assert.equal(caught, true)
    assert.equal(installed, 0)
    assert.deepEqual(f.engine.snapshot(), before)
    assert.deepEqual(f.effects, [])
    assert.equal(f.engine.phase, 'idle')
  } finally {
    f.engine.dispose()
  }
})
test('SCR79 requires synchronous void host completion even when normal native request refusal is ignored', () => {
  for (const result of [0, 1, Promise.resolve(), { then() {} }]) {
    const f = fixture(ctx => {
      ctx.at(7)
      ctx.game.actions.actionUseItem(ctx.triggerer, ctx.attachee, ctx.extra, 14, 5)
      return api.flow.runDefault()
    })
    f.setResult(result)
    try {
      assert.throws(
        () => f.prepare(),
        (e: any) => e.source?.line === 7 && e.source?.opcode === 79,
      )
      assert.equal(f.engine.phase, 'idle')
    } finally {
      f.engine.dispose()
    }
  }
})
