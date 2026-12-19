// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const ground =
  require('../../dist/src/maps/OriginalGroundArt.cjs') as typeof import('../src/maps/OriginalGroundArt.cjs')
type Tile = import('../src/maps/OriginalGroundArt.cjs').OriginalTileArtFields
type Facade = import('../src/maps/OriginalGroundArt.cjs').OriginalFacadeArtFields
const tile = (changes: Partial<Tile> = {}): Tile => ({
  type: 0,
  base: 0,
  transition: 1,
  points: 15,
  random: 0,
  outdoor: 1,
  flippableBase: 1,
  flippableTransition: 1,
  palette: 0,
  opaque: 0,
  flip: 0,
  ...changes,
})
const facade = (changes: Partial<Facade> = {}): Facade => ({
  type: 11,
  number: 0,
  outdoor: 1,
  flippable: 1,
  tile: 0,
  frame: 0,
  walkable: 1,
  ...changes,
})
function tables(tileMes = '{0}{aaa/n 0}{1}{bbb/f 4}{2}{blk/b/p 0}{100}{ccc 5}{200}{ddd 3}{300}{eee/s 4}') {
  return {
    tileNames: ground.parseOriginalTileNames(tileMes, 'owned/tiles.mes'),
    facadeNames: ground.parseOriginalFacadeNames(
      Array.from({ length: 257 }, (_, i) => `{${i}}{Owned facade ${i}}`).join(''),
      'owned/facades.mes',
    ),
    sectorBlocked: false,
  }
}
function resolve(fields: Tile | Facade, sectorBlocked = false) {
  return ground.resolveOriginalGroundArt(ground.encodeOriginalGroundArtId(fields), { ...tables(), sectorBlocked })
}
function ownedArt(frameCount = 1, slots = [0], flags = 1, hotspot = [2, 1], motion = [3, 4]): Buffer {
  const header = Buffer.alloc(132)
  header.writeUInt32LE(flags)
  header.writeUInt32LE(8, 8)
  header.writeUInt32LE(frameCount, 32)
  for (const slot of slots) header.writeUInt32LE(1, 12 + slot * 4)
  const frames = Array.from({ length: frameCount }, () => {
    const frame = Buffer.alloc(28)
    frame.writeUInt32LE(4)
    frame.writeUInt32LE(2, 4)
    frame.writeUInt32LE(8, 8)
    frame.writeInt32LE(hotspot[0], 12)
    frame.writeInt32LE(hotspot[1], 16)
    frame.writeInt32LE(motion[0], 20)
    frame.writeInt32LE(motion[1], 24)
    return frame
  })
  return Buffer.concat([
    header,
    ...slots.map(() => Buffer.alloc(1024)),
    ...frames,
    ...frames.map(() => Buffer.from([0, 1, 2, 3, 4, 5, 6, 7])),
  ])
}

test('Tile and Facade identities retain every packed bit, including opaque bits and facade number bit27', () => {
  const allTile = {
    type: 0,
    base: 63,
    transition: 63,
    points: 15,
    random: 7,
    outdoor: 1,
    flippableBase: 1,
    flippableTransition: 1,
    palette: 3,
    opaque: 7,
    flip: 1,
  } as const
  assert.equal(ground.encodeOriginalGroundArtId(allTile), 0x0fffffff)
  assert.deepEqual(ground.decodeOriginalGroundArtId(0x0fffffff).fields, allTile)
  const allFacade = { type: 11, number: 511, outdoor: 1, flippable: 1, tile: 63, frame: 1023, walkable: 1 } as const
  assert.equal(ground.encodeOriginalGroundArtId(allFacade), 0xbfffffff)
  assert.deepEqual(ground.decodeOriginalGroundArtId(0xbfffffff).fields, allFacade)
  const high = ground.decodeOriginalGroundArtId(ground.encodeOriginalGroundArtId(facade({ number: 256, outdoor: 0 })))
  assert.equal(high.fields.type, 11)
  assert.equal((high.fields as Facade).number, 256)
  assert.equal((high.fields as Facade).outdoor, 0)
  let word = 0x91e10da5
  for (let index = 0; index < 8192; index++) {
    word = (Math.imul(word, 1664525) + 1013904223) >>> 0
    for (const family of [0, 11]) {
      const raw = ((word & 0x0fffffff) | (family << 28)) >>> 0
      assert.equal(ground.encodeOriginalGroundArtId(ground.decodeOriginalGroundArtId(raw).fields), raw)
    }
  }
})

test('ground codec rejects unsupported families, signed/unsafe words and invalid or extra fields', () => {
  for (const raw of [-1, 0x100000000, 1.5, NaN, 0x10000000, 0xffffffff])
    assert.throws(() => ground.decodeOriginalGroundArtId(raw), /Original ground ART/)
  for (const fields of [
    tile({ base: 64 }),
    tile({ palette: 4 }),
    tile({ points: 16 }),
    tile({ flip: 2 }),
    facade({ number: 512 }),
    facade({ frame: 1024 }),
    { ...tile(), extra: 1 },
    { ...facade(), flip: 1 },
  ])
    assert.throws(() => ground.encodeOriginalGroundArtId(fields), /Original ground ART/)
})

test('logical points/random expose the exact original flip tables independently of stored fields', () => {
  const mirrored = [0, 1, 2, 9, 4, 5, 12, 13, 2, 9, 10, 11, 12, 13, 14, 15]
  const upperRandom = new Set([0, 1, 4, 5, 10, 11, 14, 15])
  for (let points = 0; points < 16; points++) {
    const decoded = ground.decodeOriginalGroundArtId(
      ground.encodeOriginalGroundArtId(tile({ points, random: 6, flip: 1 })),
    )
    assert.equal(decoded.fields.type, 0)
    if (decoded.fields.type !== 0) throw new Error('Expected Tile fields')
    assert.equal(decoded.fields.points, points)
    assert.equal((decoded as { points: number }).points, mirrored[points])
    assert.equal((decoded as { random: number }).random, 6 + (upperRandom.has(mirrored[points]) ? 8 : 0))
  }
})

test('logical tile creation canonicalizes point aliases and symmetric random high bits exactly', () => {
  const create = (points: number, random: number, flippableBase = 1, flippableTransition = 1) =>
    ground.createOriginalTileArtId({
      base: 0,
      transition: 1,
      points,
      random,
      outdoor: 1,
      flippableBase,
      flippableTransition,
      palette: 2,
    })
  const canonical = ground.decodeOriginalGroundArtId(create(2, 5))
  assert.deepEqual(canonical.fields, tile({ points: 8, random: 5, palette: 2, flip: 1 }))
  assert.equal((canonical as { points: number }).points, 2)
  const symmetric = ground.decodeOriginalGroundArtId(create(15, 13))
  assert.deepEqual(symmetric.fields, tile({ points: 15, random: 5, palette: 2, flip: 1 }))
  assert.equal((symmetric as { random: number }).random, 13)
  const nonflippable = ground.decodeOriginalGroundArtId(create(15, 13, 0, 0)).fields
  assert.equal(nonflippable.type, 0)
  if (nonflippable.type !== 0) throw new Error('Expected Tile fields')
  assert.equal(nonflippable.flip, 0, 'nonflippable source cannot encode the random high bit')
  for (const points of [0, 1, 4, 5, 10, 11, 14, 15])
    for (let random = 0; random < 16; random++) {
      const decoded = ground.decodeOriginalGroundArtId(create(points, random)) as { points: number; random: number }
      assert.equal(decoded.points, points)
      assert.equal(decoded.random, random)
    }
  assert.throws(() => create(16, 0), /Logical points/)
})

test('MES parsing preserves group identities, exact flags, sound suffixes, ignored characters and provenance', () => {
  const names = ground.parseOriginalTileNames(
    '// {99}{ignored}\n{0}{aaa/n 3} outdoor\n{2}{bbb/s/n 4}\n{100}{ccc 5}\n{200}{ddd/f 2}\n{300}{eee/i/n/p 3}\n{400}{aaabbb}',
  )
  assert.equal(names.outdoorFlippable[1].index, 1)
  assert.equal(names.outdoorFlippable[1].mesId, 2, 'original group tables compact source MES iteration')
  assert.equal(names.outdoorFlippable[1].flags, 18)
  assert.equal(names.outdoorNonFlippable[0].soundType, 5, 'original parses no-slash sound before prefix truncation')
  assert.equal(names.indoorFlippable[0].flags, 5)
  assert.equal(names.indoorNonFlippable[0].flags, 56)
  assert.equal(names.edges[0].text, 'aaabbb')
  assert.ok(names.sha256.length === 64)
  assert.ok(Object.isFrozen(names.outdoorFlippable[0]))
  const snow = ground.parseOriginalTileNames('{0}{aaa/n2}').outdoorFlippable[0]
  assert.equal(snow.flags, 16)
  assert.equal(snow.soundType, 0)
  assert.equal(snow.ignoredFlagCharacters, '2')
  const facadeNames = ground.parseOriginalFacadeNames('{0}{Owned A}{9}{Owned B}')
  assert.equal(facadeNames.names[1].index, 1)
  assert.equal(facadeNames.names[1].mesId, 9)
})

test('malformed MES tables and unsafe filenames fail rather than manufacturing resource identities', () => {
  for (const input of [
    '',
    '{0}',
    '{0}{aaa}{0}{bbb}',
    '{0}{aaa',
    '{0}{a{a}',
    '{1}{aaa}',
    '{0}{long/n 0}',
    '{0}{../n 0}',
    '{0}{aaa 99999999999999}',
  ])
    assert.throws(() => ground.parseOriginalTileNames(input), /Original ground ART/)
  for (const input of ['', '{1}{Owned}', '{0}{../Owned}', '{0}{dir/name}', '{0}{Owned.}', '{0}{A}{0}{B}'])
    assert.throws(() => ground.parseOriginalFacadeNames(input), /Original ground ART/)
})

test('Tile source filenames normalize palette/flags before filename resolution, without double mirroring', () => {
  const a = resolve(tile({ points: 3, random: 2, flip: 1, palette: 2 })),
    b = resolve(tile({ points: 3, random: 2 }))
  assert.equal((a.decoded as { points: number }).points, 9)
  assert.equal(a.sourceEntry, 'art/tile/aaabbb4c.art')
  assert.equal(a.sourceEntry, b.sourceEntry)
  assert.equal(a.resourcePath, 'Original/tile/aaabbb4c')
  assert.equal(a.normalizedId, b.normalizedId)
  assert.deepEqual(a.visual, {
    type: 'Tile',
    artIdentityVersion: 1,
    resourcePath: 'Original/tile/aaabbb4c',
    name: 'aaabbb4c',
    stage: 'North',
    frame: 0,
    palette: 2,
    variant: 2,
    flipped: true,
  })
  assert.equal(a.provenance.filenamePoints, 3)
  assert.equal(a.provenance.filenameRandom, 2)
})

test('filename selection retains original base/same/zero/order and indoor fallback rules', () => {
  assert.equal(resolve(tile({ points: 15 })).sourceEntry, 'art/tile/aaabse0a.art')
  assert.equal(resolve(tile({ points: 0 })).sourceEntry, 'art/tile/bbbbse0a.art')
  assert.equal(resolve(tile({ base: 1, transition: 0, points: 3 })).sourceEntry, 'art/tile/aaabbbda.art')
  assert.equal(resolve(tile({ base: 0, transition: 0, points: 3 })).sourceEntry, 'art/tile/aaabse4a.art')
  const indoor = resolve(
    tile({ outdoor: 0, base: 0, transition: 0, flippableBase: 1, flippableTransition: 0, points: 3 }),
  )
  assert.equal(indoor.sourceEntry, 'art/tile/dddbse4a.art', 'non-outdoor base uses its own bse pattern')
})

test('tile-name blocking uses the base name even when transition artwork is displayed; all causes survive', () => {
  const blockedBase = resolve(tile({ base: 1, transition: 0, points: 0 }))
  assert.equal(blockedBase.sourceEntry, 'art/tile/aaabse0a.art')
  assert.deepEqual(blockedBase.blocking, {
    sectorMask: false,
    artBlocked: true,
    artCause: 'tile-name-block',
    grounded: true,
    ignoringOrdinaryTileNames: false,
    associatedTileFlags: 5,
  })
  assert.equal(resolve(tile(), true).blocking.grounded, true)
  assert.equal(resolve(tile(), true).blocking.ignoringOrdinaryTileNames, true)
  const black = resolve(tile({ base: 2, transition: 2 }))
  assert.equal(black.visual.type, 'Tile')
  assert.equal(black.sourceEntry, 'art/tile/blkbse0a.art')
  assert.equal(black.blocking.artBlocked, true)
})

test('Facade resolves the true nine-bit number independently of outdoor, with exact frame and zero palette/flip', () => {
  const result = resolve(facade({ number: 256, outdoor: 0, flippable: 0, frame: 513, walkable: 0 }))
  assert.equal(result.sourceEntry, 'art/facade/Owned facade 256.art')
  assert.equal(result.resourcePath, 'Original/facade/Owned facade 256')
  assert.deepEqual(result.visual, {
    type: 'Facade',
    artIdentityVersion: 1,
    resourcePath: 'Original/facade/Owned facade 256',
    name: 'Owned facade 256',
    stage: 'North',
    frame: 513,
    palette: 0,
    variant: 0,
    flipped: false,
  })
  assert.equal(result.blocking.artCause, 'facade-not-walkable')
  assert.equal(result.blocking.ignoringOrdinaryTileNames, true)
  assert.equal(
    resolve(facade({ tile: 1, walkable: 1 })).blocking.artBlocked,
    false,
    'Facade walkable overrides associated blocked tile flags',
  )
  assert.equal(resolve(facade({ tile: 1, walkable: 1 })).blocking.associatedTileFlags, 5)
  assert.equal(resolve(facade({ walkable: 1 }), true).blocking.artBlocked, false)
})

test('resolution rejects missing MES references or unverified nonflippable flips and preserves opaque source bits', () => {
  for (const fields of [
    tile({ base: 63 }),
    tile({ transition: 63 }),
    facade({ number: 511 }),
    facade({ tile: 63 }),
    tile({ flip: 1, flippableBase: 0 }),
  ])
    assert.throws(() => resolve(fields), /Original ground ART/)
  const fields = tile({ opaque: 7 }),
    projection = resolve(fields)
  assert.equal(projection.provenance.opaqueTileBits, 7)
  assert.deepEqual(projection.decoded.fields, fields)
  const options = { ...tables(), source: { entry: 'owned/sector.sec', offset: 372, ordinal: 8 } }
  const scoped = ground.resolveOriginalGroundArt(ground.encodeOriginalGroundArtId(tile()), options)
  options.source.ordinal = 9
  assert.equal(scoped.provenance.source!.ordinal, 8)
})

test('actual ART verification requires the selected frame/palette and retains exact original mirrored geometry', () => {
  const projection = resolve(tile({ flip: 1 })),
    bytes = ownedArt(1, [0], 1, [-95, 700], [-4, 3])
  const source = ground.verifyOriginalGroundArtSource(projection, bytes)
  assert.deepEqual(source.sourceHotspot, { x: -95, y: 700 })
  assert.deepEqual(source.presentationHotspot, { x: 97, y: 700 })
  assert.deepEqual(source.presentationMotion, { x: 4, y: 3 })
  assert.deepEqual(source.paletteSlots, [0])
  assert.throws(() => ground.verifyOriginalGroundArtSource(resolve(tile({ palette: 2 })), bytes), /Selected palette2/)
  const facadeProjection = resolve(facade({ frame: 1 }))
  assert.throws(() => ground.verifyOriginalGroundArtSource(facadeProjection, ownedArt(1, [0], 9)), /Selected frame1/)
  assert.throws(() => ground.verifyOriginalGroundArtSource(facadeProjection, ownedArt(2)), /without facade/)
  const valid = ground.verifyOriginalGroundArtSource(facadeProjection, ownedArt(2, [0], 9))
  assert.equal(valid.frame, 1)
  assert.deepEqual(valid.presentationHotspot, valid.sourceHotspot)
  const signed = ground.verifyOriginalGroundArtSource(projection, ownedArt(1, [0], 1, [65535, 1], [65535, 4]))
  assert.equal(signed.presentationHotspot.x, 3)
  assert.equal(signed.presentationMotion.x, 1)
})
