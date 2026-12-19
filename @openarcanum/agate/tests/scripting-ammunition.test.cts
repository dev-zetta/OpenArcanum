// SPDX-License-Identifier: GPL-3.0-or-later
import type {
  ScriptDefinition,
  ScriptHost,
  ScriptInvocation,
  ScriptTransactionDraft,
  ServerScriptContext,
  ClientScriptDefinition,
  ScriptPresentation,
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
        "export {default as Engine} from './shared/scripting/ScriptEngine';export {default as ClientEngine} from './shared/scripting/ClientScriptEngine';export {flow,ammunitionTypes} from './shared/scripting/ScriptApi';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'scripting-ammunition-tests.ts',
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
interface Call {
  kind: 'amount' | 'consume' | 'transfer'
  id?: string
  weapon?: string | null
  from?: string | null
  to?: string | null
  amount?: number
  type?: number
  count?: number
  discardAll?: boolean
  draft: ScriptTransactionDraft
  invocation?: Readonly<ScriptInvocation>
}
/** This host owns only a tiny reversible quantity ledger. Native object lookup,
 * Source admission, Insert/Destroy and lifecycle are covered by their own owners;
 * no such permission is supplied by the SDK fixture. */
function fixture(handler: (ctx: ServerScriptContext) => any, enabled = true) {
  let quantities = new Map([
      ['pc', 7],
      ['npc', 3],
    ]),
    lateFailure = false,
    quantityApplies = 0
  const calls: Call[] = [],
    candidates = new WeakMap<ScriptTransactionDraft, Map<string, number>>()
  const current = (draft: ScriptTransactionDraft) => candidates.get(draft) ?? quantities
  const candidate = (draft: ScriptTransactionDraft) => {
    let next = candidates.get(draft)
    if (!next) {
      const before = quantities
      next = new Map(quantities)
      const after = next
      candidates.set(draft, after)
      draft.enlist({
        apply() {
          quantities = after
          quantityApplies++
        },
        rollback() {
          quantities = before
        },
      })
    }
    return next
  }
  const host: ScriptHost = {
    getObject: id =>
      ['pc', 'npc', 'weapon'].includes(id) ? { id, type: id === 'pc' ? 'Pc' : id === 'npc' ? 'Npc' : 'Weapon' } : null,
    isOff: () => false,
    prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
    ...(enabled
      ? {
          ammunition: {
            amount(id: string, type: 0 | 1 | 2 | 3, draft: ScriptTransactionDraft) {
              calls.push({ kind: 'amount', id, type, draft })
              return current(draft).get(id)!
            },
            consume(
              weapon: string | null,
              id: string,
              count: number,
              discardAll: boolean,
              draft: ScriptTransactionDraft,
              invocation: Readonly<ScriptInvocation>,
            ) {
              calls.push({ kind: 'consume', weapon, id, count, discardAll, draft, invocation })
              const available = current(draft).get(id)!,
                needed = discardAll ? available : count
              if (available < needed) return false
              candidate(draft).set(id, available - needed)
              if (lateFailure)
                draft.enlist({
                  apply() {
                    assert.equal(quantities.get(id), available - needed)
                    throw new Error('late SDK participant failure')
                  },
                  rollback() {},
                })
              return true
            },
            transfer(
              from: string | null,
              to: string | null,
              amount: number,
              type: 0 | 1 | 2 | 3,
              draft: ScriptTransactionDraft,
              invocation: Readonly<ScriptInvocation>,
            ) {
              calls.push({ kind: 'transfer', from, to, amount, type, draft, invocation })
              const available = from === null ? amount : current(draft).get(from)!
              if (available < amount) return false
              const next = candidate(draft)
              if (from !== null) next.set(from, available - amount)
              if (to !== null) next.set(to, (next.get(to) ?? 0) + amount)
              return true
            },
          },
        }
      : {}),
  }
  const definition: ScriptDefinition = {
    id: 'ammunition:test',
    name: 'Owned ammunition SDK test',
    realm: 'server',
    entryPoints: { 0: handler },
  }
  const engine = new api.Engine({
    host,
    resolver: {
      contentIdentity: 'owned-ammunition-sdk-v1',
      resolve: (id: string) => (id === definition.id ? definition : undefined),
    },
  })
  return {
    engine,
    host,
    calls,
    get quantities() {
      return quantities
    },
    get quantityApplies() {
      return quantityApplies
    },
    failApply() {
      lateFailure = true
    },
    prepare: () => engine.prepare({ scriptId: definition.id, playerId: 'pc', triggererId: 'pc', attacheeId: 'npc' }),
  }
}

test('ammunition SDK reads and mutations share the prepared draft and roll back exact quantities and script state', () => {
  const f = fixture(ctx => {
      const weapon = ctx.object({ id: 'weapon' })!
      assert.equal(ctx.game.ammunitionAmount(ctx.triggerer!, api.ammunitionTypes.arrows), 7)
      ctx.shared.variable(1).value = 19
      assert.equal(ctx.game.consumeAmmunition(weapon, ctx.triggerer!, 2), true)
      assert.equal(ctx.game.ammunitionAmount(ctx.triggerer!, 0), 5)
      assert.equal(ctx.game.transferAmmunition(ctx.triggerer!, ctx.attachee!, 3, 0), true)
      assert.equal(ctx.game.ammunitionAmount(ctx.triggerer!, 0), 2)
      assert.equal(ctx.game.ammunitionAmount(ctx.attachee!, 0), 6)
      return api.flow.runDefault()
    }),
    baseline = f.engine.snapshot(),
    original = f.quantities,
    prepared = f.prepare()
  assert.strictEqual(f.quantities, original)
  assert.deepEqual(
    [...f.quantities],
    [
      ['pc', 7],
      ['npc', 3],
    ],
  )
  assert.ok(f.calls.every(row => row.draft === f.calls[0]!.draft))
  const mutations = f.calls.filter(row => row.kind !== 'amount')
  assert.equal(mutations.length, 2)
  assert.ok(mutations.every(row => Object.isFrozen(row.invocation) && row.invocation!.playerId === 'pc'))
  prepared.commit()
  assert.deepEqual(
    [...f.quantities],
    [
      ['pc', 2],
      ['npc', 6],
    ],
  )
  prepared.rollback()
  assert.strictEqual(f.quantities, original)
  assert.deepEqual(f.engine.snapshot(), baseline)
})

test('insufficient ammunition returns false without poisoning earlier valid script and quantity effects', () => {
  const f = fixture(ctx => {
      ctx.shared.variable(2).value = 17
      assert.equal(ctx.game.consumeAmmunition(null, ctx.triggerer!, 2), true)
      assert.equal(ctx.game.consumeAmmunition(null, ctx.triggerer!, 6), false)
      assert.equal(ctx.game.transferAmmunition(ctx.triggerer!, ctx.attachee!, 6, 1), false)
      assert.equal(ctx.game.ammunitionAmount(ctx.triggerer!, 1), 5)
    }),
    before = f.engine.snapshot(),
    prepared = f.prepare()
  assert.deepEqual(
    [...f.quantities],
    [
      ['pc', 7],
      ['npc', 3],
    ],
  )
  prepared.commit()
  assert.deepEqual(
    [...f.quantities],
    [
      ['pc', 5],
      ['npc', 3],
    ],
  )
  assert.notDeepEqual(f.engine.snapshot(), before)
})

test('ammunition defaults pass count one while discard passes count zero and nullable transfer operands remain explicit', () => {
  const f = fixture(ctx => {
    assert.equal(ctx.game.consumeAmmunition(null, ctx.triggerer!), true)
    assert.equal(ctx.game.consumeAmmunition(null, ctx.triggerer!, 0), true)
    assert.equal(ctx.game.discardAmmunition(null, ctx.attachee!), true)
    assert.equal(ctx.game.transferAmmunition(null, ctx.attachee!, 4, 2), true)
    assert.equal(ctx.game.transferAmmunition(ctx.attachee!, null, 1, 2), true)
  })
  f.prepare().commit()
  assert.deepEqual(
    f.calls.filter(row => row.kind === 'consume').map(row => [row.weapon, row.count, row.discardAll]),
    [
      [null, 1, false],
      [null, 0, false],
      [null, 0, true],
    ],
  )
  assert.deepEqual(
    f.calls.filter(row => row.kind === 'transfer').map(row => [row.from, row.to, row.amount, row.type]),
    [
      [null, 'npc', 4, 2],
      ['npc', null, 1, 2],
    ],
  )
  assert.deepEqual(
    [...f.quantities],
    [
      ['pc', 6],
      ['npc', 3],
    ],
  )
})

test('caught unavailable asynchronous and nonboolean ammunition capabilities poison every prior staged effect', () => {
  for (const mode of [
    'unavailable',
    'async-consume',
    'async-transfer',
    'bad-consume',
    'bad-transfer',
    'throwing-consume',
  ]) {
    const f = fixture(ctx => {
      ctx.shared.variable(3).value = 91
      if (mode !== 'unavailable') assert.equal(ctx.game.transferAmmunition(null, ctx.triggerer!, 2, 0), true)
      try {
        if (mode.endsWith('transfer')) ctx.game.transferAmmunition(ctx.triggerer!, ctx.attachee!, 1, 0)
        else ctx.game.consumeAmmunition(null, ctx.triggerer!, 1)
      } catch {}
      return api.flow.runDefault()
    }, mode !== 'unavailable')
    if (mode === 'async-consume') f.host.ammunition!.consume = (() => Promise.resolve(true)) as any
    if (mode === 'async-transfer') {
      const selected = f.host.ammunition!.transfer
      let count = 0
      f.host.ammunition!.transfer = ((...args: Parameters<typeof selected>) =>
        ++count === 1 ? selected(...args) : Promise.resolve(true)) as any
    }
    if (mode === 'bad-consume') f.host.ammunition!.consume = (() => 1) as any
    if (mode === 'bad-transfer') {
      const selected = f.host.ammunition!.transfer
      let count = 0
      f.host.ammunition!.transfer = ((...args: Parameters<typeof selected>) =>
        ++count === 1 ? selected(...args) : undefined) as any
    }
    if (mode === 'throwing-consume')
      f.host.ammunition!.consume = () => {
        throw new Error('real host fault')
      }
    const before = f.engine.snapshot(),
      quantities = f.quantities
    assert.throws(() => f.prepare())
    assert.strictEqual(f.quantities, quantities)
    assert.deepEqual(f.engine.snapshot(), before)
  }
})

test('ammunition diagnostics retain the current row and owned operation without inheriting an unrelated native opcode', () => {
  const operations = ['ammunitionAmount', 'consumeAmmunition', 'discardAmmunition', 'transferAmmunition'] as const
  for (const operation of operations) {
    const f = fixture(ctx => {
      ctx.at(27, 'damage', 126)
      if (operation === 'ammunitionAmount') ctx.game.ammunitionAmount(ctx.triggerer!, 0)
      else if (operation === 'consumeAmmunition') ctx.game.consumeAmmunition(null, ctx.triggerer!)
      else if (operation === 'discardAmmunition') ctx.game.discardAmmunition(null, ctx.triggerer!)
      else ctx.game.transferAmmunition(ctx.triggerer!, ctx.attachee!, 1, 0)
    }, false)
    assert.throws(
      () => f.prepare(),
      (error: any) =>
        error.code === 'UNSUPPORTED_OPERATION' &&
        error.source?.scriptId === 'ammunition:test' &&
        error.source?.line === 27 &&
        error.source?.operation === operation &&
        error.source?.opcode === undefined,
    )
  }
})

test('invalid ammunition operands and host read results fault before they can become insufficient-ammo booleans', () => {
  for (const mode of ['type', 'negative-count', 'fraction-count', 'negative-transfer', 'quantity', 'async-quantity']) {
    const f = fixture(ctx => {
      ctx.shared.variable(4).value = 8
      try {
        if (mode === 'type') ctx.game.ammunitionAmount(ctx.triggerer!, 4 as any)
        else if (mode === 'negative-count') ctx.game.consumeAmmunition(null, ctx.triggerer!, -1)
        else if (mode === 'fraction-count') ctx.game.consumeAmmunition(null, ctx.triggerer!, 1.5)
        else if (mode === 'negative-transfer') ctx.game.transferAmmunition(null, ctx.attachee!, -1, 0)
        else ctx.game.ammunitionAmount(ctx.triggerer!, 0)
      } catch {}
    })
    if (mode === 'quantity') f.host.ammunition!.amount = () => -1
    if (mode === 'async-quantity') f.host.ammunition!.amount = (() => Promise.resolve(3)) as any
    const before = f.engine.snapshot()
    assert.throws(() => f.prepare())
    assert.deepEqual(f.engine.snapshot(), before)
    if (!mode.endsWith('quantity')) assert.equal(f.calls.length, 0)
  }
})

test('a late prepared participant failure restores ammunition and shared state atomically', () => {
  const f = fixture(ctx => {
      ctx.shared.variable(5).value = 12
      ctx.game.consumeAmmunition(null, ctx.triggerer!, 3)
    }),
    before = f.engine.snapshot(),
    quantities = f.quantities
  f.failApply()
  const prepared = f.prepare()
  assert.throws(() => prepared.commit(), /late SDK participant failure/)
  assert.equal(f.quantityApplies, 1)
  assert.strictEqual(f.quantities, quantities)
  assert.deepEqual(
    [...f.quantities],
    [
      ['pc', 7],
      ['npc', 3],
    ],
  )
  assert.deepEqual(f.engine.snapshot(), before)
})

test('client script modules receive no ammunition authority while retaining local presentation behavior', () => {
  const effects: ScriptPresentation[] = []
  const definition: ClientScriptDefinition = {
    id: 'ammunition:client',
    name: 'Client ammunition isolation',
    realm: 'client',
    entryPoints: {
      0(ctx) {
        assert.equal('game' in ctx, false)
        assert.equal('ammunition' in ctx, false)
        assert.equal('shared' in ctx, false)
        ctx.data.calls = Number(ctx.data.calls ?? 0) + 1
        ctx.ui.message('client-local')
      },
    },
  }
  const client = new api.ClientEngine({
    scripts: [definition],
    emitPresentation: (effect: ScriptPresentation) => effects.push(effect),
  })
  client.run(definition.id, 0, {})
  assert.equal(client.snapshot()[definition.id].calls, 1)
  assert.deepEqual(effects, [{ type: 'message', text: 'client-local' }])
})
