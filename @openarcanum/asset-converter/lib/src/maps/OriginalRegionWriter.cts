// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import { parseOriginalMapProperties, type OriginalMapList } from './OriginalMap.cjs'
import { parseOriginalSector, type OriginalSector } from './OriginalSector.cjs'
import type { OriginalObjectRecord } from './OriginalObject.cjs'
import {
  prepareOriginalEntityRegionFromCensus,
  parseOriginalMobileCensus,
  parseOriginalAggregateMobileCensus,
  originalMobileStateCensus,
  type OriginalMobileCensus,
  type OriginalEntitySource,
  type OriginalEntityRegion,
  type ReviewedUnlistedOriginalItem,
} from './OriginalEntityProjection.cjs'
import { prepareOriginalGroundCensus, type OriginalGroundCensus } from './OriginalGroundCensus.cjs'
import { prepareOriginalNativeGroundCensus, type OriginalNativeGroundCensus } from './OriginalNativeGroundCensus.cjs'
import {
  prepareOriginalMobileState,
  type OriginalMobileState,
  type OriginalMobileStateOptions,
} from './OriginalMobileState.cjs'
import { prepareOriginalOverlayGroundCensus, type OriginalOverlayGroundCensus } from './OriginalOverlayGroundCensus.cjs'
import {
  resolveOriginalGroundArt,
  type OriginalGroundProjection,
  type OriginalTileNames,
  type OriginalFacadeNames,
} from './OriginalGroundArt.cjs'

export interface OriginalRegionArtResolution {
  readonly sourceEntry: string
  readonly resourcePath: string
  readonly visual: Readonly<Record<string, unknown>>
  readonly provenance: unknown
}
export interface OriginalRegionOptions {
  readonly sourceProfile: string
  readonly mapName: string
  readonly registry: OriginalMapList
  readonly propertiesSource: OriginalEntitySource
  readonly sectorSources: readonly OriginalEntitySource[]
  /** Complete map MOB inventory, before the spatial/ownership selection. */
  readonly mobileSources: readonly OriginalEntitySource[]
  readonly expectedMobileEntries: readonly string[]
  readonly prototypes: ReadonlyMap<number, OriginalObjectRecord>
  /** Explicit source-bound exceptions preserve unlisted items without granting
   * reciprocal inventory membership or changing their stored state. */
  readonly reviewedUnlistedItems?: readonly ReviewedUnlistedOriginalItem[]
  readonly loadedSectorRegion: OriginalEntityRegion
  /** Explicit development placement. Original MapList starting point is retained
   * independently in provenance and is never moved into a convenient sector. */
  readonly startLocation: readonly [number, number]
  readonly tileNames: OriginalTileNames
  readonly facadeNames: OriginalFacadeNames
  readonly resolveArt: (rawId: number) => OriginalRegionArtResolution
  /** Optional source metadata only; no source bytes or runtime order grant. */
  readonly includeGroundCensus?: boolean
}
export type OriginalNativeAggregateRegionOptions = Omit<
  OriginalRegionOptions,
  'mobileSources' | 'expectedMobileEntries' | 'includeGroundCensus'
> & {
  /** The existing native payload is parsed directly, with no MOB reconstruction. */
  readonly aggregateSource: OriginalEntitySource
}
export type OriginalNativeOverlayRegionOptions = OriginalNativeAggregateRegionOptions &
  Pick<OriginalMobileStateOptions, 'mobileDifferences' | 'mobileDeletions' | 'mapPatch' | 'dynamicMobiles'> & {
    /** Explicit supplied-input scope; this is not proof of installed absence. */
    readonly staticDifferences: { readonly status: 'absent' }
  }
export interface OriginalRegionArtRequest {
  readonly rawId: number
  readonly sourceEntry: string
  readonly resourcePath: string
  readonly visual: Readonly<Record<string, unknown>>
  readonly provenance: unknown
}
export interface OriginalRegionOutput<Census = OriginalGroundCensus> {
  readonly files: ReadonlyMap<string, Buffer>
  readonly report: Readonly<Record<string, unknown>>
  readonly artRequests: readonly OriginalRegionArtRequest[]
  readonly sectors: readonly OriginalSector[]
  readonly entities: ReturnType<typeof prepareOriginalEntityRegionFromCensus>
  readonly groundCensus?: Census
  readonly mobileState?: OriginalMobileState
}
type CommonRegionOptions = Omit<
  OriginalRegionOptions,
  'mobileSources' | 'expectedMobileEntries' | 'includeGroundCensus'
>
type CensusOptions = Omit<Parameters<typeof prepareOriginalGroundCensus>[0], 'mobileCensus' | 'expectedMobileEntries'>
interface RegionMobileInput<Census> {
  readonly census: OriginalMobileCensus
  readonly sources: readonly OriginalEntitySource[]
  prepareCensus(options: CensusOptions): Census | undefined
}
const sha = (value: Uint8Array | string) => createHash('sha256').update(value).digest('hex')
const json = (value: unknown) => Buffer.from(JSON.stringify(value, null, 2) + '\n')
const integer = (value: number, min = 0, max = 0xffffffff) =>
  Number.isSafeInteger(value) && value >= min && value <= max
const relativePath = (value: string) =>
  typeof value === 'string' &&
  value.length > 0 &&
  value.length <= 1024 &&
  !/[\\:\x00-\x1f\x7f]/.test(value) &&
  value.split('/').every(part => part && part !== '.' && part !== '..')
const invalid = (detail: string): never => {
  throw new Error(`Original region conversion: ${detail}`)
}
const overlayKeys = ['mobileDifferences', 'mobileDeletions', 'mapPatch', 'dynamicMobiles', 'staticDifferences'] as const

/** Converts complete source records into a bounded region at its original map
 * identity and coordinates. It has no filesystem side effects. ART requests
 * must be verified/exported by the caller before publishing a runtime module. */
export function prepareOriginalRegion(options: OriginalRegionOptions): OriginalRegionOutput {
  if (Object.hasOwn(options, 'aggregateSource') || overlayKeys.some(key => Object.hasOwn(options, key)))
    invalid('editor MOB and native aggregate/overlay inputs cannot be mixed')
  if (options.includeGroundCensus !== undefined && typeof options.includeGroundCensus !== 'boolean')
    invalid('invalid ground census option')
  return prepareRegion<OriginalGroundCensus>(options, prefix => {
    for (const source of options.mobileSources)
      if (!source.sourceEntry.startsWith(prefix) || source.sourceEntry.slice(prefix.length).includes('/'))
        invalid('MOB source is outside the original map')
    return {
      census: parseOriginalMobileCensus(options.mobileSources, options.expectedMobileEntries),
      sources: options.mobileSources,
      prepareCensus: facts =>
        options.includeGroundCensus
          ? prepareOriginalGroundCensus({
              ...facts,
              // Preserve the editor wrapper's source reparse at its original point,
              // after projection callbacks and before metadata/output publication.
              mobileCensus: parseOriginalMobileCensus(options.mobileSources, options.expectedMobileEntries),
              expectedMobileEntries: options.expectedMobileEntries,
            })
          : undefined,
    }
  })
}

/** A distinct source profile over one existing native aggregate. Projected
 * paths retain their GUID/type/LOCATION formula; identities and fields come
 * only from this stream. The native source census is always emitted. */
export function prepareOriginalNativeAggregateRegion(
  options: OriginalNativeAggregateRegionOptions,
): OriginalRegionOutput<OriginalNativeGroundCensus> {
  if (
    ['mobileSources', 'expectedMobileEntries', 'includeGroundCensus', ...overlayKeys].some(key =>
      Object.hasOwn(options, key),
    )
  )
    invalid('editor MOB and native aggregate/overlay inputs cannot be mixed')
  return prepareRegion<OriginalNativeGroundCensus>(options, () => {
    const aggregateSource = options.aggregateSource,
      parsed = parseOriginalAggregateMobileCensus(aggregateSource)
    if (!relativePath(parsed.aggregate.sourceEntry)) invalid('invalid aggregate source entry')
    // Own the exact supplier snapshot before any opaque ART callback runs.
    // Native source metadata must describe these bytes, not later caller edits.
    const source = Object.freeze({
      sourceEntry: parsed.aggregate.sourceEntry,
      bytes: Buffer.from(aggregateSource.bytes),
    })
    if (source.bytes.length !== parsed.aggregate.source.length || sha(source.bytes) !== parsed.aggregate.sourceSha256)
      invalid('aggregate supplier changed during parse')
    return {
      census: parsed.census,
      sources: Object.freeze([source]),
      prepareCensus: facts => prepareOriginalNativeGroundCensus({ ...facts, mobileAggregate: parsed.aggregate }),
    }
  })
}

/** A separate source-only import profile applies MD, DES and MDY before
 * ownership/geometry selection. It preserves creation records and their exact
 * bytes separately from changed fields. Every supplier is snapshotted before
 * ART callbacks; v1/v2 base profiles remain unchanged and cannot absorb these
 * options accidentally. Native VFS/bootstrap order remains a separate proof. */
export function prepareOriginalNativeOverlayRegion(
  options: OriginalNativeOverlayRegionOptions,
): OriginalRegionOutput<OriginalOverlayGroundCensus> {
  if (['mobileSources', 'expectedMobileEntries', 'includeGroundCensus'].some(key => Object.hasOwn(options, key)))
    invalid('editor MOB and native overlay inputs cannot be mixed')
  const staticScope = options.staticDifferences
  if (
    !staticScope ||
    types.isProxy(staticScope) ||
    Reflect.ownKeys(staticScope).length !== 1 ||
    Object.getOwnPropertyDescriptor(staticScope, 'status')?.value !== 'absent'
  )
    invalid('sector differences require explicit absent input scope')
  const typedArray = Object.getPrototypeOf(Uint8Array.prototype) as object
  const length = Object.getOwnPropertyDescriptor(typedArray, 'byteLength')!.get!,
    offset = Object.getOwnPropertyDescriptor(typedArray, 'byteOffset')!.get!,
    backing = Object.getOwnPropertyDescriptor(typedArray, 'buffer')!.get!
  const snapshot = (source: OriginalEntitySource): OriginalEntitySource => {
    if (!source || typeof source !== 'object' || types.isProxy(source)) return invalid('nonproxy source data required')
    const name = Object.getOwnPropertyDescriptor(source, 'sourceEntry'),
      payload = Object.getOwnPropertyDescriptor(source, 'bytes')
    if (
      !name ||
      !Object.hasOwn(name, 'value') ||
      typeof name.value !== 'string' ||
      !payload ||
      !Object.hasOwn(payload, 'value') ||
      types.isProxy(payload.value) ||
      !(payload.value instanceof Uint8Array)
    )
      return invalid('source requires own sourceEntry and bytes data')
    const size = length.call(payload.value) as number
    if (size > 64 * 1024 * 1024) return invalid('source supplier exceeds byte bound')
    return Object.freeze({
      sourceEntry: name.value,
      bytes: Buffer.from(
        Buffer.from(backing.call(payload.value) as ArrayBuffer, offset.call(payload.value) as number, size),
      ),
    })
  }
  const optional = (source: OriginalEntitySource | null): OriginalEntitySource | null =>
    source === null ? null : snapshot(source)
  const propertiesSource = snapshot(options.propertiesSource),
    sectorSources = Object.freeze(options.sectorSources.map(snapshot))
  const aggregateSource = snapshot(options.aggregateSource),
    mobileDifferences = optional(options.mobileDifferences),
    mobileDeletions = optional(options.mobileDeletions),
    dynamicMobiles = optional(options.dynamicMobiles)
  const state = prepareOriginalMobileState({
    aggregateSource,
    mobileDifferences,
    mobileDeletions,
    dynamicMobiles,
    mapPatch: options.mapPatch,
    prototypes: options.prototypes,
  })
  const prototypes = new Map(state.prototypes.map(row => [row.prototype, row]))
  const output = prepareRegion<OriginalOverlayGroundCensus>(
    { ...options, propertiesSource, sectorSources, prototypes },
    () => ({
      census: originalMobileStateCensus(state),
      sources: [aggregateSource, mobileDifferences, mobileDeletions, dynamicMobiles].filter(
        (source): source is OriginalEntitySource => source !== null,
      ),
      prepareCensus: facts =>
        prepareOriginalOverlayGroundCensus({ ...facts, mobileState: state, staticDifferences: { status: 'absent' } }),
    }),
  )
  return { ...output, mobileState: state }
}

/** Shared geometry/ART/file emission. Profile-specific wrappers supply a
 * complete parsed census, truthful source inventory and exact census factory. */
function prepareRegion<Census>(
  options: CommonRegionOptions,
  prepareMobile: (prefix: string) => RegionMobileInput<Census>,
): OriginalRegionOutput<Census> {
  const { mapName, loadedSectorRegion: region, startLocation: start } = options
  if (
    !/^[a-z][a-z0-9._:-]{0,127}$/.test(options.sourceProfile) ||
    !mapName ||
    /[/\\\x00-\x1f\x7f]/.test(mapName) ||
    mapName === '.' ||
    mapName === '..' ||
    !options.registry ||
    !Array.isArray(options.registry.maps)
  )
    invalid('invalid source profile/map registry')
  const definition = options.registry.maps.find(row => row.name === mapName)
  if (!definition || options.registry.maps.filter(row => row.name === mapName).length !== 1)
    invalid('map is absent or ambiguous in the original registry')
  const properties = parseOriginalMapProperties(options.propertiesSource.bytes, options.propertiesSource.sourceEntry)
  const prefix = options.propertiesSource.sourceEntry.replaceAll('\\', '/').replace(/map\.prp$/i, '')
  if (!prefix.endsWith(`/maps/${mapName}/`) || prefix === options.propertiesSource.sourceEntry)
    invalid('PRP path does not match the original registry name')
  if (
    !region ||
    ![region.x, region.y, region.width, region.height].every(value => integer(value)) ||
    region.width < 1 ||
    region.height < 1 ||
    region.x + region.width > properties.width ||
    region.y + region.height > properties.height ||
    region.width * region.height > 4096
  )
    invalid('invalid loaded sector rectangle')
  if (
    !Array.isArray(start) ||
    start.length !== 2 ||
    !start.every(value => integer(value)) ||
    start[0] < region.x * 64 ||
    start[1] < region.y * 64 ||
    start[0] >= (region.x + region.width) * 64 ||
    start[1] >= (region.y + region.height) * 64
  )
    invalid('development start is outside declared geometry')
  if (!Array.isArray(options.sectorSources) || options.sectorSources.length !== region.width * region.height)
    invalid('declared region requires every exact source sector')
  const sectors: OriginalSector[] = [],
    coordinates = new Set<string>(),
    sources = new Set<string>()
  for (const source of options.sectorSources) {
    if (!source.sourceEntry.startsWith(prefix) || source.sourceEntry.slice(prefix.length).includes('/'))
      invalid('SEC source is outside the declared original map')
    if (sources.has(source.sourceEntry)) invalid('duplicate SEC source')
    sources.add(source.sourceEntry)
    const sector = parseOriginalSector(source.bytes, source.sourceEntry),
      x = sector.sector.y,
      y = sector.sector.x
    if (
      x < region.x ||
      y < region.y ||
      x >= region.x + region.width ||
      y >= region.y + region.height ||
      coordinates.has(`${x},${y}`)
    )
      invalid('SEC identity is outside the declared region or duplicated')
    coordinates.add(`${x},${y}`)
    sectors.push(sector)
  }
  sectors.sort((a, b) => a.sector.x - b.sector.x || a.sector.y - b.sector.y)
  const mobileInput = prepareMobile(prefix)
  const files = new Map<string, Buffer>(),
    art = new Map<string, OriginalRegionArtRequest>()
  const add = (name: string, data: Buffer) => {
    if (!relativePath(name) || files.has(name)) invalid(`invalid or duplicate output path ${name}`)
    files.set(name, data)
  }
  const rememberArt = (rawId: number, result: OriginalRegionArtResolution): Readonly<Record<string, unknown>> => {
    if (
      !integer(rawId) ||
      !result ||
      !relativePath(result.sourceEntry) ||
      !/\.art$/i.test(result.sourceEntry) ||
      !relativePath(result.resourcePath) ||
      !result.visual ||
      typeof result.visual !== 'object' ||
      Array.isArray(result.visual) ||
      typeof result.visual.type !== 'string'
    )
      invalid('art resolver returned an invalid identity')
    const request = {
      ...result,
      rawId,
      visual: structuredClone(result.visual),
      provenance: structuredClone(result.provenance),
    }
    const key = JSON.stringify([rawId, result.sourceEntry, result.resourcePath, result.visual])
    if (!art.has(key)) art.set(key, Object.freeze(request))
    return structuredClone(result.visual)
  }
  const entityOutput = prepareOriginalEntityRegionFromCensus({
    mapName,
    loadedSectorRegion: region,
    census: mobileInput.census,
    prototypes: options.prototypes,
    includeNonSpatialInventory: true,
    reviewedUnlistedItems: options.reviewedUnlistedItems,
    statics: sectors.flatMap(sector =>
      sector.objects.map(record => ({ record, context: { sector: sector.sector, ordinal: record.ordinal } })),
    ),
    resolveArt: rawId => rememberArt(rawId, options.resolveArt(rawId)),
  })
  for (const file of entityOutput.files) add(file.relativePath, Buffer.from(file.contents))
  const ground: { sector: string; cells: OriginalGroundProjection[] }[] = []
  let groundStartBlocked: boolean | undefined
  for (const sector of sectors) {
    const cells = sector.groundAids.map((rawId, ordinal) =>
      resolveOriginalGroundArt(rawId, {
        tileNames: options.tileNames,
        facadeNames: options.facadeNames,
        sectorBlocked: !!(sector.blockMask && sector.blockMask[ordinal >>> 5]! & (1 << (ordinal & 31))),
        source: { entry: sector.sourceEntry, offset: sector.spans.ground!.offset + ordinal * 4, ordinal },
      }),
    )
    ground.push({ sector: sector.sourceEntry, cells })
    for (const cell of cells) rememberArt(cell.rawId, { ...cell, visual: { ...cell.visual } })
    // Source arrays remain original y/x order. Sector.load transposes them once.
    const tiles = Array.from({ length: 64 }, (_, y) =>
      Array.from({ length: 64 }, (_, x) => {
        const cell = cells[y * 64 + x]!,
          decoded = cell.decoded.fields
        const tile = {
          ...cell.visual,
          outdoor: decoded.outdoor === 1,
          blocked: cell.blocking.grounded,
          originalArtId: cell.rawId,
          originalBlocking: { ...cell.blocking },
        }
        if (sector.sector.y * 64 + y === start[0] && sector.sector.x * 64 + x === start[1])
          groundStartBlocked = tile.blocked
        return tile
      }),
    )
    const roof = Array.from({ length: 16 }, (_, y) =>
      Array.from({ length: 16 }, (_, x) => {
        const rawId = sector.roof.aids?.[y * 16 + x]
        if (rawId === undefined || rawId === 0xffffffff) return null
        if (rawId >>> 28 !== 10) invalid('roof cell has a non-roof ART identity')
        const resource = rememberArt(rawId, options.resolveArt(rawId)),
          frame = (rawId >>> 14) & 31,
          flipped = !!(rawId & 1)
        return { rawId, resource, fill: !!(rawId & 0x2000), fade: !!(rawId & 0x1000), piece: frame + (flipped ? 9 : 0) }
      }),
    )
    const lights = sector.lights.map(light => ({
      resource: rememberArt(light.artId, options.resolveArt(light.artId)),
      rawId: light.artId,
      location: [light.location.y, light.location.x],
      offset: [light.offset.x, light.offset.y],
      flags: light.flags,
      rgb: [light.color.red, light.color.green, light.color.blue],
      color: `rgba(${light.color.red}, ${light.color.green}, ${light.color.blue}, 1)`,
      tintColor: light.tintColor,
      palette: light.palette,
      objectId: ((BigInt(light.objectHandle.high) << 32n) | BigInt(light.objectHandle.low)).toString(),
    }))
    add(`${mapName}/Sector/${sector.sector.y}/${sector.sector.x}/Sector.json`, json({ tiles, roofs: roof, lights }))
  }
  if (groundStartBlocked !== false)
    invalid('development start lacks clear original ground; host must also validate object occupancy')
  const groundCensus = mobileInput.prepareCensus({
    mapName,
    sourceMapDirectory: prefix,
    loadedSectorRegion: region,
    sectors,
    prototypes: options.prototypes,
    projectedEntities: entityOutput.entities,
    reviewedUnlistedItems: options.reviewedUnlistedItems,
  })
  const censusPath = `${mapName}/OriginalGroundCensus.json`
  if (groundCensus) add(censusPath, json(groundCensus))
  add(
    `${mapName}/Map.json`,
    json({
      width: properties.height,
      height: properties.width,
      startLocation: [...start],
      loadedSectorRegion: { ...region },
      nonSpatialEntities: [...entityOutput.nonSpatialEntities],
      ...(groundCensus ? { originalGroundCensus: censusPath } : {}),
    }),
  )
  const inputInventory = [options.propertiesSource, ...options.sectorSources, ...mobileInput.sources]
    .map(source => ({
      sourceEntry: source.sourceEntry,
      byteLength: source.bytes.byteLength,
      sha256: sha(source.bytes),
    }))
    .sort((a, b) => (a.sourceEntry < b.sourceEntry ? -1 : a.sourceEntry > b.sourceEntry ? 1 : 0))
  const report = {
    format: 'openarcanum-original-region',
    version: 1,
    sourceProfile: options.sourceProfile,
    status: 'geometry-candidate-requires-art-and-host-validation',
    originalMap: definition,
    registry: { sourceEntry: options.registry.sourceEntry, sha256: options.registry.sha256 },
    properties,
    loadedSectorRegion: { ...region },
    developmentStartLocation: [...start],
    startValidation: 'ground-only; host validates occupancy',
    sourceFiles: inputInventory,
    entities: entityOutput.report,
    ...(groundCensus ? { groundCensus } : {}),
    ground: ground.map(row => ({ sourceEntry: row.sector, cells: row.cells })),
    sectorEvents: sectors.map(sector => ({
      sourceEntry: sector.sourceEntry,
      tileScripts: sector.tileScripts,
      sectorScript: sector.sectorScript,
      metadata: sector.metadata,
      runtimeSupport: 'retained as evidence; tile/sector event execution is not installed',
    })),
    lighting: 'Original lights and metadata preserved; dynamic ambient schemes require separate implementation',
    outputs: [...files].map(([relativePath, bytes]) => ({
      relativePath,
      byteLength: bytes.length,
      sha256: sha(bytes),
    })),
  }
  return {
    files,
    report,
    artRequests: Object.freeze([...art.values()]),
    sectors: Object.freeze(sectors),
    entities: entityOutput,
    ...(groundCensus ? { groundCensus } : {}),
  }
}
