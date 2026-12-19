// SPDX-License-Identifier: GPL-3.0-or-later
// Numeric path core with owned query ports; no Source-world admission.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let find: typeof import('../src/server/authority/OriginalGreedyPath').findOriginalGreedyPath
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: "export {findOriginalGreedyPath} from './server/authority/OriginalGreedyPath'",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        loader: 'ts',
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
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  find = compiled.exports.findOriginalGreedyPath
})
type Host = import('../src/server/authority/OriginalGreedyPath').OriginalGreedyPathHost
type Request = import('../src/server/authority/OriginalGreedyPath').OriginalGreedyPathRequest
const NULL = Object.freeze({ low: 0, high: 0 }),
  ACTOR = Object.freeze({ low: 17, high: 3 }),
  OBJECT = Object.freeze({ low: 23, high: 4 })
const vectors = [
  [-1, -1],
  [0, -1],
  [1, -1],
  [1, 0],
  [1, 1],
  [0, 1],
  [-1, 1],
  [-1, 0],
] as const
function fixture(overrides: Partial<Host> = {}) {
  const calls: string[] = [],
    host: Host = {
      collisionFlags(flags) {
        calls.push('flags:' + flags)
        return 0x35
      },
      directionToward(from, target) {
        calls.push('direction')
        return vectors.findIndex(
          ([dx, dy]) => dx === Math.sign(target[0] - from[0]) && dy === Math.sign(target[1] - from[1]),
        )
      },
      adjacent(from, direction) {
        calls.push('adjacent')
        const v = vectors[direction]!
        return [from[0] + v[0], from[1] + v[1]]
      },
      terrainBlocked(point, ignore) {
        calls.push('terrain:' + point[0] + ':' + ignore)
        return 0
      },
      collision(actor, from, direction, flags) {
        assert.deepEqual(actor, ACTOR)
        assert.equal(flags, 0x35)
        calls.push('collision')
        return { blocked: 0, softPenalty: 0 }
      },
      restrictionObject() {
        calls.push('lookup')
        return NULL
      },
      objectRestricts() {
        calls.push('restriction')
        return 0
      },
      specialRestriction() {
        calls.push('special')
        return NULL
      },
      ...overrides,
    },
    request: Request = { actor: ACTOR, from: [40, 40], target: [43, 40], maximumSteps: 8, flags: 0 }
  return { host, request, calls }
}
test('greedy native32 bound admits the exact edge and rejects33 before reading any query port', () => {
  const f = fixture(),
    edge = find({ ...f.request, target: [72, 72], maximumSteps: 32 }, f.host)
  assert.equal(edge.count, 32)
  assert.equal(edge.partialCountWrite, null)
  assert.equal(edge.writtenDirections.length, 32)
  f.calls.length = 0
  assert.deepEqual(find({ ...f.request, target: [73, 40] }, f.host), {
    count: 0,
    partialCountWrite: null,
    writtenDirections: [],
  })
  assert.deepEqual(f.calls, [])
})
test('buffer exhaustion and empty buffers write partial zero distinctly from untouched successful output', () => {
  const f = fixture()
  assert.deepEqual(find({ ...f.request, maximumSteps: 0 }, f.host), {
    count: 0,
    partialCountWrite: 0,
    writtenDirections: [],
  })
  assert.deepEqual(f.calls, ['flags:0'])
  const full = find({ ...f.request, target: [50, 40] }, f.host)
  assert.deepEqual(full, { count: 0, partialCountWrite: 8, writtenDirections: Array(8).fill(3) })
  assert.equal(Object.isFrozen(full) && Object.isFrozen(full.writtenDirections), true)
})
test('greedy writes the rejected direction but never advances it into the accepted partial prefix', () => {
  const f = fixture({
      terrainBlocked(point) {
        f.calls.push('terrain:' + point[0])
        return point[0] === 43 ? 1 : 0
      },
    }),
    value = find(f.request, f.host)
  assert.deepEqual(value, { count: 0, partialCountWrite: 2, writtenDirections: [3, 3, 3] })
  assert.deepEqual(f.calls.slice(-3), ['direction', 'adjacent', 'terrain:43'])
  assert.equal(f.calls.filter(call => call === 'collision').length, 2)
})
test('flag1 omits the final direction count and skips every final-tile gate, including special400', () => {
  const f = fixture(),
    value = find({ ...f.request, flags: 0x401 }, f.host)
  assert.deepEqual(value, { count: 2, partialCountWrite: null, writtenDirections: [3, 3, 3] })
  assert.equal(f.calls.filter(call => call === 'collision').length, 2)
  assert.equal(f.calls.filter(call => call === 'special').length, 2)
  assert.deepEqual(f.calls.slice(-2), ['direction', 'adjacent'])
  assert.deepEqual(
    find({ ...f.request, target: [40, 40], maximumSteps: 0, flags: 1 }, f.host),
    { count: 0xffffffff, partialCountWrite: null, writtenDirections: [] },
    'preserve the core unsigned underflow; wrapper must own its separate equal-endpoint gate',
  )
})
test('flag40 bypasses all world gates while flag8 bypasses only terrain', () => {
  const f = fixture()
  assert.equal(find({ ...f.request, flags: 0x440 }, f.host).count, 3)
  assert.deepEqual(f.calls, ['flags:1088', 'direction', 'adjacent', 'direction', 'adjacent', 'direction', 'adjacent'])
  f.calls.length = 0
  assert.equal(find({ ...f.request, flags: 8 }, f.host).count, 3)
  assert.equal(
    f.calls.some(call => call.startsWith('terrain')),
    false,
  )
  assert.equal(f.calls.filter(call => call === 'collision').length, 3)
})
test('collision failure never reads its unreached softPenalty or restriction queries', () => {
  const f = fixture({
    collision() {
      f.calls.push('collision')
      return {
        blocked: 1,
        get softPenalty(): number {
          throw Error('unreached softPenalty')
        },
      }
    },
  })
  assert.deepEqual(find(f.request, f.host), { count: 0, partialCountWrite: 0, writtenDirections: [3] })
  assert.deepEqual(f.calls, ['flags:0', 'direction', 'adjacent', 'terrain:41:false', 'collision'])
  const softPenalty = fixture({
    collision() {
      return { blocked: 0, softPenalty: -1 }
    },
  })
  assert.equal(find(softPenalty.request, softPenalty.host).partialCountWrite, 0)
  assert.equal(softPenalty.calls.includes('lookup'), false)
})
test('ordered object restriction short-circuits special400; NULL lookup skips only the object predicate', () => {
  const f = fixture({
    restrictionObject() {
      f.calls.push('lookup')
      return OBJECT
    },
    objectRestricts(actor, object) {
      assert.deepEqual([actor, object], [ACTOR, OBJECT])
      f.calls.push('restriction')
      return 1
    },
  })
  assert.equal(find({ ...f.request, flags: 0x400 }, f.host).partialCountWrite, 0)
  assert.deepEqual(f.calls.slice(-2), ['lookup', 'restriction'])
  assert.equal(f.calls.includes('special'), false)
  const special = fixture({
    specialRestriction() {
      special.calls.push('special')
      return OBJECT
    },
  })
  assert.equal(find({ ...special.request, flags: 0x400 }, special.host).partialCountWrite, 0)
  assert.deepEqual(special.calls.slice(-2), ['lookup', 'special'])
  assert.equal(special.calls.includes('restriction'), false)
})
test('unknown numeric query results fail rather than creating an obstacle-free route', () => {
  const badDirection = fixture({
    directionToward() {
      return 8
    },
  })
  assert.throws(() => find(badDirection.request, badDirection.host), /direction0..7/)
  assert.deepEqual(badDirection.calls, ['flags:0'])
  const terrain = fixture({
    terrainBlocked() {
      return NaN
    },
  })
  assert.throws(() => find(terrain.request, terrain.host), /signed native query/)
  assert.equal(terrain.calls.includes('collision'), false)
})
export type {}
