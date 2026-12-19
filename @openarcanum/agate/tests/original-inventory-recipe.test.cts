// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored ASCII rows; no retail MES content or recipe fixture.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
type RecipeApi = typeof import('../../original-formats/src/rules/OriginalInventorySource.cjs')
type Options =
  import('../../original-formats/src/rules/OriginalInventorySource.cjs').OriginalInventorySourceParseOptions
let api: RecipeApi
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    entryPoints: [path.join(root, '@openarcanum/original-formats/src/rules/OriginalInventorySource.cts')],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
function options(calls: string[] = []): Options {
  return {
    sourceEntry: 'owned/source.mes',
    validateBasicPrototype(prototype) {
      calls.push(`range:${prototype}`)
      return true
    },
    validateResolvedPrototype(prototype) {
      calls.push(`handle:${prototype}`)
      return true
    },
  }
}
function recipe(text: string, opts = options()) {
  return api.parseOriginalInventorySourceRow({ id: 1, text }, opts)
}

test('Gold is the first pair and all46 ordered entries survive, including repeated prototypes and100-percent entries', () => {
  const authored = Array.from({ length: 46 }, (_, index) => ({
    chance: [100, 66, 0, -9, 127][index % 5],
    prototype: 6001 + (index % 7),
  }))
  const calls: string[] = [],
    parsed = recipe(
      `  Owned keeper  : 700,300 ${authored.map(row => `${row.chance},${row.prototype}`).join(' ')}`,
      options(calls),
    )
  assert.equal(parsed.name, '  Owned keeper  ')
  assert.deepEqual(parsed.gold, { minimum: 700, maximum: 300 })
  assert.deepEqual(
    parsed.entries,
    authored.map((row, index) => ({ index, ...row })),
  )
  assert.deepEqual(
    calls,
    authored.flatMap(row => [`range:${row.prototype}`, `handle:${row.prototype}`]),
  )
  assert.equal(parsed.entries.length, 46)
  assert.equal(parsed.entries[0].prototype, parsed.entries[7].prototype)
  assert.equal(parsed.entries[0].chance, 100)
  assert.equal(parsed.entries[2].chance, 0)
  for (const value of [parsed, parsed.gold, parsed.entries, ...parsed.entries]) assert.ok(Object.isFrozen(value))
})
test('alternating native strtok delimiters preserve spaces, missing Gold and tab-sensitive pair boundaries', () => {
  assert.deepEqual(recipe('Owned').gold, { minimum: 0, maximum: 0 })
  assert.deepEqual(recipe('Owned:').entries, [])
  assert.equal(recipe('  ').name, '  ')
  assert.deepEqual(
    recipe('::Owned:: 5,9 100,6001').gold,
    { minimum: 0, maximum: 9 },
    'only the first colon ends the name token',
  )
  const tabs = recipe('Owned: 1,2\t100,6001')
  assert.deepEqual(tabs.gold, { minimum: 1, maximum: 2 })
  assert.deepEqual(tabs.entries, [], 'ASCII space, not generic whitespace, ends the second token')
  assert.deepEqual(
    recipe('Owned: 1,,2').gold,
    { minimum: 1, maximum: 0 },
    'the second token uses space and retains its leading comma',
  )
  for (const text of ['', ':::', 'Owned: ', 'Owned: 1', 'Owned: 1,2 10,6001 20', 'Owned: 1,2  '])
    assert.throws(() => recipe(text), /name token|Incomplete numeric pair/, text)
  assert.deepEqual(recipe('Owned: 1,2 ').gold, { minimum: 1, maximum: 2 })
})
test('decimal-prefix conversion retains signed32 wrapping and does not clamp Gold or chance values', () => {
  const parsed = recipe('Owned:\t+4294967295suffix,-2147483649tail 4294967296junk,+6001tail -2147483648,6002')
  assert.deepEqual(parsed.gold, { minimum: -1, maximum: 2147483647 })
  assert.deepEqual(parsed.entries, [
    { index: 0, chance: 0, prototype: 6001 },
    { index: 1, chance: -2147483648, prototype: 6002 },
  ])
  assert.deepEqual(recipe('Owned: nonsense,+').gold, { minimum: 0, maximum: 0 })
  assert.deepEqual(recipe('Owned: \v\f\r\n-12x,34tail').gold, { minimum: -12, maximum: 34 })
})
test('native name, payload and300-entry boundaries are enforced without changing accepted row bytes', () => {
  assert.equal(recipe(`${'N'.repeat(69)}:0,0`).name.length, 69)
  assert.throws(() => recipe(`${'N'.repeat(70)}:0,0`), /Name exceeds69/)
  const exact = `N:1,2${'x'.repeat(1994)}`
  assert.equal(exact.length, 1999)
  assert.deepEqual(recipe(exact).gold, { minimum: 1, maximum: 2 })
  assert.throws(() => recipe(exact + 'x'), /Row exceeds1999/)
  const make = (count: number) => `N:0,0 ${Array(count).fill('1,1').join(' ')}`
  assert.equal(recipe(make(300)).entries.length, 300)
  assert.throws(() => recipe(make(301)), /exceeds300/)
  for (const text of ['Owned\0:0,0', 'Ownéd:0,0', 'Owned:0,0 1,６００１'])
    assert.throws(() => recipe(text), /bounded NUL-free ASCII/)
})
test('range validation precedes resolved-handle validation for every occurrence and neither can be omitted or asynchronous', () => {
  const calls: string[] = [],
    opts: Options = {
      ...options(calls),
      validateBasicPrototype(prototype) {
        calls.push(`reject:${prototype}`)
        return false
      },
    }
  assert.throws(() => recipe('Owned:0,0 100,6001', opts), /Invalid basic prototype6001/)
  assert.deepEqual(calls, ['reject:6001'])
  const handleCalls: string[] = [],
    handles: Options = {
      ...options(handleCalls),
      validateResolvedPrototype(prototype) {
        handleCalls.push(`reject-handle:${prototype}`)
        return false
      },
    }
  assert.throws(() => recipe('Owned:0,0 100,6001', handles), /valid prototype handle/)
  assert.deepEqual(handleCalls, ['range:6001', 'reject-handle:6001'])
  for (const invalid of [
    { sourceEntry: 'owned/source.mes' },
    { ...options(), validateBasicPrototype: undefined },
    { ...options(), validateResolvedPrototype: undefined },
  ])
    assert.throws(() => recipe('Owned:', invalid as Options), /both synchronous prototype validators/)
  assert.throws(
    () =>
      recipe('Owned:0,0 100,6001', {
        ...options(),
        validateBasicPrototype: (() => Promise.resolve(true)) as unknown as Options['validateBasicPrototype'],
      }),
    /Invalid basic prototype/,
  )
  assert.throws(
    () =>
      recipe('Owned:0,0 100,6001', {
        ...options(),
        validateResolvedPrototype: (() => Promise.resolve(true)) as unknown as Options['validateResolvedPrototype'],
      }),
    /valid prototype handle/,
  )
  const failure = (() => {
    try {
      recipe('Owned:0,0 100,6001', handles)
    } catch (error) {
      return error as InstanceType<RecipeApi['OriginalInventorySourceError']>
    }
    throw new Error('Expected rejection')
  })()
  assert.equal(failure.code, 'ORIGINAL_INVENTORY_SOURCE_INVALID')
  assert.deepEqual(failure.context, { sourceEntry: 'owned/source.mes', rowId: 1, entryIndex: 0 })
})
test('rejected asynchronous validators fail synchronously and their later rejection is consumed at either stage', async () => {
  for (const stage of ['validateBasicPrototype', 'validateResolvedPrototype'] as const) {
    const opts: Options = {
      ...options(),
      [stage]: (() => Promise.reject(new Error(`Owned ${stage} rejection`))) as unknown as Options[typeof stage],
    }
    assert.throws(
      () => recipe('Owned:0,0 100,6001', opts),
      stage === 'validateBasicPrototype' ? /Invalid basic prototype/ : /valid prototype handle/,
    )
    // Cross the next event-loop boundary so node:test observes any unhandled
    // rejection instead of silently ending the test while microtasks remain.
    await new Promise<void>(resolve => setImmediate(resolve))
  }
})
test('source rows require contiguous identities from1 in supplied MES order and are captured before validator callbacks', () => {
  const source = [
    { id: 1, text: 'First:0,0 100,6001' },
    { id: 2, text: 'Second:1,2 50,6002' },
  ]
  const opts: Options = {
    ...options(),
    validateBasicPrototype() {
      source[1].text = 'Changed:9,9'
      return true
    },
  }
  const parsed = api.parseOriginalInventorySourceRows(source, opts)
  assert.deepEqual(
    parsed.map(row => row.name),
    ['First', 'Second'],
  )
  assert.equal(parsed[1].entries[0].prototype, 6002)
  assert.ok(Object.isFrozen(parsed))
  for (const ids of [[], [2], [1, 1], [1, 3], [2, 1]])
    assert.throws(
      () =>
        api.parseOriginalInventorySourceRows(
          ids.map(id => ({ id, text: 'Owned:' })),
          options(),
        ),
      /at least one|continuous/,
    )
  for (const id of [0, -1, 1.5, 2147483648, NaN])
    assert.throws(() => api.parseOriginalInventorySourceRow({ id, text: 'Owned:' }, options()), /positive INT32/)
})
test('buy eligibility has independent space tokenization, first-token ALL and ordered repeated prototype validation', () => {
  const buy = (text: string, opts = options()) => api.parseOriginalInventorySourceBuyRow({ id: 4, text }, opts)
  assert.deepEqual(buy(''), { id: 4, sourceEntry: 'owned/source.mes', all: false, prototypes: [] })
  const calls: string[] = []
  assert.deepEqual(buy('  aLl ignored later tokens', options(calls)).prototypes, [])
  assert.deepEqual(calls, [])
  assert.equal(buy('  aLl ignored later tokens').all, true)
  assert.deepEqual(buy('6001 6001 +6002tail', options(calls)).prototypes, [6001, 6001, 6002])
  assert.deepEqual(calls, ['range:6001', 'handle:6001', 'range:6001', 'handle:6001', 'range:6002', 'handle:6002'])
  assert.deepEqual(buy('6001\t6002').prototypes, [6001])
  assert.deepEqual(buy('6001,6002').prototypes, [6001])
  assert.deepEqual(buy('ALL\t6001').prototypes, [0], 'the first token must equal ALL, not merely begin with it')
  assert.equal(buy(Array(300).fill('1').join(' ')).prototypes.length, 300)
  assert.throws(() => buy(Array(301).fill('1').join(' ')), /exceeds300/)
  const parsed = buy('6001')
  assert.ok(Object.isFrozen(parsed))
  assert.ok(Object.isFrozen(parsed.prototypes))
})
