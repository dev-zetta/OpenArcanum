const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { setTimeout: delay } = require('node:timers/promises') as typeof import('node:timers/promises')

const root = path.resolve(__dirname, '../../..')
type CacheCell = { id: string; x: number; y: number }
interface CacheInternals {
  readonly keyMap: Map<string, number>
  readonly head: number
  readonly tail: number
}
interface CacheFixture {
  readonly size: number
  readonly max: number
  ttl: number
  readonly perf: { now(): number }
  add(value: CacheCell): void
  set(key: string, value: CacheCell, options: { ttl: number }): CacheFixture
  get(x: number, y: number): CacheCell | undefined
}
interface CacheFixtureConstructor {
  new (map: { width: number; height: number; loadSector(): Promise<CacheCell | undefined> }): CacheFixture
  readonly prototype: CacheFixture
  unsafeExposeInternals(cache: CacheFixture): CacheInternals
}
interface CacheFixtureRuntime {
  readonly default: CacheFixtureConstructor
  hasSectorCacheNativeMissMetadata(value: unknown, map: object, key: string): boolean
}
let runtime: CacheFixtureRuntime

before(async () => {
  const { build } = await import('esbuild')
  const compiled = await build({
    absWorkingDir: root,
    stdin: {
      contents: `export {default, hasSectorCacheNativeMissMetadata} from './shared/map/SectorCache.ts'`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'sector-cache-miss-metadata-entry.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
  })
  const filename = path.join(__dirname, 'sector-cache-miss-metadata.bundle.cjs')
  const loaded = new Module(filename, module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  loaded.filename = filename
  loaded.paths = Module._nodeModulePaths(root)
  loaded._compile(compiled.outputFiles[0]!.text, filename)
  runtime = loaded.exports as typeof runtime
})

type Cell = CacheCell
function fixture() {
  const map = {
    width: 20,
    height: 20,
    async loadSector(): Promise<Cell | undefined> {
      return undefined
    },
  }
  const cache = new runtime.default(map)
  const cells: Cell[] = []
  for (let y = 0; y < 3; y++)
    for (let x = 0; x < 3; x++) {
      const cell = { id: `${x}x${y}`, x, y }
      cells.push(cell)
      cache.add(cell)
    }
  return { map, cache, cells }
}
function restore(owner: object, key: PropertyKey, saved: PropertyDescriptor | undefined) {
  if (saved) Object.defineProperty(owner, key, saved)
  else Reflect.deleteProperty(owner, key)
}

test('actual populated SectorCache proves only an absent target without clock or recency work', () => {
  const { map, cache, cells } = fixture(),
    read = runtime.hasSectorCacheNativeMissMetadata
  assert.equal(cache.size, 9)
  assert.equal(cache.max, 500)
  assert.equal(cache.ttl, 3600000)
  const base = Object.getPrototypeOf(runtime.default) as Pick<typeof runtime.default, 'unsafeExposeInternals'>
  const inner = base.unsafeExposeInternals(cache)
  const before = { keys: [...inner.keyMap], head: inner.head, tail: inner.tail, size: cache.size }
  const perf = cache.perf,
    savedNow = Object.getOwnPropertyDescriptor(perf, 'now')
  let clockCalls = 0
  try {
    Object.defineProperty(perf, 'now', {
      configurable: true,
      value: () => {
        clockCalls++
        throw new Error('metadata must not read TTL time')
      },
    })
    assert.equal(read(cache, map, '10x10'), true)
    assert.equal(read(cache, map, cells[0]!.id), false, 'a genuine cached hit stays on the complete path')
    assert.equal(clockCalls, 0)
    assert.deepEqual({ keys: [...inner.keyMap], head: inner.head, tail: inner.tail, size: cache.size }, before)
  } finally {
    restore(perf, 'now', savedNow)
  }
  assert.equal(cache.get(10, 10), undefined, 'the real query still executes its native miss')
  assert.equal(cache.get(0, 0) === cells[0], true, 'the native hit retains the real allocation')
})

test('actual native TTL expiry remains a cache entry until the ordinary query removes it', async () => {
  const { map, cache } = fixture(),
    read = runtime.hasSectorCacheNativeMissMetadata
  const stale = { id: '10x10', x: 10, y: 10 }
  cache.set(stale.id, stale, { ttl: 1 })
  assert.equal(read(cache, map, stale.id), false)
  await delay(30)
  assert.equal(read(cache, map, stale.id), false, 'metadata neither runs TTL nor deletes a stale entry')
  assert.equal(cache.size, 10)
  assert.equal(cache.get(10, 10), undefined, 'unchanged native get performs its actual stale removal')
  assert.equal(cache.size, 9)
  assert.equal(read(cache, map, stale.id), true)
  assert.equal(cache.get(0, 0)?.id, '0x0')
})

test('actual SectorCache rejects copied foreign proxy and changed super dispatch without invoking traps', () => {
  const { map, cache } = fixture(),
    read = runtime.hasSectorCacheNativeMissMetadata
  let calls = 0
  const proxy = new Proxy(cache, {
    getPrototypeOf() {
      calls++
      throw new Error('proxy prototype')
    },
    getOwnPropertyDescriptor() {
      calls++
      throw new Error('proxy descriptor')
    },
  })
  assert.equal(read(proxy, map, '10x10'), false)
  assert.equal(read({ ...cache }, map, '10x10'), false)
  assert.equal(read(cache, { ...map }, '10x10'), false)
  assert.equal(calls, 0)
  const holder = runtime.default.prototype,
    parent = Object.getPrototypeOf(holder),
    get = Object.getOwnPropertyDescriptor(holder, 'get')!
  const unknown = new Proxy(parent, {
    getPrototypeOf() {
      calls++
      throw new Error('super prototype')
    },
    getOwnPropertyDescriptor() {
      calls++
      throw new Error('super descriptor')
    },
    get() {
      calls++
      throw new Error('super get')
    },
  })
  try {
    Object.setPrototypeOf(holder, unknown)
    assert.equal(read(cache, map, '10x10'), false, 'Cache#get must not borrow its old super descriptor')
    Reflect.deleteProperty(holder, 'get')
    assert.equal(read(cache, map, '10x10'), false, 'unknown super is refused before descriptor traversal')
    assert.equal(calls, 0)
  } finally {
    Object.setPrototypeOf(holder, parent)
    Object.defineProperty(holder, 'get', get)
  }
  assert.equal(read(cache, map, '10x10'), true)
})

test('actual cache option and private keyMap accessor overrides keep their complete native provider path', () => {
  const { map, cache } = fixture(),
    read = runtime.hasSectorCacheNativeMissMetadata
  let optionCalls = 0,
    getCalls = 0
  const option = Object.getOwnPropertyDescriptor(cache, 'allowStale'),
    get = Object.getOwnPropertyDescriptor(cache, 'get')
  try {
    Object.defineProperty(cache, 'allowStale', {
      configurable: true,
      get() {
        optionCalls++
        return false
      },
    })
    assert.equal(read(cache, map, '10x10'), false)
    assert.equal(optionCalls, 0)
  } finally {
    restore(cache, 'allowStale', option)
  }
  try {
    Object.defineProperty(cache, 'get', {
      configurable: true,
      get() {
        getCalls++
        return runtime.default.prototype.get
      },
    })
    assert.equal(read(cache, map, '10x10'), false)
    assert.equal(getCalls, 0)
  } finally {
    restore(cache, 'get', get)
  }
  const base = Object.getPrototypeOf(runtime.default) as Pick<typeof runtime.default, 'unsafeExposeInternals'>
  const keyMap = base.unsafeExposeInternals(cache).keyMap,
    saved = Object.getOwnPropertyDescriptor(keyMap, 'get')
  let keyCalls = 0
  try {
    Object.defineProperty(keyMap, 'get', {
      configurable: true,
      get() {
        keyCalls++
        return Map.prototype.get
      },
    })
    assert.equal(read(cache, map, '10x10'), false)
    assert.equal(keyCalls, 0)
    assert.equal(cache.get(10, 10), undefined)
    assert.equal(keyCalls, 1, 'the real old get still reaches its actual keyMap provider')
  } finally {
    restore(keyMap, 'get', saved)
  }
  assert.equal(read(cache, map, '10x10'), true)
  assert.equal(cache.get(0, 0)?.id, '0x0')
})
