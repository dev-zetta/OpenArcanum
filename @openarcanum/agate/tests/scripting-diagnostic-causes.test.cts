// SPDX-License-Identifier: GPL-3.0-or-later
import type { ScriptHost, ScriptTransactionDraft, SourceLocation } from '../dist-types/shared/scripting/ScriptApi'
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
type Diagnostic = Error & { readonly code: string; readonly source?: Readonly<SourceLocation> }
interface EngineView {
  readonly phase: string
  snapshot(): Readonly<{ rng: number }>
  prepareDraft(
    prepare: (draft: ScriptTransactionDraft) => void,
    source?: SourceLocation,
  ): { commit(): void; rollback(): void }
  dispose(): void
}
interface DiagnosticRuntime {
  Engine: new (options: {
    host: ScriptHost
    seed: number
    resolver: { contentIdentity: string; resolve(id: string): undefined }
  }) => EngineView
  ScriptError: new (
    code: string,
    message: string,
    source?: Readonly<SourceLocation>,
    options?: ErrorOptions,
  ) => Diagnostic
}
let api: DiagnosticRuntime
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: "export {default as Engine,ScriptError} from './shared/scripting/ScriptEngine';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'scripting-diagnostic-causes-owned.ts',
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
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports as DiagnosticRuntime
})
function engine(): EngineView {
  const host: ScriptHost = {
    getObject: () => null,
    isOff: () => false,
    prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
  }
  return new api.Engine({
    host,
    seed: 123,
    resolver: { contentIdentity: 'owned-diagnostic-causes-v1', resolve: () => undefined },
  })
}

test('caught aggregate host faults preserve the original marker while poisoning and discarding the actual draft', () => {
  const runtime = engine(),
    baseline = runtime.snapshot(),
    marker = new Error('original provider marker'),
    close = new Error('independent close marker'),
    aggregate = new AggregateError([marker, close], 'provider and close failed'),
    source = { scriptId: 'diagnostic:guard', line: 17, operation: 'native' }
  const privateGraph: { secret: string; self?: unknown } = { secret: 'private-cause-graph-must-not-be-serialized' }
  privateGraph.self = privateGraph
  Object.defineProperty(aggregate, 'privateGraph', { value: privateGraph, enumerable: true })
  let caught: unknown,
    final: unknown,
    returned = false,
    applies = 0,
    publishes = 0,
    discards = 0
  try {
    assert.throws(
      () =>
        runtime.prepareDraft(draft => {
          draft.random(0, 32767)
          draft.enlist({
            apply() {
              applies++
            },
            rollback() {},
            publish() {
              publishes++
            },
            discard() {
              discards++
            },
          })
          try {
            draft.guard(() => {
              throw aggregate
            })
          } catch (error) {
            caught = error
          }
          returned = true
        }, source),
      error => {
        final = error
        return error instanceof api.ScriptError
      },
    )
    assert.equal(returned, true)
    assert.equal(final === caught, true, 'outer preparation must retain the already sourced diagnostic')
    const fault = final as Diagnostic
    assert.equal(fault.code, 'SCRIPT_FAILED')
    assert.deepEqual(fault.source, source)
    assert.equal(fault.cause === aggregate, true)
    assert.equal((fault.cause as AggregateError).errors[0] === marker, true)
    assert.equal((fault.cause as AggregateError).errors[1] === close, true)
    const descriptor = Object.getOwnPropertyDescriptor(fault, 'cause')
    assert.ok(descriptor)
    assert.equal(descriptor.enumerable, false)
    assert.equal(Object.hasOwn({ ...fault }, 'cause'), false)
    const serialized = JSON.stringify(fault),
      parsed = JSON.parse(serialized) as Record<string, unknown>
    assert.equal(Object.hasOwn(parsed, 'cause'), false)
    assert.equal(serialized.includes(privateGraph.secret), false)
    // Public error projections continue to select only scalar diagnostic data.
    const payload = JSON.parse(
      JSON.stringify({ code: fault.code, message: fault.message, source: fault.source }),
    ) as Record<string, unknown>
    assert.deepEqual(Object.keys(payload).sort(), ['code', 'message', 'source'])
    assert.deepEqual(payload.source, source)
    assert.equal(applies, 0)
    assert.equal(publishes, 0)
    assert.equal(discards, 1)
    assert.equal(runtime.phase, 'idle')
    assert.deepEqual(runtime.snapshot(), baseline)
    const retry = runtime.prepareDraft(draft => {
      draft.random(0, 32767)
    }, source)
    retry.commit()
    assert.notEqual(runtime.snapshot().rng, baseline.rng)
    retry.rollback()
    assert.deepEqual(runtime.snapshot(), baseline)
  } finally {
    runtime.dispose()
  }
})

test('sourced ScriptErrors keep identity and existing causes while unsourced ScriptErrors gain source once', () => {
  const runtime = engine(),
    originalSource = { scriptId: 'diagnostic:original', line: 9, operation: 'provider' },
    outerSource = { scriptId: 'diagnostic:outer', line: 27 },
    marker = new Error('original cause'),
    sourced = new api.ScriptError('NATIVE_FAULT', 'source already known', originalSource, { cause: marker }),
    unsourced = new api.ScriptError('NATIVE_FAULT', 'source not yet known', undefined, { cause: marker })
  try {
    assert.throws(
      () =>
        runtime.prepareDraft(draft => {
          draft.guard(() => {
            throw sourced
          })
        }, outerSource),
      error => {
        assert.equal(error === sourced, true)
        assert.equal(sourced.cause === marker, true)
        assert.deepEqual(sourced.source, originalSource)
        return true
      },
    )
    let wrapped: Diagnostic | undefined
    assert.throws(
      () =>
        runtime.prepareDraft(draft => {
          draft.guard(() => {
            throw unsourced
          })
        }, outerSource),
      error => {
        wrapped = error as Diagnostic
        assert.equal(wrapped === unsourced, false)
        assert.equal(wrapped.code, 'NATIVE_FAULT')
        assert.equal(wrapped.cause === unsourced, true)
        assert.deepEqual(wrapped.source, outerSource)
        return true
      },
    )
    assert.equal((wrapped!.cause as Diagnostic).cause === marker, true)
    assert.equal(wrapped!.message, 'source not yet known (diagnostic:outer:27)')
    assert.equal(Object.hasOwn(unsourced, 'source') && unsourced.source !== undefined, false)
  } finally {
    runtime.dispose()
  }
})

test('primitive and non-Error host faults keep their original formatting without retaining an opaque cause', () => {
  const runtime = engine(),
    source = { scriptId: 'diagnostic:primitive', line: 3 },
    baseline = runtime.snapshot()
  let conversions = 0
  const opaque = {
    privateValue: 'do not retain as a cause',
    toString() {
      conversions++
      return 'opaque host fault'
    },
  }
  try {
    for (const [value, text] of [
      [null, 'null'],
      [42, '42'],
      ['host fault', 'host fault'],
      [opaque, 'opaque host fault'],
    ] as const) {
      assert.throws(
        () =>
          runtime.prepareDraft(draft => {
            draft.guard(() => {
              throw value
            })
          }, source),
        error => {
          const fault = error as Diagnostic
          assert.equal(fault.code, 'SCRIPT_FAILED')
          assert.equal(fault.message, `${text} (diagnostic:primitive:3)`)
          assert.deepEqual(fault.source, source)
          assert.equal(Object.hasOwn(fault, 'cause'), false)
          return true
        },
      )
    }
    assert.equal(conversions, 1, 'existing non-Error String conversion must not be repeated')
    assert.deepEqual(runtime.snapshot(), baseline)
    assert.equal(runtime.phase, 'idle')
  } finally {
    runtime.dispose()
  }
})
