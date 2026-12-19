// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: `export * from './server/authority/AuthorityWorldCommit'; export {default as ScriptEngine} from './shared/scripting/ScriptEngine';`,
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'owned-world-commit.ts',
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
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
function fixture(
  faults: { lightApply?: boolean; lightUndo?: boolean; lightRelease?: boolean; publication?: boolean } = {},
) {
  const names = ['references', 'links', 'lights'] as const,
    state = { physical: false, references: false, links: false, lights: false },
    phases: string[] = [],
    reported: Error[] = [],
    failure = Error('owned light failure'),
    participants = names.map((name, index) => ({
      preflightApply() {
        assert.equal(state.physical, false)
      },
      apply() {
        assert.equal(state.physical, true)
        if (index) assert.equal(state[names[index - 1]!], true)
        state[name] = true
        if (name === 'lights' && faults.lightApply) throw failure
      },
      preflightRollback() {
        assert.equal(state.physical, true)
        if (index) assert.equal(state[names[index - 1]!], true)
      },
      rollback() {
        if (name === 'lights' && faults.lightUndo) throw failure
        for (let later = index + 1; later < names.length; later++) assert.equal(state[names[later]!], false)
        state[name] = false
      },
      publish() {
        assert.equal(
          names.every(key => state[key]),
          true,
        )
        phases.push(name + ':publish')
        if (name === 'lights' && faults.publication) throw failure
      },
      discard() {
        phases.push(name + ':discard')
        if (name === 'lights' && faults.lightRelease) throw failure
      },
    })),
    commit = api.prepareAuthorityWorldCommit(participants, (error: Error) => reported.push(error))
  return { state, phases, reported, commit, failure }
}
test('references, links and lights share the destination until all derived undo completes', () => {
  const f = fixture()
  f.commit.preflightApply()
  f.state.physical = true
  f.commit.apply()
  assert.equal(f.state.references && f.state.links && f.state.lights, true)
  f.commit.preflightRollback()
  f.commit.rollback()
  f.state.physical = false
  f.commit.discard()
  assert.deepEqual(f.state, { physical: false, references: false, links: false, lights: false })
  assert.deepEqual(f.phases, ['lights:discard', 'links:discard', 'references:discard'])
  assert.throws(
    () => f.commit.apply(),
    (error: any) => error.code === 'STALE_WORLD_COMMIT',
  )
})
test('a partially applied light failure cannot rewind references or physical state after its undo fails', () => {
  const f = fixture({ lightApply: true, lightUndo: true }),
    engine = new api.ScriptEngine({
      seed: 7,
      resolver: { contentIdentity: 'owned-three-part-world', resolve: () => undefined },
      host: {
        getObject: () => null,
        isOff: () => false,
        emitPresentation() {},
        prepareObjectWrites() {
          return {
            apply() {
              f.state.physical = true
            },
            rollback() {
              f.state.physical = false
            },
          }
        },
        prepareFinalizedWorld: () => f.commit,
      },
    })
  try {
    const tx = engine.prepareDraft(() => {})
    assert.throws(
      () => tx.commit(),
      (error: any) => error.code === 'ROLLBACK_FAILED',
    )
    assert.deepEqual(f.state, { physical: true, references: true, links: true, lights: true })
    assert.equal(f.reported.length, 1)
    assert.equal(Reflect.get(f.reported[0]!, 'code'), 'WORLD_DERIVED_ROLLBACK_FAILED')
    const first = f.reported[0]
    for (const method of ['rollback', 'discard', 'publish', 'preflightRollback'])
      assert.throws(
        () => f.commit[method](),
        error => error === first,
      )
    assert.throws(
      () => engine.prepareDraft(() => {}),
      (error: any) => error.code === 'ROLLBACK_FAILED',
    )
  } finally {
    engine.dispose()
  }
})
test('postcommit notification failure still releases lights before their link and reference suppliers', () => {
  const f = fixture({ publication: true })
  f.commit.preflightApply()
  f.state.physical = true
  f.commit.apply()
  assert.throws(
    () => f.commit.publish(),
    (error: unknown) => error instanceof AggregateError && error.errors[0] === f.failure,
  )
  assert.deepEqual(f.phases, [
    'lights:publish',
    'lights:discard',
    'links:publish',
    'links:discard',
    'references:publish',
    'references:discard',
  ])
  assert.deepEqual(f.state, { physical: true, references: true, links: true, lights: true })
  f.commit.discard()
  assert.equal(f.phases.length, 6)
  assert.equal(f.reported.length, 0)
  assert.throws(
    () => f.commit.rollback(),
    (error: any) => error.code === 'STALE_WORLD_COMMIT',
  )
})
test('a release failure during undo is reported once and remains a barrier to earlier physical rewind', () => {
  const f = fixture({ lightRelease: true })
  f.commit.preflightApply()
  f.state.physical = true
  f.commit.apply()
  assert.throws(
    () => f.commit.rollback(),
    (error: any) => error.code === 'WORLD_DERIVED_ROLLBACK_FAILED',
  )
  assert.deepEqual(f.state, { physical: true, references: false, links: false, lights: false })
  assert.equal(f.reported.length, 1)
  assert.deepEqual(f.phases, ['lights:discard', 'links:discard', 'references:discard'])
  assert.throws(
    () => f.commit.discard(),
    error => error === f.reported[0],
  )
})
export type OwnedAuthorityWorldCommitTests = never
