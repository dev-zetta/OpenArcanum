// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored scalar vectors from 004F20A0/004F2230/004B93F0 and
// loaded 004407C0. No retail buckets or native insertion history is claimed.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
interface Row {
  id: string
  type: number
  baseFlags: number
  screenOffset: [number, number]
  currentArtId: number | null
  sceneryFlags?: number
}
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const result = await build({
    stdin: {
      contents: `export * from './server/authority/OriginalGroundObjectOrder';
    export * from './server/authority/OriginalFollowerNear'; export {dropOriginalDialogueItem} from './server/trade/OriginalDialogueItemDrop';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-original-ground-order.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const row = (id: string, changes: Partial<Row> = {}): Row => ({
  id,
  type: 2,
  baseFlags: 0,
  screenOffset: [0, 0],
  currentArtId: null,
  ...changes,
})
const wall = (id: string, rotation: number, changes: Partial<Row> = {}) =>
  row(id, { type: 0, currentArtId: 0x10000000 | (rotation << 11), ...changes })
const portal = (id: string, rotation: number, changes: Partial<Row> = {}) =>
  row(id, { type: 1, currentArtId: 0x30000400 | (rotation << 11), ...changes })
const ids = (rows: readonly Row[]) => rows.map(object => object.id).join(',')
const ordered = (rows: readonly Row[]): Row[] => api.orderOriginalGroundObjects(rows)
const key = (object: Row): string => api.originalGroundObjectOrderKey(object).join(',')
const fault = (action: () => unknown, pattern: RegExp) =>
  assert.throws(
    action,
    (error: any) =>
      error instanceof api.OriginalGroundObjectOrderError &&
      error.code === 'ORIGINAL_GROUND_ORDER_UNSUPPORTED' &&
      pattern.test(error.message),
  )

test('ground projection keys use signed truncation and register wrapping before division and after both sums', () => {
  // The register ADD occurs before CDQ/SUB/SAR, and final ADD/SUB wrap. A
  // mathematically unbounded x-40 or Math.floor on negative odd values fails.
  for (const [x, y, expected] of [
    [0, 0, '20,-20'],
    [39, -1, '0,0'],
    [37, -3, '-1,-3'],
    [43, 3, '1,3'],
    [-1, -1, '20,-20'],
    [-2147483648, 0, '-1073741804,1073741804'],
    [2147483647, 2147483647, '1073741843,-1073741847'],
    [-2147483648, -2147483648, '1073741844,-1073741844'],
    [40, -2147483648, '-2147483648,-2147483648'],
  ] as const)
    assert.equal(key(row('offset', { screenOffset: [x, y] })), expected, `${x},${y}`)
})

test('Wall and Portal keys read CURRENT_AID rotation and ignore ordinary screen offsets', () => {
  for (let rotation = 0; rotation < 8; rotation++)
    for (const object of [wall('wall', rotation), portal('portal', rotation)]) {
      object.screenOffset = [2147483647, -2147483648]
      assert.equal(key(object), rotation >= 2 && rotation <= 5 ? '38,-2' : '0,-40')
    }
  fault(() => ordered([wall('flat-missing-art', 0, { baseFlags: 4, currentArtId: null })]), /wall\/portal artwork/)
  fault(
    () => api.insertOriginalGroundObject([], portal('wrong-family', 0, { currentArtId: 0x10000000 })),
    /wall\/portal artwork/,
  )
})

test('ordinary insertion compares signed Y then X and retains exact supplied history for equal keys', () => {
  const z = row('z', { screenOffset: [41, 0] }),
    a = row('a', { screenOffset: [39, 0] })
  assert.equal(ids(ordered([z, a])), 'z,a')
  assert.equal(ids(ordered([a, z])), 'a,z')
  const sameY = [row('right', { screenOffset: [40, 0] }), row('left', { screenOffset: [44, -2] })] // keys0,0 and-4,0
  assert.equal(ids(ordered(sameY)), 'left,right')
  const high = row('signed-low', { screenOffset: [2147483647, 2147483647] })
  assert.equal(ids(ordered([row('ordinary'), high])), 'signed-low,ordinary')
})

test('Flat insertion and Scenery UnderAll use distinct stable and newest-first splices', () => {
  const flat = row('flat', { baseFlags: 4 }),
    under = (id: string) => row(id, { type: 3, baseFlags: 4, sceneryFlags: 0x200 })
  assert.equal(ids(ordered([row('normal'), flat, row('second-flat', { baseFlags: 4 })])), 'flat,second-flat,normal')
  assert.equal(ids(ordered([flat, under('under-a'), under('under-b')])), 'under-b,under-a,flat')
  assert.equal(ids(ordered([flat, row('other-type', { baseFlags: 4, sceneryFlags: 0x200 })])), 'flat,other-type')
  assert.equal(
    ids(ordered([row('first'), row('nonflat-scenery', { type: 3, sceneryFlags: 0x200 })])),
    'first,nonflat-scenery',
  )
})

test('Scenery flags are reached only at an incoming Flat Scenery versus existing Flat node', () => {
  const unknown = row('flat-scenery', { type: 3, baseFlags: 4 })
  assert.equal(ids(ordered([unknown])), 'flat-scenery')
  assert.equal(ids(ordered([row('nonflat'), unknown])), 'flat-scenery,nonflat')
  fault(() => ordered([row('flat', { baseFlags: 4 }), unknown]), /flat scenery ordering flags/)
  assert.equal(api.queryOriginalLoadedGroundObjects([unknown], 8, 3).join(','), 'flat-scenery')
  // Near retains its existing stricter source admission, including a singleton.
  assert.throws(
    () => api.orderOriginalNearObjects([{ ...unknown, spellFlags: 0 }]),
    (error: any) =>
      error instanceof api.OriginalNearUnsupportedError &&
      error.objectId === unknown.id &&
      /flat scenery ordering flags/.test(error.message),
  )
})

test('Wall and Portal insertion is history dependent and can interrupt an apparent Flat partition', () => {
  assert.equal(
    ids(ordered([wall('first-wall', 1), wall('second-wall', 5), portal('portal', 5)])),
    'first-wall,portal,second-wall',
  )
  assert.equal(
    ids(ordered([wall('flat-wall', 1, { baseFlags: 4 }), row('flat-item', { baseFlags: 4 }), portal('portal', 5)])),
    'flat-wall,portal,flat-item',
  )
  assert.equal(ids(ordered([portal('flat-portal', 1, { baseFlags: 4 }), wall('wall', 5)])), 'wall,flat-portal')
})

test('a full native type bucket is ordered before filtering Container or item query masks', () => {
  const sequence = [
    portal('portal', 1),
    row('a', { screenOffset: [0, 10] }),
    wall('wall', 5),
    row('b', { screenOffset: [0, 15] }),
  ]
  const bucket = ordered(sequence)
  assert.equal(ids(bucket), 'b,wall,portal,a')
  assert.equal(api.queryOriginalLoadedGroundObjects(bucket, 4, 3).join(','), 'b,a')
  assert.equal(
    ids(ordered(sequence.filter(object => object.type === 2))),
    'a,b',
    'prefiltering invents a different first pile',
  )
})

test('insertion into an existing bucket preserves its physical order instead of sorting the supplied links again', () => {
  const existing = ordered([portal('portal', 1), row('a', { screenOffset: [0, 10] }), wall('wall', 5)])
  assert.equal(ids(existing), 'wall,portal,a')
  const result: Row[] = api.insertOriginalGroundObject(existing, row('b', { screenOffset: [0, 15] }))
  assert.equal(ids(result), 'b,wall,portal,a')
  assert.equal(ids(existing), 'wall,portal,a')
  assert.equal(result[3] === existing[2], true, 'the same retained object facts are returned')
})

test('loaded query type bits cover exactly native types0 through17, including Container4 and item7FE0', () => {
  const bucket = Array.from({ length: 18 }, (_, type) => row(`t${type}`, { type }))
  for (let type = 0; type < 18; type++)
    assert.equal(api.queryOriginalLoadedGroundObjects(bucket, 2 ** type, 3).join(','), `t${type}`)
  assert.equal(api.queryOriginalLoadedGroundObjects(bucket, 4, 3).join(','), 't2')
  assert.equal(api.queryOriginalLoadedGroundObjects(bucket, 0x7fe0, 3).join(','), 't5,t6,t7,t8,t9,t10,t11,t12,t13,t14')
  assert.equal(api.queryOriginalLoadedGroundObjects(bucket, 0x80000000, 3).length, 0)
  assert.equal(api.queryOriginalLoadedGroundObjects(bucket, 0xffffffff, 3).length, 18)
})

test('loaded query applies the explicit exclusion mask without inventing Inventory or visibility predicates', () => {
  const bucket = [
    row('destroyed', { baseFlags: 1 }),
    row('off', { baseFlags: 2 }),
    row('both', { baseFlags: 3 }),
    row('ordinary'),
    row('no-block', { baseFlags: 0x400 }),
    row('dont-draw', { baseFlags: 0x100 }),
    row('invisible', { baseFlags: 0x200 }),
    row('physical-link-inventory-bit', { baseFlags: 0x1000 }),
    row('high-bit', { baseFlags: 0x80000000 }),
  ]
  assert.equal(
    api.queryOriginalLoadedGroundObjects(bucket, 4, 3).join(','),
    'ordinary,no-block,dont-draw,invisible,physical-link-inventory-bit,high-bit',
  )
  assert.equal(api.queryOriginalLoadedGroundObjects(bucket, 4, 0).length, bucket.length)
  assert.equal(api.queryOriginalLoadedGroundObjects(bucket, 4, 0x80000000).length, bucket.length - 1)
  // This only proves query filtering; the host must prove real physical
  // membership and cannot supply retained held rows as loaded ground links.
})

test('loaded query snapshots copy membership but preserve live retained facts for later callbacks', () => {
  const first = row('first'),
    second = row('second'),
    bucket = [first, second]
  const snapshot: readonly string[] = api.queryOriginalLoadedGroundObjects(bucket, 4, 3)
  bucket.splice(0, 2, row('new'))
  second.baseFlags = 1
  assert.equal(snapshot.join(','), 'first,second')
  assert.equal(Object.isFrozen(snapshot), true)
  assert.equal(second.baseFlags, 1, 'snapshotting membership does not freeze retained object state')
  assert.throws(() => (snapshot as string[]).push('forged'), TypeError)
})

test('the real Drop driver consumes the captured item query despite nested bucket removal and later creation', () => {
  let bucket = ordered([row('first', { type: 9 }), row('second', { type: 14 })]),
    queryCount = 0
  const calls: string[] = []
  api.dropOriginalDialogueItem(
    {
      guard: (action: () => unknown) => action(),
      executionFlags: () => 0,
      defer() {
        assert.fail('normal execution does not defer')
      },
      queryContainers() {
        return api.queryOriginalLoadedGroundObjects(bucket, 4, 3)
      },
      basicPrototype() {
        return 3023
      },
      freeSlot() {
        return 0
      },
      groundItems() {
        queryCount++
        return api.queryOriginalLoadedGroundObjects(bucket, 0x7fe0, 3)
      },
      create() {
        bucket = api.insertOriginalGroundObject(bucket, row('new-pile'))
        return { result: 1, id: 'new-pile' }
      },
      transfer(id: string, recipient: string) {
        calls.push(`${id}>${recipient}`)
        if (id === 'first') bucket = [row('new-pile'), row('created-later-item', { type: 9 })]
      },
      directInsert(id: string, recipient: string) {
        calls.push(`insert:${id}>${recipient}`)
      },
      ground() {
        assert.fail('accepted pile insertion does not ground the incoming item')
      },
      scheduleDecay(id: string, delay: number) {
        assert.equal(delay, 172800000)
        calls.push(`decay:${id}`)
      },
    },
    'incoming',
    [80, 81],
  )
  assert.equal(queryCount, 1)
  assert.equal(calls.join(','), 'first>new-pile,second>new-pile,insert:incoming>new-pile,decay:incoming')
  assert.equal(ids(bucket), 'new-pile,created-later-item')
})

test('Near materializes a bucket before portal permission can mutate the source input array', () => {
  const input = [portal('first', 1), portal('second', 1)].map(object => ({
      ...object,
      spellFlags: 0,
      portalOpen: false,
    })),
    calls: string[] = []
  const result = api.probeOriginalFollowerNear(
    { id: 'follower', location: [10, 10], spellFlags: 0, canOpen: true, canJump: true },
    { id: 'leader', location: [10, 9] },
    [0, -1],
    {
      inBounds: () => true,
      targetTileBlocked: () => false,
      objectsAt: ([x, y]: [number, number]) => (x === 10 && y === 10 ? input : []),
      portalPermission(_actor: unknown, object: Row) {
        calls.push(object.id)
        if (object.id === 'first') {
          input.splice(0, input.length)
          return 'allow'
        }
        return 'deny'
      },
    },
  )
  assert.equal(input.length, 0)
  assert.equal(calls.join(','), 'first,second')
  assert.equal(result.blockerPresent, true)
  assert.equal(result.blockerType, 1)
})

test('Near first-blocker type follows native wrapped projection keys rather than an unbounded offset sum', () => {
  const input = [
    row('ordinary-container'),
    row('wrapped-scenery', { type: 3, screenOffset: [2147483647, 2147483647] }),
  ].map(object => ({ ...object, spellFlags: 0 }))
  const result = api.probeOriginalFollowerNear(
    { id: 'follower', location: [10, 10], spellFlags: 0, canOpen: true, canJump: true },
    { id: 'leader', location: [10, 9] },
    [0, -1],
    {
      inBounds: () => true,
      targetTileBlocked: () => false,
      objectsAt: ([x, y]: [number, number]) => (x === 10 && y === 9 ? input : []),
      portalPermission() {
        assert.fail('these source objects have no portal hook')
      },
    },
  )
  // Native signed Y is-1073741847; unbounded arithmetic produces3221225449
  // and incorrectly makes Container2 the first blocker instead of Scenery3.
  assert.equal(result.blockerPresent, true)
  assert.equal(result.blockerType, 3)
  assert.equal(result.targetBlocked, false)
})

test('malformed DTOs, inherited or accessor fields and invalid native masks fail before any caller mutation', () => {
  let reads = 0
  const badId = row('bad')
  Object.defineProperty(badId, 'id', {
    get() {
      reads++
      return 'bad'
    },
  })
  fault(() => ordered([badId]), /own data/)
  assert.equal(reads, 0)
  fault(() => ordered([Object.create(row('inherited'))]), /plain ordering DTO/)
  for (const object of [
    row(''),
    row('x', { type: -1 }),
    row('x', { type: 18 }),
    row('x', { type: 1.5 }),
    row('x', { baseFlags: -1 }),
    row('x', { currentArtId: 0x100000000 }),
    row('x', { screenOffset: [2147483648, 0] }),
    row('x', { screenOffset: [0, NaN] }),
    row('x', { sceneryFlags: -1 }),
  ])
    fault(() => ordered([object]), /identity|native object type|DWORD|signed32/)
  for (const mask of [-1, 0x100000000, NaN, 1.5]) {
    fault(() => api.queryOriginalLoadedGroundObjects([], mask, 3), /type mask/)
    fault(() => api.queryOriginalLoadedGroundObjects([], 4, mask), /exclusion mask/)
  }
  fault(() => ordered([row('duplicate'), row('duplicate')]), /duplicate object identity/)
  fault(() => api.insertOriginalGroundObject([row('duplicate')], row('duplicate')), /duplicate object identity/)
  assert.throws(
    () => api.orderOriginalNearObjects([wall('missing', 0, { currentArtId: null })]),
    (error: any) =>
      error instanceof api.OriginalNearUnsupportedError &&
      error.objectId === 'missing' &&
      /wall\/portal artwork/.test(error.message),
  )
})

test('dense array and4096 row bounds reject sparse, accessor, decorated and asynchronous sequences', () => {
  const accessor = [row('x')]
  let reads = 0
  Object.defineProperty(accessor, '0', {
    get() {
      reads++
      return row('x')
    },
  })
  for (const input of [new Array(1), accessor, Object.assign([row('x')], { extra: true }), Promise.resolve([])]) {
    fault(() => api.orderOriginalGroundObjects(input), /plain bounded array|dense data|own data/)
  }
  assert.equal(reads, 0)
  const full = Array.from({ length: api.ORIGINAL_GROUND_OBJECT_LIMIT }, (_, index) => row(`id${index}`))
  assert.equal(api.queryOriginalLoadedGroundObjects(full, 4, 3).length, 4096)
  fault(() => api.insertOriginalGroundObject(full, row('overflow')), /bounded dense/)
  fault(() => ordered([...full, row('overflow')]), /bounded dense/)
})

test('invalid offset lengths reject before allocating a key list or invoking offset entry accessors', () => {
  let enumerations = 0,
    reads = 0
  const oversized = new Proxy(new Array(4097).fill(0), {
    ownKeys(value) {
      enumerations++
      return Reflect.ownKeys(value)
    },
  })
  fault(() => ordered([row('oversized-offset', { screenOffset: oversized as [number, number] })]), /two-entry array/)
  const accessor = [0, 0]
  Object.defineProperty(accessor, '0', {
    get() {
      reads++
      return 0
    },
  })
  fault(() => ordered([row('accessor-offset', { screenOffset: accessor as [number, number] })]), /own data/)
  assert.equal(enumerations, 0)
  assert.equal(reads, 0)
})
