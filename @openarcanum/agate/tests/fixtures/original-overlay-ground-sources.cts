// SPDX-License-Identifier: GPL-3.0-or-later
// A new source profile over untouched owned native fixture suppliers. Overlay
// frames are authored independently from Obj.h positions, never by an encoder.
const native =
  require('../../../asset-converter/lib/__tests__/fixtures/original-native-ground-census.cts') as import('../../../asset-converter/lib/__tests__/fixtures/original-native-ground-census.cts').OwnedOriginalNativeGroundCensusFixtures
const writer = require(
  process.env.ORIGINAL_REGION_WRITER_TEST_MODULE || '../../../asset-converter/dist/src/maps/OriginalRegionWriter.cjs',
) as typeof import('../../../asset-converter/lib/src/maps/OriginalRegionWriter.cjs')
const { MAP, OWNER, HELD, OFF, OUTSIDE } = native
const ADDED = 'ABCDEFAB-1234-4567-89AB-ABCDEFABCDEF'
interface Settings {
  readonly mode?: 'changed' | 'empty' | 'absent'
  readonly offOffset?: number
  readonly offSpellFlags?: number
  readonly lifecycle?: 'keep' | 'delete-off' | 'replace-off' | 'append'
}
function word(value: number) {
  const bytes = Buffer.alloc(4)
  bytes.writeUInt32LE(value >>> 0)
  return bytes
}
function guidBytes(value: string) {
  const bytes = Buffer.alloc(24),
    [a, b, c, d, e] = value.split('-')
  bytes.writeInt16LE(2)
  bytes.writeUInt32LE(parseInt(a, 16), 8)
  bytes.writeUInt16LE(parseInt(b, 16), 12)
  bytes.writeUInt16LE(parseInt(c, 16), 14)
  Buffer.from(d + e, 'hex').copy(bytes, 16)
  return bytes
}
function md(guid: string, masks: number[], payloads: Buffer[]) {
  const id = guidBytes(guid)
  return Buffer.concat([id, word(119), word(0x12344321), id, ...masks.map(word), ...payloads, word(0x23455432)])
}
function createOriginalOverlayGroundSourcesFixture(settings: Settings = {}) {
  const base = native.createOriginalNativeGroundCensusFixture(),
    mode = settings.mode ?? 'changed',
    lifecycle = settings.lifecycle ?? 'keep'
  const prefix = base.options.sectorSources[0].sourceEntry.replace(/[^/]+$/, '')
  const changed = Buffer.concat([
    // Food TYPE9: Base OFFSET_X(bit2), OFFSET_Y(bit3), FLAGS(bit18).
    // Optional SPELL_FLAGS is the following Base field, physical bit19.
    md(
      OFF,
      [4 | 8 | (1 << 18) | (settings.offSpellFlags === undefined ? 0 : 1 << 19), 0, 0, 0],
      [
        word(settings.offOffset ?? 21),
        word(-9),
        word(0),
        ...(settings.offSpellFlags === undefined ? [] : [word(settings.offSpellFlags)]),
      ],
    ),
    // Generic TYPE14: LOCATION(bit1), FLAGS(bit18), ITEM_PARENT(bit1).
    // Original LOCATION packs original y low / x high; this puts the item in
    // the selected sector after removing its reciprocal inventory ownership.
    md(HELD, [2 | (1 << 18), 0, 2, 0], [Buffer.from([1]), word(259), word(130), word(0), Buffer.from([0])]),
    // Container TYPE2: inventory number(bit3) and inventory list(bit4).
    md(OWNER, [0, 0, 8 | 16], [word(0), Buffer.from([0])]),
  ])
  const mobileDifferences =
    mode === 'absent'
      ? null
      : { sourceEntry: `${prefix}mobile.md`, bytes: mode === 'empty' ? Buffer.alloc(0) : changed }
  const mobileDeletions =
    lifecycle === 'delete-off' || lifecycle === 'replace-off'
      ? { sourceEntry: `${prefix}mobile.des`, bytes: guidBytes(OFF) }
      : null
  let dynamicMobiles: { sourceEntry: string; bytes: Buffer } | null = null
  if (lifecycle === 'replace-off' || lifecycle === 'append') {
    const bytes = Buffer.from(base.byGuid.get(OFF)!.bytes)
    if (lifecycle === 'append') guidBytes(ADDED).copy(bytes, 28)
    dynamicMobiles = { sourceEntry: `${prefix}mobile.mdy`, bytes }
  }
  const options = {
    ...base.options,
    mobileDifferences,
    mobileDeletions,
    dynamicMobiles,
    mapPatch: { status: 'absent' as const },
    staticDifferences: { status: 'absent' as const },
  }
  const output = writer.prepareOriginalNativeOverlayRegion(options),
    census = output.groundCensus!
  const sources = [
    ...base.bundle.sectorSources,
    base.bundle.aggregateSource,
    ...[mobileDifferences, mobileDeletions, dynamicMobiles].filter(
      (source): source is NonNullable<typeof source> => source !== null,
    ),
    ...base.bundle.prototypeSources,
  ]
  return { base, options, output, census, sources }
}
export interface OwnedOriginalOverlayGroundSourcesFixtures {
  createOriginalOverlayGroundSourcesFixture: typeof createOriginalOverlayGroundSourcesFixture
  MAP: typeof MAP
  OWNER: typeof OWNER
  HELD: typeof HELD
  OFF: typeof OFF
  OUTSIDE: typeof OUTSIDE
  ADDED: typeof ADDED
}
module.exports = { createOriginalOverlayGroundSourcesFixture, MAP, OWNER, HELD, OFF, OUTSIDE, ADDED }
