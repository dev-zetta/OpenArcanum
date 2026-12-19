// SPDX-License-Identifier: GPL-3.0-or-later
// Owned flags and identities; no original object payloads or retail text.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    stdin: {
      contents:
        "export * from './server/authority/OriginalItemIdentification';export {default as Flags} from './shared/Flags';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-original-identification.ts',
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
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})

test('capture owns immutable source flags without retaining caller arrays or changing source order', () => {
  const input = ['NoDrop', 'IsMagical', 'Stolen'],
    p = api.captureOriginalItemIdentification(input)
  assert.deepEqual(p.sourceFlags, input)
  assert.equal(p.sourceWord, 0x20 | 4 | 0x8000)
  assert.equal(p.initiallyIdentified, false)
  assert.equal(Object.isFrozen(p), true)
  assert.equal(Object.isFrozen(p.sourceFlags), true)
  input.reverse()
  input.push('WontSell')
  assert.deepEqual(p.sourceFlags, ['NoDrop', 'IsMagical', 'Stolen'])
  assert.deepEqual(api.originalItemIdentificationFlags(p, true), ['NoDrop', 'IsMagical', 'Stolen', 'Identified'])
  assert.deepEqual(api.originalItemIdentificationFlags(p, false), ['NoDrop', 'IsMagical', 'Stolen'])
})
test('identification changes exactly native bit0 while preserving every other known source bit', () => {
  const names = [
    'Identified',
    'WontSell',
    'IsMagical',
    'TransferLight',
    'NoDisplay',
    'NoDrop',
    'Hexed',
    'CanUseBox',
    'NeedsTarget',
    'LightSmall',
    'LightMedium',
    'LightLarge',
    'LightExtraLarge',
    'Persistent',
    'MtTriggered',
    'Stolen',
    'UseIsThrow',
    'NoDecay',
    'Uber',
    'NoNpcPickup',
    'NoRangedUse',
    'ValidAiAction',
    'MpInserted',
  ]
  for (let index = 1; index < names.length; index++) {
    const p = api.captureOriginalItemIdentification([names[index]])
    assert.equal(api.originalItemIdentificationWord(p, false), 2 ** index)
    assert.equal(api.originalItemIdentificationWord(p, true), 2 ** index + 1)
    assert.deepEqual(api.originalItemIdentificationFlags(p, true), [names[index], 'Identified'])
  }
  const all = api.captureOriginalItemIdentification(names)
  assert.equal(api.originalItemIdentificationWord(all, true), 0x7fffff)
})
test('a source array is enumerated once so changing iterators cannot forge an inconsistent captured profile', () => {
  let reads = 0
  const input: any = ['NoDrop']
  input[Symbol.iterator] = function* () {
    reads++
    yield reads === 1 ? 'NoDrop' : 'Identified'
  }
  const p = api.captureOriginalItemIdentification(input)
  assert.equal(reads, 1)
  assert.deepEqual(p.sourceFlags, ['NoDrop'])
  assert.equal(p.sourceWord, 0x20)
  assert.equal(p.initiallyIdentified, false)
  api.validateOriginalItemIdentification(p, ['NoDrop'], false)
})
test('empty source flags support reversible saved identification and never expose mutable projection arrays', () => {
  const p = api.captureOriginalItemIdentification([]),
    before = api.originalItemIdentificationFlags(p, false),
    after = api.originalItemIdentificationFlags(p, true)
  assert.deepEqual(before, [])
  assert.deepEqual(after, ['Identified'])
  assert.equal(Object.isFrozen(after), true)
  assert.equal(api.originalItemIdentificationWord(p, false), 0)
  assert.equal(api.originalItemIdentificationWord(p, true), 1)
  assert.deepEqual(api.originalItemIdentificationFlags(p, false), [], 'rewind restores immutable source baseline')
})
test('source Identified flags retain original position and cannot be cleared by saved false state', () => {
  const p = api.captureOriginalItemIdentification(['WontSell', 'Identified', 'IsMagical'])
  assert.equal(p.initiallyIdentified, true)
  assert.equal(p.sourceWord, 7)
  assert.strictEqual(api.originalItemIdentificationFlags(p, true), p.sourceFlags)
  assert.equal(api.originalItemIdentificationWord(p, true), 7)
  assert.throws(() => api.originalItemIdentificationFlags(p, false), /identified state/)
  assert.throws(() => api.originalItemIdentificationWord(p, false), /identified state/)
  assert.throws(() => api.validateOriginalItemIdentification(p, ['WontSell', 'IsMagical'], false), /identified state/)
})
test('live Flags validation checks ordered contents without replacing the existing Flags or its Set', () => {
  const p = api.captureOriginalItemIdentification(['IsMagical', 'NoDrop']),
    flags = new api.Flags()
  flags.add(['IsMagical', 'NoDrop'])
  const set = flags._set
  api.validateOriginalItemIdentification(p, flags, false)
  assert.strictEqual(flags._set, set)
  flags.add('Identified')
  api.validateOriginalItemIdentification(p, flags, true)
  assert.strictEqual(flags._set, set)
  assert.deepEqual([...flags], ['IsMagical', 'NoDrop', 'Identified'])
})
test('physical validation rejects stale central booleans and unauthorized in-place flags instead of normalizing them away', () => {
  const p = api.captureOriginalItemIdentification(['IsMagical']),
    flags = new api.Flags()
  flags.add('IsMagical')
  assert.throws(() => api.validateOriginalItemIdentification(p, flags, true), /physical flags/)
  flags.add('Identified')
  assert.throws(() => api.validateOriginalItemIdentification(p, flags, false), /physical flags/)
  api.validateOriginalItemIdentification(p, flags, true)
  flags.add('NoDrop')
  assert.throws(() => api.validateOriginalItemIdentification(p, flags, true), /physical flags/)
  flags.remove('NoDrop')
  flags.remove('IsMagical')
  assert.throws(() => api.validateOriginalItemIdentification(p, flags, true), /physical flags/)
})
test('unknown, duplicate, omitted, reordered and nonstring actual flags reject without mutating the supplied data', () => {
  const p = api.captureOriginalItemIdentification(['NoDrop', 'IsMagical'])
  for (const input of [
    ['IsMagical', 'NoDrop'],
    ['NoDrop'],
    ['NoDrop', 'IsMagical', 'NoDrop'],
    ['NoDrop', 'IsMagical', 'UnknownBit23'],
    ['NoDrop', 4],
    ['NoDrop', 'IsMagical', 'Identified', 'Identified'],
  ]) {
    const before = [...input]
    assert.throws(() => api.validateOriginalItemIdentification(p, input, true), /physical flags/)
    assert.deepEqual(input, before)
  }
  for (const input of [null, undefined, {}, 1])
    assert.throws(() => api.validateOriginalItemIdentification(p, input, false), /iterable/)
})
test('capture rejects unknown and duplicate source flags and does not coerce malformed metadata', () => {
  for (const source of [
    null,
    undefined,
    {},
    'Identified',
    ['UnknownBit23'],
    ['identified'],
    ['Identified', 'Identified'],
    [1],
    Array(24).fill('Identified'),
  ])
    assert.throws(() => api.captureOriginalItemIdentification(source), /source flag/)
  const p = api.captureOriginalItemIdentification([])
  for (const value of [0, 1, null, undefined, 'true'])
    assert.throws(() => api.originalItemIdentificationFlags(p, value), /identified state/)
})
test('profiles cannot be forged by JSON copying or by mutating similarly shaped objects', () => {
  const p = api.captureOriginalItemIdentification(['NoDrop']),
    clone = structuredClone(p)
  for (const candidate of [clone, { ...p }, null, {}]) {
    assert.throws(() => api.originalItemIdentificationFlags(candidate, true), /uncaptured/)
    assert.throws(() => api.validateOriginalItemIdentification(candidate, ['NoDrop', 'Identified'], true), /uncaptured/)
  }
})
test('validation is bounded even for an iterator that keeps yielding approved-looking names', () => {
  const p = api.captureOriginalItemIdentification(['NoDrop'])
  let reads = 0,
    closed = false
  const endless = {
    *[Symbol.iterator]() {
      try {
        while (true) {
          reads++
          yield reads === 1 ? 'NoDrop' : 'Identified'
        }
      } finally {
        closed = true
      }
    },
  }
  assert.throws(() => api.validateOriginalItemIdentification(p, endless, true), /physical flags/)
  assert.equal(reads, 3)
  assert.equal(closed, true)
})
