// SPDX-License-Identifier: GPL-3.0-or-later
// Owned numeric query ports only. No Source-world, goal, movement or budget-host admission.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let find: typeof import('../src/server/authority/OriginalWeightedPath').findOriginalWeightedPath
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: "export {findOriginalWeightedPath} from './server/authority/OriginalWeightedPath'",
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
  find = compiled.exports.findOriginalWeightedPath
})
type Host = import('../src/server/authority/OriginalWeightedPath').OriginalWeightedPathHost
type Request = import('../src/server/authority/OriginalWeightedPath').OriginalWeightedPathRequest
type Point = import('../src/server/authority/OriginalGreedyPath').OriginalPathPoint
const NULL = Object.freeze({ low: 0, high: 0 }),
  ACTOR = Object.freeze({ low: 17, high: 3 }),
  OBJECT = Object.freeze({ low: 23, high: 4 })
// Actual4B8FF0/420110 order: coordinate pairs are native(column,row), not screen axes.
const vectors = [
  [-1, -1],
  [-1, 0],
  [-1, 1],
  [0, 1],
  [1, 1],
  [1, 0],
  [1, -1],
  [0, -1],
] as const
const key = (p: Point) => p[0] + ',' + p[1]
const equal = (a: Point, b: Point) => a[0] === b[0] && a[1] === b[1]
function grid(cells: readonly Point[], options: { bounds?: readonly [number, number]; ports?: Partial<Host> } = {}) {
  const allowed = new Set(cells.map(key)),
    bounds: readonly [number, number] = options.bounds ?? [128, 128],
    calls: string[] = [],
    origins: Point[] = [],
    host: Host = {
      beginSearch(actor) {
        assert.deepEqual(actor, ACTOR)
        calls.push('begin')
        return {
          admitted: true,
          finish() {
            calls.push('finish')
          },
        }
      },
      collisionFlags(flags) {
        calls.push('flags:' + flags)
        return 0x35
      },
      adjacent(from, direction) {
        calls.push('adjacent:' + key(from) + ':' + direction)
        if (direction === 0) origins.push([...from])
        const vector = vectors[direction]!,
          p: Point = [from[0] + vector[0], from[1] + vector[1]]
        return p[0] >= 0 && p[1] >= 0 && p[0] < bounds[0] && p[1] < bounds[1] ? p : null
      },
      terrainBlocked(p, ignore) {
        assert.equal(ignore, false)
        calls.push('terrain:' + key(p))
        return allowed.has(key(p)) ? 0 : 1
      },
      collision(actor, from, direction, flags) {
        assert.deepEqual(actor, ACTOR)
        assert.equal(flags, 0x35)
        calls.push('collision:' + key(from) + ':' + direction)
        return { status: 0, blocker: NULL, classification: 0, softPenalty: 0 }
      },
      restrictionObject(p) {
        calls.push('lookup:' + key(p))
        return NULL
      },
      objectRestricts(actor, object) {
        assert.deepEqual([actor, object], [ACTOR, OBJECT])
        calls.push('restriction')
        return 1
      },
      specialRestriction(p) {
        calls.push('special:' + key(p))
        return NULL
      },
      lightValue(p) {
        calls.push('light:' + key(p))
        return 0
      },
      ...options.ports,
    },
    request: Request = { actor: ACTOR, from: cells[0]!, target: cells.at(-1)!, maximumSteps: 64, flags: 0 }
  return { host, request, calls, origins }
}
function pathOnly(value: ReturnType<typeof find>) {
  return { count: value.count, writtenDirections: value.writtenDirections }
}
const S: Point = [40, 40]

test('weighted31 bound follows native budget and flags, while32 returns before adjacency or finish', () => {
  const line = Array.from({ length: 32 }, (_, n) => [40 + n, 40] as Point),
    f = grid(line),
    value = find({ ...f.request, maximumSteps: 31 }, f.host)
  assert.deepEqual(pathOnly(value), { count: 31, writtenDirections: Array(31).fill(5) })
  assert.deepEqual(
    f.calls.filter(call => call === 'begin' || call === 'finish'),
    ['begin', 'finish'],
  )
  f.calls.length = 0
  assert.deepEqual(find({ ...f.request, target: [72, 40], maximumSteps: 32 }, f.host), {
    count: 0,
    writtenDirections: [],
    expansions: 0,
  })
  assert.deepEqual(f.calls, ['begin', 'flags:0'], 'distance rejection does not finish the captured NPC timestamp')
  const rejected = grid([S, [41, 40]], {
    ports: {
      beginSearch() {
        rejected.calls.push('begin-refused')
        return {
          admitted: false,
          finish() {
            throw Error('unreached refused finish')
          },
        }
      },
      collisionFlags() {
        throw Error('unreached flags')
      },
    },
  })
  assert.deepEqual(find(rejected.request, rejected.host), { count: 0, writtenDirections: [], expansions: 0 })
  assert.deepEqual(rejected.calls, ['begin-refused'])
})

test('full64x64 open selection breaks equal scores in row-major order, not neighbor insertion order', () => {
  // South(dir4) is inserted before North(dir6), but the northern row wins the
  // full-grid scan. Equal final costs never replace the first predecessor.
  const north: Point = [41, 39],
    south: Point = [41, 41],
    target: Point = [42, 40],
    f = grid([S, north, south, target]),
    value = find(f.request, f.host)
  assert.deepEqual(pathOnly(value), { count: 2, writtenDirections: [6, 4] })
  assert.deepEqual(f.origins, [S, north, south])
  assert.equal(value.expansions, 4)
  assert.equal(Object.isFrozen(value) && Object.isFrozen(value.writtenDirections), true)
})

test('trap90, soft50 and special80 have independent native budget thresholds and choose a real cheaper detour', () => {
  const T: Point = [41, 40]
  for (const row of [
    { trap: true, soft: 0, special: false, flags: 0, threshold: 9 },
    { trap: false, soft: -1, special: false, flags: 0, threshold: 6 },
    { trap: false, soft: 0, special: true, flags: 0x400, threshold: 9 },
    { trap: true, soft: 1, special: true, flags: 0x400, threshold: 22 },
  ]) {
    const f = grid([S, T], {
      ports: {
        collision() {
          return { status: 0, blocker: NULL, classification: 0, softPenalty: row.soft }
        },
        restrictionObject() {
          return row.trap ? OBJECT : NULL
        },
        specialRestriction() {
          return row.special ? OBJECT : NULL
        },
      },
    })
    assert.deepEqual(pathOnly(find({ ...f.request, flags: row.flags, maximumSteps: row.threshold - 1 }, f.host)), {
      count: 0,
      writtenDirections: [],
    })
    assert.deepEqual(pathOnly(find({ ...f.request, flags: row.flags, maximumSteps: row.threshold }, f.host)), {
      count: 1,
      writtenDirections: [5],
    })
  }
  const north: Point = [41, 39],
    south: Point = [41, 41],
    target: Point = [42, 40],
    f = grid([S, north, south, target], {
      ports: {
        restrictionObject(p) {
          return equal(p, north) ? OBJECT : NULL
        },
      },
    })
  assert.deepEqual(
    pathOnly(find(f.request, f.host)),
    { count: 2, writtenDirections: [4, 6] },
    'the90-cost northern Trap loses to the southern22-total route',
  )
})

test('light threshold is strict20, rising adds40 and two falling edges subtract exactly6 each', () => {
  const T: Point = [41, 40]
  for (const delta of [20, 21]) {
    const f = grid([S, T], {
      ports: {
        lightValue(p) {
          return equal(p, S) ? 100 : 100 + delta
        },
      },
    })
    assert.deepEqual(
      pathOnly(find({ ...f.request, flags: 0x200, maximumSteps: 1 }, f.host)),
      delta === 20 ? { count: 1, writtenDirections: [5] } : { count: 0, writtenDirections: [] },
    )
    if (delta === 21)
      assert.deepEqual(pathOnly(find({ ...f.request, flags: 0x200, maximumSteps: 5 }, f.host)), {
        count: 1,
        writtenDirections: [5],
      })
  }
  const mid: Point = [41, 40],
    end: Point = [42, 40],
    f = grid([S, mid, end], {
      ports: {
        collision() {
          return { status: 0, blocker: NULL, classification: 0, softPenalty: 1 }
        },
        lightValue(p) {
          return 100 - (p[0] - 40) * 30
        },
      },
    })
  // start1 +2*(10+50-6)=109: IDIV10 is10. A -5 translation gives111 and fails10.
  assert.deepEqual(pathOnly(find({ ...f.request, flags: 0x200, maximumSteps: 9 }, f.host)), {
    count: 0,
    writtenDirections: [],
  })
  assert.deepEqual(pathOnly(find({ ...f.request, flags: 0x200, maximumSteps: 10 }, f.host)), {
    count: 2,
    writtenDirections: [5, 5],
  })
})

test('the native one-point turn cost defeats a row-major detour and accumulates before budget pruning', () => {
  const f = grid([S, [41, 39], [42, 39], [41, 40], [42, 40], [43, 40]])
  assert.deepEqual(
    pathOnly(find(f.request, f.host)),
    { count: 3, writtenDirections: [5, 5, 5] },
    'straight path31 beats the earlier northern path33',
  )
  const zigzag = Array.from({ length: 21 }, (_, n) => [40 + n, 40 + (n % 2)] as Point),
    z = grid(zigzag)
  // Twenty edges and nineteen turns: start1+200+19=220, hence native budget22.
  assert.deepEqual(pathOnly(find({ ...z.request, maximumSteps: 21 }, z.host)), { count: 0, writtenDirections: [] })
  assert.deepEqual(pathOnly(find({ ...z.request, maximumSteps: 22 }, z.host)), {
    count: 20,
    writtenDirections: Array.from({ length: 20 }, (_, n) => (n % 2 === 0 ? 4 : 6)),
  })
})

test('only nonzero-class cardinal object blockers permanently close a cell; diagonal and class0/1 refusals retry', () => {
  const N: Point = [40, 39],
    T: Point = [41, 40]
  for (const classification of [0, 1, 2]) {
    const f = grid([S, N, T], {
        ports: {
          collision(_actor, from, direction) {
            return equal(from, S) && direction === 5
              ? { status: 0, blocker: OBJECT, classification, softPenalty: 0 }
              : { status: 0, blocker: NULL, classification: 0, softPenalty: 0 }
          },
        },
      }),
      value = find(f.request, f.host)
    assert.deepEqual(
      pathOnly(value),
      classification === 2 ? { count: 0, writtenDirections: [] } : { count: 2, writtenDirections: [7, 4] },
    )
  }
  const diagonal: Point = [41, 39],
    d = grid([S, N, diagonal], {
      ports: {
        collision(_actor, from, direction) {
          return equal(from, S) && direction === 6
            ? { status: 1, blocker: OBJECT, classification: 2, softPenalty: 0 }
            : { status: 0, blocker: NULL, classification: 0, softPenalty: 0 }
        },
      },
    })
  assert.deepEqual(pathOnly(find(d.request, d.host)), { count: 2, writtenDirections: [7, 5] })
  const noObject = grid([S, N, T], {
    ports: {
      collision(_actor, from, direction) {
        return equal(from, S) && direction === 5
          ? {
              status: 1,
              blocker: NULL,
              get classification(): number {
                throw Error('unreached NULL classification')
              },
              softPenalty: 0,
            }
          : { status: 0, blocker: NULL, classification: 0, softPenalty: 0 }
      },
    },
  })
  assert.deepEqual(pathOnly(find(noObject.request, noObject.host)), { count: 2, writtenDirections: [7, 4] })
})

test('direction output stays untouched until a found predecessor chain fits the full native buffer', () => {
  const A: Point = [40, 39],
    B: Point = [41, 39],
    T: Point = [41, 40],
    f = grid([S, A, B, T], {
      ports: {
        collision(_actor, from, direction) {
          const blocked =
            (equal(from, S) && (direction === 5 || direction === 6)) || (equal(from, A) && direction === 4)
          return { status: blocked ? 1 : 0, blocker: NULL, classification: 0, softPenalty: 0 }
        },
        lightValue(p) {
          return equal(p, S) ? 200 : equal(p, A) ? 170 : equal(p, B) ? 140 : 110
        },
      },
    })
  // Only S→A→B→T survives the edge refusals. Its cheap falling-light cost15
  // survives score pruning with budget2, but its THREE direction bytes do not.
  const short = find({ ...f.request, flags: 0x200, maximumSteps: 2 }, f.host)
  assert.deepEqual(pathOnly(short), { count: 0, writtenDirections: [] })
  assert.equal(short.expansions, 4)
  assert.deepEqual(pathOnly(find({ ...f.request, flags: 0x200, maximumSteps: 3 }, f.host)), {
    count: 3,
    writtenDirections: [7, 5, 3],
  })
  assert.deepEqual(
    pathOnly(find({ ...f.request, from: S, target: S, flags: 1, maximumSteps: 0 }, f.host)),
    { count: 0xffffffff, writtenDirections: [] },
    'wrapper still owns its equal-endpoint gate',
  )
})

test('flag40 skips terrain and collision but still reaches ordered restriction, special and light costs; flag8 skips terrain only', () => {
  const from: Point = [0, 0],
    target: Point = [1, 0],
    f = grid([from, target], {
      bounds: [2, 1],
      ports: {
        terrainBlocked() {
          throw Error('unreached40 terrain')
        },
        collision() {
          throw Error('unreached40 collision')
        },
        restrictionObject(p) {
          f.calls.push('lookup:' + key(p))
          return OBJECT
        },
        specialRestriction(p) {
          f.calls.push('special:' + key(p))
          return OBJECT
        },
        lightValue(p) {
          f.calls.push('light:' + key(p))
          return equal(p, from) ? 0 : 30
        },
      },
    })
  // flag40 forces soft0: 90+80+40 plus initial1=211; initialSoftPenalty cannot add50.
  assert.deepEqual(pathOnly(find({ ...f.request, flags: 0x640, initialSoftPenalty: 1, maximumSteps: 21 }, f.host)), {
    count: 1,
    writtenDirections: [5],
  })
  assert.deepEqual(
    f.calls.filter(call => /^(lookup|restriction|special|light)/.test(call)),
    ['lookup:1,0', 'restriction', 'special:1,0', 'light:0,0', 'light:1,0'],
  )
  const eight = grid([from, target], {
    bounds: [2, 1],
    ports: {
      terrainBlocked() {
        throw Error('unreached8 terrain')
      },
    },
  })
  assert.equal(find({ ...eight.request, flags: 8, maximumSteps: 1 }, eight.host).count, 1)
  assert.equal(eight.calls.filter(call => call.startsWith('collision')).length, 1)
})

test('flag1 uses real last soft scratch, including a refused earlier edge, and never invents an unknown zero', () => {
  const from: Point = [0, 0],
    target: Point = [1, 0],
    unknown = grid([from, target], { bounds: [2, 1] })
  assert.throws(
    () => find({ ...unknown.request, flags: 1, maximumSteps: 1 }, unknown.host),
    /indeterminate native soft-penalty/,
  )
  assert.equal(
    unknown.calls.some(call => /^(terrain|collision)/.test(call)),
    false,
  )
  assert.equal(unknown.calls.includes('lookup:1,0'), true, 'final target still reaches the ordered object restriction')
  assert.deepEqual(
    pathOnly(find({ ...unknown.request, flags: 1, maximumSteps: 1, initialSoftPenalty: 0 }, unknown.host)),
    { count: 0, writtenDirections: [5] },
  )
  const earlier: Point = [39, 39],
    T: Point = [41, 40]
  for (const softPenalty of [0, 1]) {
    const f = grid([S, earlier, T], {
      ports: {
        adjacent(from, direction) {
          if (equal(from, S) && direction === 0) return earlier
          if (equal(from, S) && direction === 5) return T
          return null
        },
        collision() {
          return {
            status: 1,
            blocker: NULL,
            get classification(): number {
              throw Error('unreached diagonal classification')
            },
            softPenalty,
          }
        },
      },
    })
    assert.deepEqual(
      pathOnly(find({ ...f.request, flags: 1, maximumSteps: 1, initialSoftPenalty: 0 }, f.host)),
      softPenalty === 0 ? { count: 0, writtenDirections: [5] } : { count: 0, writtenDirections: [] },
    )
  }
})

test('host work limits and unknown ports throw instead of becoming native no-path or teleport approval', () => {
  const f = grid([S, [41, 40]])
  assert.throws(() => find({ ...f.request, maximumExpansions: 1 }, f.host), /host expansion limit exceeded/)
  assert.equal(f.calls.includes('finish'), false, 'host abort does not pretend to execute a native return tail')
  for (const maximumExpansions of [0, 65537])
    assert.throws(() => find({ ...f.request, maximumExpansions }, f.host), /bounded host expansion/)
  const bad = grid([S, [41, 40]], {
    ports: {
      adjacent(from) {
        return from
      },
    },
  })
  assert.throws(() => find(bad.request, bad.host), /native adjacent direction geometry/)
  const terrain = grid([S, [41, 40]], {
    ports: {
      terrainBlocked() {
        return NaN
      },
    },
  })
  assert.throws(() => find(terrain.request, terrain.host), /signed native query/)
})
export type {}
