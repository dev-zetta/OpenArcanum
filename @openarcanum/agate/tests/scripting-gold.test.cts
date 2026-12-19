// SPDX-License-Identifier: GPL-3.0-or-later
import type {
  ScriptDefinition,
  ScriptHost,
  ScriptInvocation,
  ScriptTransactionDraft,
  ServerScriptContext,
} from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const output = await build({
    stdin: {
      contents:
        "export {default as Engine} from './shared/scripting/ScriptEngine';export {flow} from './shared/scripting/ScriptApi';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'scripting-gold-tests.ts',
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
  compiled._compile(output.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
function fixture(handler: (ctx: ServerScriptContext) => any, currency = true) {
  let amounts = new Map([
      ['pc', 37],
      ['npc', 10],
    ]),
    reads = 0
  const calls: {
    kind: string
    id: string
    amount: number
    draft: ScriptTransactionDraft
    invocation: Readonly<ScriptInvocation>
  }[] = []
  const candidates = new WeakMap<ScriptTransactionDraft, Map<string, number>>()
  const definition: ScriptDefinition = {
    id: 'gold:test',
    name: 'Owned Gold SDK test',
    realm: 'server',
    entryPoints: { 0: handler },
  }
  const candidate = (draft: ScriptTransactionDraft) => {
    let next = candidates.get(draft)
    if (!next) {
      const before = amounts
      next = new Map(amounts)
      const after = next
      candidates.set(draft, after)
      draft.enlist({
        apply() {
          amounts = after
        },
        rollback() {
          amounts = before
        },
      })
    }
    return next
  }
  const host: ScriptHost = {
    getObject: id => (['pc', 'npc'].includes(id) ? { id, type: id === 'pc' ? 'Pc' : 'Npc' } : null),
    isOff: () => false,
    prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
    ...(currency
      ? {
          currency: {
            amount(id: string, draft?: ScriptTransactionDraft) {
              reads++
              return ((draft && candidates.get(draft)) || amounts).get(id)!
            },
            adjust(id: string, amount: number, draft: ScriptTransactionDraft, invocation: Readonly<ScriptInvocation>) {
              calls.push({ kind: 'adjust', id, amount, draft, invocation })
              const next = candidate(draft)
              next.set(id, next.get(id)! + amount)
            },
            transfer(
              id: string,
              to: string,
              amount: number,
              draft: ScriptTransactionDraft,
              invocation: Readonly<ScriptInvocation>,
            ) {
              calls.push({ kind: 'transfer', id, amount, draft, invocation })
              const next = candidate(draft)
              next.set(id, next.get(id)! - amount)
              next.set(to, next.get(to)! + amount)
            },
          },
        }
      : {}),
  }
  const engine = new api.Engine({
    host,
    resolver: {
      contentIdentity: 'owned-gold-sdk-v1',
      resolve: (id: string) => (id === definition.id ? definition : undefined),
    },
  })
  return {
    engine,
    host,
    calls,
    get amounts() {
      return amounts
    },
    get reads() {
      return reads
    },
    prepare: () => engine.prepare({ scriptId: definition.id, playerId: 'pc', triggererId: 'pc', attacheeId: 'npc' }),
  }
}

test('editable Gold APIs and original action35 share the current draft and preserve exact rollback', () => {
  const f = fixture(ctx => {
      assert.equal(ctx.game.goldAmount(ctx.triggerer!), 37)
      ctx.at(8, 'adjustGold', 35)
      ctx.game.actions.adjustGold(ctx.triggerer, -7)
      assert.equal(ctx.game.goldAmount(ctx.triggerer!), 30)
      ctx.game.adjustGold(ctx.attachee, 12)
      ctx.game.transferGold(ctx.triggerer!, ctx.attachee!, 5)
      assert.equal(ctx.game.goldAmount(ctx.triggerer!), 25)
      assert.equal(ctx.game.goldAmount(ctx.attachee!), 27)
      return api.flow.runDefault()
    }),
    original = f.amounts,
    snapshot = f.engine.snapshot(),
    transaction = f.prepare()
  assert.strictEqual(f.amounts, original)
  assert.deepEqual(
    [...f.amounts],
    [
      ['pc', 37],
      ['npc', 10],
    ],
  )
  assert.equal(f.calls.length, 3)
  assert.ok(f.calls.every(row => row.draft === f.calls[0].draft && Object.isFrozen(row.invocation)))
  assert.equal(f.calls[0].invocation.playerId, 'pc')
  transaction.commit()
  assert.deepEqual(
    [...f.amounts],
    [
      ['pc', 25],
      ['npc', 27],
    ],
  )
  transaction.rollback()
  assert.strictEqual(f.amounts, original)
  assert.deepEqual(f.engine.snapshot(), snapshot)
})

test('original hasGold2 uses signed inclusive thresholds and nonempty any/every selectors', () => {
  const f = fixture(ctx => {
    const set = (any: boolean, objects = [ctx.triggerer!, ctx.attachee!]) => ({
      kind: 'selection' as const,
      selector: any ? 3 : 2,
      any,
      objects,
    })
    assert.equal(ctx.game.conditions.hasGold(ctx.triggerer, 37), true)
    assert.equal(ctx.game.conditions.hasGold(ctx.triggerer, 38), false)
    assert.equal(ctx.game.conditions.hasGold(ctx.triggerer, -1), true)
    assert.equal(ctx.game.conditions.hasGold(set(true), 20), true)
    assert.equal(ctx.game.conditions.hasGold(set(false), 20), false)
    assert.equal(ctx.game.conditions.hasGold(set(false), 10), true)
    assert.equal(ctx.game.conditions.hasGold(set(false, []), 0), false)
    assert.equal(ctx.game.conditions.hasGold(set(true, []), -1), false)
    assert.equal(ctx.game.hasGold(null, 0), false)
    assert.equal(ctx.game.hasGold(ctx.attachee, 10), true)
    return api.flow.skipDefault()
  })
  f.prepare().commit()
})

test('null adjustments and zero do not require a currency host; nonzero mutations do', () => {
  fixture(ctx => {
    ctx.game.adjustGold(null, 100)
    ctx.game.adjustGold(ctx.triggerer, 0)
    ctx.game.actions.adjustGold(null, -2147483648)
    ctx.game.transferGold(ctx.triggerer!, ctx.attachee!, 0)
    return api.flow.runDefault()
  }, false)
    .prepare()
    .commit()
  const f = fixture(ctx => {
    ctx.at(17)
    ctx.game.actions.adjustGold(ctx.triggerer, 1)
  }, false)
  assert.throws(
    () => f.prepare(),
    (error: any) =>
      error.code === 'UNSUPPORTED_OPERATION' &&
      error.source?.line === 17 &&
      error.source?.operation === 'adjustGold' &&
      error.source?.opcode === 35,
  )
})

test('caught Gold overflow, invalid operands and host failures poison prior script effects', () => {
  for (const mode of ['min', 'decimal', 'operand', 'host']) {
    const f = fixture(ctx => {
      ctx.shared.variable(1).value = 90
      ctx.game.adjustGold(ctx.triggerer, 3)
      try {
        if (mode === 'min') ctx.game.adjustGold(ctx.triggerer, -2147483648)
        else if (mode === 'decimal') ctx.game.adjustGold(ctx.triggerer, 1.5)
        else if (mode === 'operand') ctx.game.actions.adjustGold(ctx.triggerer, 'invalid')
        else ctx.game.transferGold(ctx.triggerer!, ctx.attachee!, 2)
      } catch {}
      return api.flow.runDefault()
    })
    if (mode === 'host')
      f.host.currency!.transfer = () => {
        throw new Error('insertion rejected')
      }
    const before = f.engine.snapshot(),
      amounts = f.amounts
    assert.throws(() => f.prepare())
    assert.strictEqual(f.amounts, amounts)
    assert.deepEqual(f.engine.snapshot(), before)
  }
})

test('invalid host quantity faults with the caller source and cannot be mistaken for affordability', () => {
  const f = fixture(ctx => {
    ctx.at(23)
    ctx.game.conditions.hasGold(ctx.triggerer, 1)
  })
  f.host.currency!.amount = () => -1
  assert.throws(
    () => f.prepare(),
    (error: any) => error.source?.line === 23 && error.source?.operation === 'hasGold' && error.source?.opcode === 2,
  )
})
