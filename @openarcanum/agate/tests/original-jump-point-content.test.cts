// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored MapList/JMP bytes; no retail assets or native execution.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
type ContentAPI = typeof import('../dist-types/server/authority/OriginalJumpPointContent')
type MapAPI = typeof import('@openarcanum/original-formats/maps/OriginalMap')
type JumpPointDocument = import('../dist-types/server/authority/OriginalJumpPointContent').OriginalJumpPointDocument
let api: ContentAPI & MapAPI
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export * from './server/authority/OriginalJumpPointContent'; export * from '@openarcanum/original-formats/maps/OriginalMap';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-jump-points.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
const hash = (raw: Uint8Array): string => createHash('sha256').update(raw).digest('hex')
const copy = <T,>(value: T): T => JSON.parse(JSON.stringify(value))
const unsupported = (error: unknown): boolean =>
  !!error && typeof error === 'object' && Reflect.get(error, 'code') === 'UNSUPPORTED_ORIGINAL_JUMP_POINT_CONTENT'
interface OwnedRow {
  x: number
  y: number
  dx: number
  dy: number
  destination: number
  flags?: number
  padding4?: number
  padding20?: number
}
function jumps(rows: readonly OwnedRow[]): Buffer {
  const raw = Buffer.alloc(4 + rows.length * 32)
  raw.writeInt32LE(rows.length)
  rows.forEach((row, index) => {
    const offset = 4 + index * 32
    raw.writeUInt32LE(row.flags ?? 0, offset)
    raw.writeUInt32LE(row.padding4 ?? 0, offset + 4)
    raw.writeUInt32LE(row.x, offset + 8)
    raw.writeUInt32LE(row.y, offset + 12)
    raw.writeInt32LE(row.destination, offset + 16)
    raw.writeUInt32LE(row.padding20 ?? 0, offset + 20)
    raw.writeUInt32LE(row.dx, offset + 24)
    raw.writeUInt32LE(row.dy, offset + 28)
  })
  return raw
}
function fixture() {
  const files = new Map<string, Buffer>()
  const put = (name: string, sourceEntry: string, raw: Buffer) => {
    files.set(name, raw)
    return { path: name, sourceEntry, sha256: hash(raw) }
  }
  const mapList = put(
    'source/jumps/MapList.mes',
    'Arcanum/Rules/MapList.mes',
    Buffer.from(
      '// Registry order is independently sorted by native key.\n{12}{ignored}\n' +
        '{5001}{Upper Hall,99,91,Area:21}\n{5000}{Lower Hall,104,92,Type:START_MAP,WorldMap:0}\n' +
        '{5002}{Outside Room,17,19}\n',
      'latin1',
    ),
  )
  const first = put(
    'source/jumps/1/map.jmp',
    'Arcanum/maps/Lower Hall/map.jmp',
    jumps([
      { x: 101, y: 92, dx: 99, dy: 91, destination: -1, padding4: 0xdeadbeef, padding20: 0x12345678 },
      { x: 101, y: 92, dx: 200, dy: 300, destination: 2, flags: 0xffffffff, padding4: 7, padding20: 9 },
      { x: 42, y: 37, dx: 17, dy: 19, destination: 3, flags: 0x80000001 },
      { x: 0xffffffff, y: 0, dx: 0xffffffff, dy: 0x80000000, destination: -7, flags: 2 },
    ]),
  )
  const second = put('source/jumps/2/map.jmp', 'MAPS/UPPER HALL/MAP.JMP', jumps([]))
  const document: JumpPointDocument = {
    format: 'openarcanum-original-jump-points',
    version: 1,
    profile: 'native-map-jmp-v1',
    mapList,
    maps: [
      { mapId: 'Workshop lower', mapListKey: 5000, jumps: first },
      { mapId: 'Workshop upper', mapListKey: 5001, jumps: second },
    ],
  }
  return {
    files,
    document,
    mapList,
    first,
    second,
    reader: {
      async readBytes(name: string) {
        return files.get(name)
      },
    },
  }
}

test('shared map parser retains independent native words, signed IDs, spans and byte-exact encoding', () => {
  const f = fixture(),
    raw = f.files.get(f.first.path)!,
    parsed = api.parseOriginalJumpPoints(raw, f.first.sourceEntry)
  assert.equal(parsed.sha256, hash(raw))
  assert.equal(parsed.sourceEntry, f.first.sourceEntry)
  assert.deepEqual(
    parsed.points.map(row => [row.index, row.sourceOffset, row.destinationRuntimeMapId]),
    [
      [0, 4, -1],
      [1, 36, 2],
      [2, 68, 3],
      [3, 100, -7],
    ],
  )
  assert.deepEqual(
    [parsed.points[0]!.flags, parsed.points[0]!.opaquePadding4, parsed.points[0]!.opaquePadding20],
    [0, 0xdeadbeef, 0x12345678],
  )
  assert.deepEqual(parsed.points[0]!.originalSource, [101, 92])
  assert.deepEqual(parsed.points[0]!.location, [92, 101])
  assert.deepEqual(parsed.points[3]!.destinationLocation, [0x80000000, 0xffffffff])
  assert.deepEqual(api.encodeOriginalJumpPoints(parsed.points), raw)
  const registry = api.parseOriginalMapList(f.files.get(f.mapList.path)!, f.mapList.sourceEntry)
  assert.deepEqual(
    registry.maps.map(row => [row.registryKey, row.runtimeMapId, row.name]),
    [
      [5000, 1, 'Lower Hall'],
      [5001, 2, 'Upper Hall'],
      [5002, 3, 'Outside Room'],
    ],
  )
  assert.deepEqual(
    [registry.maps[0]!.originalStart, registry.maps[0]!.location, registry.maps[0]!.type, registry.maps[0]!.worldMap],
    [[104, 92], [92, 104], 'START_MAP', 0],
  )
  assert.equal(registry.maps[1]!.area, 21)
})

test('source catalog uses the first LOCATION match regardless of flags and converts axes once', async () => {
  const f = fixture(),
    content = (await api.loadOriginalJumpPointContent(f.document, f.reader))!
  api.assertOriginalJumpPointContent(content)
  assert.deepEqual(content.summary, { maps: 2, registryMaps: 3, points: 4 })
  const found = content.lookup('Workshop lower', [92, 101])
  assert.equal(found.covered, true)
  if (!found.covered || !found.point) throw Error('owned JMP point not found')
  assert.equal(found.map === content.map('Workshop lower'), true)
  assert.deepEqual([found.map.name, found.map.mapListKey, found.map.runtimeMapId], ['Lower Hall', 5000, 1])
  assert.deepEqual([found.point.index, found.point.flags, found.point.destinationRuntimeMapId], [0, 0, -1])
  assert.deepEqual(found.point.destinationLocation, [91, 99])
  assert.deepEqual(found.point.source, { offset: 4, length: 32 })
  const swapped = content.lookup('Workshop lower', [101, 92])
  assert.equal(swapped.covered && swapped.point, null)
})

test('empty suppliers, uncovered maps and unresolved destination numbers remain distinct source facts', async () => {
  const f = fixture(),
    content = (await api.loadOriginalJumpPointContent(f.document, f.reader))!
  const empty = content.lookup('Workshop upper', [92, 101])
  assert.equal(empty.covered, true)
  if (empty.covered) {
    assert.equal(empty.point, null)
    assert.equal(empty.map.points.length, 0)
  }
  assert.deepEqual(content.lookup('Outside Room', [19, 17]), { covered: false })
  assert.equal(content.map('Outside Room'), null)
  const positive = content.lookup('Workshop lower', [37, 42]),
    negative = content.lookup('Workshop lower', [0, 0xffffffff])
  assert.equal(positive.covered && positive.point?.destinationRuntimeMapId, 3)
  assert.equal(negative.covered && negative.point?.destinationRuntimeMapId, -7)
  assert.equal(Object.hasOwn(content, 'resolveDestination'), false)
})

test('catalog metadata is deeply frozen and detached from mutable descriptor and source buffers', async () => {
  const f = fixture(),
    content = (await api.loadOriginalJumpPointContent(f.document, f.reader))!,
    row = content.maps[0]!.points[0]!
  const before = [content.identity, row.opaquePadding4, row.originalSource[0], content.registry.maps[0]!.name]
  f.files.get(f.first.path)!.fill(0)
  f.files.get(f.mapList.path)!.fill(0)
  ;(f.document.maps[0] as any).mapId = 'Changed'
  ;(f.document.maps[0]!.jumps as any).sourceEntry = 'different'
  assert.deepEqual(
    [content.identity, row.opaquePadding4, row.originalSource[0], content.registry.maps[0]!.name],
    before,
  )
  for (const value of [
    content,
    content.maps,
    content.summary,
    content.registry,
    content.registry.maps,
    content.registry.maps[0]!,
    content.registry.maps[0]!.originalStart,
    content.maps[0]!,
    content.maps[0]!.source,
    content.maps[0]!.points,
    row,
    row.source,
    row.originalSource,
    row.location,
    row.originalDestination,
    row.destinationLocation,
  ]) {
    assert.equal(Object.isFrozen(value), true)
  }
  assert.throws(() => api.assertOriginalJumpPointContent({ ...content }), unsupported)
})

test('declarations are snapshotted before source awaits and identity binds declaration order and bytes', async () => {
  const f = fixture()
  let firstRead = true
  const content = (await api.loadOriginalJumpPointContent(f.document, {
    async readBytes(name) {
      if (firstRead) {
        firstRead = false
        ;(f.document.maps[0] as any).mapId = 'Changed'
        ;(f.document.maps[0]!.jumps as any).path = '../escape'
        ;(f.document.mapList as any).sha256 = '0'.repeat(64)
      }
      return f.files.get(name)
    },
  }))!
  assert.equal(content.map('Workshop lower')?.points.length, 4)
  assert.equal(content.map('Changed'), null)
  const same = fixture(),
    original = (await api.loadOriginalJumpPointContent(same.document, same.reader))!
  assert.equal(original.identity, content.identity)
  const reversed = copy(same.document)
  ;(reversed.maps as any).reverse()
  assert.notEqual((await api.loadOriginalJumpPointContent(reversed, same.reader))!.identity, original.identity)
  const changed = fixture()
  changed.files.get(changed.first.path)!.writeUInt32LE(77, 4)
  ;(changed.document.maps[0]!.jumps as any).sha256 = hash(changed.files.get(changed.first.path)!)
  assert.notEqual(
    (await api.loadOriginalJumpPointContent(changed.document, changed.reader))!.identity,
    original.identity,
  )
})

test('missing or changed source bytes reject without silently adopting another supplier', async () => {
  const missing = fixture()
  missing.files.delete(missing.first.path)
  await assert.rejects(api.loadOriginalJumpPointContent(missing.document, missing.reader), /missing source file/)
  const changed = fixture()
  changed.files.get(changed.first.path)!.writeUInt32LE(77, 4)
  await assert.rejects(api.loadOriginalJumpPointContent(changed.document, changed.reader), /source hash differs/)
  const registry = fixture()
  registry.files.get(registry.mapList.path)!.fill(32)
  await assert.rejects(api.loadOriginalJumpPointContent(registry.document, registry.reader), /source hash differs/)
})

test('native source filenames, explicit keys and modern aliases are independently validated', async () => {
  for (const mutate of [
    (v: any) => (v.mapList.sourceEntry = 'maps/maplist.mes'),
    (v: any) => (v.maps[0].jumps.sourceEntry = 'maps/Workshop lower/map.jmp'),
    (v: any) => (v.maps[0].jumps.sourceEntry = 'maps/Lower Hall/other.jmp'),
    (v: any) => (v.maps[0].mapListKey = 1),
    (v: any) => (v.maps[0].mapListKey = 5003),
    (v: any) => (v.maps[1].mapListKey = 5000),
    (v: any) => (v.maps[1].mapId = v.maps[0].mapId),
    (v: any) => (v.maps[0].mapId = 'bad/map'),
  ]) {
    const f = fixture(),
      declaration = copy(f.document)
    mutate(declaration)
    await assert.rejects(api.loadOriginalJumpPointContent(declaration, f.reader), unsupported)
  }
})

test('strict declarations reject proxy/accessor/unknown/inherited and sparse data before reading', async () => {
  for (const mutate of [
    (v: any) => (v.extra = true),
    (v: any) => (v.profile = 'guessed-flags'),
    (v: any) => (v.maps[0].extra = true),
    (v: any) => (v.maps[0].jumps.sha256 = v.maps[0].jumps.sha256.toUpperCase()),
    (v: any) => (v.maps[0].jumps.path = '../outside/map.jmp'),
    (v: any) => (v.maps[0].jumps.path = 'source/a%2fb'),
    (v: any) => (v.maps[0].jumps.path = 'C:\\map.jmp'),
    (v: any) => delete v.maps[0],
    (v: any) => (v.maps.extra = true),
    (v: any) => (v.maps = []),
    (v: any) => Object.setPrototypeOf(v.maps[0], { inherited: true }),
  ]) {
    const f = fixture(),
      declaration = copy(f.document)
    mutate(declaration)
    let reads = 0
    await assert.rejects(
      api.loadOriginalJumpPointContent(declaration, {
        async readBytes() {
          reads++
          throw Error('reader must not run')
        },
      }),
      unsupported,
    )
    assert.equal(reads, 0)
  }
  const f = fixture()
  let getterCalls = 0,
    proxyCalls = 0
  const accessor = copy(f.document)
  Object.defineProperty(accessor.maps[0], 'mapId', {
    enumerable: true,
    get() {
      getterCalls++
      return 'Workshop lower'
    },
  })
  await assert.rejects(api.loadOriginalJumpPointContent(accessor, f.reader), unsupported)
  const proxy = new Proxy(f.document, {
    get() {
      proxyCalls++
      throw Error('proxy must not run')
    },
  })
  await assert.rejects(api.loadOriginalJumpPointContent(proxy, f.reader), unsupported)
  assert.deepEqual([getterCalls, proxyCalls], [0, 0])
})

test('source byte boundaries reject proxy and shared storage without invoking custom getters', async () => {
  const f = fixture()
  let proxyCalls = 0,
    thenCalls = 0
  const proxy = new Proxy(f.files.get(f.first.path)!, {
    get(_target, property) {
      // An async reader must allow Promise thenable assimilation to finish before
      // the loader can reject the returned proxy at its own byte boundary.
      if (property === 'then') {
        thenCalls++
        return undefined
      }
      proxyCalls++
      throw Error('loader must not inspect proxy properties')
    },
  })
  await assert.rejects(
    api.loadOriginalJumpPointContent(f.document, {
      async readBytes(name) {
        return name === f.first.path ? proxy : f.files.get(name)
      },
    }),
    unsupported,
  )
  assert.equal(thenCalls > 0, true)
  assert.equal(proxyCalls, 0)
  const shared = new Uint8Array(new SharedArrayBuffer(f.files.get(f.first.path)!.length))
  shared.set(f.files.get(f.first.path)!)
  await assert.rejects(
    api.loadOriginalJumpPointContent(f.document, {
      async readBytes(name) {
        return name === f.first.path ? shared : f.files.get(name)
      },
    }),
    unsupported,
  )
  const subarray = fixture(),
    raw = subarray.files.get(subarray.first.path)!
  const padded = Buffer.concat([Buffer.alloc(7), raw, Buffer.alloc(9)])
  const content = (await api.loadOriginalJumpPointContent(subarray.document, {
    async readBytes(name) {
      return name === subarray.first.path ? padded.subarray(7, 7 + raw.length) : subarray.files.get(name)
    },
  }))!
  assert.equal(content.maps[0]!.points[0]!.opaquePadding4, 0xdeadbeef)
})

test('shared parser retains modern exact EOF and count bounds instead of accepting partial native files', async () => {
  const f = fixture(),
    raw = f.files.get(f.first.path)!
  for (const invalid of [
    Buffer.alloc(0),
    Buffer.alloc(3),
    raw.subarray(0, raw.length - 1),
    Buffer.concat([raw, Buffer.alloc(1)]),
    Buffer.from('ffffffff', 'hex'),
    Buffer.from('01000100', 'hex'),
  ]) {
    assert.throws(() => api.parseOriginalJumpPoints(invalid), /Original map/)
    const item = fixture()
    item.files.set(item.first.path, invalid)
    ;(item.document.maps[0]!.jumps as any).sha256 = hash(invalid)
    await assert.rejects(api.loadOriginalJumpPointContent(item.document, item.reader), /Original map/)
  }
  for (const registry of [
    '',
    '{5001}{No first,1,2}',
    '{5000}{A,1,2}{5000}{B,3,4}',
    '{5000}{A,1,2}{5001}{a,3,4}',
    '{5000}{A,-1,2}',
    '{5000}{A,1,2,Future:1}',
  ]) {
    assert.throws(() => api.parseOriginalMapList(registry), /Original map/)
  }
})

test('coordinate and map lookup validation remains bounded even for uncovered content', async () => {
  const f = fixture(),
    content = (await api.loadOriginalJumpPointContent(f.document, f.reader))!
  for (const coordinates of [[-1, 0], [0x100000000, 0], [NaN, 0], [1], [1, 2, 3], new Array(2)]) {
    assert.throws(() => content.lookup('Outside Room', coordinates as [number, number]), unsupported)
  }
  for (const id of ['', '../Other', 'Bad/Map', ' Bad']) assert.throws(() => content.map(id), unsupported)
  let getterCalls = 0
  const position = [92, 101]
  Object.defineProperty(position, '0', {
    get() {
      getterCalls++
      throw Error('getter must not run')
    },
  })
  assert.throws(() => content.lookup('Workshop lower', position as [number, number]), unsupported)
  assert.equal(getterCalls, 0)
  assert.throws(() => api.assertOriginalJumpPointContent(new Proxy(content, {})), unsupported)
})

test('disabled opt-in performs no reads and declaration admission rejects excessive maps before source work', async () => {
  let reads = 0
  const reader = {
    async readBytes() {
      reads++
      throw Error('unexpected source read')
    },
  }
  assert.equal(await api.loadOriginalJumpPointContent(null, reader), null)
  assert.equal(await api.loadOriginalJumpPointContent(undefined, reader), null)
  const f = fixture(),
    tooMany = copy(f.document)
  ;(tooMany as any).maps = Array.from({ length: 201 }, (_, index) => ({
    mapId: 'Map ' + index,
    mapListKey: 5000 + index,
    jumps: f.first,
  }))
  await assert.rejects(api.loadOriginalJumpPointContent(tooMany, reader), unsupported)
  assert.equal(reads, 0)
})
