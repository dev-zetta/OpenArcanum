// SPDX-License-Identifier: GPL-3.0-or-later
import {createHash} from 'node:crypto'
import {readFileSync, realpathSync, statSync} from 'node:fs'
import {mkdir, rm, writeFile} from 'node:fs/promises'
import path from 'node:path'
import {parseArgs} from 'node:util'
import {parseArt} from '@openarcanum/original-formats/art/BinaryArt'
import {applyOriginalVisualArtPresentation, resolveOriginalVisualArt} from '@openarcanum/original-formats/art/OriginalVisualArt'
import {originalDatPath} from '@openarcanum/original-formats/maps/OriginalDatDirectory'
import {projectOriginalEntity} from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import {parseOriginalTileNames, parseOriginalFacadeNames} from '@openarcanum/original-formats/maps/OriginalGroundArt'
import {parseOriginalMapList} from '@openarcanum/original-formats/maps/OriginalMap'
import {parseOriginalPrototype, type OriginalObjectRecord} from '@openarcanum/original-formats/maps/OriginalObject'
import {parseOriginalMes} from '@openarcanum/original-formats/mes/OriginalMes'
import {buildArtAtlases, ART_ATLAS_DIRECTIONS} from '../@openarcanum/asset-converter/dist/src/art/ArtAtlas.cjs'
import {prepareOriginalNativeAggregateRegion, type OriginalRegionArtRequest} from '../@openarcanum/asset-converter/dist/src/maps/OriginalRegionWriter.cjs'
import {alphaSourceProfile as sourceProfile, alphaGroundSourceKey, alphaRegions, alphaTownUnlistedItems} from './alpha-source-profile.mts'

const artTables = ['wall/structure','wall/wallname','portal/portal','scenery/scenery','container/container',
  'item/item_ground','item/item_inven','item/item_paper','item/item_schematic','light/light','roof/roofname',
  'monster/monster','unique_npc/unique_npc']
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
const json = (value: unknown) => Buffer.from(JSON.stringify(value,null,2)+'\n')
type PinnedFile = {path:string; bytes:number; sha256:string}

function openStage(directory:string) {
  const root = realpathSync(directory)
  const filename = path.join(root,'source-manifest.json')
  const limit = 64*1024*1024
  if (statSync(filename).size > limit) throw new Error('Alpha source manifest exceeds the supported size')
  const bytes = readFileSync(filename)
  const document = JSON.parse(bytes.toString()) as {format:unknown; version:unknown; profile:unknown; files:PinnedFile[]}
  if (document?.format !== 'openarcanum-alpha-source' || document.version !== 1 || document.profile !== sourceProfile ||
      !Array.isArray(document.files) || document.files.length > 100000) throw new Error(`Expected a source manifest for ${sourceProfile}`)
  const references = new Map<string,PinnedFile>(), consumed = new Set<string>()
  for (const row of document.files) {
    if (!row || typeof row.path !== 'string' || originalDatPath(row.path) !== row.path || references.has(row.path) ||
        !Number.isSafeInteger(row.bytes) || row.bytes < 0 || !/^[a-f0-9]{64}$/.test(row.sha256)) {
      throw new Error('Invalid source manifest file entry')
    }
    references.set(row.path,row)
  }
  return {root, manifestSha256:hash(bytes), references, consumed, read(resource:string) {
    const key = originalDatPath(resource), row = references.get(key), filename = path.join(root,key)
    if (!row || row.bytes > limit) throw new Error(`Missing or oversized staged resource ${key}`)
    const stat = statSync(filename)
    if (realpathSync(filename) !== filename || !stat.isFile() || stat.size !== row.bytes) throw new Error(`Staged resource changed at ${key}`)
    const bytes = readFileSync(filename)
    if (bytes.length !== row.bytes || hash(bytes) !== row.sha256) throw new Error(`Staged resource hash differs at ${key}`)
    consumed.add(key)
    return bytes
  }}
}

function atlasRequests(requests:readonly OriginalRegionArtRequest[]) {
  const resources = new Map<string,OriginalRegionArtRequest[]>()
  for (const request of requests) {
    const existing = resources.get(request.resourcePath)
    if (existing) {
      if (originalDatPath(existing[0].sourceEntry) !== originalDatPath(request.sourceEntry)) throw new Error(`Conflicting ART sources for ${request.resourcePath}`)
      existing.push(request)
    } else resources.set(request.resourcePath,[request])
  }
  return resources
}

async function convert(directory:string, out:string, region:typeof alphaRegions[keyof typeof alphaRegions]) {
  const stage = openStage(directory)
  const output = path.join(realpathSync(path.dirname(out)),path.basename(out))
  const withinSource = path.relative(stage.root,output)
  if (withinSource === '' || (!withinSource.startsWith(`..${path.sep}`) && withinSource !== '..' && !path.isAbsolute(withinSource))) {
    throw new Error('Choose an output directory outside the staged source tree')
  }
  const names = [...stage.references.keys()].sort()
  const prototypes = new Map<number,OriginalObjectRecord>()
  for (const key of names.filter(name=>/^proto\/[^/]+\.pro$/.test(name))) {
    const record = parseOriginalPrototype(stage.read(key),key)
    if (prototypes.has(record.prototype)) throw new Error(`Duplicate original prototype ${record.prototype} at ${key}`)
    prototypes.set(record.prototype,record)
  }

  const mes = new Map(artTables.map(name=>{
    const key = `art/${name}.mes`
    return [key,parseOriginalMes(stage.read(key))]
  }))
  const visualOptions = {mes,missingArt:stage.read('art/missing.dat')}
  const art = new Map<number,ReturnType<typeof resolveOriginalVisualArt>>()
  const {name:mapName,bounds,start,aggregate} = region
  const mapPrefix = `maps/${mapName.toLowerCase()}/`
  const mapSource = (key:string) => ({sourceEntry:`Arcanum/maps/${mapName}/${key.slice(mapPrefix.length)}`,bytes:stage.read(key)})
  const sectorSources = []
  for (let x=bounds.x;x<bounds.x+bounds.width;x++) {
    for (let y=bounds.y;y<bounds.y+bounds.height;y++) sectorSources.push(mapSource(`${mapPrefix}${(BigInt(x)<<26n)|BigInt(y)}.sec`))
  }
  const geometry = {sourceProfile,mapName,registry:parseOriginalMapList(stage.read('rules/maplist.mes')),
    propertiesSource:mapSource(`${mapPrefix}map.prp`), sectorSources, prototypes, loadedSectorRegion:bounds, startLocation:start,
    tileNames:parseOriginalTileNames(stage.read('art/tile/tilename.mes')), facadeNames:parseOriginalFacadeNames(stage.read('art/facade/facadename.mes')),
    resolveArt(rawId:number) {
      const cached = art.get(rawId)
      if (cached) return cached
      const identity = resolveOriginalVisualArt(rawId,visualOptions)
      const source = parseArt(stage.read(identity.sourceEntry),identity.sourceEntry,{trailingData:'preserve'})
      const result = applyOriginalVisualArtPresentation(identity,{sourceFlags:source.header.flags,storedRotations:source.storedRotations,
        framesPerRotation:source.header.framesPerRotation,paletteSlots:source.palettes.map(row=>row.slot),sourceSha256:source.sha256})
      art.set(rawId,result)
      return result
    }}
  if (stage.references.get(aggregate.stagedPath)?.sha256 !== aggregate.sha256) {
    throw new Error(`Restage the original installation with the reviewed native mobile aggregate at ${aggregate.sourceEntry}`)
  }
  const aggregateSource = {sourceEntry:aggregate.sourceEntry, bytes:stage.read(aggregate.stagedPath)}
  const candidate = prepareOriginalNativeAggregateRegion({...geometry, aggregateSource,
    reviewedUnlistedItems:region === alphaRegions.town ? alphaTownUnlistedItems : []})
  const census = candidate.groundCensus
  if (!census) throw new Error('Expected a source census for the converted region')
  const map = geometry.registry.maps.find(row=>row.name === mapName)
  if (map?.registryKey !== region.mapListId) throw new Error(`Original map list ID differs for ${mapName}`)

  const requests = [...candidate.artRequests]
  const playerFiles = new Map<string,Buffer>()
  if (region === alphaRegions.town) {
    const pc = prototypes.get(16086)
    if (!pc || pc.type !== 'Pc') throw new Error('Missing original PC prototype 16086')
    const {relativePath,document} = projectOriginalEntity(pc,pc,{mapName,prototype:true,
      resolveArt:rawId=>geometry.resolveArt(rawId).visual})
    const current = pc.fields.CURRENT_AID
    if (typeof current !== 'number' || current >>> 28 !== 2) throw new Error('PC prototype 16086 must have original Critter art')
    // Only replace the five animation bits. Keep the original body and equipment selectors.
    const animations = [0,1,6].map(animation=>((current & ~0x7c0) | (animation << 6)) >>> 0)
    for (const rawId of new Set([current,...animations])) {
      const resolved = geometry.resolveArt(rawId)
      const source = resolved.provenance.sourceArt as {storedRotations:number}
      if (source.storedRotations !== 8) throw new Error(`Expected eight PC rotations in ${resolved.sourceEntry}`)
      requests.push({...resolved,rawId})
    }
    const player = structuredClone(document)
    player.Base.location = [...start]
    player.Critter = {...player.Critter,inventory:[],inventoryIndex:0,inventorySource:0}
    playerFiles.set(relativePath,json(document))
    playerFiles.set('16086.json',json(player))
    playerFiles.set(`source/alpha/${pc.sourceEntry}`,stage.read(pc.sourceEntry))
  }

  const groups = atlasRequests(requests), files:PinnedFile[] = []
  await mkdir(output,{mode:0o700})
  async function write(name:string, bytes:Uint8Array) {
    originalDatPath(name)
    const filename = path.join(output,name)
    await mkdir(path.dirname(filename),{recursive:true})
    await writeFile(filename,bytes,{flag:'wx',mode:0o600})
    files.push({path:name,bytes:bytes.byteLength,sha256:hash(bytes)})
  }
  try {
    for (const [name,bytes] of candidate.files) await write(name,bytes)
    for (const [name,bytes] of playerFiles) await write(name,bytes)
    await write('region-source-bindings.json',json(candidate.entities.bindings))
    for (const ref of [...census.sectors,census.mobileAggregate,...census.prototypes]) {
      const key = alphaGroundSourceKey(ref.sourceEntry)
      const bytes = stage.read(key)
      if (ref.sha256 !== hash(bytes)) throw new Error(`Ground census source changed at ${ref.sourceEntry}`)
      await write(`source/alpha/${key}`,bytes)
    }
    const artwork = []
    for (const [resource,requests] of groups) {
      const sourceEntry = requests[0].sourceEntry
      const dynamic = requests.some(request=>request.provenance && (request.provenance as {dynamic?:boolean}).dynamic === true)
      const atlas = buildArtAtlases(stage.read(sourceEntry),sourceEntry,resource,{trailingData:'preserve',...(dynamic?{missingPalette:'fallback-zero'}:{})})
      for (const request of requests) {
        const provenance = request.provenance as {presentation?:{physicalPalette:number; physicalRotation:number}}|undefined
        const palette = provenance?.presentation?.physicalPalette ?? request.visual.palette ?? 0
        const direction = ART_ATLAS_DIRECTIONS[provenance?.presentation?.physicalRotation ?? 0]
        const frame = request.visual.frame ?? 0
        const sheet = atlas.sheets.find(row=>row.paletteSlot===palette && row.direction===direction)
        if (!sheet?.stage.frames[`${resource}/${palette}/${direction}/${frame}`] ||
            (request.visual.type==='Facade' && !(atlas.source.flags&8))) {
          throw new Error(`ART ${sourceEntry} is missing the requested ${palette}/${direction}/${frame} presentation`)
        }
      }
      const prefix = `Gfx/2D/${resource}`
      await write(`${prefix}/Meta.json`,json(atlas.meta))
      for (const sheet of atlas.sheets) {
        const stem = `${prefix}/${sheet.paletteSlot}/${sheet.direction}`
        await write(`${stem}/Stage.json`,json(sheet.stage))
        await write(`${stem}/Sprite.png`,sheet.png)
      }
      artwork.push({resource,source:atlas.source,sheets:atlas.sheets.length})
    }
    const manifest = {format:'openarcanum-alpha-region',version:2,sourceProfile,sourceManifestSha256:stage.manifestSha256,
      mapName,mapListId:map.registryKey,bounds,start,decodedMobiles:census.mobileAggregate.recordCount,geometryFiles:candidate.files.size,
      sources:[...stage.consumed].sort().map(key=>stage.references.get(key)), artwork,files}
    await writeFile(path.join(output,'conversion-manifest.json'),json(manifest),{flag:'wx',mode:0o600})
    console.info(`Converted ${mapName} into ${files.length} files with ${artwork.length} ART sources in ${output}`)
  } catch(error) {
    await rm(output,{recursive:true,force:true})
    throw error
  }
}

try {
  const {values} = parseArgs({options:{source:{type:'string'},out:{type:'string'},map:{type:'string'}}})
  if (!values.source || !values.out || (values.map !== 'temple' && values.map !== 'town')) {
    throw new Error('Usage: npm run convert:alpha-region -- --source <staged source> --out <new directory> --map temple|town')
  }
  await convert(values.source,path.resolve(values.out),alphaRegions[values.map])
} catch(error) {
  console.error(error instanceof Error ? error.message : String(error))
  process.exitCode = 1
}
