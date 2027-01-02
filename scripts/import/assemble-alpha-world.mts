// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { lstat, mkdir, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { isDeepStrictEqual, parseArgs } from 'node:util'
import { decodeCritterArtId } from '@openarcanum/original-formats/art/CritterArtId'
import { originalDatPath } from '@openarcanum/original-formats/maps/OriginalDatDirectory'
import { readOriginalNativeGroundCensus } from '@openarcanum/original-formats/maps/OriginalNativeGroundCensus'
import type { ScriptManifest } from '../../@openarcanum/agate/src/shared/scripting/NodeScriptLoader'
import {
  alphaSourceProfile as sourceProfile,
  alphaGroundSourceKey,
  alphaRegions,
  alphaTravelScripts,
} from './alpha-source-profile.mts'
import { openAlphaStage } from './alpha-source-stage.mts'

type Region = (typeof alphaRegions)[keyof typeof alphaRegions]
type FileRecord = { path: string; bytes: number; sha256: string }
type RegionManifest = {
  format: unknown
  version: unknown
  sourceProfile: unknown
  sourceManifestSha256: string
  mapName: unknown
  mapListId: unknown
  bounds: unknown
  start: unknown
  files: FileRecord[]
}

const maximumFileSize = 64 * 1024 * 1024
const bindingsName = 'region-source-bindings.json'
const sha256 = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
const digest = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
const json = (value: unknown) => Buffer.from(JSON.stringify(value, null, 2) + '\n')
const object = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

async function read(root: string, name: string, expected?: FileRecord) {
  const file = path.join(root, name)
  const info = await lstat(file)
  if (
    !info.isFile() ||
    info.size > maximumFileSize ||
    (expected && info.size !== expected.bytes) ||
    (await realpath(file)) !== file
  )
    throw new Error(`Invalid candidate file ${file}`)
  const bytes = await readFile(file)
  if (bytes.length !== info.size || (expected && sha256(bytes) !== expected.sha256)) {
    throw new Error(`Candidate file changed at ${file}`)
  }
  return bytes
}

async function openRegion(directory: string, region: Region) {
  const root = await realpath(directory)
  const manifestBytes = await read(root, 'conversion-manifest.json')
  const manifest = JSON.parse(manifestBytes.toString()) as RegionManifest
  if (
    manifest?.format !== 'openarcanum-alpha-region' ||
    manifest.version !== 2 ||
    manifest.sourceProfile !== sourceProfile ||
    !digest(manifest.sourceManifestSha256) ||
    manifest.mapName !== region.name ||
    manifest.mapListId !== region.mapListId ||
    !isDeepStrictEqual(manifest.bounds, region.bounds) ||
    !isDeepStrictEqual(manifest.start, region.start) ||
    !Array.isArray(manifest.files) ||
    manifest.files.length > 20000
  ) {
    throw new Error(`Expected a converted alpha region for ${region.name}`)
  }
  const files = new Map<string, FileRecord>(),
    normalized = new Set<string>()
  for (const row of manifest.files) {
    if (
      !row ||
      typeof row.path !== 'string' ||
      row.path.includes('\\') ||
      !Number.isSafeInteger(row.bytes) ||
      row.bytes < 0 ||
      row.bytes > maximumFileSize ||
      !digest(row.sha256)
    ) {
      throw new Error('Invalid region manifest file entry')
    }
    const canonical = originalDatPath(row.path)
    const allowed =
      [region.name + '/', 'Gfx/2D/', 'Prototypes/', 'source/alpha/'].some(prefix => row.path.startsWith(prefix)) ||
      row.path === bindingsName ||
      (region === alphaRegions.town && row.path === '16086.json')
    if (!allowed || normalized.has(canonical)) throw new Error(`Unexpected or aliased region path ${row.path}`)
    normalized.add(canonical)
    files.set(row.path, row)
  }
  async function readListed(name: string) {
    const row = files.get(name)
    if (!row) throw new Error(`Region ${region.name} does not list ${name}`)
    return read(root, name, row)
  }
  const censusPath = `${region.name}/OriginalGroundCensus.json`
  const censusBytes = await readListed(censusPath)
  const census = readOriginalNativeGroundCensus(JSON.parse(censusBytes.toString()))
  if (
    census.mapName !== region.name ||
    !isDeepStrictEqual(census.loadedSectorRegion, region.bounds) ||
    census.mobileAggregate.sourceEntry !== region.aggregate.sourceEntry ||
    census.mobileAggregate.sha256 !== region.aggregate.sha256
  ) {
    throw new Error(`Region census does not match ${region.name}`)
  }
  const map: unknown = JSON.parse((await readListed(`${region.name}/Map.json`)).toString())
  if (
    !object(map) ||
    map.originalGroundCensus !== censusPath ||
    !isDeepStrictEqual(map.loadedSectorRegion, region.bounds) ||
    !isDeepStrictEqual(map.startLocation, region.start)
  )
    throw new Error(`Region map does not match ${region.name}`)
  const sources = [...census.sectors, census.mobileAggregate, ...census.prototypes].map(ref => {
    const name = `source/alpha/${alphaGroundSourceKey(ref.sourceEntry)}`,
      row = files.get(name)
    if (row?.sha256 !== ref.sha256 || row.bytes !== ref.byteLength)
      throw new Error(`Missing or changed census source ${ref.sourceEntry}`)
    return { path: name, sha256: ref.sha256, sourceEntry: ref.sourceEntry }
  })
  const bindings: unknown = JSON.parse((await readListed(bindingsName)).toString())
  if (
    !object(bindings) ||
    bindings.format !== 'openarcanum-script-bindings' ||
    bindings.version !== 1 ||
    !object(bindings.objects)
  )
    throw new Error(`Invalid script bindings for ${region.name}`)
  return {
    root,
    files,
    readListed,
    bindings: bindings.objects,
    manifestSha256: sha256(manifestBytes),
    sourceManifestSha256: manifest.sourceManifestSha256,
    groundSources: { mapId: region.name, census: { path: censusPath, sha256: sha256(censusBytes) }, sources },
  }
}

async function openTravelScripts(directory: string) {
  const root = await realpath(directory)
  const bytes = await read(root, 'manifest.json')
  const manifest = JSON.parse(bytes.toString()) as ScriptManifest
  if (
    manifest?.apiVersion !== 1 ||
    !Array.isArray(manifest.scripts) ||
    manifest.scripts.length !== alphaTravelScripts.length ||
    !Array.isArray(manifest.files)
  )
    throw new Error('Expected the compiled alpha travel script manifest')
  const files = new Map<string, string>()
  function include(name: string, hash: string, prefix: string, suffix: string) {
    if (
      typeof name !== 'string' ||
      name.includes('\\') ||
      !name.startsWith(prefix) ||
      !name.endsWith(suffix) ||
      !digest(hash) ||
      files.has(name)
    )
      throw new Error('Invalid or duplicated alpha script manifest file')
    originalDatPath(name)
    files.set(name, hash)
  }
  for (const pin of alphaTravelScripts) {
    const entry = manifest.scripts.find(row => row?.id === pin.id)
    if (
      !entry ||
      entry.realm !== 'server' ||
      typeof entry.original?.sourceEntry !== 'string' ||
      entry.original.sourceEntry.toLowerCase() !== pin.path ||
      entry.original.sha256 !== pin.sha256
    ) {
      throw new Error(`Missing compiled script from the pinned SCR for ${pin.id}`)
    }
    include(entry.source, entry.sourceSha256, 'source/', '.ts')
    include(entry.compiled, entry.sha256, 'modules/', '.cjs')
  }
  for (const file of manifest.files) include(file.path, file.sha256, 'source/', '.ts')
  return { root, files, bytes }
}

async function assemble(
  townDirectory: string,
  templeDirectory: string,
  destination: string,
  options: { scripts?: string; 'audio-source'?: string },
) {
  const town = await openRegion(townDirectory, alphaRegions.town)
  const temple = await openRegion(templeDirectory, alphaRegions.temple)
  const travelScripts = options.scripts ? await openTravelScripts(options.scripts) : undefined
  const audioStage = options['audio-source'] ? openAlphaStage(options['audio-source']) : undefined
  if (town.sourceManifestSha256 !== temple.sourceManifestSha256)
    throw new Error('Regions were converted from different source manifests')
  if (audioStage && audioStage.manifestSha256 !== town.sourceManifestSha256)
    throw new Error('Audio must come from the same stage as the regions')
  const player = JSON.parse((await town.readListed('16086.json')).toString())
  await town.readListed('Prototypes/Pc/16086.json')
  const currentAid: unknown = player?.Visual?.classes?.current?.rawId
  if (
    typeof currentAid !== 'number' ||
    !Number.isSafeInteger(currentAid) ||
    currentAid < 0 ||
    currentAid > 0xffffffff ||
    currentAid >>> 28 !== 2
  ) {
    throw new Error('The alpha preset requires an original Critter art identity')
  }
  // The ordinary alpha walk crosses one unarmed Walk cycle per tile. The
  // native motor has its own offset, load and frame-time policy.
  const walkAid = ((currentAid & ~0x7c0) | (1 << 6)) >>> 0
  const walk = decodeCritterArtId(walkAid)
  const { frameRate, frameCount } = JSON.parse(
    (await town.readListed(`Gfx/2D/${walk.resourcePath}/Meta.json`)).toString(),
  )
  if (!Number.isSafeInteger(frameRate) || frameRate <= 0 || !Number.isSafeInteger(frameCount) || frameCount <= 0) {
    throw new Error('The alpha Walk atlas is missing its original timing')
  }
  const stepDurationMs = Math.round((1000 * frameCount) / frameRate)
  if (stepDurationMs < 100 || stepDurationMs > 2000)
    throw new Error('The alpha Walk cycle is outside the ordinary movement range')
  const output = path.join(await realpath(path.dirname(destination)), path.basename(destination))
  for (const input of [town, temple, travelScripts, audioStage]) {
    if (!input) continue
    const relative = path.relative(input.root, output)
    if (relative === '' || (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative))) {
      throw new Error('Choose an output directory outside the input directories')
    }
  }
  const written = new Map<string, FileRecord>()
  await mkdir(output, { mode: 0o700 })
  async function write(name: string, bytes: Buffer) {
    const canonical = originalDatPath(name)
    const hash = sha256(bytes)
    const previous = written.get(canonical)
    if (previous) {
      if (previous.path !== name || previous.bytes !== bytes.length || previous.sha256 !== hash) {
        throw new Error(`Regions supply conflicting bytes or names for ${name}`)
      }
      return
    }
    const file = path.join(output, name)
    await mkdir(path.dirname(file), { recursive: true })
    await writeFile(file, bytes, { flag: 'wx', mode: 0o600 })
    written.set(canonical, { path: name, bytes: bytes.length, sha256: hash })
  }
  try {
    const bindings = new Map<string, Record<string, unknown>>()
    for (const region of [town, temple]) {
      for (const name of region.files.keys()) {
        if (name !== bindingsName) await write(name, await region.readListed(name))
      }
      for (const [name, slots] of Object.entries(region.bindings)) {
        if (
          !name.startsWith(region.groundSources.mapId + '/') ||
          !region.files.has(name) ||
          !object(slots) ||
          bindings.has(name)
        ) {
          throw new Error(`Invalid or conflicting original script binding ${name}`)
        }
        bindings.set(name, slots)
      }
    }
    await write(
      bindingsName,
      json({ format: 'openarcanum-script-bindings', version: 1, objects: Object.fromEntries(bindings) }),
    )
    if (travelScripts) {
      const manifestPath = 'scripts/alpha/manifest.json'
      const runtimeBindings = new Map<string, unknown>()
      for (const pin of alphaTravelScripts) {
        if (!('use' in pin)) continue
        const map = alphaRegions[pin.use.region].name
        const matching = [...bindings].filter(
          ([name, slots]) => name.startsWith(map + '/') && object(slots['1']) && slots['1'].scriptId === pin.id,
        )
        if (matching.length !== pin.use.count)
          throw new Error(`Expected ${pin.use.count} original Use attachments for ${pin.id}`)
        for (const [name, slots] of matching) runtimeBindings.set(name, { '1': slots['1'] })
      }
      for (const [name, hash] of travelScripts.files) {
        const bytes = await read(travelScripts.root, name)
        if (sha256(bytes) !== hash) throw new Error(`Alpha script build changed at ${name}`)
        await write(`scripts/alpha/${name}`, bytes)
      }
      await write(manifestPath, travelScripts.bytes)
      await write(
        'rules/ScriptModule.json',
        json({ format: 'openarcanum-script-module', version: 1, manifest: manifestPath }),
      )
      await write(
        'rules/ScriptBindings.json',
        json({ format: 'openarcanum-script-bindings', version: 1, objects: Object.fromEntries(runtimeBindings) }),
      )
    }
    await write(
      'rules/OriginalGroundSources.json',
      json({
        format: 'openarcanum-original-ground-sources',
        version: 2,
        maps: [town.groundSources, temple.groundSources],
      }),
    )
    await write(
      'rules/Travel.json',
      json({
        format: 'openarcanum-travel',
        version: 1,
        entryMapId: alphaRegions.town.name,
        maps: Object.values(alphaRegions).map(region => ({ id: region.name, mapListId: region.mapListId })),
        exits: [],
      }),
    )
    await write('rules/Movement.json', json({ format: 'openarcanum-movement', version: 1, stepDurationMs }))
    if (audioStage) {
      const sectors = [town, temple].flatMap(region =>
        region.groundSources.sources.filter(source => source.sourceEntry.endsWith('.sec')),
      )
      const { writeAlphaSectorSounds } = await import('./alpha-sector-sounds.mts')
      await writeAlphaSectorSounds(audioStage, sectors, write)
    }
    const files = [...written.keys()].sort().map(name => written.get(name)!)
    const manifest = {
      format: 'openarcanum-alpha-world',
      version: 1,
      sourceProfile,
      sourceManifestSha256: town.sourceManifestSha256,
      regionManifestSha256: { town: town.manifestSha256, temple: temple.manifestSha256 },
      files,
    }
    await writeFile(path.join(output, 'alpha-world-manifest.json'), json(manifest), { flag: 'wx', mode: 0o600 })
    console.info(`Assembled two alpha regions into ${files.length} files in ${output}`)
  } catch (error) {
    await rm(output, { recursive: true, force: true })
    throw error
  }
}

try {
  const { values } = parseArgs({
    options: {
      town: { type: 'string' },
      temple: { type: 'string' },
      out: { type: 'string' },
      scripts: { type: 'string' },
      'audio-source': { type: 'string' },
    },
  })
  if (!values.town || !values.temple || !values.out) {
    throw new Error(
      'Usage: npm run assemble:alpha-world -- --town <converted town> --temple <converted temple> --out <new directory> [--scripts <compiled alpha scripts>] [--audio-source <staged source>]',
    )
  }
  await assemble(values.town, values.temple, path.resolve(values.out), values)
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error))
  process.exitCode = 1
}
