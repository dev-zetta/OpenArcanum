// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const os = require('node:os') as typeof import('node:os')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let AssetLoader: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: "export {default} from './shared/assets/AssetLoader';",
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-asset-loader-overlays.ts',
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
  AssetLoader = compiled.exports.default
})
// Small independent stored ZIP fixtures exercise the real archive reader.
function storedZip(entries: readonly (readonly [string, unknown])[]): Buffer {
  const local: Buffer[] = [],
    central: Buffer[] = []
  let offset = 0
  for (const [filename, value] of entries) {
    const name = Buffer.from(filename),
      bytes = Buffer.from(JSON.stringify(value))
    let crc = 0xffffffff
    for (const byte of bytes) {
      crc ^= byte
      for (let bit = 0; bit < 8; bit++) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1
    }
    crc = (crc ^ 0xffffffff) >>> 0
    const head = Buffer.alloc(30)
    head.writeUInt32LE(0x04034b50)
    head.writeUInt16LE(20, 4)
    head.writeUInt16LE(0x800, 6)
    head.writeUInt16LE(0x21, 12)
    head.writeUInt32LE(crc, 14)
    head.writeUInt32LE(bytes.length, 18)
    head.writeUInt32LE(bytes.length, 22)
    head.writeUInt16LE(name.length, 26)
    local.push(head, name, bytes)
    const row = Buffer.alloc(46)
    row.writeUInt32LE(0x02014b50)
    row.writeUInt16LE(20, 4)
    row.writeUInt16LE(20, 6)
    row.writeUInt16LE(0x800, 8)
    row.writeUInt16LE(0x21, 14)
    row.writeUInt32LE(crc, 16)
    row.writeUInt32LE(bytes.length, 20)
    row.writeUInt32LE(bytes.length, 24)
    row.writeUInt16LE(name.length, 28)
    row.writeUInt32LE(offset, 42)
    central.push(row, name)
    offset += head.length + name.length + bytes.length
  }
  const directory = Buffer.concat(central),
    end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50)
  end.writeUInt16LE(entries.length, 8)
  end.writeUInt16LE(entries.length, 10)
  end.writeUInt32LE(directory.length, 12)
  end.writeUInt32LE(offset, 16)
  return Buffer.concat([...local, directory, end])
}
async function fixture(
  t: import('node:test').TestContext,
  archives: readonly (readonly [string, unknown])[] = [],
  loose: readonly (readonly [string, unknown])[] = [],
) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'openarcanum-asset-overlay-')),
    globals = globalThis as any
  const previous = { AGate: globals.AGate, lll: globals.lll, lle: globals.lle },
    loader = new AssetLoader()
  globals.AGate = { getAppPath: (file = '') => path.resolve(directory, file) }
  globals.lll = globals.lle = () => {}
  t.after(async () => {
    try {
      await Promise.all(
        loader.archives.map(
          (archive: any) =>
            new Promise<void>((resolve, reject) =>
              archive.close((error: unknown) => (error ? reject(error) : resolve())),
            ),
        ),
      )
    } finally {
      for (const [key, value] of Object.entries(previous)) {
        if (value === undefined) delete globals[key]
        else globals[key] = value
      }
      await fs.rm(directory, { recursive: true, force: true })
    }
  })
  await fs.mkdir(path.join(directory, 'archives'))
  if (archives.length) await fs.writeFile(path.join(directory, 'archives/Owned.zip'), storedZip(archives))
  const put = async (file: string, value: unknown) => {
    const filename = path.join(directory, file)
    await fs.mkdir(path.dirname(filename), { recursive: true })
    await fs.writeFile(filename, JSON.stringify(value))
    return filename
  }
  for (const [file, value] of loose) await put(file, value)
  await loader.initialize()
  return { directory, loader, put }
}
const names = (files: string[]) => files.map(file => path.basename(file))

test('archive-only discovery returns real loadable file paths without requiring loose directories', async t => {
  const f = await fixture(t, [
    ['Prototypes/Npc/17139.json', { source: 'archive' }],
    ['Prototypes/Npc/Nested/999.json', { source: 'nested' }],
    ['Prototypes/Npc/skip.txt', 'skip'],
  ])
  const files = await f.loader.findFiles('Prototypes/Npc', '.json')
  assert.equal(Array.isArray(files), true)
  assert.deepEqual(files, ['Prototypes/Npc/17139.json'])
  assert.deepEqual(await f.loader.loadJsonFile(files[0]), { source: 'archive' })
  assert.equal(f.loader.archives.length, 1)
  await f.loader.initialize()
  assert.equal(f.loader.archives.length, 1)
})
test('loose-only discovery returns absolute loadable paths and filters immediate files by extension', async t => {
  const f = await fixture(
    t,
    [],
    [
      ['Prototypes/Npc/28339.json', { source: 'loose' }],
      ['Prototypes/Npc/Nested/999.json', {}],
      ['Prototypes/Npc/ignore.txt', {}],
    ],
  )
  const files = await f.loader.findFiles('Prototypes/Npc', 'json')
  assert.deepEqual(files, [path.join(f.directory, 'Prototypes/Npc/28339.json')])
  assert.deepEqual(await f.loader.loadJsonFile(files[0]), { source: 'loose' })
  assert.deepEqual(await f.loader.findFiles(path.join(f.directory, 'Prototypes/Npc'), '.json'), files)
})
test('new loose prototype remains discoverable beside older archive prototypes and exact-path overrides use loose bytes', async t => {
  const f = await fixture(
    t,
    [
      ['Prototypes/Npc/17139.json', { source: 'archive-old' }],
      ['Prototypes/Npc/28338.json', { source: 'archive-original' }],
    ],
    [
      ['Prototypes/Npc/28339.json', { source: 'loose-new' }],
      ['Prototypes/Npc/28338.json', { source: 'loose-override' }],
    ],
  )
  const files = await f.loader.findFiles('Prototypes/Npc', '.json')
  assert.deepEqual(names(files), ['17139.json', '28338.json', '28339.json'])
  assert.equal(new Set(files).size, 3)
  assert.deepEqual(await Promise.all(files.map((file: string) => f.loader.loadJsonFile(file))), [
    { source: 'archive-old' },
    { source: 'loose-override' },
    { source: 'loose-new' },
  ])
  assert.equal(files[1], path.join(f.directory, 'Prototypes/Npc/28338.json'))
  assert.deepEqual(await f.loader.loadJsonFile('Prototypes/Npc/28338.json'), { source: 'loose-override' })
})
test('new loose sector directories merge with archive sectors and each merged directory retains archive-only members', async t => {
  const f = await fixture(
    t,
    [
      ['Owned/Sector/1/1/Sector.json', { sector: 'archive' }],
      ['Owned/Sector/1/1/Npc/old.json', { npc: 'archive' }],
    ],
    [
      ['Owned/Sector/1/2/Sector.json', { sector: 'loose-new' }],
      ['Owned/Sector/1/1/Npc/new.json', { npc: 'loose-new' }],
    ],
  )
  const sectors = await f.loader.findDirs('Owned/Sector/1')
  assert.deepEqual(names(sectors), ['1', '2'])
  assert.deepEqual(await f.loader.loadJsonFile(`${sectors[0]}/Sector.json`), { sector: 'archive' })
  assert.deepEqual(await f.loader.loadJsonFile(`${sectors[1]}/Sector.json`), { sector: 'loose-new' })
  const npcs = await f.loader.findFiles(path.join(sectors[0], 'Npc'), '.json')
  assert.deepEqual(names(npcs), ['new.json', 'old.json'])
  assert.deepEqual(await Promise.all(npcs.map((file: string) => f.loader.loadJsonFile(file))), [
    { npc: 'loose-new' },
    { npc: 'archive' },
  ])
})
test('deduplicated deterministic ordering is independent of ZIP insertion and loose creation order', async t => {
  const f = await fixture(
    t,
    [
      ['Data/Z.json', { id: 'Z' }],
      ['Data/A.json', { id: 'A' }],
      ['Data/B.json', { id: 'old-B' }],
    ],
    [
      ['Data/C.json', { id: 'C' }],
      ['Data/B.json', { id: 'new-B' }],
    ],
  )
  const files = await f.loader.findFiles('Data', '.json')
  for (let i = 0; i < 4; i++) assert.deepEqual(await f.loader.findFiles('Data/', '.json'), files)
  assert.deepEqual(names(files), ['A.json', 'B.json', 'C.json', 'Z.json'])
  assert.deepEqual(await f.loader.loadJsonFile(files[1]), { id: 'new-B' })
})
test('extension matching is case insensitive while preserving exact loadable filenames and distinct case identities', async t => {
  const f = await fixture(
    t,
    [
      ['Data/A.JSON', { id: 'archive' }],
      ['Data/same.json', { id: 'lower' }],
    ],
    [
      ['Data/b.JsOn', { id: 'loose' }],
      ['Data/Same.json', { id: 'upper' }],
      ['Data/c.json.backup', {}],
    ],
  )
  const files = await f.loader.findFiles('Data', '.JsOn')
  assert.deepEqual(names(files), ['A.JSON', 'Same.json', 'b.JsOn', 'same.json'])
  assert.deepEqual(await Promise.all(files.map((file: string) => f.loader.loadJsonFile(file))), [
    { id: 'archive' },
    { id: 'upper' },
    { id: 'loose' },
    { id: 'lower' },
  ])
})
test('directory filters reset a reused global RegExp for every archive and loose candidate', async t => {
  const f = await fixture(
    t,
    [
      ['Gfx/Walk/North/0.json', {}],
      ['Gfx/Walk/South/0.json', {}],
      ['Gfx/Walk/.hidden/0.json', {}],
    ],
    [
      ['Gfx/Walk/North/1.json', {}],
      ['Gfx/Walk/East/0.json', {}],
      ['Gfx/Walk/.private/0.json', {}],
      ['Gfx/Walk/file.json', {}],
    ],
  )
  assert.deepEqual(names(await f.loader.findDirs('Gfx/Walk')), ['East', 'North', 'South'])
  const filter = /^(north|east)$/gi
  filter.lastIndex = 3
  const first = await f.loader.findDirs('Gfx/Walk', filter)
  assert.deepEqual(names(first), ['East', 'North'])
  assert.deepEqual(await f.loader.findDirs('Gfx/Walk', filter), first)
  assert.deepEqual(await f.loader.findDirs(path.join(f.directory, 'Gfx/Walk'), /^(east|north)$/i), first)
})
test('missing directories and ordinary files used as directories produce an empty discovery result', async t => {
  const f = await fixture(t, [], [['plain-file', {}]])
  for (const dir of ['absent', 'plain-file', path.join(f.directory, 'missing/child')]) {
    assert.deepEqual(await f.loader.findFiles(dir, '.json'), [])
    assert.deepEqual(await f.loader.findDirs(dir), [])
  }
})
test('real filesystem errors other than missing directories reject instead of silently hiding archive entries', async t => {
  const f = await fixture(t, [['Loop/Archive.json', {}]])
  await fs.symlink('Loop', path.join(f.directory, 'Loop'))
  for (const read of [() => f.loader.findFiles('Loop', '.json'), () => f.loader.findDirs('Loop')])
    await assert.rejects(read(), (error: any) => error.code === 'ELOOP')
})
