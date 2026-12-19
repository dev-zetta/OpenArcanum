// SPDX-License-Identifier: GPL-3.0-or-later
// Real ScriptEngine transactions over an authored condition ledger. Native
// predicates are primary-derived; this model grants no world/source admission.
import type {
  ScriptTransactionDraft,
  ServerScriptContext,
  ScriptOperand,
} from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path'),
  Module = require('node:module')
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export {default as ScriptEngine} from './shared/scripting/ScriptEngine';
    export * from './shared/scripting/ScriptApi'; export * from './shared/scripting/OriginalCritterConditions';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-critter-conditions.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
interface Row {
  hp: number
  flags: number
}
function fixture() {
  const objects = new Map([
    ['npc-a', { id: 'npc-a', type: 'Npc' }],
    ['npc-b', { id: 'npc-b', type: 'Npc' }],
    ['pc', { id: 'pc', type: 'Pc' }],
  ])
  let live = new Map<string, Row>([
    ['npc-a', { hp: 85, flags: 0 }],
    ['npc-b', { hp: 0, flags: 0x4000 }],
    ['pc', { hp: 20, flags: 0x4000 }],
  ])
  const pending = new WeakMap<ScriptTransactionDraft, Map<string, Row>>(),
    published: string[] = [],
    reads: string[] = []
  let handler: (ctx: ServerScriptContext) => void = () => {}
  const stage = (id: string, row: Row, draft: ScriptTransactionDraft) => {
    let candidate = pending.get(draft)
    if (!candidate) {
      const before = live
      candidate = new Map([...before].map(([id, row]) => [id, { ...row }]))
      pending.set(draft, candidate)
      const captured = candidate
      let applied = false
      draft.enlist({
        apply() {
          assert.ok(live === before, 'condition ledger is current')
          live = captured
          applied = true
        },
        rollback() {
          if (applied) {
            assert.ok(live === captured, 'condition rollback owns ledger')
            live = before
            applied = false
          }
        },
        publish() {
          published.push('ledger')
        },
      })
    }
    assert.ok(candidate.has(id), 'staged condition object exists')
    candidate.set(id, { ...row })
  }
  const current = (id: string, draft: ScriptTransactionDraft) => {
    draft.gameClockMs()
    const row = (pending.get(draft) ?? live).get(id)
    assert.ok(row, 'condition identity exists')
    return row
  }
  const host: any = {
    getObject: (id: string) => objects.get(id) ?? null,
    isOff: () => false,
    prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
    critterConditions: {
      isDead(id: string, draft: ScriptTransactionDraft) {
        reads.push(`dead:${id}`)
        return api.originalCritterIsDead(current(id, draft).hp)
      },
      hasSurrendered(id: string, draft: ScriptTransactionDraft) {
        reads.push(`surrendered:${id}`)
        return api.originalNpcHasSurrendered(objects.get(id)?.type === 'Npc' ? 16 : 15, current(id, draft).flags)
      },
    },
  }
  const definition = api.defineScript({
    id: 'native:check',
    name: 'Owned native predicates',
    realm: 'server',
    entryPoints: {
      0(ctx: ServerScriptContext) {
        handler(ctx)
      },
    },
  })
  const engine = new api.ScriptEngine({
    host,
    seed: 123,
    randomProfile: 'original-lcg15-v1',
    resolver: {
      contentIdentity: 'owned-native-critter-conditions',
      resolve: (id: string) => (id === definition.id ? definition : undefined),
    },
  })
  const prepare = (action: (draft: ScriptTransactionDraft) => void) => engine.prepareDraft(action)
  const invoke = (action: typeof handler, attacheeId: string | null = 'npc-a') => {
    handler = action
    return prepare(draft => {
      draft.invoke({ scriptId: definition.id, attacheeId })
    })
  }
  const selection = (ids: readonly string[], any: boolean): ScriptOperand => ({
    kind: 'selection',
    selector: any ? 3 : 2,
    any,
    objects: ids.map(id => ({ ...objects.get(id)! })),
  })
  return {
    engine,
    host,
    objects,
    stage,
    published,
    reads,
    prepare,
    invoke,
    selection,
    setHandler(action: typeof handler) {
      handler = action
    },
    live: (): [string, Row][] => [...live].map(([id, row]) => [id, { ...row }]),
  }
}

test('primary native current HP and surrender precedence have explicit bounded truth tables', () => {
  for (const [hp, dead] of [
    [null, true],
    [-0x80000000, true],
    [-1, true],
    [0, true],
    [1, false],
    [85, false],
    [0x7fffffff, false],
  ] as const)
    assert.equal(api.originalCritterIsDead(hp), dead)
  for (const flags of [0, 1, 0x10, 0x4000, 0x4010, 0x80004000, -0x7fffc000]) {
    assert.equal(api.originalNpcHasSurrendered(16, flags), (flags & 0x4000) !== 0 && (flags & 0x10) === 0)
    assert.equal(api.originalNpcHasSurrendered(15, flags), false)
    assert.equal(api.originalNpcHasSurrendered(2, flags), false)
  }
  for (const bad of [NaN, Infinity, 1.5, -0x80000001, 0x80000000])
    assert.throws(() => api.originalCritterIsDead(bad), /Invalid original current HP/)
  for (const bad of [NaN, -0x80000001, 0x100000000, 1.5])
    assert.throws(() => api.originalNpcHasSurrendered(16, bad), /Invalid original critter condition/)
})

test('null scalar focus is dead, empty any/every sets are false, and nonNPC surrender needs no capability', () => {
  const f = fixture()
  delete f.host.critterConditions
  f.invoke(ctx => {
    assert.equal(ctx.game.conditions.objIsDead(ctx.attachee), true)
    assert.equal(ctx.game.conditions.objHasSurrendered(ctx.attachee), false)
    assert.equal(ctx.game.conditions.objIsDead(ctx.localObject(0)), true)
    for (const any of [true, false]) {
      assert.equal(ctx.game.conditions.objIsDead(f.selection([], any)), false)
      assert.equal(ctx.game.conditions.objHasSurrendered(f.selection([], any)), false)
    }
    assert.equal(
      ctx.game.conditions.objHasSurrendered({ id: 'pc', type: 'Npc' }),
      false,
      'scalar type is authoritative',
    )
  }, null).commit()
  assert.deepEqual(f.reads, [])
})

test('quantified native predicates read every member in order and require at least one match', () => {
  const f = fixture()
  f.invoke(ctx => {
    const any = f.selection(['npc-a', 'npc-b'], true),
      every = f.selection(['npc-a', 'npc-b'], false)
    assert.equal(ctx.game.conditions.objIsDead(any), true)
    assert.equal(ctx.game.conditions.objIsDead(every), false)
    assert.equal(ctx.game.conditions.objHasSurrendered(any), true)
    assert.equal(ctx.game.conditions.objHasSurrendered(every), false)
    assert.equal(ctx.game.conditions.objIsDead(f.selection(['npc-a'], true)), false)
    assert.equal(ctx.game.conditions.objHasSurrendered(f.selection(['pc', 'npc-b'], false)), false)
  }).commit()
  assert.deepEqual(f.reads, [
    'dead:npc-a',
    'dead:npc-b',
    'dead:npc-a',
    'dead:npc-b',
    'surrendered:npc-a',
    'surrendered:npc-b',
    'surrendered:npc-a',
    'surrendered:npc-b',
    'dead:npc-a',
    'surrendered:npc-b',
  ])
})

test('forged and stale quantified types are resolved through current authority identities', () => {
  const f = fixture()
  f.invoke(ctx => {
    const forged = {
      kind: 'selection',
      selector: 3,
      any: true,
      objects: [{ id: 'npc-b', type: 'Pc' }],
    } as ScriptOperand
    assert.equal(ctx.game.conditions.objHasSurrendered(forged), true, 'forged Pc type cannot hide a surrendered NPC')
    f.objects.get('pc')!.type = 'Pc'
    const stale = { kind: 'selection', selector: 3, any: true, objects: [{ id: 'pc', type: 'Npc' }] } as ScriptOperand
    assert.equal(ctx.game.conditions.objHasSurrendered(stale), false)
  }).commit()
  assert.deepEqual(f.reads, ['surrendered:npc-b'])
  for (const objects of [[{ type: 'Pc' }], [{ id: 'missing', type: 'Pc' }]]) {
    const before = f.engine.snapshot()
    assert.throws(
      () =>
        f.invoke(ctx => {
          ctx.game.conditions.objHasSurrendered({ kind: 'selection', selector: 3, any: true, objects } as ScriptOperand)
        }),
      /registered object identities|unavailable/,
    )
    assert.deepEqual(f.engine.snapshot(), before)
  }
})

test('earlier real draft lifecycle writes are visible to predicates and rollback with script RNG', () => {
  const f = fixture(),
    before = f.engine.snapshot(),
    live = f.live()
  f.setHandler(ctx => {
    assert.equal(ctx.game.conditions.objIsDead(ctx.attachee), true)
    assert.equal(ctx.game.conditions.objHasSurrendered(ctx.attachee), true)
    ctx.shared.variable(1).value = ctx.game.random(1, 100)
  })
  const tx = f.prepare(draft => {
    f.stage('npc-a', { hp: 0, flags: 0x4000 }, draft)
    draft.invoke({ scriptId: 'native:check', attacheeId: 'npc-a' })
  })
  assert.deepEqual(f.live(), live)
  assert.deepEqual(f.engine.snapshot(), before)
  tx.commit()
  assert.equal(f.live()[0]![1]!.hp, 0)
  assert.notEqual(f.engine.snapshot().rng, before.rng)
  assert.deepEqual(f.published, [])
  tx.rollback()
  assert.deepEqual(f.live(), live)
  assert.deepEqual(f.engine.snapshot(), before)
  f.setHandler(ctx => {
    assert.equal(ctx.game.conditions.objHasSurrendered(ctx.attachee), false)
  })
  f.prepare(draft => {
    f.stage('npc-a', { hp: 85, flags: 0x4010 }, draft)
    draft.invoke({ scriptId: 'native:check', attacheeId: 'npc-a' })
  }).commit()
})

test('missing, invalid and async host results poison caught condition failures before publication', () => {
  for (const result of [undefined, 0, 'false', Promise.resolve(false), { then() {} }]) {
    const f = fixture(),
      before = f.engine.snapshot(),
      live = f.live()
    f.host.critterConditions.isDead = () => result
    f.setHandler(ctx => {
      ctx.shared.variable(1).value = ctx.game.random(1, 100)
      try {
        ctx.game.conditions.objIsDead(ctx.attachee)
      } catch {}
    })
    assert.throws(
      () =>
        f.prepare(draft => {
          f.stage('npc-a', { hp: 0, flags: 0 }, draft)
          draft.invoke({ scriptId: 'native:check', attacheeId: 'npc-a' })
        }),
      /explicit boolean|synchronously/,
    )
    assert.deepEqual(f.engine.snapshot(), before)
    assert.deepEqual(f.live(), live)
    assert.deepEqual(f.published, [])
  }
  const f = fixture()
  delete f.host.critterConditions
  assert.throws(
    () =>
      f.invoke(ctx => {
        try {
          ctx.game.conditions.objIsDead(ctx.attachee)
        } catch {}
      }),
    /conditions are unavailable/,
  )
})

test('late participant faults roll conditions, script state and staged lifecycle back without publishing', () => {
  const f = fixture(),
    before = f.engine.snapshot(),
    live = f.live()
  f.setHandler(ctx => {
    assert.equal(ctx.game.conditions.objIsDead(ctx.attachee), true)
    ctx.shared.variable(2).value = 99
  })
  const tx = f.prepare(draft => {
    f.stage('npc-a', { hp: -1, flags: 0 }, draft)
    draft.invoke({ scriptId: 'native:check', attacheeId: 'npc-a' })
    draft.enlist({
      apply() {
        throw Error('owned late condition fault')
      },
      rollback() {},
    })
  })
  assert.throws(() => tx.commit(), /owned late condition fault/)
  assert.deepEqual(f.engine.snapshot(), before)
  assert.deepEqual(f.live(), live)
  assert.deepEqual(f.published, [])
})

test('real select resolves every native scalar nil as dead while empty any and every producers remain false', () => {
  const f = fixture(),
    producers: number[] = []
  delete f.host.critterConditions
  f.host.select = (selector: number) => {
    assert.ok(selector === 2 || selector === 3)
    producers.push(selector)
    return []
  }
  f.invoke(ctx => {
    for (const selector of [0, 1, 10, 11, 12, 21]) {
      assert.equal(ctx.game.conditions.objIsDead(ctx.game.select(selector)), true, 'scalar selector ' + selector)
      assert.equal(ctx.game.conditions.objHasSurrendered(ctx.game.select(selector)), false, 'nil cannot surrender')
    }
    for (const selector of [2, 3]) {
      const empty = ctx.game.select(selector)
      assert.equal(ctx.game.conditions.objIsDead(empty), false)
      assert.equal(ctx.game.conditions.objHasSurrendered(empty), false)
    }
  }, null).commit()
  assert.deepEqual(producers, [2, 3])
  assert.deepEqual(f.reads, [])
})
