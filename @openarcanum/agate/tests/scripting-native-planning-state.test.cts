// SPDX-License-Identifier: GPL-3.0-or-later
import type {
  ScriptDefinition,
  ScriptHost,
  ScriptObject,
  ScriptTransactionDraft,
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
        loader: 'ts',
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
function fixture() {
  const objects = new Map<string, ScriptObject>([
      ['pc', { id: 'pc', type: 'Pc', mapId: 'owned', location: [1, 1] }],
      ['npc', { id: 'npc', type: 'Npc', mapId: 'owned', location: [2, 1] }],
    ]),
    off = new Map([
      ['pc', false],
      ['npc', true],
    ]),
    trace: string[] = []
  const definitions: ScriptDefinition[] = [
    {
      id: 'owned:off',
      name: 'Candidate Off',
      realm: 'server',
      entryPoints: {
        0(ctx) {
          ctx.game.toggleOff(ctx.attachee!, false)
          return { kind: 'run-default' }
        },
      },
    },
    {
      id: 'owned:travel',
      name: 'Candidate travel',
      realm: 'server',
      entryPoints: {
        0(ctx) {
          ctx.game.teleport(ctx.attachee!, 'elsewhere', [3, 4])
          return { kind: 'run-default' }
        },
      },
    },
    {
      id: 'owned:hook',
      name: 'Owned Unlock',
      realm: 'server',
      entryPoints: {
        0() {
          return { kind: 'run-default' }
        },
      },
    },
    {
      id: 'owned:install',
      name: 'Install actual hook',
      realm: 'server',
      entryPoints: {
        0(ctx) {
          ctx.game.changeScript(ctx.attachee!, 3, 'owned:hook')
          return { kind: 'run-default' }
        },
      },
    },
  ]
  const host: ScriptHost = {
    getObject(id) {
      trace.push('object:' + id)
      return objects.get(id) ?? null
    },
    isOff(id) {
      trace.push('off:' + id)
      return off.get(id) ?? false
    },
    prepareObjectWrites(writes) {
      const previous = new Map(off)
      return {
        apply() {
          for (const row of writes) off.set(row.targetId, row.off)
        },
        rollback() {
          off.clear()
          for (const row of previous) off.set(...row)
        },
      }
    },
    attachmentSlot(object, point) {
      const actor = objects.get(object.id)
      if (!actor) return null
      return {
        id: object.id + '#' + point,
        initial: { scriptId: null, flags: 0, counters: [0, 0, 0, 0] },
        validate() {
          assert.equal(objects.get(object.id) === actor, true)
        },
      }
    },
    prepareTeleports() {
      return { apply() {}, rollback() {} }
    },
    emitPresentation() {},
  }
  const engine = new Engine({
    host,
    resolver: {
      contentIdentity: 'owned-native-planning',
      resolve: (id: string) => definitions.find(row => row.id === id),
    },
  })
  return {
    engine,
    trace,
    off,
    invoke(draft: ScriptTransactionDraft, id: string) {
      draft.invoke({ scriptId: id, entryLine: 0, attacheeId: 'npc', playerId: 'pc' })
    },
  }
}
test('native planning reads real candidate Off bindings and travel without invoking object suppliers', () => {
  const f = fixture()
  let proof: any, draftRef: ScriptTransactionDraft | undefined
  f.engine.registerAttachment('door#3', { scriptId: 'owned:hook' })
  try {
    const tx = f.engine.prepareDraft((draft: ScriptTransactionDraft) => {
      draftRef = draft
      f.invoke(draft, 'owned:off')
      f.trace.length = 0
      const captured = f.engine.captureNativePlanningState(draft)
      proof = captured.proof
      assert.deepEqual(captured.values.off, [['npc', false]])
      assert.deepEqual(captured.values.boundAttachmentIds, ['door#3'])
      assert.equal(captured.values.pendingTravel, false)
      assert.equal(captured.values.pendingRegistration, false)
      assert.equal(
        Object.isFrozen(captured.values) &&
          Object.isFrozen(captured.values.off) &&
          Object.isFrozen(captured.values.off[0]),
        true,
      )
      f.engine.assertNativePlanningState(proof, draft)
      assert.deepEqual(f.trace, [])
      assert.equal(Object.hasOwn(draft, 'captureNativePlanningState'), false)
    })
    assert.throws(() => f.engine.assertDraft(draftRef), { code: 'INVALID_INVOCATION' })
    f.trace.length = 0
    f.engine.assertNativePlanningState(proof, draftRef)
    assert.deepEqual(f.trace, [])
    tx.commit()
    tx.flushEffects()
    assert.equal(f.off.get('npc'), false)
    assert.throws(() => f.engine.assertNativePlanningState(proof, draftRef), {
      code: 'UNSUPPORTED_NATIVE_PLANNING_STATE',
    })
    f.engine.releaseNativePlanningState(proof)
    assert.throws(() => f.engine.assertNativePlanningState(proof, draftRef), {
      code: 'UNSUPPORTED_NATIVE_PLANNING_STATE',
    })
  } finally {
    f.engine.dispose()
  }
})
test('inherited Off and attachment entries cannot bypass the own-only native projection', () => {
  const f = fixture()
  let calls = 0
  try {
    const tx = f.engine.prepareDraft((draft: ScriptTransactionDraft) => {
      const captured = f.engine.captureNativePlanningState(draft),
        candidate = f.engine.activeDrafts.get(draft).candidate
      for (const table of [candidate.off, candidate.attachments]) {
        const previous = Object.getPrototypeOf(table),
          shadow = Object.create(previous)
        Object.defineProperty(shadow, 'npc#3', {
          get() {
            calls++
            return { scriptId: 'owned:hook' }
          },
        })
        try {
          Object.setPrototypeOf(table, shadow)
          assert.throws(() => f.engine.assertNativePlanningState(captured.proof, draft), /prototype changed/)
        } finally {
          Object.setPrototypeOf(table, previous)
        }
      }
      const old = Object.getOwnPropertyDescriptor(Object.prototype, 'npc#3')
      try {
        Object.defineProperty(Object.prototype, 'npc#3', {
          configurable: true,
          get() {
            calls++
            return { scriptId: 'owned:hook' }
          },
        })
        assert.throws(
          () => f.engine.assertNativePlanningState(captured.proof, draft),
          /ambient table prototype changed/,
        )
      } finally {
        if (old) Object.defineProperty(Object.prototype, 'npc#3', old)
        else Reflect.deleteProperty(Object.prototype, 'npc#3')
      }
      assert.equal(calls, 0)
      f.engine.assertNativePlanningState(captured.proof, draft)
      f.engine.releaseNativePlanningState(captured.proof)
    })
    tx.rollback()
  } finally {
    f.engine.dispose()
  }
})
test('copied foreign and revoked capture requests cannot mint native planning reservations', () => {
  const f = fixture(),
    other = fixture()
  let retained: ScriptTransactionDraft | undefined
  try {
    const tx = f.engine.prepareDraft((draft: ScriptTransactionDraft) => {
      retained = draft
      const captured = f.engine.captureNativePlanningState(draft)
      assert.throws(() => f.engine.assertNativePlanningState({ ...captured.proof }, draft), {
        code: 'UNSUPPORTED_NATIVE_PLANNING_STATE',
      })
      assert.throws(() => other.engine.assertNativePlanningState(captured.proof, draft), {
        code: 'UNSUPPORTED_NATIVE_PLANNING_STATE',
      })
      const foreign = other.engine.prepareDraft((d: ScriptTransactionDraft) => {
        assert.throws(() => f.engine.captureNativePlanningState(d), { code: 'UNSUPPORTED_NATIVE_PLANNING_STATE' })
      })
      foreign.rollback()
      f.engine.assertNativePlanningState(captured.proof, draft)
      f.engine.releaseNativePlanningState(captured.proof)
    })
    tx.rollback()
    assert.throws(() => f.engine.captureNativePlanningState(retained), { code: 'UNSUPPORTED_NATIVE_PLANNING_STATE' })
    const shaped = Object.create(Engine.prototype)
    shaped.activeDrafts = f.engine.activeDrafts
    assert.throws(() => shaped.captureNativePlanningState(retained), { code: 'UNSUPPORTED_NATIVE_PLANNING_STATE' })
  } finally {
    other.engine.dispose()
    f.engine.dispose()
  }
})
test('candidate Off and travel changes are detected and caught refusal poisons the real draft', () => {
  const f = fixture()
  try {
    for (const id of ['owned:off', 'owned:travel']) {
      const before = f.engine.snapshot()
      assert.throws(
        () =>
          f.engine.prepareDraft((draft: ScriptTransactionDraft) => {
            const captured = f.engine.captureNativePlanningState(draft)
            f.invoke(draft, id)
            try {
              draft.guard(() => f.engine.assertNativePlanningState(captured.proof, draft))
            } catch {}
            f.engine.releaseNativePlanningState(captured.proof)
          }),
        { code: 'UNSUPPORTED_NATIVE_PLANNING_STATE' },
      )
      assert.deepEqual(f.engine.snapshot(), before)
    }
    const tx = f.engine.prepareDraft((draft: ScriptTransactionDraft) => {
      f.invoke(draft, 'owned:travel')
      f.trace.length = 0
      const captured = f.engine.captureNativePlanningState(draft)
      assert.equal(captured.values.pendingTravel, true)
      assert.deepEqual(f.trace, [])
      f.engine.releaseNativePlanningState(captured.proof)
    })
    tx.rollback()
  } finally {
    f.engine.dispose()
  }
})
test('raw candidate accessors never run and a passive reservation survives genuine late-apply undo', () => {
  const f = fixture()
  let calls = 0
  try {
    const before = f.engine.snapshot()
    assert.throws(
      () =>
        f.engine.prepareDraft((draft: ScriptTransactionDraft) => {
          const execution = f.engine.activeDrafts.get(draft),
            off = execution.candidate.off
          Object.defineProperty(off, 'npc', {
            configurable: true,
            get() {
              calls++
              return false
            },
          })
          try {
            draft.guard(() => f.engine.captureNativePlanningState(draft))
          } catch {
          } finally {
            Reflect.deleteProperty(off, 'npc')
          }
        }),
      { code: 'UNSUPPORTED_NATIVE_PLANNING_STATE' },
    )
    assert.equal(calls, 0)
    assert.deepEqual(f.engine.snapshot(), before)
    let proof: any,
      draftRef: ScriptTransactionDraft | undefined,
      applies = 0,
      undos = 0
    const tx = f.engine.prepareDraft((draft: ScriptTransactionDraft) => {
      draftRef = draft
      f.invoke(draft, 'owned:off')
      proof = f.engine.captureNativePlanningState(draft).proof
      draft.enlist({
        preflightApply() {
          f.engine.assertNativePlanningState(proof, draft)
        },
        apply() {
          applies++
          f.engine.assertNativePlanningState(proof, draft)
        },
        rollback() {
          undos++
          f.engine.assertNativePlanningState(proof, draft, true)
        },
      })
      draft.enlist({
        apply() {
          throw Error('owned native planning late failure')
        },
        rollback() {},
      })
    })
    assert.throws(() => tx.commit(), /owned native planning late failure/)
    assert.equal(applies, 1)
    assert.equal(undos, 1)
    assert.equal(f.off.get('npc'), true)
    f.engine.assertNativePlanningState(proof, draftRef, true)
    f.engine.releaseNativePlanningState(proof)
    assert.deepEqual(f.engine.snapshot(), before)
  } finally {
    f.engine.dispose()
  }
})
test('actual SDK hook installation changes captured availability and binding accessors never run', () => {
  const f = fixture()
  let calls = 0
  try {
    const tx = f.engine.prepareDraft((draft: ScriptTransactionDraft) => {
      const empty = f.engine.captureNativePlanningState(draft)
      f.invoke(draft, 'owned:install')
      assert.throws(() => f.engine.assertNativePlanningState(empty.proof, draft), {
        code: 'UNSUPPORTED_NATIVE_PLANNING_STATE',
      })
      f.engine.releaseNativePlanningState(empty.proof)
      f.trace.length = 0
      const bound = f.engine.captureNativePlanningState(draft)
      assert.deepEqual(bound.values.boundAttachmentIds, ['npc#3'])
      assert.deepEqual(f.trace, [])
      const row = f.engine.activeDrafts.get(draft).candidate.attachments['npc#3'],
        descriptor = Object.getOwnPropertyDescriptor(row, 'scriptId')!
      try {
        Object.defineProperty(row, 'scriptId', {
          configurable: true,
          get() {
            calls++
            return 'owned:hook'
          },
        })
        assert.throws(() => f.engine.assertNativePlanningState(bound.proof, draft), {
          code: 'UNSUPPORTED_NATIVE_PLANNING_STATE',
        })
        assert.throws(() => f.engine.captureNativePlanningState(draft), { code: 'UNSUPPORTED_NATIVE_PLANNING_STATE' })
      } finally {
        Object.defineProperty(row, 'scriptId', descriptor)
      }
      assert.equal(calls, 0)
      f.engine.assertNativePlanningState(bound.proof, draft)
      f.engine.releaseNativePlanningState(bound.proof)
    })
    tx.rollback()
  } finally {
    f.engine.dispose()
  }
})
test('private planning lookups use captured intrinsics without calling replaced prototype providers', () => {
  const f = fixture()
  let calls = 0
  try {
    const tx = f.engine.prepareDraft((draft: ScriptTransactionDraft) => {
      const captured = f.engine.captureNativePlanningState(draft),
        get = WeakMap.prototype.get,
        deref = WeakRef.prototype.deref
      try {
        WeakMap.prototype.get = function () {
          calls++
          throw Error('unexpected mutable WeakMap lookup')
        }
        WeakRef.prototype.deref = function () {
          calls++
          throw Error('unexpected mutable weak lookup')
        }
        f.engine.assertNativePlanningState(captured.proof, draft)
      } finally {
        WeakMap.prototype.get = get
        WeakRef.prototype.deref = deref
      }
      assert.equal(calls, 0)
      f.engine.releaseNativePlanningState(captured.proof)
    })
    tx.rollback()
  } finally {
    f.engine.dispose()
  }
})
test('a retained terminal planning proof does not keep its engine or expired draft alive', {
  skip: typeof global.gc !== 'function',
}, async () => {
  function closed() {
    const f = fixture()
    let proof: any, draftRef: ScriptTransactionDraft | undefined
    const tx = f.engine.prepareDraft((draft: ScriptTransactionDraft) => {
      draftRef = draft
      proof = f.engine.captureNativePlanningState(draft).proof
    })
    tx.rollback()
    f.engine.dispose()
    return { proof, engine: new WeakRef<object>(f.engine), draft: new WeakRef<object>(draftRef!) }
  }
  const held = closed()
  let collected = false
  for (let index = 0; index < 20; index++) {
    await new Promise<void>(resolve => setImmediate(resolve))
    global.gc!()
    await new Promise<void>(resolve => setImmediate(resolve))
    if (!held.engine.deref() && !held.draft.deref()) {
      collected = true
      break
    }
  }
  assert.equal(collected, true, 'terminal proof stores only weak engine/draft/execution/state joins')
  assert.equal(Object.isFrozen(held.proof), true)
})

test('native execution metadata survives retained receipts without granting a state verdict or reviving draft methods', () => {
  const f = fixture(),
    other = fixture()
  let proof: any, draftRef: ScriptTransactionDraft | undefined
  try {
    const tx = f.engine.prepareDraft((draft: ScriptTransactionDraft) => {
      draftRef = draft
      proof = f.engine.captureNativePlanningState(draft).proof
      f.trace.length = 0
      f.engine.assertNativePlanningReservationMetadata(proof, draft)
      assert.deepEqual(f.trace, [])
      f.invoke(draft, 'owned:off')
      f.trace.length = 0
      f.engine.assertNativePlanningReservationMetadata(proof, draft)
      assert.deepEqual(f.trace, [])
      assert.throws(() => f.engine.assertNativePlanningState(proof, draft), {
        code: 'UNSUPPORTED_NATIVE_PLANNING_STATE',
      })
    })
    tx.commit()
    f.trace.length = 0
    f.engine.assertNativePlanningReservationMetadata(proof, draftRef)
    assert.deepEqual(f.trace, [])
    assert.throws(() => f.engine.assertDraft(draftRef), { code: 'INVALID_INVOCATION' })
    assert.throws(() => f.engine.assertNativePlanningState(proof, draftRef), {
      code: 'UNSUPPORTED_NATIVE_PLANNING_STATE',
    })
    let calls = 0
    const supplier = new Proxy(
      {},
      {
        get() {
          calls++
          throw new Error('supplier')
        },
        getPrototypeOf() {
          calls++
          throw new Error('supplier')
        },
      },
    )
    for (const token of [{}, Object.create(proof), supplier])
      assert.throws(() => f.engine.assertNativePlanningReservationMetadata(token, supplier), {
        code: 'UNSUPPORTED_NATIVE_PLANNING_STATE',
      })
    assert.throws(() => other.engine.assertNativePlanningReservationMetadata(proof, draftRef), {
      code: 'UNSUPPORTED_NATIVE_PLANNING_STATE',
    })
    assert.equal(calls, 0)
    tx.preflightRollback()
    tx.rollback()
    f.engine.assertNativePlanningReservationMetadata(proof, draftRef)
    f.engine.dispose()
    assert.throws(() => f.engine.assertNativePlanningReservationMetadata(proof, draftRef), {
      code: 'UNSUPPORTED_NATIVE_PLANNING_STATE',
    })
    f.engine.releaseNativePlanningState(proof)
    assert.throws(() => f.engine.assertNativePlanningReservationMetadata(proof, draftRef), {
      code: 'UNSUPPORTED_NATIVE_PLANNING_STATE',
    })
  } finally {
    other.engine.dispose()
    f.engine.dispose()
  }
})

test('native transaction review follows its genuine installation through applied undo without extending solver proofs', () => {
  const f = fixture()
  let proof: any,
    draftRef: ScriptTransactionDraft | undefined,
    reviews = 0
  try {
    const before = f.engine.snapshot(),
      tx = f.engine.prepareDraft((draft: ScriptTransactionDraft) => {
        draftRef = draft
        f.invoke(draft, 'owned:off')
        proof = f.engine.captureNativePlanningState(draft).proof
        const review = () => {
          f.trace.length = 0
          f.engine.assertNativePlanningTransactionState(proof, draft)
          assert.deepEqual(f.trace, [])
          reviews++
        }
        draft.enlist({ preflightApply: review, apply: review, preflightRollback: review, rollback: review })
        review()
        assert.equal(Object.hasOwn(draft, 'assertNativePlanningTransactionState'), false)
      })
    f.engine.assertNativePlanningTransactionState(proof, draftRef)
    tx.commit()
    assert.equal(f.off.get('npc'), false)
    f.engine.assertNativePlanningTransactionState(proof, draftRef)
    assert.throws(() => f.engine.assertNativePlanningState(proof, draftRef), {
      code: 'UNSUPPORTED_NATIVE_PLANNING_STATE',
    })
    tx.preflightRollback()
    tx.rollback()
    assert.ok(reviews >= 6)
    assert.deepEqual(f.engine.snapshot(), before)
    assert.throws(() => f.engine.assertNativePlanningTransactionState(proof, draftRef), /receipt is terminal/)
    f.engine.releaseNativePlanningState(proof)
  } finally {
    f.engine.dispose()
  }
})

test('native transaction review rejects foreign proofs changed candidates replaced installed states and newer transactions', () => {
  const f = fixture(),
    other = fixture()
  let proof: any, draftRef: ScriptTransactionDraft | undefined
  try {
    const tx = f.engine.prepareDraft((draft: ScriptTransactionDraft) => {
      draftRef = draft
      proof = f.engine.captureNativePlanningState(draft).proof
      for (const token of [{}, Object.create(proof)])
        assert.throws(() => f.engine.assertNativePlanningTransactionState(token, draft), {
          code: 'UNSUPPORTED_NATIVE_PLANNING_STATE',
        })
      assert.throws(() => other.engine.assertNativePlanningTransactionState(proof, draft), {
        code: 'UNSUPPORTED_NATIVE_PLANNING_STATE',
      })
    })
    tx.commit()
    const installed = f.engine.state
    try {
      f.engine.state = structuredClone(installed)
      assert.throws(
        () => f.engine.assertNativePlanningTransactionState(proof, draftRef),
        /installed Engine state changed/,
      )
    } finally {
      f.engine.state = installed
    }
    f.engine.assertNativePlanningTransactionState(proof, draftRef)
    const next = f.engine.prepareDraft(() => {})
    next.commit()
    assert.throws(
      () => f.engine.assertNativePlanningTransactionState(proof, draftRef),
      /installed Engine state changed/,
    )
    next.flushEffects()
    f.engine.releaseNativePlanningState(proof)
    const changed = f.engine.prepareDraft((draft: ScriptTransactionDraft) => {
      draftRef = draft
      proof = f.engine.captureNativePlanningState(draft).proof
      f.invoke(draft, 'owned:off')
      assert.throws(
        () => f.engine.assertNativePlanningTransactionState(proof, draft),
        /candidate or installed Engine state changed/,
      )
    })
    changed.rollback()
    assert.throws(() => f.engine.assertNativePlanningTransactionState(proof, draftRef), /receipt is terminal/)
    f.engine.releaseNativePlanningState(proof)
  } finally {
    other.engine.dispose()
    f.engine.dispose()
  }
})

test('native transaction review remains valid during publication and expires at its end', () => {
  const f = fixture()
  let proof: any,
    draftRef: ScriptTransactionDraft | undefined,
    published = 0
  try {
    const tx = f.engine.prepareDraft((draft: ScriptTransactionDraft) => {
      draftRef = draft
      proof = f.engine.captureNativePlanningState(draft).proof
      draft.enlist({
        apply() {},
        rollback() {},
        publish() {
          f.engine.assertNativePlanningTransactionState(proof, draft)
          published++
        },
      })
    })
    tx.commit()
    tx.flushEffects()
    assert.equal(published, 1)
    assert.deepEqual(tx.publicationErrors, [])
    assert.throws(() => f.engine.assertNativePlanningTransactionState(proof, draftRef), /receipt is terminal/)
    f.engine.releaseNativePlanningState(proof)
  } finally {
    f.engine.dispose()
  }
})
