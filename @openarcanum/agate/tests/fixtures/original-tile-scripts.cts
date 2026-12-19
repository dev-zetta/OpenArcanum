// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored SEC script words over the shared owned byte sources.
// This module registers no tests and performs no Manager/world hydration.
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const editor =
  require('../../../asset-converter/lib/__tests__/fixtures/original-ground-census.cts') as import('../../../asset-converter/lib/__tests__/fixtures/original-ground-census.cts').OwnedOriginalGroundCensusFixtures
const native =
  require('../../../asset-converter/lib/__tests__/fixtures/original-native-ground-census.cts') as import('../../../asset-converter/lib/__tests__/fixtures/original-native-ground-census.cts').OwnedOriginalNativeGroundCensusFixtures
const overlay =
  require('./original-overlay-ground-sources.cts') as import('./original-overlay-ground-sources.cts').OwnedOriginalOverlayGroundSourcesFixtures
const writer =
  require('../../../asset-converter/dist/src/maps/OriginalRegionWriter.cjs') as typeof import('../../../asset-converter/lib/src/maps/OriginalRegionWriter.cjs')
const sectors =
  require('@openarcanum/original-formats/maps/OriginalSector') as typeof import('@openarcanum/original-formats/maps/OriginalSector')
const ground =
  require('@openarcanum/original-formats/maps/OriginalGroundArt') as typeof import('@openarcanum/original-formats/maps/OriginalGroundArt')
const { MAP } = editor
export interface OwnedTileScriptHeader {
  readonly flags: number
  readonly counters: number
  readonly scriptId: number
}
export interface OwnedTileScriptNode extends OwnedTileScriptHeader {
  readonly nodeFlags: number
  readonly location: number
  readonly next: number
}
export interface OwnedTileScriptFixtureSettings {
  readonly version?: 1 | 2 | 3
  readonly tileScripts?: readonly OwnedTileScriptNode[]
  readonly sectorScript?: OwnedTileScriptHeader | null
  readonly sectionMarker?: 0xaa0000 | 0xaa0001 | 0xaa0002
}
export interface OwnedSectorScriptFixtureSettings {
  readonly version?: 2 | 3
  readonly startLocation?: readonly [number, number]
  readonly firstSectorScript?: OwnedTileScriptHeader
  readonly secondSectorScript?: OwnedTileScriptHeader
  readonly firstTileScripts?: readonly OwnedTileScriptNode[]
  readonly secondTileScripts?: readonly OwnedTileScriptNode[]
  readonly groundOverrides?: readonly { readonly location: readonly [number, number]; readonly rawId: number }[]
  readonly tileNamesMes?: string
}
const DEFAULT_TILE_SCRIPT_NODES: readonly OwnedTileScriptNode[] = Object.freeze([
  Object.freeze({
    nodeFlags: 0x80000001,
    location: 5 * 64 + 3,
    flags: 0xfedcba98,
    counters: 0x44332211,
    scriptId: -7,
    next: 0xffffffff,
  }),
  Object.freeze({ nodeFlags: 0, location: 0, flags: 0, counters: 0, scriptId: 0, next: 0 }),
  Object.freeze({
    nodeFlags: 0x12345678,
    location: 4095,
    flags: 0xffffffff,
    counters: 0x88776655,
    scriptId: 123,
    next: 0x24681357,
  }),
])
const DEFAULT_SECTOR_SCRIPT_HEADER: OwnedTileScriptHeader = Object.freeze({
  flags: 0x91234567,
  counters: 0xa1b2c3d4,
  scriptId: -1,
})
function words(values: readonly number[]) {
  const bytes = Buffer.alloc(values.length * 4)
  values.forEach((value, index) => bytes.writeUInt32LE(value >>> 0, index * 4))
  return bytes
}
function uint(value: number) {
  if (!Number.isSafeInteger(value) || value < 0 || value > 0xffffffff) throw Error('Owned tile fixture requires DWORD')
  return value
}
function header(value: OwnedTileScriptHeader): readonly number[] {
  if (!Number.isSafeInteger(value.scriptId) || value.scriptId < -0x80000000 || value.scriptId > 0x7fffffff)
    throw Error('Owned tile fixture requires signed script ID')
  return [uint(value.flags), uint(value.counters), value.scriptId]
}
const hash = (value: Uint8Array) => createHash('sha256').update(value).digest('hex')
function createOriginalTileScriptsFixture(settings: OwnedTileScriptFixtureSettings = {}) {
  const version = settings.version ?? 2
  if (version !== 1 && version !== 2 && version !== 3)
    throw Error('Owned tile fixture requires source profile 1, 2 or 3')
  const authored: any =
    version === 1
      ? editor.createOriginalGroundCensusFixture()
      : version === 2
        ? native.createOriginalNativeGroundCensusFixture()
        : overlay.createOriginalOverlayGroundSourcesFixture({ mode: 'empty' })
  const original = authored.options.sectorSources[0],
    old = Buffer.from(original.bytes),
    parsed = sectors.parseOriginalSector(old, original.sourceEntry)
  const marker = parsed.spans.sectionMarker.offset,
    sectionMarker = settings.sectionMarker ?? 0xaa0002
  if (![0xaa0000, 0xaa0001, 0xaa0002].includes(sectionMarker))
    throw Error('Owned tile fixture requires reviewed SEC section marker')
  const nodes = settings.tileScripts ?? (sectionMarker >= 0xaa0001 ? DEFAULT_TILE_SCRIPT_NODES : [])
  if (nodes.length > 65536 || (sectionMarker === 0xaa0000 && nodes.length))
    throw Error('Owned tile fixture script census differs from section marker')
  const sectorScript =
    settings.sectorScript === undefined
      ? sectionMarker >= 0xaa0002
        ? DEFAULT_SECTOR_SCRIPT_HEADER
        : null
      : settings.sectorScript
  if (sectionMarker >= 0xaa0002 !== (sectorScript !== null))
    throw Error('Owned tile fixture sector header differs from section marker')
  const nodeBytes = nodes.map(node => {
    if (!Number.isSafeInteger(node.location) || node.location < 0 || node.location >= 4096)
      throw Error('Owned tile fixture location outside SEC')
    return words([uint(node.nodeFlags), node.location, ...header(node), uint(node.next)])
  })
  // Original source bytes retain ground/roof/static records. Only the explicit
  // script section is authored here; no SEC/object encoder invents its words.
  const sectorSource = {
    ...original,
    bytes: Buffer.concat([
      old.subarray(0, marker),
      words([sectionMarker]),
      ...(sectionMarker >= 0xaa0001 ? [words([nodes.length]), ...nodeBytes] : []),
      ...(sectorScript === null ? [] : [words(header(sectorScript))]),
      old.subarray(marker + 4),
    ]),
  }
  const options = { ...authored.options, sectorSources: [sectorSource] }
  const output =
    version === 1
      ? writer.prepareOriginalRegion({ ...options, includeGroundCensus: true })
      : version === 2
        ? writer.prepareOriginalNativeAggregateRegion(options)
        : writer.prepareOriginalNativeOverlayRegion(options)
  const sources: { sourceEntry: string; bytes: Uint8Array }[] =
    version === 1
      ? [...options.sectorSources, ...authored.bundle.mobileSources, ...authored.bundle.prototypeSources]
      : version === 2
        ? [...options.sectorSources, authored.bundle.aggregateSource, ...authored.bundle.prototypeSources]
        : authored.sources.map((row: any) => (row.sourceEntry === original.sourceEntry ? sectorSource : row))
  const dataFiles = new Map<string, Buffer>([...output.files].map(([name, bytes]) => [name, Buffer.from(bytes)]))
  const put = (name: string, value: unknown) => {
    const bytes = value instanceof Uint8Array ? Buffer.from(value) : Buffer.from(JSON.stringify(value))
    dataFiles.set(name, bytes)
    return { path: name, sha256: hash(bytes) }
  }
  const sourceDirectory = 'OriginalGround/Owned/tile-scripts',
    references = sources.map((row, index) => ({
      ...put(
        version === 1 && row.sourceEntry.endsWith('.mob')
          ? `${sourceDirectory}/${row.sourceEntry.split('/').at(-1)}`
          : `${sourceDirectory}/${index}.bin`,
        row.bytes,
      ),
      sourceEntry: row.sourceEntry,
    }))
  const census = output.groundCensus!,
    descriptor = {
      format: 'openarcanum-original-ground-sources',
      version,
      maps: [
        {
          mapId: MAP,
          ...(version === 1 ? { sourceDirectory } : {}),
          census: put(`${MAP}/OriginalGroundCensus.json`, census),
          sources: references,
        },
      ],
    }
  const descriptorPath = 'rules/OriginalGroundSources.json'
  put(descriptorPath, descriptor)
  return {
    version,
    options,
    output,
    census,
    sectorSources: [sectorSource],
    sources,
    prototypes: options.prototypes,
    dataFiles,
    descriptor,
    descriptorPath,
    references,
    sourceDirectory,
  }
}
/** Two adjacent raw SEC suppliers for actual crossing tests. The existing
 * single-sector fixture and all of its default bytes remain unchanged. The
 * additional SEC has copied owned ground/roof bytes, independently authored
 * script words and an explicit zero object footer; no static objects repeat. */
function createOriginalSectorScriptsFixture(settings: OwnedSectorScriptFixtureSettings = {}) {
  const version = settings.version ?? 2
  const authored = createOriginalTileScriptsFixture({
    version,
    tileScripts: settings.firstTileScripts ?? [],
    sectorScript: settings.firstSectorScript ?? { flags: 0, counters: 0, scriptId: 0 },
  })
  const first = authored.sectorSources[0],
    parsed = sectors.parseOriginalSector(first.bytes, first.sourceEntry)
  const nodes = settings.secondTileScripts ?? [],
    sectorScript = settings.secondSectorScript ?? { flags: 8, counters: 0x44332211, scriptId: 100 }
  if (nodes.length > 65536) throw Error('Owned adjacent fixture script census exceeds bound')
  const nodeBytes = nodes.map(node => {
    if (!Number.isSafeInteger(node.location) || node.location < 0 || node.location >= 4096)
      throw Error('Owned adjacent fixture location outside SEC')
    return words([uint(node.nodeFlags), node.location, ...header(node), uint(node.next)])
  })
  const nextX = parsed.sector.x,
    nextY = parsed.sector.y + 1
  const second = {
    sourceEntry: first.sourceEntry.replace(/\d+\.sec$/i, (BigInt(nextX) + (BigInt(nextY) << 26n)).toString() + '.sec'),
    bytes: Buffer.concat([
      Buffer.from(first.bytes).subarray(0, parsed.spans.sectionMarker.offset),
      words([0xaa0002, nodes.length]),
      ...nodeBytes,
      words(header(sectorScript)),
      words([0]),
    ]),
  }
  const sectorSources = [first, second]
  for (const edit of settings.groundOverrides ?? []) {
    const [x, y] = edit.location,
      source = sectorSources.find(row => {
        const value = sectors.parseOriginalSector(row.bytes, row.sourceEntry)
        return value.sector.x === Math.floor(y / 64) && value.sector.y === Math.floor(x / 64)
      })
    if (!source || !Number.isSafeInteger(x) || !Number.isSafeInteger(y))
      throw Error('Owned ground override is outside captured SECs')
    source.bytes.writeUInt32LE(uint(edit.rawId), 4 + ((x % 64) * 64 + (y % 64)) * 4)
  }
  const options = {
    ...authored.options,
    sectorSources,
    ...(settings.tileNamesMes ? { tileNames: ground.parseOriginalTileNames(settings.tileNamesMes) } : {}),
    loadedSectorRegion: { ...authored.options.loadedSectorRegion, width: 2 },
    startLocation: [...(settings.startLocation ?? [190, 258])] as [number, number],
  }
  const output =
    version === 2
      ? writer.prepareOriginalNativeAggregateRegion(options)
      : writer.prepareOriginalNativeOverlayRegion(options)
  const sources = [...sectorSources, ...authored.sources.filter(row => !row.sourceEntry.toLowerCase().endsWith('.sec'))]
  const dataFiles = new Map<string, Buffer>([...output.files].map(([name, bytes]) => [name, Buffer.from(bytes)]))
  const put = (name: string, value: unknown) => {
    const bytes = value instanceof Uint8Array ? Buffer.from(value) : Buffer.from(JSON.stringify(value))
    dataFiles.set(name, bytes)
    return { path: name, sha256: hash(bytes) }
  }
  const sourceDirectory = 'OriginalGround/Owned/sector-scripts',
    references = sources.map((row, index) => ({
      ...put(`${sourceDirectory}/${index}.bin`, row.bytes),
      sourceEntry: row.sourceEntry,
    }))
  const census = output.groundCensus!,
    descriptor = {
      format: 'openarcanum-original-ground-sources',
      version,
      maps: [{ mapId: MAP, census: put(`${MAP}/OriginalGroundCensus.json`, census), sources: references }],
    }
  const descriptorPath = 'rules/OriginalGroundSources.json'
  put(descriptorPath, descriptor)
  return {
    version,
    options,
    output,
    census,
    sectorSources,
    sources,
    prototypes: options.prototypes,
    dataFiles,
    descriptor,
    descriptorPath,
    references,
    sourceDirectory,
  }
}
export interface OwnedOriginalTileScriptsFixtures {
  createOriginalTileScriptsFixture: typeof createOriginalTileScriptsFixture
  createOriginalSectorScriptsFixture: typeof createOriginalSectorScriptsFixture
  MAP: typeof MAP
  DEFAULT_TILE_SCRIPT_NODES: typeof DEFAULT_TILE_SCRIPT_NODES
  DEFAULT_SECTOR_SCRIPT_HEADER: typeof DEFAULT_SECTOR_SCRIPT_HEADER
}
module.exports = {
  createOriginalTileScriptsFixture,
  createOriginalSectorScriptsFixture,
  MAP,
  DEFAULT_TILE_SCRIPT_NODES,
  DEFAULT_SECTOR_SCRIPT_HEADER,
}
