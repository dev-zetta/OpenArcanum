// SPDX-License-Identifier: GPL-3.0-or-later
// Scalar controlled participants isolate the real composer and ScriptEngine
// undo barrier; genuine allocation/link admission has its independent suite.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export * from './server/authority/AuthoritySpatialCommit';
    export {default as ScriptEngine} from './shared/scripting/ScriptEngine';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-spatial-commit.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
type Phase = 'preflightApply' | 'apply' | 'preflightRollback' | 'rollback' | 'publish' | 'discard'
type Faults = Partial<Record<Phase, Error>>
function fixture(faults: { references?: Faults; links?: Faults } = {}, onRollbackFailure?: (failure: Error) => void) {
  const calls: string[] = [],
    state = { physical: false, references: false, links: false },
    effect = (name: 'references' | 'links', phase: Phase) => {
      calls.push(`${name}:${phase}`)
      const fault = faults[name]?.[phase]
      if (fault) throw fault
    }
  const participant = (name: 'references' | 'links') => ({
      preflightApply() {
        assert.equal(state.physical, false, 'both preflights precede physical writes')
        effect(name, 'preflightApply')
      },
      apply() {
        assert.equal(state.physical, true, 'physical state is installed before references or links')
        if (name === 'links') assert.equal(state.references, true, 'references precede link installation')
        calls.push(`${name}:apply`)
        state[name] = true
        const fault = faults[name]?.apply
        if (fault) throw fault
      },
      preflightRollback() {
        assert.equal(state.physical, true, 'undo preflight observes destination physical state')
        if (name === 'links') assert.equal(state.references, true)
        effect(name, 'preflightRollback')
      },
      rollback() {
        assert.equal(state.physical, true, 'metadata undoes before physical state')
        if (name === 'links')
          assert.equal(state.references, true, 'links undo while destination references remain installed')
        effect(name, 'rollback')
        state[name] = false
      },
      publish() {
        assert.equal(state.physical && state.references && state.links, true)
        effect(name, 'publish')
      },
      discard() {
        effect(name, 'discard')
      },
    }),
    references = participant('references'),
    links = participant('links'),
    pending = api.prepareAuthoritySpatialCommit(references, links, onRollbackFailure)
  return {
    calls,
    state,
    faults,
    pending,
    install() {
      pending.preflightApply()
      calls.push('physical:apply')
      state.physical = true
      pending.apply()
    },
    undoPhysical() {
      calls.push('physical:rollback')
      state.physical = false
    },
  }
}
function exactFailure(action: () => unknown, expected: unknown) {
  assert.throws(action, error => error === expected)
}
function barrierFailure(action: () => unknown): unknown {
  let failure: unknown
  assert.throws(action, error => {
    failure = error
    return (error as { code?: string }).code === 'SPATIAL_ROLLBACK_FAILED'
  })
  return failure
}

test('both preflights run before physical writes, references install first and links undo first', () => {
  const f = fixture()
  f.install()
  f.pending.rollback()
  f.undoPhysical()
  f.pending.discard()
  assert.deepEqual(f.state, { physical: false, references: false, links: false })
  assert.deepEqual(f.calls, [
    'references:preflightApply',
    'links:preflightApply',
    'physical:apply',
    'references:apply',
    'links:apply',
    'links:preflightRollback',
    'references:preflightRollback',
    'links:rollback',
    'references:rollback',
    'physical:rollback',
    'links:discard',
    'references:discard',
  ])
  assert.equal(f.pending.rollbackBarrier, true)
})

test('an unpreflighted commit cannot install either metadata participant', () => {
  const f = fixture()
  assert.throws(
    () => f.pending.apply(),
    (error: any) => error.code === 'STALE_SPATIAL_COMMIT',
  )
  assert.deepEqual(f.calls, [])
  assert.deepEqual(f.state, { physical: false, references: false, links: false })
  f.pending.discard()
  f.pending.discard()
  assert.deepEqual(f.calls, ['links:discard', 'references:discard'])
})

test('failed link preflight leaves all effects uninstalled and preparation cleanup attempts both children', () => {
  const original = Error('owned link preparation failure'),
    f = fixture({ links: { preflightApply: original } })
  exactFailure(() => f.pending.preflightApply(), original)
  assert.deepEqual(f.state, { physical: false, references: false, links: false })
  f.pending.discard()
  assert.deepEqual(f.calls, [
    'references:preflightApply',
    'links:preflightApply',
    'links:discard',
    'references:discard',
  ])
})

test('partially applied references undo before physical state without invoking unapplied link rollback', () => {
  const original = Error('owned reference apply failure'),
    f = fixture({ references: { apply: original } })
  exactFailure(() => f.install(), original)
  assert.throws(
    () => f.pending.discard(),
    (error: any) => error.code === 'STALE_SPATIAL_COMMIT',
  )
  f.pending.rollback()
  f.undoPhysical()
  f.pending.discard()
  assert.deepEqual(f.state, { physical: false, references: false, links: false })
  assert.deepEqual(f.calls, [
    'references:preflightApply',
    'links:preflightApply',
    'physical:apply',
    'references:apply',
    'references:preflightRollback',
    'links:discard',
    'references:rollback',
    'physical:rollback',
    'links:discard',
    'references:discard',
  ])
})

test('link apply failure after a side effect reverses links then references before physical rewind', () => {
  const original = Error('owned link apply failure'),
    f = fixture({ links: { apply: original } })
  exactFailure(() => f.install(), original)
  assert.deepEqual(f.state, { physical: true, references: true, links: true })
  f.pending.rollback()
  f.undoPhysical()
  f.pending.discard()
  assert.deepEqual(f.state, { physical: false, references: false, links: false })
  assert.deepEqual(f.calls.slice(5), [
    'references:preflightRollback',
    'links:rollback',
    'references:rollback',
    'physical:rollback',
    'links:discard',
    'references:discard',
  ])
})

test('failed link undo is sticky and prevents reference undo, retry, publication or discard', () => {
  const latched: Error[] = [],
    f = fixture({ links: { rollback: Error('owned link undo refusal') } }, failure => {
      latched.push(failure)
    })
  f.install()
  const failure = barrierFailure(() => f.pending.rollback()),
    calls = [...f.calls]
  assert.equal(latched.length, 1)
  assert.equal(latched[0] === failure, true)
  assert.equal(latched[0]!.message.length < 2200, true, 'host receives the bounded barrier error')
  assert.deepEqual(f.state, { physical: true, references: true, links: true })
  for (const method of ['preflightApply', 'apply', 'preflightRollback', 'rollback', 'publish', 'discard'])
    exactFailure(() => f.pending[method](), failure)
  assert.equal(latched.length, 1, 'a retry rethrows the first fault without relatching the host')
  assert.deepEqual(f.calls, calls)
  assert.equal(f.calls.includes('references:rollback'), false)
})

test('failed reference undo retains physical state after successful link undo and freezes the same boundary', () => {
  const f = fixture({ references: { rollback: Error('owned reference undo refusal') } })
  f.install()
  const failure = barrierFailure(() => f.pending.rollback()),
    calls = [...f.calls]
  assert.deepEqual(f.state, { physical: true, references: true, links: false })
  exactFailure(() => f.pending.rollback(), failure)
  exactFailure(() => f.pending.discard(), failure)
  assert.deepEqual(f.calls, calls)
})

test('both rollback preflights precede either undo and a reference preflight failure stops all mutations', () => {
  const f = fixture({ references: { preflightRollback: Error('owned reference destination expired') } })
  f.install()
  const failure = barrierFailure(() => f.pending.preflightRollback()),
    calls = [...f.calls]
  assert.deepEqual(f.state, { physical: true, references: true, links: true })
  assert.deepEqual(f.calls.slice(-2), ['links:preflightRollback', 'references:preflightRollback'])
  exactFailure(() => f.pending.rollback(), failure)
  exactFailure(() => f.pending.discard(), failure)
  assert.deepEqual(f.calls, calls)
})

test('publication faults still attempt both publication and cleanup paths and commit stays terminal', () => {
  const failures = [
      Error('link delivery'),
      Error('link release'),
      Error('reference delivery'),
      Error('reference release'),
    ],
    f = fixture({
      links: { publish: failures[0], discard: failures[1] },
      references: { publish: failures[2], discard: failures[3] },
    })
  f.install()
  assert.throws(
    () => f.pending.publish(),
    (error: unknown) => {
      assert.equal(error instanceof AggregateError, true)
      const actual = (error as AggregateError).errors
      assert.equal(actual.length, 4)
      actual.forEach((value, index) => assert.equal(value === failures[index], true))
      return true
    },
  )
  assert.deepEqual(f.calls.slice(-4), ['links:publish', 'links:discard', 'references:publish', 'references:discard'])
  assert.deepEqual(f.state, { physical: true, references: true, links: true })
  const calls = [...f.calls]
  f.pending.discard()
  assert.throws(
    () => f.pending.rollback(),
    (error: any) => error.code === 'STALE_SPATIAL_COMMIT',
  )
  assert.throws(
    () => f.pending.apply(),
    (error: any) => error.code === 'STALE_SPATIAL_COMMIT',
  )
  assert.deepEqual(f.calls, calls)
})

function engineFixture(faults: { references?: Faults; links?: Faults }) {
  const f = fixture(faults),
    engine = new api.ScriptEngine({
      seed: 19,
      resolver: { contentIdentity: 'owned-spatial-commit', resolve: () => undefined },
      host: {
        getObject: () => null,
        isOff: () => false,
        emitPresentation() {},
        prepareObjectWrites(writes: unknown[]) {
          assert.equal(writes.length, 0)
          return {
            apply() {
              f.calls.push('physical:apply')
              f.state.physical = true
            },
            rollback() {
              f.undoPhysical()
            },
          }
        },
        prepareFinalizedWorld: () => f.pending,
      },
    })
  return { ...f, engine, transaction: engine.prepareDraft(() => {}) }
}

test('real ScriptEngine partial-apply barrier preserves destination state and blocks fresh work', () => {
  const f = engineFixture({
    links: { apply: Error('owned partial link install'), rollback: Error('owned failed link undo') },
  })
  try {
    assert.throws(
      () => f.transaction.commit(),
      (error: any) => error.code === 'ROLLBACK_FAILED' && /partial link install.*undo barrier/.test(error.message),
    )
    assert.deepEqual(f.state, { physical: true, references: true, links: true })
    assert.equal(f.calls.includes('physical:rollback'), false)
    assert.equal(f.calls.includes('references:rollback'), false)
    const calls = [...f.calls]
    assert.throws(
      () => f.engine.prepareDraft(() => {}),
      (error: any) => error.code === 'ROLLBACK_FAILED',
    )
    assert.throws(
      () => f.transaction.rollback(),
      (error: any) => error.code === 'ROLLBACK_FAILED',
    )
    assert.deepEqual(f.calls, calls)
  } finally {
    f.engine.dispose()
  }
})

test('real ScriptEngine explicit rollback preflight barrier blocks later work without a physical rewind', () => {
  const f = engineFixture({ links: { preflightRollback: Error('owned expired link destination') } })
  try {
    f.transaction.commit()
    assert.throws(
      () => f.transaction.rollback(),
      (error: any) => error.code === 'ROLLBACK_FAILED',
    )
    assert.deepEqual(f.state, { physical: true, references: true, links: true })
    assert.equal(f.calls.includes('links:rollback'), false)
    assert.equal(f.calls.includes('physical:rollback'), false)
    const calls = [...f.calls]
    assert.throws(
      () => f.engine.prepareDraft(() => {}),
      (error: any) => error.code === 'ROLLBACK_FAILED',
    )
    assert.deepEqual(f.calls, calls)
  } finally {
    f.engine.dispose()
  }
})

test('real ScriptEngine public rollback preflight latches a terminal spatial barrier without starting undo', () => {
  const f = engineFixture({ references: { preflightRollback: Error('owned reference lease expired') } })
  try {
    f.transaction.commit()
    assert.throws(
      () => f.transaction.preflightRollback(),
      (error: any) => error.code === 'ROLLBACK_FAILED',
    )
    assert.deepEqual(f.state, { physical: true, references: true, links: true })
    assert.equal(f.engine.failure?.code, 'ROLLBACK_FAILED')
    assert.equal(f.calls.includes('links:rollback'), false)
    assert.equal(f.calls.includes('physical:rollback'), false)
    const calls = [...f.calls]
    assert.throws(
      () => f.transaction.rollback(),
      (error: any) => error.code === 'ROLLBACK_FAILED',
    )
    assert.throws(
      () => f.engine.snapshot(),
      (error: any) => error.code === 'ROLLBACK_FAILED',
    )
    assert.throws(
      () => f.engine.prepareDraft(() => {}),
      (error: any) => error.code === 'ROLLBACK_FAILED',
    )
    assert.deepEqual(f.calls, calls)
  } finally {
    f.engine.dispose()
  }
})
