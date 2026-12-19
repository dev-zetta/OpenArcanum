// SPDX-License-Identifier: GPL-3.0-or-later
// Owned reversible adapter. Source actors, native animation and retail content
// admission are separate gates; this fixture grants none of those capabilities.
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
      contents: [
        "export {default as Engine} from './shared/scripting/ScriptEngine'",
        "export {flow} from './shared/scripting/ScriptApi'",
        "export * from './shared/character/OriginalTechnicalExpertise'",
      ].join('\n'),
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
interface Pair {
  id: number
  cause: number
}
function fixture(handler: (ctx: any) => any, missing = false) {
  const objects = new Map<string, any>([
    ['pc', { id: 'pc', type: 'Pc' }],
    ['npc', { id: 'npc', type: 'Npc' }],
    ['wall', { id: 'wall', type: 'Wall' }],
  ])
  const definition = { id: 'owned:effects', name: 'Owned effects', realm: 'server', entryPoints: { 0: handler } }
  const calls: any[] = [],
    published: string[] = [],
    candidates = new WeakMap<object, Map<string, Pair[]>>()
  let rows = new Map<string, Pair[]>([
      ['pc', []],
      ['npc', []],
    ]),
    engine: any
  const current = (draft: any) => candidates.get(draft) ?? rows
  const stage = (draft: any): Map<string, Pair[]> => {
    let candidate = candidates.get(draft)
    if (!candidate) {
      const before = rows,
        after = new Map([...rows].map(([id, list]) => [id, list.map(row => ({ ...row }))]))
      candidate = after
      candidates.set(draft, after)
      let applied = false
      draft.enlist({
        rollbackBarrier: true,
        preflightApply() {
          assert.equal(rows === before, true)
        },
        apply() {
          rows = after
          applied = true
        },
        preflightRollback() {
          assert.equal(rows === (applied ? after : before), true)
        },
        rollback() {
          if (applied) {
            rows = before
            applied = false
          }
        },
        publish() {
          published.push('effects')
          candidates.delete(draft)
        },
        discard() {
          candidates.delete(draft)
        },
      })
    }
    return candidate
  }
  const host: any = {
    getObject: (id: string) => objects.get(id) ?? null,
    isOff: () => false,
    prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
  }
  const effects = {
    add(this: any, id: string | null, effectId: number, cause: number, draft: any) {
      assert.equal(this === effects, true)
      engine.assertDraft(draft)
      calls.push(['add', id, effectId, cause, draft])
      if (id !== null && rows.has(id)) stage(draft).get(id)!.push({ id: effectId, cause })
    },
    remove(this: any, id: string | null, effectId: number, draft: any) {
      assert.equal(this === effects, true)
      engine.assertDraft(draft)
      calls.push(['remove', id, effectId, draft])
      if (id !== null && rows.has(id)) {
        const list = stage(draft).get(id)!,
          index = list.findIndex(row => row.id === effectId)
        if (index !== -1) list.splice(index, 1)
      }
    },
    expertise(this: any, id: string | null, discipline: number, draft: any) {
      assert.equal(this === effects, true)
      engine.assertDraft(draft)
      calls.push(['expertise', id, discipline, draft])
      if (id === null || !rows.has(id))
        throw Object.assign(Error('owned unsupported target'), { code: 'UNSUPPORTED_OPERATION' })
      return api.originalTechnicalExpertise(
        discipline,
        () => 0,
        () => 8,
        () =>
          current(draft)
            .get(id)!
            .map(row => ({ cause: row.cause, changes: [{ id: row.id - 168, operator: 0, value: 1 }] })),
      )
    },
  }
  if (!missing) host.critterEffects = effects
  engine = new api.Engine({
    host,
    resolver: {
      contentIdentity: 'owned-effects-v1',
      resolve: (id: string) => (id === definition.id ? definition : undefined),
    },
    seed: 1,
  })
  return {
    engine,
    host,
    objects,
    calls,
    effects,
    published,
    stage,
    rows: () => [...rows].map(([id, list]) => [id, list.map(row => ({ ...row }))]),
    run: () => engine.prepare({ scriptId: definition.id, triggererId: 'pc', attacheeId: 'npc', playerId: 'pc' }),
  }
}
const facts = (calls: any[]) => calls.map(call => call.slice(0, -1))
const fault = (code: string, operation: string, opcode?: number) => (error: any) =>
  error.code === code &&
  error.source?.scriptId === 'owned:effects' &&
  error.source.line === 17 &&
  error.source.operation === operation &&
  error.source.opcode === opcode

test('77 snapshots the whole producer before ID/cause evaluation and preserves duplicates and order', () => {
  const events: string[] = [],
    selected = [{ id: 'pc' }, { id: 'npc' }, { id: 'pc' }]
  const f = fixture(ctx => {
    events.length = 0
    ctx.at(17)
    ctx.game.actions.addEffect(
      { kind: 'selection', selector: 3, any: true, objects: selected },
      {
        kind: 'number-reference',
        get value() {
          events.push('id')
          selected[1] = { id: 'wall' }
          return 0x1000000a9
        },
      },
      {
        kind: 'number-reference',
        get value() {
          events.push('cause')
          return 5
        },
      },
    )
  })
  f.host.getObject = (id: string) => {
    events.push('resolve:' + id)
    return f.objects.get(id) ?? null
  }
  const add = f.effects.add
  f.effects.add = function (...args: Parameters<typeof add>) {
    events.push('add:' + args[0])
    add.apply(this, args)
    if (args[0] === 'pc') f.objects.delete('npc')
  }
  const tx = f.run()
  assert.deepEqual(events, ['resolve:pc', 'resolve:npc', 'resolve:pc', 'id', 'cause', 'add:pc', 'add:npc', 'add:pc'])
  assert.deepEqual(facts(f.calls), [
    ['add', 'pc', 169, 5],
    ['add', 'npc', 169, 5],
    ['add', 'pc', 169, 5],
  ])
  assert.equal(
    f.calls.every(call => call.at(-1) === f.calls[0].at(-1)),
    true,
  )
  tx.rollback()
  assert.deepEqual(f.rows(), [
    ['pc', []],
    ['npc', []],
  ])
  f.engine.dispose()
})
test('78 also walks the entire selection after evaluating ID exactly once', () => {
  let evaluations = 0
  const f = fixture(ctx => {
    ctx.game.actions.removeEffect(
      { kind: 'selection', selector: 3, any: true, objects: [{ id: 'pc' }, { id: 'npc' }, { id: 'pc' }] },
      {
        kind: 'number-reference',
        get value() {
          evaluations++
          return 169
        },
      },
    )
  })
  f.run().commit()
  assert.equal(evaluations, 1)
  assert.deepEqual(facts(f.calls), [
    ['remove', 'pc', 169],
    ['remove', 'npc', 169],
    ['remove', 'pc', 169],
  ])
  f.engine.dispose()
})
test('empty quantified producers still evaluate numbers but require no host; scalar NULL reaches the host', () => {
  let numbers = 0
  const empty = fixture(ctx => {
    const number = {
      kind: 'number-reference',
      get value() {
        numbers++
        return 5
      },
    }
    ctx.game.actions.addEffect({ kind: 'selection', selector: 3, any: true, objects: [] }, number, number)
    ctx.game.actions.removeEffect({ kind: 'selection', selector: 3, any: true, objects: [] }, number)
  }, true)
  empty.run().commit()
  assert.equal(numbers, 3)
  assert.deepEqual(empty.calls, [])
  empty.engine.dispose()
  const scalar = fixture(ctx => {
    ctx.game.addEffect(null, -0x80000000, 0x7fffffff)
    ctx.game.removeEffect(null, 0x7fffffff)
  })
  scalar.run().commit()
  assert.deepEqual(facts(scalar.calls), [
    ['add', null, -0x80000000, 0x7fffffff],
    ['remove', null, 0x7fffffff],
  ])
  scalar.engine.dispose()
})
test('named APIs observe staged expertise and remove the first ID while preserving causes', () => {
  const values: number[] = [],
    f = fixture(ctx => {
      ctx.game.addEffect(ctx.triggerer, 169, 2)
      ctx.game.addEffect(ctx.triggerer, 169, 5)
      values.push(ctx.game.technicalExpertise(ctx.triggerer, 1))
      ctx.game.removeEffect(ctx.triggerer, 169)
      values.push(ctx.game.technicalExpertise(ctx.triggerer, 1), ctx.game.technicalExpertise(ctx.triggerer, 6))
      return api.flow.skipDefault()
    })
  const tx = f.run()
  assert.equal(tx.runDefault, false)
  assert.deepEqual(values, [2, 1, 0])
  assert.deepEqual(f.rows(), [
    ['pc', []],
    ['npc', []],
  ])
  tx.commit()
  assert.deepEqual(f.rows(), [
    ['pc', [{ id: 169, cause: 5 }]],
    ['npc', []],
  ])
  assert.deepEqual(f.published, [])
  tx.flushEffects()
  assert.deepEqual(f.published, ['effects'])
  f.engine.dispose()
})
test('later faults and explicit committed rollback restore effect and script state together', () => {
  for (const lateFault of [false, true]) {
    const f = fixture(ctx => {
      ctx.shared.variable(1).value = 88
      ctx.game.addEffect(ctx.triggerer, 169, 5)
      if (lateFault) throw Error('owned late fault')
    })
    const before = f.engine.snapshot(),
      rows = f.rows()
    if (lateFault) assert.throws(f.run, /owned late fault/)
    else {
      const tx = f.run()
      tx.commit()
      assert.equal((f.rows()[0]![1] as Pair[]).length, 1)
      tx.rollback()
    }
    assert.deepEqual(f.rows(), rows)
    assert.deepEqual(f.engine.snapshot(), before)
    assert.deepEqual(f.published, [])
    f.engine.dispose()
  }
})
test('malformed producer identities and compound NULL tails fail before numeric operands and host calls', () => {
  for (const [selector, objects, code] of [
    [3, [{ id: 'pc' }, { id: 'missing' }], 'OBJECT_NOT_FOUND'],
    [3, [null], 'INVALID_OPERAND'],
    [13, [], 'UNSUPPORTED_SELECTOR'],
    [14, [], 'UNSUPPORTED_SELECTOR'],
  ] as const) {
    for (const name of ['addEffect', 'removeEffect']) {
      const f = fixture(ctx => {
        ctx.at(17)
        ctx.game.actions[name](
          { kind: 'selection', selector, objects, any: true },
          {
            kind: 'number-reference',
            get value() {
              throw Error('unreached ID')
            },
          },
          5,
        )
      })
      assert.throws(f.run, fault(code, name, name === 'addEffect' ? 77 : 78))
      assert.deepEqual(f.calls, [])
      f.engine.dispose()
    }
  }
})
test('missing, asynchronous and nonvoid hosts fault with original row/opcode even if the script catches', () => {
  for (const name of ['addEffect', 'removeEffect']) {
    for (const invalid of ['missing', Promise.resolve(), 1, null]) {
      const f = fixture(ctx => {
        ctx.at(17)
        ctx.shared.variable(1).value = 99
        try {
          ctx.game[name](ctx.triggerer, 169, 5)
        } catch {}
      })
      const before = f.engine.snapshot()
      if (invalid === 'missing') delete f.host.critterEffects
      else (f.effects as any)[name === 'addEffect' ? 'add' : 'remove'] = () => invalid
      assert.throws(
        f.run,
        (error: any) =>
          error.source?.operation === name &&
          error.source?.opcode === (name === 'addEffect' ? 77 : 78) &&
          error.source?.line === 17,
      )
      assert.deepEqual(f.engine.snapshot(), before)
      assert.deepEqual(f.rows(), [
        ['pc', []],
        ['npc', []],
      ])
      f.engine.dispose()
    }
  }
})
test('a later target failure rolls back previously staged targets and preserves source diagnostics', () => {
  const f = fixture(ctx => {
    ctx.at(17)
    ctx.game.actions.addEffect(
      { kind: 'selection', selector: 3, any: true, objects: [{ id: 'pc' }, { id: 'npc' }] },
      169,
      5,
    )
  })
  const add = f.effects.add
  f.effects.add = function (...args: Parameters<typeof add>) {
    if (args[0] === 'npc') throw Error('owned second target fault')
    add.apply(this, args)
  }
  const before = f.engine.snapshot()
  assert.throws(f.run, /owned second target fault/)
  assert.deepEqual(f.rows(), [
    ['pc', []],
    ['npc', []],
  ])
  assert.deepEqual(f.engine.snapshot(), before)
  f.engine.dispose()
})
test('effect plans and expertise never leak between independent worlds', () => {
  const first = fixture(ctx => ctx.game.addEffect(ctx.triggerer, 169, 5)),
    second = fixture(ctx => assert.equal(ctx.game.technicalExpertise(ctx.triggerer, 1), 0))
  first.run().commit()
  second.run().commit()
  assert.deepEqual(second.rows(), [
    ['pc', []],
    ['npc', []],
  ])
  first.engine.dispose()
  second.engine.dispose()
})
test('expertise validates discipline and signed synchronous host results with a named diagnostic', () => {
  for (const value of [Promise.resolve(2), 0.5, NaN, null, undefined, 0x80000000]) {
    const f = fixture(ctx => {
      ctx.at(17)
      ctx.game.technicalExpertise(ctx.triggerer, 1)
    })
    f.effects.expertise = () => value as number
    assert.throws(
      f.run,
      (error: any) =>
        error.source?.operation === 'technicalExpertise' &&
        error.source?.line === 17 &&
        error.source?.opcode === undefined,
    )
    f.engine.dispose()
  }
  for (const discipline of [-1, 8, 0.5]) {
    const f = fixture(ctx => {
      ctx.at(17)
      ctx.game.technicalExpertise(ctx.triggerer, discipline)
    })
    assert.throws(f.run)
    assert.deepEqual(f.calls, [])
    f.engine.dispose()
  }
})
