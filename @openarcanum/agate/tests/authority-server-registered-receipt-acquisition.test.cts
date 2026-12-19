// SPDX-License-Identifier: GPL-3.0-or-later
// Unit isolation of actual Server orchestration, not Source authority admission.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs: typeof import('node:fs') = require('node:fs'),
  path: typeof import('node:path') = require('node:path')
let makeMethod: (...dependencies: any[]) => Function
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    source = fs.readFileSync(path.join(root, '@openarcanum/agate/src/server/authority/AuthorityServer.ts'), 'utf8'),
    parser = await import('@babel/parser'),
    { transform } = await import('esbuild'),
    ast: any = parser.parse(source, { sourceType: 'module', plugins: ['typescript', 'decorators-legacy'] })
  const declarations = ast.program.body.map((node: any) =>
      node.type === 'ExportNamedDeclaration' ? node.declaration : node,
    ),
    server = declarations.find((node: any) => node?.type === 'ClassDeclaration' && node.id.name === 'AuthorityServer'),
    method = server.body.body.find(
      (node: any) => node.type === 'ClassMethod' && node.key.name === 'prepareRegisteredNpcWorld',
    )
  assert.ok(method, 'test executes the actual defining Server method')
  const names = ['npcRegisteredReferenceParticipant', 'npcRegisteredReviewScope', 'npcRegisteredFinalizedWorld'],
    helpers = names
      .map(name => {
        const node = declarations.find((value: any) => value?.type === 'FunctionDeclaration' && value.id.name === name)
        assert.ok(node)
        return source.slice(node.start, node.end)
      })
      .join('\n')
  const code = (
    await transform(helpers + '\nclass OwnedServerMethod {\n' + source.slice(method.start, method.end) + '\n}', {
      loader: 'ts',
      target: 'node24',
      format: 'cjs',
    })
  ).code
  const dependencies = [
    'NpcCapturedWeakRef',
    'npcCapturedApply',
    'npcCapturedDeref',
    'prepareAuthorityOriginalSourceRegistrationPrefix',
    'withAuthorityOriginalSourceRegistrationSuppliers',
    'completeAuthorityOriginalSourceRegistrationPrefix',
    'captureAuthorityRegisteredReferenceUniverseNative',
    'prepareAuthorityRuntimeReferenceRegistrationUniverse',
    'bindAuthorityOriginalSourceRegistrationReferences',
    'withAuthorityRuntimeReferenceRegistrationUniverse',
    'readAuthorityNpcSpatialPlan',
    'reviewAuthorityRuntimeReferenceRegistrationCurrentSupplier',
    'disposeAuthorityOriginalSourceRegistrationPrefix',
  ]
  makeMethod = new Function(
    ...dependencies,
    code + '\nreturn OwnedServerMethod.prototype.prepareRegisteredNpcWorld;',
  ) as typeof makeMethod
})
function fixture(faultAt: 'links' | 'common') {
  const originalFailure = Error('owned independent ' + faultAt + ' review postclose'),
    state = { links: 0, common: 0, references: 0, prefix: 0 },
    calls = { links: 0, common: 0, references: 0, prefix: 0 },
    results: { phase: string; value: unknown }[] = [],
    source = {},
    owner = {},
    initial = {},
    registry = new Map(),
    registration = { entityRegistry: registry },
    world = { universe: {}, spatialPlan: {} },
    plan = { operations: [] }
  let armed = true,
    phase = '',
    links: any,
    common: any,
    prefix: any,
    universe: any,
    references: any
  const review = <T,>(body: () => T): T => {
    phase = ''
    const value = body(),
      completed = phase
    results.push({ phase: completed, value })
    if (armed && completed === faultAt) throw originalFailure
    return value
  }
  const releasePrefix = (actual: any, token: any) => {
    assert.equal(actual, source)
    assert.equal(token, prefix)
    assert.equal(state.prefix, 1)
    calls.prefix++
    state.prefix = 0
  }
  const method = makeMethod(
    WeakRef,
    Reflect.apply,
    WeakRef.prototype.deref,
    (actual: any, entry: any, map: any) => {
      assert.equal(actual, source)
      assert.equal(entry, registration)
      assert.equal(map, registry)
      assert.equal(state.prefix, 0)
      prefix = {}
      state.prefix = 1
      return prefix
    },
    (actual: any, token: any, body: any) => {
      assert.equal(actual, source)
      assert.equal(token, prefix)
      return body({}, review)
    },
    (actual: any, token: any) => {
      assert.equal(actual, source)
      assert.equal(token, prefix)
    },
    (options: any) => {
      assert.equal(options.initial, initial)
      assert.equal(options.registration, registration)
      universe = { dispose() {} }
      return universe
    },
    (actual: any, map: any, value: any, entry: any) => {
      assert.equal(actual, owner)
      assert.equal(map, registry)
      assert.equal(value, universe)
      assert.equal(entry, registration)
      state.references = 1
      references = {
        allocations: {},
        discard() {
          assert.equal(state.references, 1)
          calls.references++
          state.references = 0
        },
      }
      return references
    },
    (actual: any, token: any, value: any) => {
      assert.equal(actual, source)
      assert.equal(token, prefix)
      assert.equal(value, references)
    },
    (actual: any, value: any, fence: any, body: any) => {
      assert.equal(actual, owner)
      assert.equal(value, references)
      return fence(body)
    },
    (value: any) => {
      assert.equal(value, world.spatialPlan)
      phase = 'plan'
      return plan
    },
    (_actual: any, _prepared: any, body: any) => body(),
    releasePrefix,
  )
  const host = {
    sourceSpellWorld: source,
    liveReferences: owner,
    referenceInitial: initial,
    world: { entityManager: {} },
    spatialJournal: {
      prepare(operations: any, options: any) {
        assert.equal(operations, plan.operations)
        assert.equal(options.registry, registry)
        assert.equal(options.selectedRegistration, registration)
        phase = 'links'
        state.links = 1
        links = {
          discard() {
            assert.equal(state.links, 1)
            calls.links++
            state.links = 0
          },
        }
        return links
      },
    },
    prepareReferenceWorldCommit(prepared: any, map: any, options: any) {
      assert.equal(prepared, references)
      assert.equal(map, registry)
      assert.equal(options.links, links)
      assert.equal(options.registration, registration)
      phase = 'common'
      state.common = 1
      common = {
        discard() {
          assert.equal(state.common, 1)
          calls.common++
          state.common = 0
          links.discard()
        },
      }
      return common
    },
  }
  return {
    state,
    calls,
    results,
    failure: originalFailure,
    prepare: () => Reflect.apply(method, host, [world, registration]),
    retry() {
      armed = false
      return Reflect.apply(method, host, [world, registration])
    },
  }
}
function assertAcquisition(faultAt: 'links' | 'common') {
  const f = fixture(faultAt)
  assert.throws(
    f.prepare,
    error => error === f.failure,
    'the real method preserves its exact original postclose failure',
  )
  assert.deepEqual(
    f.state,
    { links: 0, common: 0, references: 0, prefix: 0 },
    'the actual Server catch releases every acquired receipt before the oracle',
  )
  assert.equal(f.calls.links, 1)
  assert.equal(f.calls.common, faultAt === 'common' ? 1 : 0)
  assert.equal(f.calls.references, 1)
  assert.equal(f.calls.prefix, 1)
  assert.equal(
    f.results.find(value => value.phase === faultAt)?.value,
    undefined,
    'private acquired receipts do not escape through the reviewer',
  )
  const retry = f.retry()
  assert.deepEqual(f.state, { links: 1, common: 1, references: 1, prefix: 1 })
  retry.discard()
  assert.deepEqual(
    f.state,
    { links: 0, common: 0, references: 0, prefix: 0 },
    'the real finalized wrapper releases the successful retry normally',
  )
  assert.equal(f.calls.links, 2)
  assert.equal(f.calls.references, 2)
  assert.equal(f.calls.prefix, 2)
}
test('actual Server retains links acquisition before review postclose and naturally cleans before retry', () =>
  assertAcquisition('links'))
test('actual Server retains common acquisition before review postclose and naturally cleans before retry', () =>
  assertAcquisition('common'))
