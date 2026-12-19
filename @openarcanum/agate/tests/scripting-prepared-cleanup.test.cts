// SPDX-License-Identifier: GPL-3.0-or-later
// Real Engine transactions with controlled resource participants; no Source/World authority.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
type Snapshot = Record<string, unknown>
interface Participant {
  readonly rollbackBarrier?: boolean
  preflightApply?(): void
  apply(): void
  preflightRollback?(): void
  rollback(): void
  publish?(): void
  discard?(): void
}
interface Draft {
  random(min: number, max: number): number
  enlist(participant: Participant): void
}
interface Transaction {
  commit(): void
  rollback(): void
  preflightRollback(): void
  flushEffects(): void
  readonly publicationErrors: readonly unknown[]
}
interface EngineFacade {
  readonly phase: string
  readonly failure: Readonly<{ code: string; message: string }> | null
  snapshot(): Snapshot
  prepareDraft(body: (draft: Draft) => void): Transaction
  discardPreparedTransactions(): void
  dispose(): void
  captureNativePlanningState(draft: Draft): { readonly proof: object; readonly values: unknown }
  assertNativePlanningState(proof: object, draft: Draft, afterUndo?: boolean): void
  releaseNativePlanningState(proof: object): void
}
interface Host {
  getObject(id: string): null
  isOff(id: string): boolean
  prepareObjectWrites(writes: readonly unknown[]): Participant
  emitPresentation(): void
}
interface EngineConstructor {
  new (options: {
    host: Host
    resolver: { contentIdentity: string; resolve(id: string): undefined; dispose?(): void }
  }): EngineFacade
  readonly prototype: EngineFacade
}
let Engine: EngineConstructor
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    out = await build({
      stdin: {
        contents: "export {default as Engine} from './@openarcanum/agate/src/shared/scripting/ScriptEngine'",
        resolveDir: root,
        loader: 'ts',
        sourcefile: 'prepared-cleanup-tests.ts',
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
  Engine = (compiled.exports as { Engine: EngineConstructor }).Engine
})
function fixture() {
  let resolverDisposals = 0
  const host: Host = {
      getObject() {
        return null
      },
      isOff() {
        return false
      },
      prepareObjectWrites(writes) {
        assert.equal(writes.length, 0, 'fixture grants no object writes')
        return { apply() {}, rollback() {} }
      },
      emitPresentation() {},
    },
    engine = new Engine({
      host,
      resolver: {
        contentIdentity: 'owned-prepared-resource-cleanup',
        resolve() {
          return undefined
        },
        dispose() {
          resolverDisposals++
        },
      },
    })
  return { engine, resolverDisposals: () => resolverDisposals }
}
function metadata(engine: EngineFacade, key: 'revision' | 'disposed'): unknown {
  const row = Object.getOwnPropertyDescriptor(engine, key)
  assert.ok(row && Object.hasOwn(row, 'value'), 'actual Engine own-DATA ' + key + ' required')
  return row.value
}
function code(body: () => unknown): string {
  try {
    body()
    return 'NO_ERROR'
  } catch (error) {
    const value = error as { code?: unknown }
    return typeof value?.code === 'string' ? value.code : 'UNEXPECTED_ERROR'
  }
}
function committed(tx: Transaction): void {
  tx.commit()
  tx.flushEffects()
  assert.deepEqual(tx.publicationErrors, [])
}

test('host cleanup retires two real prepared RNG and native-planning reservations once while leaving the Engine alive', () => {
  const f = fixture(),
    engine = f.engine,
    before = engine.snapshot(),
    revision = metadata(engine, 'revision'),
    discards = [0, 0],
    applies = [0, 0],
    undos = [0, 0],
    released = [0, 0],
    held = new Set<number>(),
    proofs: { proof: object; draft: Draft }[] = []
  try {
    const prepare = (index: number) =>
        engine.prepareDraft(draft => {
          draft.random(0, 32767)
          const captured = engine.captureNativePlanningState(draft)
          proofs.push({ proof: captured.proof, draft })
          held.add(index)
          draft.enlist({
            preflightApply() {
              engine.assertNativePlanningState(captured.proof, draft)
            },
            apply() {
              applies[index]++
            },
            rollback() {
              undos[index]++
            },
            discard() {
              discards[index]++
              held.delete(index)
              engine.releaseNativePlanningState(captured.proof)
              released[index]++
            },
          })
        }),
      first = prepare(0),
      second = prepare(1)
    assert.deepEqual(engine.snapshot(), before)
    assert.equal(held.size, 2)
    for (const row of proofs) engine.assertNativePlanningState(row.proof, row.draft)
    engine.discardPreparedTransactions()
    engine.discardPreparedTransactions()
    assert.deepEqual(discards, [1, 1])
    assert.deepEqual(released, [1, 1])
    assert.deepEqual(applies, [0, 0])
    assert.deepEqual(undos, [0, 0])
    assert.equal(held.size, 0)
    assert.deepEqual(engine.snapshot(), before)
    assert.equal(metadata(engine, 'revision'), revision)
    assert.equal(metadata(engine, 'disposed'), false)
    for (const row of proofs)
      assert.throws(() => engine.assertNativePlanningState(row.proof, row.draft), {
        code: 'UNSUPPORTED_NATIVE_PLANNING_STATE',
      })
    assert.throws(() => first.commit(), { code: 'STALE_TRANSACTION' })
    assert.throws(() => second.commit(), { code: 'STALE_TRANSACTION' })
    committed(
      engine.prepareDraft(draft => {
        draft.random(0, 32767)
      }),
    )
    assert.notDeepEqual(engine.snapshot(), before)
  } finally {
    engine.dispose()
  }
  assert.deepEqual(discards, [1, 1])
  assert.equal(f.resolverDisposals(), 1)
})

test('discarding unused preparations does not advance revision or revoke a committed transaction that is still reversible', () => {
  const f = fixture(),
    engine = f.engine,
    before = engine.snapshot()
  let value = 0,
    committedDiscards = 0,
    unusedDiscards = 0,
    undos = 0
  try {
    const installed = engine.prepareDraft(draft => {
      draft.random(0, 32767)
      draft.enlist({
        apply() {
          value = 1
        },
        rollback() {
          undos++
          value = 0
        },
        discard() {
          committedDiscards++
        },
      })
    })
    installed.commit()
    const after = engine.snapshot(),
      revision = metadata(engine, 'revision')
    const unused = engine.prepareDraft(draft => {
      draft.random(0, 32767)
      draft.enlist({
        apply() {
          throw Error('discarded resource must never apply')
        },
        rollback() {},
        discard() {
          unusedDiscards++
        },
      })
    })
    engine.discardPreparedTransactions()
    assert.equal(unusedDiscards, 1)
    assert.equal(committedDiscards, 0)
    assert.equal(value, 1)
    assert.equal(metadata(engine, 'revision'), revision)
    assert.deepEqual(engine.snapshot(), after)
    installed.preflightRollback()
    installed.rollback()
    assert.equal(value, 0)
    assert.equal(undos, 1)
    assert.equal(committedDiscards, 1)
    assert.deepEqual(engine.snapshot(), before)
    assert.throws(() => unused.commit(), { code: 'STALE_TRANSACTION' })
  } finally {
    engine.dispose()
  }
  assert.equal(committedDiscards, 1)
  assert.equal(unusedDiscards, 1)
})

test('host cleanup after a real undo barrier discards unrelated unused resources without revoking the blocked destination', () => {
  const f = fixture(),
    engine = f.engine
  let destination = 0,
    blockedDiscards = 0,
    blockedUndos = 0,
    unusedDiscards = 0
  try {
    const unused = engine.prepareDraft(draft => {
        draft.random(0, 32767)
        draft.enlist({
          apply() {
            throw Error('unrelated unused resource applied')
          },
          rollback() {},
          discard() {
            unusedDiscards++
          },
        })
      }),
      blocked = engine.prepareDraft(draft => {
        draft.random(0, 32767)
        draft.enlist({
          rollbackBarrier: true,
          apply() {
            destination = 1
          },
          preflightRollback() {
            throw Error('owned prepared cleanup undo barrier')
          },
          rollback() {
            blockedUndos++
            destination = 0
          },
          discard() {
            blockedDiscards++
          },
        })
        draft.enlist({
          apply() {
            throw Error('owned post-resource apply failure')
          },
          rollback() {},
        })
      })
    assert.throws(() => blocked.commit(), { code: 'ROLLBACK_FAILED' })
    assert.equal(engine.failure?.code, 'ROLLBACK_FAILED')
    const failure = engine.failure,
      revision = metadata(engine, 'revision')
    assert.equal(destination, 1)
    assert.equal(blockedUndos, 0)
    assert.equal(blockedDiscards, 0)
    assert.equal(unusedDiscards, 0)
    assert.throws(() => engine.snapshot(), { code: 'ROLLBACK_FAILED' })
    engine.discardPreparedTransactions()
    engine.discardPreparedTransactions()
    assert.equal(unusedDiscards, 1)
    assert.equal(destination, 1)
    assert.equal(blockedUndos, 0)
    assert.equal(blockedDiscards, 0)
    assert.equal(metadata(engine, 'revision'), revision)
    assert.deepEqual(engine.failure, failure)
    assert.throws(() => unused.commit(), { code: 'ROLLBACK_FAILED' })
  } finally {
    engine.dispose()
  }
  assert.equal(unusedDiscards, 1)
  assert.equal(destination, 1)
  assert.equal(blockedUndos, 0)
  assert.equal(blockedDiscards, 0)
})

test('prepared cleanup callbacks retain idle metadata but cannot prepare commit rollback or recursively clean another turn', () => {
  const f = fixture(),
    engine = f.engine
  let value = 0,
    firstDiscards = 0,
    secondDiscards = 0,
    observed: Record<string, unknown> | null = null
  try {
    const installed = engine.prepareDraft(draft =>
      draft.enlist({
        apply() {
          value = 1
        },
        rollback() {
          value = 0
        },
      }),
    )
    installed.commit()
    const expected = engine.snapshot(),
      revision = metadata(engine, 'revision')
    let second: Transaction
    engine.prepareDraft(draft =>
      draft.enlist({
        apply() {
          throw Error('unused first preparation applied')
        },
        rollback() {},
        discard() {
          firstDiscards++
          // Capture scalars instead of asserting inside best-effort discard callbacks.
          observed = {
            phase: engine.phase,
            snapshot: engine.snapshot(),
            revision: metadata(engine, 'revision'),
            prepare: code(() => engine.prepareDraft(() => {})),
            commit: code(() => second.commit()),
            rollback: code(() => installed.rollback()),
            recursive: code(() => engine.discardPreparedTransactions()),
          }
        },
      }),
    )
    second = engine.prepareDraft(draft =>
      draft.enlist({
        apply() {
          throw Error('unused second preparation applied')
        },
        rollback() {},
        discard() {
          secondDiscards++
        },
      }),
    )
    engine.discardPreparedTransactions()
    assert.deepEqual(observed, {
      phase: 'idle',
      snapshot: expected,
      revision,
      prepare: 'REENTRANT_TRANSACTION',
      commit: 'REENTRANT_TRANSACTION',
      rollback: 'REENTRANT_TRANSACTION',
      recursive: 'REENTRANT_TRANSACTION',
    })
    assert.equal(firstDiscards, 1)
    assert.equal(secondDiscards, 1)
    assert.equal(value, 1)
    assert.equal(engine.phase, 'idle')
    assert.equal(metadata(engine, 'revision'), revision)
    assert.throws(() => second.commit(), { code: 'STALE_TRANSACTION' })
    installed.rollback()
    assert.equal(value, 0)
  } finally {
    engine.dispose()
  }
})

test('Engine disposal calls its defining prepared cleanup rather than an overridden public method', () => {
  const f = fixture(),
    engine = f.engine
  let discarded = 0,
    applied = 0,
    overrides = 0
  const tx = engine.prepareDraft(draft => {
    draft.random(0, 32767)
    draft.enlist({
      apply() {
        applied++
      },
      rollback() {},
      discard() {
        discarded++
      },
    })
  })
  Object.defineProperty(engine, 'discardPreparedTransactions', {
    configurable: true,
    value() {
      overrides++
      throw Error('own method must not intercept defining disposal')
    },
  })
  engine.dispose()
  engine.dispose()
  assert.equal(overrides, 0)
  assert.equal(discarded, 1)
  assert.equal(applied, 0)
  assert.equal(f.resolverDisposals(), 1)
  assert.doesNotThrow(
    () => Reflect.apply(Engine.prototype.discardPreparedTransactions, engine, []),
    'defining cleanup is idempotent after disposal',
  )
  assert.throws(() => tx.commit(), { code: 'SCRIPT_DISPOSED' })
})
