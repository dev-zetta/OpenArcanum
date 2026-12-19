// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    result = await build({
      stdin: {
        contents: "export * from './server/authority/OriginalTownmapNotes';",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'owned-townmap-notes.ts',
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
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const profile = (width = 7, height = 5) => ({
  maxIconWidth: width,
  maxIconHeight: height,
  enabledTypes: Array(8).fill(true) as boolean[],
})
function note(id = 1, coords: readonly [number, number] = [100, 50], type = 3) {
  return {
    id,
    flags: 2,
    coords: [...coords],
    field10: [0, 0],
    rect: { x: coords[0], y: coords[1], width: 210, height: 50 },
    type,
    text: `Owned note${id}`,
  }
}
function draft(coords: readonly [number, number] = [100, 50], text = 'Owned scenery') {
  const { id: _id, ...value } = note(1, coords)
  return { ...value, text }
}
function harness() {
  const player = { id: 'pc' },
    target = { id: 'scenery' },
    trace: string[] = [],
    source = profile(),
    locations = { pc: { x: 100, y: 100 }, scenery: { x: 100, y: 100 } },
    info = { width: 800, height: 400, center: { x: 100, y: 100 }, scale: { bits: 0x3e800000, value: 0.25 } },
    state = { cachedId: 0, nextId: 200, notes: [] as any[], warnings: [] as string[], described: 0 },
    ids = [6, 6]
  let lookup = 0
  const host: any = {
    localPlayer() {
      trace.push('player')
      return player
    },
    location(actor: typeof player) {
      trace.push(`location:${actor.id}`)
      return { ...locations[actor.id as keyof typeof locations] }
    },
    townmapAt() {
      const id = ids[lookup++ % ids.length]!
      trace.push(`townmap:${id}`)
      return id
    },
    townmapInfo(id: number) {
      trace.push(`info:${id}`)
      return info
    },
    project(value: any, at: any) {
      trace.push('project')
      return api.projectOriginalTownmapNote(value, at, 'native-isometric-townmap-v1')
    },
    findNote(coords: readonly [number, number], mode: number) {
      trace.push(`find:${mode}`)
      return api.findOriginalTownmapNote(state.notes, coords, mode, source) !== null
    },
    describe(actor: typeof target, observer: unknown) {
      trace.push(`describe:${observer}`)
      assert.equal(actor === target, true)
      state.described++
      return 'Owned source scenery'
    },
    normalize(coords: readonly [number, number]) {
      trace.push('normalize')
      return api.normalizeOriginalTownmapNote(coords, source.maxIconWidth)
    },
    setCachedTownmapId(id: number) {
      trace.push(`cache:${id}`)
      state.cachedId = id
    },
    addNote(value: any, mode: number) {
      trace.push(`add:${mode}`)
      assert.equal(Object.hasOwn(value, 'id'), false)
      const added = api.appendOriginalTownmapNote({ nextId: state.nextId, notes: state.notes }, value, source)
      state.nextId = added.nextId
      state.notes = added.notes
      return added.added
    },
    warn(kind: string) {
      trace.push(`warn:${kind}`)
      state.warnings.push(kind)
    },
  }
  return { host, player, target, trace, source, locations, info, state, ids }
}

test('563D50 normalizes the copied point with source max-width+203 and fixed height50', () => {
  const point = [-12, 19],
    rect = api.normalizeOriginalTownmapNote(point, 7)
  assert.deepEqual(rect, { x: -12, y: 19, width: 210, height: 50 })
  assert.equal(Object.isFrozen(rect), true)
  point[0] = 99
  assert.equal(rect.x, -12)
  assert.throws(() => api.normalizeOriginalTownmapNote([0, 0], -1), /source icon width/)
})
test('563E00 chooses the newest enabled overlapping note with inclusive half-source-frame bounds', () => {
  const older = note(10),
    newest = note(11),
    source = profile()
  for (const at of [
    [97, 48],
    [103, 52],
    [100, 50],
  ])
    assert.equal(api.findOriginalTownmapNote([older, newest], at, 2, source) === newest, true)
  for (const at of [
    [96, 50],
    [104, 50],
    [100, 47],
    [100, 53],
  ])
    assert.equal(api.findOriginalTownmapNote([older, newest], at, 2, source), null)
  newest.type = 2
  source.enabledTypes[2] = false
  assert.equal(api.findOriginalTownmapNote([older, newest], [100, 50], 2, source) === older, true)
  source.enabledTypes[3] = false
  assert.equal(api.findOriginalTownmapNote([older, newest], [100, 50], 2, source), null)
})
test('mode1 uses20-pixel extents while mode0 uses source dimensions and invalid modes do not inspect a profile', () => {
  const source = profile(2, 2),
    row = note()
  assert.equal(api.findOriginalTownmapNote([row], [120, 70], 1, source) === row, true)
  assert.equal(api.findOriginalTownmapNote([row], [121, 70], 1, source), null)
  assert.equal(api.findOriginalTownmapNote([row], [102, 50], 0, source), null)
  const poison = new Proxy(
    {},
    {
      get() {
        throw Error('unreached profile')
      },
    },
  )
  assert.equal(api.findOriginalTownmapNote(null, null, 3, poison), null)
})
test('signed rectangle comparisons retain native DWORD wrap near the signed coordinate boundary', () => {
  const row = note(1, [0x7fffffff, 0]),
    source = profile()
  assert.equal(
    api.findOriginalTownmapNote([row], [0x7fffffff, 0], 2, source),
    null,
    'wrapped right extent makes the native comparison interval empty',
  )
  row.coords = [-0x80000000, 0]
  assert.equal(api.findOriginalTownmapNote([row], [-0x80000000, 0], 2, source), null)
})
test('null and empty note arrays never inspect coordinates or note fields', () => {
  let reads = 0
  const poison = new Proxy([], {
    get() {
      reads++
      throw Error('unreached coordinates')
    },
  })
  assert.equal(api.findOriginalTownmapNote(null, poison, 2, profile()), null)
  assert.equal(api.findOriginalTownmapNote([], poison, 2, profile()), null)
  assert.equal(reads, 0)
})
test('564160 assigns current ID, clearsflag4 and normalizes the copied note without modifying the draft', () => {
  const input = draft(),
    before = structuredClone(input)
  input.flags = 0xffffffff
  input.rect = { x: 9, y: 9, width: 1, height: 1 }
  const state = { nextId: 200, notes: [note(1, [0, 0])] },
    appended = api.appendOriginalTownmapNote(state, input, profile())
  assert.equal(appended.added, true)
  assert.equal(appended.nextId, 201)
  assert.equal(appended.notes.length, 2)
  assert.equal(appended.note.id, 200)
  assert.equal(appended.note.flags, 0xfffffffb)
  assert.deepEqual(appended.note.rect, { x: 100, y: 50, width: 210, height: 50 })
  assert.equal(state.notes.length, 1)
  assert.equal(Object.hasOwn(input, 'id'), false)
  assert.equal(input.flags, 0xffffffff)
  input.coords[0] = 77
  input.field10[0] = 88
  assert.deepEqual(appended.note.coords, before.coords)
  assert.deepEqual(appended.note.field10, [0, 0])
  assert.equal(
    Object.isFrozen(appended) && Object.isFrozen(appended.notes) && Object.isFrozen(appended.note.rect),
    true,
  )
})
test('capacity is strictly below199, and a full/null buffer does not read a new draft or profile', () => {
  const source = profile(),
    initial = Array.from({ length: 198 }, (_, index) => note(index, [1000 + index, 1000])),
    last = api.appendOriginalTownmapNote({ nextId: 1000, notes: initial }, draft(), source)
  assert.equal(last.added, true)
  assert.equal(last.notes.length, 199)
  assert.equal(last.nextId, 1001)
  let observed = 0
  const poison = new Proxy(
    {},
    {
      get() {
        observed++
        throw Error('unreached draft')
      },
    },
  )
  const full = api.appendOriginalTownmapNote({ nextId: last.nextId, notes: last.notes }, poison, poison)
  assert.equal(full.added, false)
  assert.equal(full.nextId, 1001)
  assert.equal(full.notes.length, 199)
  const absent = api.appendOriginalTownmapNote({ nextId: -7, notes: null }, poison, poison)
  assert.deepEqual(absent, { added: false, nextId: -7, notes: null, note: null })
  assert.equal(observed, 0)
})
test('next ID uses signed32 INC wrap, independent of existing note IDs', () => {
  let value = api.appendOriginalTownmapNote({ nextId: 0x7fffffff, notes: [] }, draft(), profile())
  assert.equal(value.note.id, 0x7fffffff)
  assert.equal(value.nextId, -0x80000000)
  value = api.appendOriginalTownmapNote({ nextId: -1, notes: [] }, draft(), profile())
  assert.equal(value.note.id, -1)
  assert.equal(value.nextId, 0)
})
test('the modern249-byte CP1252 boundary rejects unsafe text without truncation or publication', () => {
  const state = { nextId: 9, notes: [] },
    accepted = api.appendOriginalTownmapNote(state, draft([0, 0], '€'.repeat(249)), profile())
  assert.equal(accepted.note.text.length, 249)
  for (const text of ['x'.repeat(250), 'bad\0text', 'emoji🙂', '\u0080', '\u0081', '\u009f'])
    assert.throws(() => api.appendOriginalTownmapNote(state, draft([0, 0], text), profile()), /249 CP1252/)
  assert.equal(state.nextId, 9)
  assert.equal(state.notes.length, 0)
})
test('malformed data accessors/proxies are rejected before executing their getters', () => {
  let reads = 0
  const source = profile()
  Object.defineProperty(source, 'maxIconWidth', {
    get() {
      reads++
      throw Error('observed')
    },
  })
  assert.throws(() => api.findOriginalTownmapNote([note()], [100, 50], 2, source), /own data/)
  const point = [100, 50]
  Object.defineProperty(point, '0', {
    get() {
      reads++
      throw Error('observed')
    },
  })
  assert.throws(() => api.normalizeOriginalTownmapNote(point, 7), /dense data/)
  assert.equal(reads, 0)
})
test('4BE670 projects original axes atquarter scale using signed64 center differences and truncation', () => {
  const info = { width: 800, height: 400, center: { x: 100, y: 100 }, scale: { bits: 0x3e800000, value: 0.25 } }
  assert.deepEqual(api.projectOriginalTownmapNote(info, { x: 100, y: 100 }, 'native-isometric-townmap-v1'), [100, 50])
  assert.deepEqual(api.projectOriginalTownmapNote(info, { x: 101, y: 100 }, 'native-isometric-townmap-v1'), [90, 55])
  assert.deepEqual(api.projectOriginalTownmapNote(info, { x: 100, y: 101 }, 'native-isometric-townmap-v1'), [110, 55])
  info.width = 81
  info.height = 41
  assert.deepEqual(
    api.projectOriginalTownmapNote(info, { x: 101, y: 100 }, 'native-isometric-townmap-v1'),
    [0, 10],
    'IDIV positive halves and quarter truncation are independent',
  )
})
test('source isometric origins and minus1 cancel even when intermediate signed64 values wrap', () => {
  const s64 = (value: bigint) => BigInt.asIntN(64, value),
    originX = 0x7ffffffffffffff0n,
    originY = -0x7ffffffffffffff0n,
    screen = (point: { x: number; y: number }) => [
      s64((BigInt(point.y) - BigInt(point.x) - 1n) * 40n + originX),
      s64((BigInt(point.x) + BigInt(point.y)) * 20n + originY),
    ],
    info = {
      width: 800,
      height: 400,
      center: { x: 0xfffffffa, y: 0xfffffff9 },
      scale: { bits: 0x3e800000, value: 0.25 },
    }
  for (let x = -2; x <= 2; x++)
    for (let y = -2; y <= 2; y++) {
      const at = { x: info.center.x + x, y: info.center.y + y },
        center = screen(info.center),
        projected = screen(at),
        relative = [s64(400n - center[0]! + projected[0]!), s64(200n - center[1]! + projected[1]!)],
        expected =
          relative[0]! < 0n || relative[0]! >= 800n || relative[1]! < 0n || relative[1]! >= 400n
            ? [0, 0]
            : relative.map(value => Number(value / 4n))
      assert.deepEqual(api.projectOriginalTownmapNote(info, at, 'native-isometric-townmap-v1'), expected)
    }
})
test('outside source raster returns the same0,0 result as a valid upper-left coordinate', () => {
  const info = { width: 800, height: 400, center: { x: 10, y: 10 }, scale: { bits: 0x3e800000, value: 0.25 } }
  assert.deepEqual(
    api.projectOriginalTownmapNote(info, { x: 10, y: 0 }, 'native-isometric-townmap-v1'),
    [0, 0],
    'inside upper-left',
  )
  assert.deepEqual(
    api.projectOriginalTownmapNote(info, { x: 0, y: 10 }, 'native-isometric-townmap-v1'),
    [0, 0],
    'x equals width and is outside',
  )
  assert.deepEqual(
    api.projectOriginalTownmapNote(info, { x: 1000, y: 0 }, 'native-isometric-townmap-v1'),
    [0, 0],
    'negative projected coordinate',
  )
})
test('unknown projection mode and nonquarter TMI never silently inherit a native global default', () => {
  const f = harness()
  assert.throws(() => api.projectOriginalTownmapNote(f.info, f.locations.pc), /explicit isometric/)
  assert.throws(() => api.projectOriginalTownmapNote(f.info, f.locations.pc, 'orthographic'), /explicit isometric/)
  f.info.scale.value = 0.5
  assert.throws(
    () => api.projectOriginalTownmapNote(f.info, f.locations.pc, 'native-isometric-townmap-v1'),
    /quarter-scale/,
  )
})
test('564AF0 orders live reads, freshNULL-observer description, normalization, cache assignment and add', () => {
  const f = harness(),
    result = api.markOriginalTownmapScenery(f.target, f.host)
  assert.equal(result, 'added')
  assert.deepEqual(f.trace, [
    'player',
    'location:pc',
    'townmap:6',
    'location:scenery',
    'townmap:6',
    'info:6',
    'project',
    'find:2',
    'describe:null',
    'normalize',
    'cache:6',
    'add:2',
  ])
  assert.equal(f.state.cachedId, 6)
  assert.equal(f.state.nextId, 201)
  assert.equal(f.state.notes[0].id, 200)
  assert.equal(f.state.notes[0].flags, 2)
  assert.equal(f.state.notes[0].type, 3)
  assert.deepEqual(f.state.notes[0].field10, [0, 0])
})
test('different/zero townmap or absentTMI stops at the reached native branch only', () => {
  let f = harness()
  f.ids[1] = 7
  assert.equal(api.markOriginalTownmapScenery(f.target, f.host), 'different-townmap')
  assert.equal(f.trace.length, 5)
  f = harness()
  f.ids[0] = 0
  f.ids[1] = 0
  assert.equal(api.markOriginalTownmapScenery(f.target, f.host), 'no-townmap')
  assert.deepEqual(f.state.warnings, ['no-townmap'])
  f = harness()
  f.host.townmapInfo = () => null
  assert.equal(api.markOriginalTownmapScenery(f.target, f.host), 'missing-info')
  assert.equal(f.state.described, 0)
  assert.equal(f.state.cachedId, 0)
})
test('a duplicate does not describe, normalize, assign a different cacheID or add again', () => {
  const f = harness()
  f.state.cachedId = 88
  f.state.notes = [note(1)]
  Object.defineProperty(f.host, 'describe', {
    get() {
      throw Error('unreached description capability')
    },
  })
  assert.equal(api.markOriginalTownmapScenery(f.target, f.host), 'duplicate')
  assert.equal(f.state.cachedId, 88)
  assert.equal(f.state.notes.length, 1)
  assert.equal(f.trace.at(-1), 'find:2')
})
test('the targetLOCATION is captured before description callbacks move it; the same target reference is still used', () => {
  const f = harness(),
    describe = f.host.describe
  f.host.describe = (actor: unknown, observer: unknown) => {
    const text = describe(actor, observer)
    f.locations.scenery.x = 999
    return text
  }
  assert.equal(api.markOriginalTownmapScenery(f.target, f.host), 'added')
  assert.deepEqual(f.state.notes[0].coords, [100, 50])
  assert.equal(f.locations.scenery.x, 999)
})
test('fulladd preserves the earlier cachedID assignment and reaches its warning after description', () => {
  const f = harness()
  f.state.cachedId = 9
  f.state.notes = Array.from({ length: 199 }, (_, id) => note(id, [1000 + id, 1000]))
  assert.equal(api.markOriginalTownmapScenery(f.target, f.host), 'add-failed')
  assert.equal(f.state.cachedId, 6)
  assert.equal(f.state.notes.length, 199)
  assert.equal(f.state.nextId, 200)
  assert.equal(f.state.described, 1)
  assert.deepEqual(f.state.warnings, ['add-failed'])
})
test('later add/warning faults do not undo completed prefix effects, while an earlier description fault precedes cache writes', () => {
  const failure = Error('Owned reached failure'),
    f = harness()
  f.host.describe = () => {
    f.trace.push('describe fault')
    throw failure
  }
  assert.throws(
    () => api.markOriginalTownmapScenery(f.target, f.host),
    (error: unknown) => error === failure,
  )
  assert.equal(f.state.cachedId, 0)
  const g = harness()
  g.host.addNote = () => {
    throw failure
  }
  assert.throws(
    () => api.markOriginalTownmapScenery(g.target, g.host),
    (error: unknown) => error === failure,
  )
  assert.equal(g.state.cachedId, 6)
  assert.equal(g.state.described, 1)
  const h = harness()
  h.host.addNote = () => false
  h.host.warn = () => {
    throw failure
  }
  assert.throws(
    () => api.markOriginalTownmapScenery(h.target, h.host),
    (error: unknown) => error === failure,
  )
  assert.equal(h.state.cachedId, 6)
})
test('unsafe natural descriptions fail before normalization/cache effects, and async reached services never become capabilities', () => {
  const f = harness()
  f.host.describe = () => 'x'.repeat(250)
  assert.throws(() => api.markOriginalTownmapScenery(f.target, f.host), /249 CP1252/)
  assert.equal(f.trace.includes('normalize'), false)
  assert.equal(f.state.cachedId, 0)
  const g = harness()
  let started = 0
  g.host.describe = async () => {
    started++
    return 'bad'
  }
  assert.throws(() => api.markOriginalTownmapScenery(g.target, g.host), /synchronous own describe/)
  assert.equal(started, 0)
  assert.equal(g.state.cachedId, 0)
  const h = harness()
  h.host.addNote = () => Promise.resolve(true)
  assert.throws(() => api.markOriginalTownmapScenery(h.target, h.host), /synchronous note host/)
  assert.equal(h.state.cachedId, 6)
})
