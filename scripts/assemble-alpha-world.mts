// SPDX-License-Identifier: GPL-3.0-or-later
import {createHash} from 'node:crypto'
import {lstat, mkdir, readFile, realpath, rm, writeFile} from 'node:fs/promises'
import path from 'node:path'
import {isDeepStrictEqual, parseArgs} from 'node:util'
import {originalDatPath} from '@openarcanum/original-formats/maps/OriginalDatDirectory'
import {readOriginalNativeGroundCensus} from '@openarcanum/original-formats/maps/OriginalNativeGroundCensus'
import {alphaSourceProfile as sourceProfile, alphaGroundSourceKey, alphaRegions} from './alpha-source-profile.mts'

type Region = typeof alphaRegions[keyof typeof alphaRegions]
type FileRecord = {path:string; bytes:number; sha256:string}
type RegionManifest = {
  format:unknown; version:unknown; sourceProfile:unknown; sourceManifestSha256:string
  mapName:unknown; mapListId:unknown; bounds:unknown; start:unknown; files:FileRecord[]
}

const maximumFileSize = 64*1024*1024
const bindingsName = 'region-source-bindings.json'
const sha256 = (bytes:Uint8Array) => createHash('sha256').update(bytes).digest('hex')
const digest = (value:unknown):value is string => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
const json = (value:unknown) => Buffer.from(JSON.stringify(value,null,2)+'\n')
const object = (value:unknown):value is Record<string,unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

async function read(root:string, name:string, expected?:FileRecord) {
  const file = path.join(root,name)
  const info = await lstat(file)
  if (!info.isFile() || info.size > maximumFileSize || (expected && info.size !== expected.bytes) ||
      await realpath(file) !== file) throw new Error(`Invalid candidate file ${file}`)
  const bytes = await readFile(file)
  if (bytes.length !== info.size || (expected && sha256(bytes) !== expected.sha256)) {
    throw new Error(`Candidate file changed at ${file}`)
  }
  return bytes
}

async function openRegion(directory:string, region:Region) {
  const root = await realpath(directory)
  const manifestBytes = await read(root,'conversion-manifest.json')
  const manifest = JSON.parse(manifestBytes.toString()) as RegionManifest
  if (manifest?.format !== 'openarcanum-alpha-region' || manifest.version !== 2 ||
      manifest.sourceProfile !== sourceProfile || !digest(manifest.sourceManifestSha256) ||
      manifest.mapName !== region.name || manifest.mapListId !== region.mapListId ||
      !isDeepStrictEqual(manifest.bounds,region.bounds) || !isDeepStrictEqual(manifest.start,region.start) ||
      !Array.isArray(manifest.files) || manifest.files.length > 20000) {
    throw new Error(`Expected a converted alpha region for ${region.name}`)
  }
  const files = new Map<string,FileRecord>(), normalized = new Set<string>()
  for (const row of manifest.files) {
    if (!row || typeof row.path !== 'string' || row.path.includes('\\') ||
        !Number.isSafeInteger(row.bytes) || row.bytes < 0 || row.bytes > maximumFileSize || !digest(row.sha256)) {
      throw new Error('Invalid region manifest file entry')
    }
    const canonical = originalDatPath(row.path)
    const allowed = [region.name+'/', 'Gfx/2D/', 'Prototypes/', 'source/alpha/'].some(prefix=>row.path.startsWith(prefix)) ||
      row.path === bindingsName || (region === alphaRegions.town && row.path === '16086.json')
    if (!allowed || normalized.has(canonical)) throw new Error(`Unexpected or aliased region path ${row.path}`)
    normalized.add(canonical)
    files.set(row.path,row)
  }
  async function readListed(name:string) {
    const row = files.get(name)
    if (!row) throw new Error(`Region ${region.name} does not list ${name}`)
    return read(root,name,row)
  }
  const censusPath = `${region.name}/OriginalGroundCensus.json`
  const censusBytes = await readListed(censusPath)
  const census = readOriginalNativeGroundCensus(JSON.parse(censusBytes.toString()))
  if (census.mapName !== region.name || !isDeepStrictEqual(census.loadedSectorRegion,region.bounds) ||
      census.mobileAggregate.sourceEntry !== region.aggregate.sourceEntry || census.mobileAggregate.sha256 !== region.aggregate.sha256) {
    throw new Error(`Region census does not match ${region.name}`)
  }
  const map:unknown = JSON.parse((await readListed(`${region.name}/Map.json`)).toString())
  if (!object(map) || map.originalGroundCensus !== censusPath || !isDeepStrictEqual(map.loadedSectorRegion,region.bounds) ||
      !isDeepStrictEqual(map.startLocation,region.start)) throw new Error(`Region map does not match ${region.name}`)
  const sources = [...census.sectors,census.mobileAggregate,...census.prototypes].map(ref=>{
    const name = `source/alpha/${alphaGroundSourceKey(ref.sourceEntry)}`, row = files.get(name)
    if (row?.sha256 !== ref.sha256 || row.bytes !== ref.byteLength) throw new Error(`Missing or changed census source ${ref.sourceEntry}`)
    return {path:name,sha256:ref.sha256,sourceEntry:ref.sourceEntry}
  })
  const bindings:unknown = JSON.parse((await readListed(bindingsName)).toString())
  if (!object(bindings) || bindings.format !== 'openarcanum-script-bindings' || bindings.version !== 1 ||
      !object(bindings.objects)) throw new Error(`Invalid script bindings for ${region.name}`)
  return { root,files,readListed,bindings:bindings.objects,manifestSha256:sha256(manifestBytes),
    sourceManifestSha256:manifest.sourceManifestSha256,
    groundSources:{mapId:region.name,census:{path:censusPath,sha256:sha256(censusBytes)},sources} }
}

async function assemble(townDirectory:string, templeDirectory:string, destination:string) {
  const town = await openRegion(townDirectory,alphaRegions.town)
  const temple = await openRegion(templeDirectory,alphaRegions.temple)
  if (town.sourceManifestSha256 !== temple.sourceManifestSha256) throw new Error('Regions were converted from different source manifests')
  await town.readListed('16086.json')
  await town.readListed('Prototypes/Pc/16086.json')
  const output = path.join(await realpath(path.dirname(destination)),path.basename(destination))
  for (const region of [town,temple]) {
    const relative = path.relative(region.root,output)
    if (relative === '' || (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative))) {
      throw new Error('Choose an output directory outside both region inputs')
    }
  }
  const written = new Map<string,FileRecord>()
  await mkdir(output,{mode:0o700})
  async function write(name:string, bytes:Buffer) {
    const canonical = originalDatPath(name)
    const hash = sha256(bytes)
    const previous = written.get(canonical)
    if (previous) {
      if (previous.path !== name || previous.bytes !== bytes.length || previous.sha256 !== hash) {
        throw new Error(`Regions supply conflicting bytes or names for ${name}`)
      }
      return
    }
    const file = path.join(output,name)
    await mkdir(path.dirname(file),{recursive:true})
    await writeFile(file,bytes,{flag:'wx',mode:0o600})
    written.set(canonical,{path:name,bytes:bytes.length,sha256:hash})
  }
  try {
    const bindings = new Map<string,unknown>()
    for (const region of [town,temple]) {
      for (const name of region.files.keys()) {
        if (name !== bindingsName) await write(name,await region.readListed(name))
      }
      for (const [name,slots] of Object.entries(region.bindings)) {
        if (!name.startsWith(region.groundSources.mapId+'/') || !region.files.has(name) || !object(slots) || bindings.has(name)) {
          throw new Error(`Invalid or conflicting original script binding ${name}`)
        }
        bindings.set(name,slots)
      }
    }
    // Keep recovered attachments available for the script import stage.
    await write(bindingsName,json({format:'openarcanum-script-bindings',version:1,objects:Object.fromEntries(bindings)}))
    await write('rules/OriginalGroundSources.json',json({format:'openarcanum-original-ground-sources',version:2,
      maps:[town.groundSources,temple.groundSources]}))
    await write('rules/Travel.json',json({format:'openarcanum-travel',version:1,entryMapId:alphaRegions.town.name,
      maps:Object.values(alphaRegions).map(region=>({id:region.name,mapListId:region.mapListId})),exits:[]}))
    const files = [...written.keys()].sort().map(name=>written.get(name)!)
    const manifest = {format:'openarcanum-alpha-world',version:1,sourceProfile,sourceManifestSha256:town.sourceManifestSha256,
      regionManifestSha256:{town:town.manifestSha256,temple:temple.manifestSha256},files}
    await writeFile(path.join(output,'alpha-world-manifest.json'),json(manifest),{flag:'wx',mode:0o600})
    console.info(`Assembled two alpha regions into ${files.length} files in ${output}`)
  } catch (error) {
    await rm(output,{recursive:true,force:true})
    throw error
  }
}

try {
  const {values} = parseArgs({options:{town:{type:'string'},temple:{type:'string'},out:{type:'string'}}})
  if (!values.town || !values.temple || !values.out) {
    throw new Error('Usage: npm run assemble:alpha-world -- --town <converted town> --temple <converted temple> --out <new directory>')
  }
  await assemble(values.town,values.temple,path.resolve(values.out))
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error))
  process.exitCode = 1
}
