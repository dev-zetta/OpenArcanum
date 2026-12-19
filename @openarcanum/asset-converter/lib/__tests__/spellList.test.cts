// SPDX-License-Identifier: GPL-3.0-or-later
// Owned MES only. This tests address indexing and legacy conversion, not spells.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs') as typeof import('node:fs')
const files = require('node:fs/promises') as typeof import('node:fs/promises')
const os = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
type Catalog = import('../../../original-formats/src/mes/OriginalSpellList.cjs').OriginalSpellList
interface LegacySpell {
  name: string
  cost: string | number
  missile?: boolean
  flags: { key: number; value: string }[]
  effects: { key: number; value: string }[]
  AI_Offensive?: string
}
type Colleges = Record<string, Record<string, LegacySpell>>
interface Api {
  parser: {
    parseCatalog(file: string, inputFolder: string): Catalog | null
    parseSpells(file: string, inputFolder: string): Colleges | null
    projectColleges(catalog: Catalog): Colleges
  }
  converter: { convertAllFiles(arcanumPath: string, patternsPath: string, outputPath: string): void }
  writer: { writes: { value: unknown; file: string }[] }
}
let api: Api
before(async () => {
  const root = path.resolve(__dirname, '../../../..'),
    source = path.join(root, '@openarcanum/asset-converter/lib/src')
  const stubs = new Map<string, string>(
    [
      [
        'converters/patternsCreators/GeneralDialoguesPatternCreator.cts',
        'module.exports={writeParserPatternForFiles(){}}',
      ],
      ['resources/FilesInformation.cts', 'module.exports={generalDialogInformation:[]}'],
      ['converters/parsers/GeneralDialogueParser.cts', 'module.exports={prepareJson(){return null}}'],
      ['converters/parsers/GameNewspaperParser.cts', 'module.exports={prepareGameNewspapers(){return null}}'],
      ['converters/parsers/AntiTeleportParser.cts', 'module.exports={prepareAntiTeleports(){return null}}'],
      ['converters/parsers/AIBehaviourParser.cts', 'module.exports={parseAI(){return null}}'],
      [
        'helpers/ReaderHelper.cts',
        'const writes=[];module.exports={writes,writeJsonObjectToFile(value,file){writes.push({value,file})}}',
      ],
    ].map(([file, contents]): [string, string] => [path.join(source, file), contents]),
  )
  const { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `import parser = require('./@openarcanum/asset-converter/lib/src/converters/parsers/SpellsListParser.cts');
    import converter = require('./@openarcanum/asset-converter/lib/src/converters/GlobalConverter.cts');
    import writer = require('./@openarcanum/asset-converter/lib/src/helpers/ReaderHelper.cts'); export {parser,converter,writer};`,
      resolveDir: root,
      sourcefile: 'owned-spell-converter-tests.ts',
      loader: 'ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    plugins: [
      {
        name: 'bounded-spell-converter-test',
        setup(build) {
          build.onResolve({ filter: /^@openarcanum\/original-formats\/mes\/OriginalSpellList$/ }, () => ({
            path: path.join(root, '@openarcanum/original-formats/src/mes/OriginalSpellList.cts'),
          }))
          // Keep the actual SpellList/Spell/Record path; isolate unrelated global
          // converters and capture only their output publication seam.
          build.onLoad({ filter: /\.cts$/ }, args => {
            const contents = stubs.get(args.path)
            return contents === undefined ? undefined : { contents, loader: 'js' }
          })
        },
      },
    ],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
const sourceHash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
async function fixture(t: import('node:test').TestContext, bytes: Uint8Array = Buffer.from('')) {
  const directory = await files.mkdtemp(path.join(os.tmpdir(), 'owned-spell-converter-'))
  t.after(() => files.rm(directory, { recursive: true, force: true }))
  const file = path.join(directory, 'SpellList.mes')
  await files.writeFile(file, bytes)
  return { directory, file, inputFolder: directory + path.sep }
}

test('converter catalog keeps all223 addresses and whole CP1252 bytes without interpreting spell effects', async t => {
  const bytes = Buffer.concat([
    Buffer.from('owned annotation\r\n{9000}{outside}{10500}{target}{10501}{info}{10505}{opaque '),
    Buffer.from([0x80]),
    Buffer.from('}{14100}{last target}{14101}{last info}'),
  ])
  const f = await fixture(t, bytes),
    catalog = api.parser.parseCatalog('SpellList', f.inputFolder)!
  assert.equal(catalog.definitions.length, 223)
  assert.equal(catalog.byteLength, bytes.length)
  assert.equal(catalog.sha256, sourceHash(bytes))
  assert.equal(catalog.definitions[150].baseRow, 10500)
  assert.equal(catalog.definitions[150].components[0]?.text, 'opaque €')
  assert.equal(catalog.definitions[222].header[0]?.text, 'last target')
  assert.equal(catalog.unaddressedRows[0]?.id, 9000)
  bytes.fill(0)
  assert.equal(catalog.definitions[150].components[0]?.text, 'opaque €')
  assert.equal(Object.isFrozen(catalog.definitions[150].components[0]), true)
})

test('legacy conversion remains exactly16 colleges and80 spells while the full technology index survives separately', async t => {
  const f = await fixture(
    t,
    Buffer.from(
      '{1000}{target}{1001}{Cost: 3, Info: Neutral}{1002}{missile}{1003}{flags}{1004}{AI_Offensive: Owned}{1005}{first effect}{5000}{extended}{10000}{technology}{10500}{salve slot}{10501}{info}{10505}{other effect}',
    ),
  )
  const catalog = api.parser.parseCatalog('SpellList', f.inputFolder)!,
    legacy = api.parser.projectColleges(catalog)
  assert.equal(Object.keys(legacy).length, 16)
  assert.equal(Object.values(legacy).flatMap(Object.values).length, 80)
  const spell = legacy.conveyance.disarm
  assert.equal(spell.cost, '3')
  assert.equal(spell.missile, true)
  assert.equal(spell.AI_Offensive, 'Owned')
  assert.deepEqual(
    spell.flags.map(row => row.key),
    [1003],
  )
  assert.deepEqual(
    spell.effects.map(row => row.key),
    [1005],
  )
  assert.equal(
    Object.values(legacy)
      .flatMap(Object.values)
      .some(row => row.effects.some(effect => effect.key === 10505)),
    false,
  )
  spell.effects[0].value = 'legacy editing'
  assert.equal(catalog.definitions[0].components[0]?.text, 'first effect')
  assert.equal(catalog.definitions[150].components[0]?.text, 'other effect')
})

test('legacy college effects stop at the first missing component and exclude reserved49 and the next spell header', async t => {
  const f = await fixture(
    t,
    Buffer.from(
      '{1000}{target}{1001}{Cost: 1}{1005}{first}{1007}{after gap}{1048}{late last}{1049}{reserved}{1050}{next target}{1051}{Cost: 2}{1055}{next effect}',
    ),
  )
  const catalog = api.parser.parseCatalog('SpellList', f.inputFolder)!,
    legacy = api.parser.parseSpells('SpellList', f.inputFolder)!
  assert.deepEqual(
    legacy.conveyance.disarm.effects.map(row => [row.key, row.value]),
    [[1005, 'first']],
  )
  assert.deepEqual(
    legacy.conveyance.unlockingCantrip.effects.map(row => row.key),
    [1055],
  )
  assert.deepEqual(
    catalog.definitions[0].ignoredAfterGap.map(row => row.id),
    [1007, 1048],
  )
  assert.equal(catalog.definitions[0].reservedRow?.id, 1049)
})

test('only missing files return null; empty files retain missing headers and malformed/nonregular suppliers reject', async t => {
  const f = await fixture(t)
  assert.equal(api.parser.parseCatalog('Absent', f.inputFolder), null)
  assert.equal(api.parser.parseSpells('Absent', f.inputFolder), null)
  const catalog = api.parser.parseCatalog('SpellList', f.inputFolder)!
  assert.deepEqual(catalog.definitions[0].missingRequiredRows, [1000, 1001])
  assert.equal(catalog.sha256, sourceHash(Buffer.alloc(0)))
  await files.mkdir(path.join(f.directory, 'Directory.mes'))
  assert.throws(() => api.parser.parseCatalog('Directory', f.inputFolder))
  await files.writeFile(f.file, '{1000}{truncated')
  assert.throws(() => api.parser.parseCatalog('SpellList', f.inputFolder), { code: 'UNSUPPORTED_ORIGINAL_MES' })
})

test('the converter admits an exact4MiB whole source and hashes bytes outside addressed fields', async t => {
  const prefix = Buffer.from('{1000}{owned target}\n'),
    bytes = Buffer.alloc(4 * 1024 * 1024, 0x20)
  prefix.copy(bytes)
  const f = await fixture(t, bytes),
    catalog = api.parser.parseCatalog('SpellList', f.inputFolder)!
  assert.equal(catalog.byteLength, bytes.length)
  assert.equal(catalog.sha256, sourceHash(bytes))
  assert.equal(catalog.definitions[0].header[0]?.text, 'owned target')
})

test('an oversized file is rejected before any source read and its opened descriptor is closed', async t => {
  const f = await fixture(t),
    handle = await files.open(f.file, 'w')
  try {
    await handle.truncate(4 * 1024 * 1024 + 1)
  } finally {
    await handle.close()
  }
  const read = fs.readSync,
    close = fs.closeSync
  let reads = 0,
    closes = 0
  fs.readSync = ((...args: unknown[]) => {
    reads++
    return Reflect.apply(read, fs, args)
  }) as typeof fs.readSync
  fs.closeSync = descriptor => {
    closes++
    return close(descriptor)
  }
  try {
    assert.throws(() => api.parser.parseCatalog('SpellList', f.inputFolder), {
      code: 'UNSUPPORTED_ORIGINAL_SPELL_LIST',
    })
  } finally {
    fs.readSync = read
    fs.closeSync = close
  }
  assert.equal(reads, 0)
  assert.equal(closes, 1)
})

test('a supplier changed during a bounded read is rejected and descriptor cleanup still completes', async t => {
  const f = await fixture(t, Buffer.from('{1000}{owned target}')),
    read = fs.readSync,
    close = fs.closeSync
  let changed = false,
    closes = 0
  fs.readSync = ((...args: unknown[]) => {
    const count = Reflect.apply(read, fs, args)
    if (!changed) {
      changed = true
      fs.utimesSync(f.file, new Date(0), new Date(0))
    }
    return count
  }) as typeof fs.readSync
  fs.closeSync = descriptor => {
    closes++
    return close(descriptor)
  }
  try {
    assert.throws(() => api.parser.parseCatalog('SpellList', f.inputFolder), {
      code: 'UNSUPPORTED_ORIGINAL_SPELL_LIST',
    })
  } finally {
    fs.readSync = read
    fs.closeSync = close
  }
  assert.equal(changed, true)
  assert.equal(closes, 1)
})

test('GlobalConverter publishes the legacy and full catalogs from the same whole supplier and preserves absent nulls', async t => {
  const f = await fixture(
    t,
    Buffer.from(
      'owned annotation\n{1000}{target}{1001}{Cost: 3}{1005}{effect}{1007}{inactive}{1049}{reserved}{10500}{technology}{10501}{info}{10505}{native-address-only}',
    ),
  )
  const rules = path.join(f.directory, 'Arcanum4/Rules')
  await files.mkdir(rules, { recursive: true })
  await files.copyFile(f.file, path.join(rules, 'SpellList.mes'))
  for (const absent of [false, true]) {
    if (absent) await files.unlink(path.join(rules, 'SpellList.mes'))
    api.writer.writes.length = 0
    api.converter.convertAllFiles(f.inputFolder, 'unused-patterns/', 'owned-output/')
    const spellWrites = api.writer.writes.filter(
      row => row.file === 'owned-output/SpellList.json' || row.file === 'owned-output/OriginalSpellList.json',
    )
    assert.deepEqual(
      spellWrites.map(row => row.file),
      ['owned-output/SpellList.json', 'owned-output/OriginalSpellList.json'],
    )
    if (absent) {
      assert.deepEqual(
        spellWrites.map(row => row.value),
        [null, null],
      )
      continue
    }
    const legacy = spellWrites[0].value as Colleges,
      catalog = spellWrites[1].value as Catalog
    assert.deepEqual(
      legacy.conveyance.disarm.effects.map(row => row.key),
      [1005],
    )
    assert.equal(catalog.definitions[150].components[0]?.id, 10505)
    assert.equal(catalog.sha256, sourceHash(await files.readFile(f.file)))
    assert.equal(catalog.definitions.length, 223)
  }
})

module.exports = {}
