const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const syncFs = require('node:fs') as typeof import('node:fs')
const path = require('node:path') as typeof import('node:path')
const { pathToFileURL } = require('node:url') as typeof import('node:url')
let audit: typeof import('../../scripts/verify/audit-original-headers.mts')
before(async () => {
  audit = await import(pathToFileURL(path.resolve(__dirname, '../../scripts/verify/audit-original-headers.mts')).href)
})

test('header integer reader preserves C precedence, unsigned literals, octal, aliases and signed arithmetic', () => {
  const symbols = new Map([['base', 1000n]])
  for (const [expression, expected] of [
    ['base + 2 * 3', 1006n],
    ['(base + 2) * 3', 3006n],
    ['1 << 4 | 3', 19n],
    ['0xFFFFFFFFUL', 4294967295n],
    ['010 + 1', 9n],
    ['-7 / 2', -3n],
    ['~0 & 0xff', 255n],
    ['8 >> 1 + 1', 2n],
  ] as const)
    assert.equal(audit.integerExpression(expression, symbols), expected)
  assert.throws(() => audit.integerExpression('09', symbols), /octal/)
})
test('header reader never evaluates calls, executable text, external definitions or unsafe shifts', () => {
  for (const expression of [
    'process.exit()',
    'unknown + 1',
    '1; throw 0',
    '2 ** 3',
    '1 << 128',
    '1 << -1',
    '1 / 0',
    '(1 + 2',
  ]) {
    assert.throws(() => audit.integerExpression(expression, new Map()))
  }
})
test('comments cannot alter implicit enum numbers; aliases and holes survive and source lines remain exact', () => {
  const source = `// old comments are not ordinals\ntypedef enum {\n first, // 40\n alias = first,\n next, /* 90 */\n gap = 20,\n last\n} Sample;\n#define MASK (1 | \\\n 4)\n#define FUNCTION(x) (x)\n#define NAME "http://example/*literal*/"\n`
  const header = audit.parseHeader('owned.h', Buffer.from(source)),
    catalog = audit.resolveCatalog([header])
  assert.deepEqual(
    catalog.headers[0].enums[0].entries.map(entry => [entry.name, entry.value, entry.line]),
    [
      ['first', 0, 3],
      ['alias', 0, 4],
      ['next', 1, 5],
      ['gap', 20, 6],
      ['last', 21, 7],
    ],
  )
  assert.equal(header.constants.find(entry => entry.name === 'MASK').value, 5)
  assert.equal(header.constants.find(entry => entry.name === 'NAME').expression, '"http://example/*literal*/"')
  assert.deepEqual(header.functionMacros, [{ name: 'FUNCTION', line: 11 }])
  assert.equal(audit.stripComments(source).length, source.length)
})
test('unresolved external aliases propagate instead of silently renumbering later members', () => {
  const header = audit.parseHeader(
    'owned.h',
    Buffer.from('typedef enum { start=external, next, reset=10, final } Sample;'),
  )
  audit.resolveCatalog([header])
  assert.deepEqual(
    header.enums[0].entries.map(entry => entry.value),
    [null, null, 10, 11],
  )
  assert.match(header.enums[0].entries[1].unresolved, /Unresolved symbol start/)
})
test('forward constants resolve across headers and duplicate identities reject', () => {
  const first = audit.parseHeader('a.h', Buffer.from('#define A (B + 3)\n'))
  const second = audit.parseHeader('b.h', Buffer.from('typedef enum { B=7 } Sample;'))
  audit.resolveCatalog([first, second])
  assert.equal(first.constants[0].value, 10)
  assert.throws(() => audit.resolveCatalog([second, structuredClone(second)]), /Duplicate constant B/)
})
const directory = path.resolve(__dirname, '../../original_source')
test('local supplied header catalog covers all enums and reproduces the committed numeric reference', {
  skip: !syncFs.existsSync(directory),
}, async () => {
  const catalog = await audit.readCatalog(directory)
  const enums = catalog.headers.flatMap(header => header.enums),
    values = enums.flatMap(value => value.entries)
  assert.equal(catalog.headers.length, 5)
  assert.equal(enums.length, 40)
  assert.equal(values.length, 1958)
  assert.ok(values.every(value => value.value !== null))
  assert.equal(
    enums.find(value => value.name === 'Obj_Type').entries.find(value => value.name === 'obj_t_npc').value,
    16,
  )
  assert.equal(
    enums.find(value => value.name === 'Basic_Prototype').entries.find(value => value.name === 'bp_ammo_arrow').value,
    7038,
  )
  assert.equal(
    enums.find(value => value.name === 'TIG_Art_Anim').entries.find(value => value.name === 'tig_attack').value,
    20,
  )
  assert.equal(
    await fs.readFile(path.resolve(__dirname, '../docs/formats/ENUMERATIONS.md'), 'utf8'),
    audit.catalogMarkdown(catalog),
  )
})
