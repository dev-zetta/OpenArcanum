// SPDX-License-Identifier: GPL-3.0-or-later
import type {
  ScriptDefinition,
  ScriptHost,
  ScriptInvocation,
  ScriptObject,
  ScriptTransactionDraft,
  ServerHandler,
  ServerScriptContext,
} from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let Engine: typeof import('../dist-types/shared/scripting/ScriptEngine').default
let ScriptError: typeof import('../dist-types/shared/scripting/ScriptEngine').ScriptError
let flow: typeof import('../dist-types/shared/scripting/ScriptApi').flow
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const built = await build({
    stdin: {
      contents:
        "export {default as Engine,ScriptError} from './shared/scripting/ScriptEngine';export {flow} from './shared/scripting/ScriptApi';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'scripting-item-transfer-tests.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  ;({ Engine, ScriptError, flow } = compiled.exports)
})
function script(id: string, entries: ServerHandler | Record<number, ServerHandler>): ScriptDefinition {
  return { id, name: id, realm: 'server', entryPoints: typeof entries === 'function' ? { 0: entries } : entries }
}
interface Call {
  nameId: number
  fromId: string | null
  toId: string | null
  draft: ScriptTransactionDraft
  invocation: Readonly<ScriptInvocation>
}
/** A reversible scalar host spy, not an inventory or native transfer model.
 * Tests choose the host's policy; the SDK must forward it without interpreting
 * no-match/veto outcomes or committing a separate transaction. */
function fixture(definitions: ScriptDefinition[], missing = false) {
  const objects = new Map<string, ScriptObject>([
    ['pc', { id: 'pc', type: 'Pc' }],
    ['npc', { id: 'npc', type: 'Npc' }],
    ['key', { id: 'key', type: 'Key' }],
  ])
  const byId = new Map(definitions.map(value => [value.id, value])),
    calls: Call[] = [],
    effects: { text: string; recipientId: string | null }[] = [],
    published: string[] = []
  let ledger: readonly string[] = Object.freeze([]),
    applies = 0,
    discards = 0,
    implementation: ((call: Call) => unknown) | undefined
  const candidates = new WeakMap<ScriptTransactionDraft, string[]>()
  const stage = (draft: ScriptTransactionDraft, marker: string) => {
    let next = candidates.get(draft)
    if (!next) {
      const previous = ledger
      next = [...previous]
      const after = next
      candidates.set(draft, after)
      let applied = false
      draft.enlist({
        apply() {
          assert.equal(ledger === previous, true, 'host ledger baseline')
          ledger = after
          applied = true
          applies++
        },
        rollback() {
          if (applied) {
            assert.equal(ledger === after, true, 'host ledger candidate')
            ledger = previous
            applied = false
          }
        },
        discard() {
          discards++
        },
        publish() {
          published.push(...after.slice(previous.length))
        },
      })
    }
    next.push(marker)
  }
  const host: ScriptHost = {
    getObject: id => objects.get(id) ?? null,
    isOff: () => false,
    prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
    emitPresentation: (effect, recipientId) => {
      assert.ok(effect.type === 'message')
      effects.push({ text: effect.text, recipientId: recipientId ?? null })
    },
  }
  let engine: InstanceType<typeof Engine>
  if (!missing)
    host.itemTransfers = {
      transferNamed(nameId, fromId, toId, draft, invocation) {
        engine.assertDraft(draft)
        const call = { nameId, fromId, toId, draft, invocation }
        calls.push(call)
        return implementation?.(call) as void
      },
    }
  engine = new Engine({
    host,
    resolver: { contentIdentity: 'owned-item-transfer-sdk-v1', resolve: id => byId.get(id) },
    randomProfile: 'original-lcg15-v1',
    seed: 0,
  })
  const invocation: ScriptInvocation = {
    scriptId: 'items:main',
    entryLine: 0,
    attachmentPoint: 9,
    triggererId: 'pc',
    attacheeId: 'npc',
    extraId: 'key',
    playerId: 'pc',
  }
  return {
    engine,
    host,
    calls,
    effects,
    published,
    stage,
    invocation,
    prepare: () => engine.prepare(invocation),
    setTransfer(value: (call: Call) => unknown) {
      implementation = value
    },
    get ledger() {
      return ledger
    },
    get applies() {
      return applies
    },
    get discards() {
      return discards
    },
  }
}
const callFacts = (calls: readonly Call[]) => calls.map(({ nameId, fromId, toId }) => ({ nameId, fromId, toId }))

test('readable transfer and original action41 forward exact identities in one revocable draft with a frozen invocation', () => {
  const f = fixture([
    script('items:main', ctx => {
      assert.equal(ctx.game.transferItemNamed(4400, ctx.attachee, ctx.playerObject), undefined)
      ctx.at(17)
      assert.equal(ctx.game.actions.transferItem(-1, ctx.triggerer, ctx.attachee), undefined)
      ctx.shared.variable(1).value = 9
      return flow.runDefault()
    }),
  ])
  f.setTransfer(call => {
    f.stage(call.draft, String(call.nameId))
  })
  const previous = f.ledger,
    before = f.engine.snapshot(),
    tx = f.prepare()
  assert.equal(f.ledger === previous, true)
  assert.equal(f.applies, 0)
  assert.deepEqual(callFacts(f.calls), [
    { nameId: 4400, fromId: 'npc', toId: 'pc' },
    { nameId: -1, fromId: 'pc', toId: 'npc' },
  ])
  assert.ok(
    f.calls.every(
      call =>
        call.draft === f.calls[0]!.draft &&
        call.invocation === f.calls[0]!.invocation &&
        Object.isFrozen(call.invocation),
    ),
  )
  assert.deepEqual(f.calls[0]!.invocation, f.invocation)
  assert.throws(
    () => f.calls[0]!.draft.random(1, 2),
    (error: any) => error.code === 'EXPIRED_DRAFT',
  )
  tx.commit()
  assert.deepEqual(f.ledger, ['4400', '-1'])
  assert.equal(f.engine.snapshot().shared.variables['items:1'], 9)
  tx.rollback()
  assert.equal(f.ledger === previous, true)
  assert.deepEqual(f.engine.snapshot(), before)
})

test('nil FROM needs no transfer service, while numeric and recipient operands still undergo normal validation', () => {
  const f = fixture(
    [
      script('items:main', {
        0(ctx) {
          ctx.game.transferItemNamed(-2147483648, null, ctx.playerObject)
          ctx.game.actions.transferItem(4400, null, null)
        },
        1(ctx) {
          ctx.shared.variable(1).value = 7
          return flow.runDefault()
        },
      }),
    ],
    true,
  )
  const tx = f.prepare()
  assert.equal(tx.runDefault, true)
  tx.commit()
  assert.equal(f.engine.snapshot().shared.variables['items:1'], 7)
  assert.equal(f.calls.length, 0)
  for (const mode of ['name', 'recipient']) {
    const invalid = fixture(
        [
          script('items:main', ctx => {
            if (mode === 'name') ctx.game.transferItemNamed(0.5, null, null)
            else ctx.game.transferItemNamed(4400, null, { id: 'missing' })
          }),
        ],
        true,
      ),
      before = invalid.engine.snapshot()
    assert.throws(
      () => invalid.prepare(),
      (error: any) => error.code === (mode === 'name' ? 'INVALID_STATE' : 'OBJECT_NOT_FOUND'),
    )
    assert.equal(invalid.calls.length, 0)
    assert.deepEqual(invalid.engine.snapshot(), before)
  }
})

test('no-match and nil recipient decisions remain with the host, and a void no-op reaches the next row', () => {
  const f = fixture([
    script('items:main', {
      0(ctx) {
        ctx.game.transferItemNamed(404, ctx.attachee, null)
      },
      1(ctx) {
        ctx.shared.variable(1).value = 8
        return flow.runDefault()
      },
    }),
  ])
  // The spy chooses a no-op. The SDK has no inventory facts to invent a match.
  f.setTransfer(call => {
    assert.equal(call.nameId, 404)
    assert.equal(call.toId, null)
  })
  const tx = f.prepare()
  assert.equal(tx.runDefault, true)
  tx.commit()
  assert.deepEqual(callFacts(f.calls), [{ nameId: 404, fromId: 'npc', toId: null }])
  assert.equal(f.engine.snapshot().shared.variables['items:1'], 8)
  assert.equal(f.ledger.length, 0)
})

test('a nonnil FROM without the service faults with original row, operation and opcode41 diagnostics', () => {
  const f = fixture(
      [
        script('items:main', ctx => {
          ctx.shared.variable(1).value = 3
          ctx.at(17)
          ctx.game.actions.transferItem(4400, ctx.attachee, ctx.playerObject)
        }),
      ],
      true,
    ),
    before = f.engine.snapshot()
  assert.throws(
    () => f.prepare(),
    (error: any) =>
      error.code === 'UNSUPPORTED_OPERATION' &&
      error.source?.scriptId === 'items:main' &&
      error.source?.line === 17 &&
      error.source?.operation === 'transferItem' &&
      error.source?.opcode === 41,
  )
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(f.calls.length, 0)
})

test('a host-handled normal veto remains void, preserves nested hook effects and fresh locals, and executes the next row', () => {
  const f = fixture([
    script('items:main', {
      0(ctx) {
        ctx.localNumber(0).value = 99
        ctx.player.variable(1).value = 4
        assert.equal(ctx.game.actions.transferItem(4400, ctx.attachee, ctx.playerObject), undefined)
        assert.equal(ctx.localNumber(0).value, 99)
      },
      1(ctx) {
        ctx.shared.variable(2).value++
        ctx.ui.message('continued', 'pc')
        return flow.runDefault()
      },
    }),
    script('items:permission', ctx => {
      assert.equal(ctx.localNumber(0).value, 0)
      ctx.localNumber(0).value = 5
      assert.equal(ctx.player.variable(1).value, 4)
      ctx.shared.variable(2).value++
      return flow.skipDefault()
    }),
  ])
  f.setTransfer(call => {
    const allowed = call.draft.invoke({ ...call.invocation, scriptId: 'items:permission', attachmentPoint: 32 })
    assert.equal(allowed, false)
    f.stage(call.draft, 'permission effect')
    // A trusted adapter handles its veto and returns void, never false.
  })
  const before = f.engine.snapshot(),
    previous = f.ledger,
    tx = f.prepare()
  assert.equal(tx.runDefault, true)
  assert.equal(f.effects.length, 0)
  assert.equal(f.applies, 0)
  tx.commit()
  assert.deepEqual(f.ledger, ['permission effect'])
  assert.equal(f.engine.snapshot().shared.variables['items:2'], 2)
  assert.equal(f.effects.length, 0)
  tx.rollback()
  assert.equal(f.ledger === previous, true)
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(f.effects.length, 0)
  const retry = f.prepare()
  retry.commit()
  retry.flushEffects()
  assert.deepEqual(f.published, ['permission effect'])
  assert.deepEqual(f.effects, [{ text: 'continued', recipientId: 'pc' }])
})

test('readable NAME accepts signed32 boundaries while original operands use the engine numeric conversion and references', () => {
  const f = fixture([
    script('items:main', ctx => {
      ctx.game.transferItemNamed(-2147483648, ctx.attachee, ctx.playerObject)
      ctx.game.transferItemNamed(2147483647, ctx.attachee, ctx.playerObject)
      ctx.game.actions.transferItem(0xffffffff, ctx.attachee, ctx.playerObject)
      ctx.game.actions.transferItem(
        { kind: 'number-reference', value: 0x100000007 },
        { kind: 'object-reference', value: ctx.attachee },
        { kind: 'selection', selector: 21, any: false, objects: [ctx.playerObject!] },
      )
      return flow.runDefault()
    }),
  ])
  f.prepare().commit()
  assert.deepEqual(
    f.calls.map(call => call.nameId),
    [-2147483648, 2147483647, -1, 7],
  )
  assert.ok(f.calls.every(call => call.fromId === 'npc' && call.toId === 'pc'))
})

test('caught invalid readable and original operands poison earlier staged effects, RNG and messages', () => {
  const cases: { label: string; invoke(ctx: ServerScriptContext): void }[] = [
    ...[0.5, 2147483648, -2147483649, NaN, Infinity].map(value => ({
      label: String(value),
      invoke: (ctx: ServerScriptContext) => ctx.game.transferItemNamed(value, ctx.attachee, ctx.playerObject),
    })),
    {
      label: 'readable numeric reference',
      invoke: ctx =>
        ctx.game.transferItemNamed(
          { kind: 'number-reference', value: 7 } as unknown as number,
          ctx.attachee,
          ctx.playerObject,
        ),
    },
    { label: 'original string', invoke: ctx => ctx.game.actions.transferItem('7', ctx.attachee, ctx.playerObject) },
    { label: 'original decimal', invoke: ctx => ctx.game.actions.transferItem(1.5, ctx.attachee, ctx.playerObject) },
    {
      label: 'quantified FROM',
      invoke: ctx =>
        ctx.game.actions.transferItem(
          7,
          { kind: 'selection', selector: 3, any: true, objects: [ctx.attachee!, ctx.playerObject!] },
          ctx.playerObject,
        ),
    },
    {
      label: 'quantified TO',
      invoke: ctx =>
        ctx.game.actions.transferItem(7, ctx.attachee, {
          kind: 'selection',
          selector: 3,
          any: true,
          objects: [ctx.attachee!, ctx.playerObject!],
        }),
    },
  ]
  for (const entry of cases) {
    const f = fixture([
      script('items:main', ctx => {
        ctx.shared.variable(1).value = 3
        ctx.game.random(1, 100)
        ctx.ui.message('not published', 'pc')
        ctx.game.transferItemNamed(4400, ctx.attachee, ctx.playerObject)
        try {
          entry.invoke(ctx)
        } catch {
          ctx.shared.variable(1).value = 99
        }
        return flow.runDefault()
      }),
    ])
    f.setTransfer(call => {
      f.stage(call.draft, 'before invalid operand')
    })
    const before = f.engine.snapshot(),
      previous = f.ledger
    assert.throws(() => f.prepare(), entry.label)
    assert.equal(f.calls.length, 1, entry.label)
    assert.equal(f.ledger === previous, true, entry.label)
    assert.deepEqual(f.engine.snapshot(), before)
    assert.equal(f.applies, 0)
    assert.equal(f.effects.length, 0)
    assert.equal(f.published.length, 0)
  }
})

test('nonvoid and thenable transfer hosts fault synchronously without publishing or leaking rejected promises', async () => {
  const returns: (() => unknown)[] = [
    () => false,
    () => 0,
    () => null,
    () => ({}),
    () => Promise.resolve(),
    () => Promise.reject(new Error('rejected asynchronous transfer')),
    () => ({
      then(_resolve: unknown, reject: (error: Error) => void) {
        reject(new Error('rejected thenable transfer'))
      },
    }),
  ]
  for (const returned of returns) {
    const f = fixture([
      script('items:main', ctx => {
        ctx.shared.variable(1).value = 5
        ctx.game.random(1, 100)
        ctx.ui.message('not published', 'pc')
        ctx.at(17)
        try {
          ctx.game.actions.transferItem(4400, ctx.attachee, ctx.playerObject)
        } catch {
          /* the draft remains poisoned */
        }
        return flow.runDefault()
      }),
    ])
    f.setTransfer(call => {
      f.stage(call.draft, 'invalid result')
      return returned()
    })
    const before = f.engine.snapshot(),
      previous = f.ledger
    assert.throws(
      () => f.prepare(),
      (error: any) => error.code === 'INVALID_EFFECT' && error.source?.line === 17 && error.source?.opcode === 41,
    )
    assert.equal(f.ledger === previous, true)
    assert.deepEqual(f.engine.snapshot(), before)
    assert.equal(f.applies, 0)
    assert.equal(f.discards, 1)
    assert.equal(f.effects.length, 0)
    assert.equal(f.published.length, 0)
    await Promise.resolve()
    await Promise.resolve()
  }
})

test('unsupported host policy after nested work rolls back everything and preserves the correct outer or nested source row', () => {
  for (const nestedFault of [false, true]) {
    const f = fixture([
      script('items:main', ctx => {
        ctx.shared.variable(1).value = 8
        ctx.game.random(1, 100)
        ctx.ui.message('not published', 'pc')
        ctx.at(17)
        try {
          ctx.game.actions.transferItem(4400, ctx.attachee, null)
        } catch {
          ctx.shared.variable(1).value = 99
        }
        return flow.runDefault()
      }),
      script('items:hook', ctx => {
        ctx.at(23, 'owned hook')
        ctx.shared.variable(2).value++
        if (nestedFault) throw new Error('hook failed')
        return flow.runDefault()
      }),
    ])
    f.setTransfer(call => {
      f.stage(call.draft, 'before unsupported')
      call.draft.random(1, 100)
      call.draft.invoke({ ...call.invocation, scriptId: 'items:hook' })
      throw new ScriptError('UNSUPPORTED_OPERATION', 'owned adapter rejects the matched lifecycle')
    })
    const before = f.engine.snapshot(),
      previous = f.ledger
    assert.throws(
      () => f.prepare(),
      (error: any) =>
        nestedFault
          ? error.source?.scriptId === 'items:hook' && error.source?.line === 23
          : error.code === 'UNSUPPORTED_OPERATION' &&
            error.source?.scriptId === 'items:main' &&
            error.source?.line === 17 &&
            error.source?.operation === 'transferItem' &&
            error.source?.opcode === 41,
    )
    assert.deepEqual(callFacts(f.calls), [{ nameId: 4400, fromId: 'npc', toId: null }])
    assert.equal(f.ledger === previous, true)
    assert.deepEqual(f.engine.snapshot(), before)
    assert.equal(f.applies, 0)
    assert.equal(f.discards, 1)
    assert.equal(f.effects.length, 0)
    assert.equal(f.published.length, 0)
  }
})

test('late application failure reverses the host and SDK state, retry publishes once, and retained APIs expire', () => {
  let retained: ServerScriptContext | undefined
  const f = fixture([
    script('items:main', ctx => {
      retained = ctx
      ctx.shared.variable(1).value++
      ctx.game.random(1, 100)
      ctx.game.transferItemNamed(4400, ctx.attachee, ctx.playerObject)
      ctx.ui.message('committed', 'pc')
      return flow.runDefault()
    }),
  ])
  f.setTransfer(call => {
    f.stage(call.draft, 'transfer')
  })
  const before = f.engine.snapshot(),
    previous = f.ledger
  const tx = f.engine.prepareDraft(draft => {
    draft.invoke(f.invocation)
    draft.enlist({
      apply() {
        throw new Error('late participant failed')
      },
      rollback() {},
    })
  })
  const count = f.calls.length
  assert.throws(
    () => retained!.game.transferItemNamed(4400, retained!.attachee, retained!.playerObject),
    (error: any) => error.code === 'EXPIRED_DRAFT',
  )
  assert.equal(f.calls.length, count)
  assert.throws(() => tx.commit(), /late participant failed/)
  assert.equal(f.ledger === previous, true)
  assert.deepEqual(f.engine.snapshot(), before)
  assert.equal(f.effects.length, 0)
  assert.equal(f.published.length, 0)
  const retry = f.prepare()
  retry.commit()
  retry.flushEffects()
  assert.deepEqual(f.ledger, ['transfer'])
  assert.equal(f.engine.snapshot().shared.variables['items:1'], 1)
  assert.deepEqual(f.published, ['transfer'])
  assert.deepEqual(f.effects, [{ text: 'committed', recipientId: 'pc' }])
})
