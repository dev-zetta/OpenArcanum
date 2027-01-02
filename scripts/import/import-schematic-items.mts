// SPDX-License-Identifier: GPL-3.0-or-later
import * as fs from 'node:fs/promises'
import { constants } from 'node:fs'
import * as path from 'node:path'
import { createHash } from 'node:crypto'
import Module, { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { publishArtFiles } from './import-art.mts'
import type { OriginalInventoryRecipeDocument } from '../../@openarcanum/agate/dist-types/server/authority/OriginalInventoryRecipeContent'
import type { OriginalObjectRecord } from '@openarcanum/original-formats/maps/OriginalObject'
import type { OriginalSchematic } from '@openarcanum/original-formats/mes/OriginalSchematic'
import type { OriginalObjectLightDocument } from '../../@openarcanum/agate/dist-types/server/authority/OriginalObjectLightContent'
const require = createRequire(import.meta.url),
  StreamZip = require('node-stream-zip') as typeof import('node-stream-zip')
const { buildArtAtlases } =
  require('../../@openarcanum/asset-converter/dist/src/art/ArtAtlas.cjs') as typeof import('../../@openarcanum/asset-converter/lib/src/art/ArtAtlas.cjs')
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const hash = (v: Uint8Array) => createHash('sha256').update(v).digest('hex'),
  json = (v: unknown) => Buffer.from(JSON.stringify(v, null, 2) + '\n')
function check(value: unknown, message: string): asserts value {
  if (!value) throw Error('Schematic item import: ' + message)
}
function relative(value: unknown): asserts value is string {
  check(
    typeof value === 'string' &&
      value.length > 0 &&
      value.length <= 1024 &&
      !/[\\:\x00-\x1f\x7f]/.test(value) &&
      value.split('/').every(p => p && p !== '.' && p !== '..'),
    'bounded relative source path required',
  )
}
type Api = {
  loadOriginalInventoryRecipes: typeof import('../../@openarcanum/agate/dist-types/server/authority/OriginalInventoryRecipeContent').loadOriginalInventoryRecipes
  loadOriginalMerchantBuyContent: typeof import('../../@openarcanum/agate/dist-types/server/authority/OriginalMerchantBuyContent').loadOriginalMerchantBuyContent
  loadOriginalObjectLightContent: typeof import('../../@openarcanum/agate/dist-types/server/authority/OriginalObjectLightContent').loadOriginalObjectLightContent
  parseOriginalPrototype: typeof import('@openarcanum/original-formats/maps/OriginalObject').parseOriginalPrototype
  parseOriginalMesTextMode: typeof import('@openarcanum/original-formats/mes/OriginalMes').parseOriginalMesTextMode
  parseOriginalSchematics: typeof import('@openarcanum/original-formats/mes/OriginalSchematic').parseOriginalSchematics
  resolveOriginalVisualArt: typeof import('@openarcanum/original-formats/art/OriginalVisualArt').resolveOriginalVisualArt
}
let api: Promise<Api> | undefined
async function contentApi(): Promise<Api> {
  return (api ??= (async () => {
    const { build } = await import('esbuild'),
      built = await build({
        stdin: {
          contents:
            "export {loadOriginalInventoryRecipes} from '../@openarcanum/agate/src/server/authority/OriginalInventoryRecipeContent';export {loadOriginalMerchantBuyContent} from '../@openarcanum/agate/src/server/authority/OriginalMerchantBuyContent';export {loadOriginalObjectLightContent} from '../@openarcanum/agate/src/server/authority/OriginalObjectLightContent';export {parseOriginalPrototype} from '@openarcanum/original-formats/maps/OriginalObject';export {parseOriginalMesTextMode} from '@openarcanum/original-formats/mes/OriginalMes';export {parseOriginalSchematics} from '@openarcanum/original-formats/mes/OriginalSchematic';export {resolveOriginalVisualArt} from '@openarcanum/original-formats/art/OriginalVisualArt';",
          resolveDir: root,
          sourcefile: 'schematic-item-import-api.ts',
        },
        bundle: true,
        platform: 'node',
        format: 'cjs',
        target: 'node24',
        write: false,
      })
    const ctor = Module as typeof Module & { _nodeModulePaths(directory: string): string[] },
      filename = path.join(root, 'local-tmp/schematic-item-import-api.cjs'),
      compiled = new ctor(filename) as InstanceType<typeof Module> & { _compile(text: string, file: string): void }
    compiled.filename = filename
    compiled.paths = ctor._nodeModulePaths(root)
    compiled._compile(built.outputFiles[0]!.text, filename)
    return compiled.exports as Api
  })())
}
export interface SchematicItemSuppliers {
  readonly base: unknown
  readonly merchantBuy?: unknown
  readonly objectLights?: unknown
  readonly schematicRules: Uint8Array
  readonly schematics: readonly number[]
  readonly prototypeNames: readonly string[]
  readonly archiveNames: readonly string[]
  readBase(name: string): Promise<Uint8Array | undefined>
  readPrototype(name: string, maximum: number): Promise<Uint8Array | undefined>
  readArchive(name: string, maximum: number): Promise<Uint8Array | undefined>
}
/** Offline content conversion only. Every existing creation/stock binding is
 * retained. New raw suppliers must pass the server's normal catalog loader;
 * this function grants no live allocation, inventory or execution authority. */
export async function compileSchematicItemOverlay(input: SchematicItemSuppliers) {
  const selected = [...input.schematics]
  check(
    selected.length > 0 &&
      selected.length <= 32 &&
      selected.every(v => Number.isInteger(v) && v >= 2000 && v < 6000) &&
      new Set(selected).size === selected.length,
    'one to32 unique learned/found schematic IDs required',
  )
  selected.sort((a, b) => a - b)
  const sourceRules = Buffer.from(input.schematicRules)
  check(sourceRules.length <= 4 * 1024 * 1024, 'bounded schematic rules required')
  const content = await contentApi(),
    rules = content.parseOriginalSchematics(sourceRules),
    recipes: OriginalSchematic[] = selected.map(id => {
      const r = rules.find(r => r.id === id)
      check(r && (r.kind === 'learned' || r.kind === 'found'), 'missing learned/found schematic ' + id)
      return r
    })
  const files = new Map<string, Buffer>()
  let total = 0
  const put = (name: string, value: Uint8Array) => {
    relative(name)
    const bytes = Buffer.from(value),
      old = files.get(name)
    check(bytes.length <= 64 * 1024 * 1024, 'file exceeds64MiB')
    if (old) {
      check(old.equals(bytes), 'conflicting output ' + name)
      return
    }
    total += bytes.length
    check(total <= 256 * 1024 * 1024 && files.size < 1023, 'bounded overlay inventory required')
    files.set(name, bytes)
  }
  const base = structuredClone(input.base) as OriginalInventoryRecipeDocument
  const reader = {
    async readBytes(name: string) {
      relative(name)
      const old = files.get(name)
      if (old) return old
      const bytes = await input.readBase(name)
      check(bytes instanceof Uint8Array, 'missing base supplier ' + name)
      put(name, bytes)
      return files.get(name)
    },
    async readJson(name: string): Promise<unknown> {
      return JSON.parse((await this.readBytes(name))!.toString('utf8'))
    },
  }
  const previous = await content.loadOriginalInventoryRecipes(base, reader)
  check(previous, 'existing source catalog required')
  const merchant = await content.loadOriginalMerchantBuyContent(input.merchantBuy, reader, previous)
  const lights = await content.loadOriginalObjectLightContent(input.objectLights, reader)
  const descriptor = {
    ...base,
    version: 3 as const,
    birthOnlyPrototypes: [...(base.birthOnlyPrototypes ?? [])],
    prototypes: [...base.prototypes],
    visualSources: { ...base.visualSources, arts: [...base.visualSources.arts] },
  }
  const namespaces = (names: readonly string[], maximum: number) => {
    check(
      Array.isArray(names) && names.length <= maximum && names.every(n => typeof n === 'string' && n.length <= 1024),
      'bounded source namespace required',
    )
    return [...names]
  }
  const prototypes = namespaces(input.prototypeNames, 100000),
    archive = namespaces(input.archiveNames, 150000)
  const one = (names: readonly string[], test: (name: string) => boolean, label: string) => {
    const matches = names.filter(test)
    check(matches.length === 1, 'missing or ambiguous ' + label)
    relative(matches[0])
    return matches[0]
  }
  const tables = new Map<string, ReadonlyMap<number, string>>()
  for (const [name, ref] of [
    ['item_ground', base.visualSources.itemGround],
    ['item_inven', base.visualSources.itemInventory],
    ['item_paper', base.visualSources.itemPaper],
    ['item_schematic', base.visualSources.itemSchematic],
  ] as const)
    tables.set('art/item/' + name + '.mes', content.parseOriginalMesTextMode((await reader.readBytes(ref.path))!))
  const required = [...new Set(recipes.flatMap(r => [...r.component1, ...r.component2, ...r.products]))].sort(
      (a, b) => a - b,
    ),
    added: number[] = [],
    newArts: { rawId: number; sourceEntry: string; sha256: string; resourcePath: string }[] = []
  const suppliers: { sourceEntry: string; bytes: number; sha256: string }[] = []
  const artIds = (record: OriginalObjectRecord) => {
    const ids = new Set<number>(),
      add = (v: unknown) => {
        check(
          typeof v === 'number' && Number.isInteger(v) && v >= -0x80000000 && v <= 0xffffffff,
          'complete native ART word required',
        )
        if (v >>> 0 !== 0xffffffff) ids.add(v >>> 0)
      }
    for (const key of ['CURRENT_AID', 'ITEM_INV_AID', 'AID', 'DESTROYED_AID', 'SHADOW', 'LIGHT_AID'])
      add(record.fields[key])
    for (const key of ['OVERLAY_FORE', 'OVERLAY_BACK', 'UNDERLAY', 'OVERLAY_LIGHT_AID']) {
      const value = record.fields[key]
      if (value === null) continue
      check(
        value &&
          typeof value === 'object' &&
          'kind' in value &&
          value.kind === 'sparse-array' &&
          value.elementSize === 4,
        'native sparse ART array required',
      )
      for (const row of value.entries) add(Buffer.from(row.bytes, 'hex').readUInt32LE())
    }
    return [...ids].sort((a, b) => a - b)
  }
  for (const basic of required) {
    const serial = basic + 20,
      number = String(serial).padStart(6, '0'),
      filename = one(
        prototypes,
        name => new RegExp('^' + number + '[^/\\\\]*\\.pro$', 'i').test(name),
        'installed PRO ' + serial,
      )
    check(!filename.includes('/'), 'prototype namespace must contain direct filenames')
    const sourceEntry = 'proto/' + filename,
      bytes = await input.readPrototype(filename, 4 * 1024 * 1024)
    check(bytes instanceof Uint8Array && bytes.length <= 4 * 1024 * 1024, 'bounded prototype bytes required')
    const raw = Buffer.from(bytes),
      parsed = content.parseOriginalPrototype(raw, sourceEntry),
      sha256 = hash(raw)
    check(parsed.prototype === serial, 'native prototype ID differs from installed filename: ' + serial)
    check(
      ['Food', 'Generic', 'Written'].includes(parsed.type),
      'recipe requires a separately implemented item family: ' + basic,
    )
    suppliers.push({ sourceEntry, bytes: raw.length, sha256 })
    const old = descriptor.prototypes.find(r => r.basicPrototypeId === basic)
    if (old) {
      check(
        old.prototypeId === serial && old.source.sha256 === sha256,
        'requested installed prototype differs from existing catalog: ' + basic,
      )
      continue
    }
    const source = { path: 'rules/inventory-recipes-runtime/source/' + sourceEntry, sha256 },
      factsBytes = json(parsed),
      facts = { path: 'rules/inventory-recipes-runtime/facts/proto/' + serial + '.json', sha256: hash(factsBytes) }
    put(source.path, raw)
    put(facts.path, factsBytes)
    descriptor.prototypes.push({ basicPrototypeId: basic, prototypeId: serial, source, facts })
    descriptor.birthOnlyPrototypes.push(basic)
    added.push(basic)
    for (const rawId of artIds(parsed)) {
      if (descriptor.visualSources.arts.some(r => r.rawId === rawId)) continue
      const resolved = content.resolveOriginalVisualArt(rawId, { mes: tables }),
        entry = one(
          archive,
          name => name.toLowerCase() === resolved.sourceEntry.toLowerCase(),
          'ART ' + resolved.sourceEntry,
        ),
        value = await input.readArchive(entry, 16 * 1024 * 1024)
      check(value instanceof Uint8Array && value.length <= 16 * 1024 * 1024, 'bounded ART bytes required')
      const raw = Buffer.from(value),
        file = { path: 'rules/inventory-recipes-runtime/source/' + entry, sha256: hash(raw) }
      put(file.path, raw)
      descriptor.visualSources.arts.push({ rawId, sourceEntry: entry, file })
      const built = buildArtAtlases(raw, entry, resolved.resourcePath, { trailingData: 'preserve' }),
        prefix = 'Gfx/2D/' + built.resourcePath
      put(prefix + '/Meta.json', json(built.meta))
      for (const sheet of built.sheets) {
        const prefix = 'Gfx/2D/' + built.resourcePath + '/' + sheet.paletteSlot + '/' + sheet.direction
        put(prefix + '/Stage.json', json(sheet.stage))
        put(prefix + '/Sprite.png', sheet.png)
      }
      newArts.push({ rawId, sourceEntry: entry, sha256: file.sha256, resourcePath: resolved.resourcePath })
    }
  }
  descriptor.birthOnlyPrototypes.sort((a, b) => a - b)
  descriptor.prototypes.sort((a, b) => a.basicPrototypeId - b.basicPrototypeId)
  descriptor.visualSources.arts.sort((a, b) => a.rawId - b.rawId)
  const loaded = await content.loadOriginalInventoryRecipes(descriptor, {
    async readBytes(name) {
      return files.get(name)
    },
    async readJson(name) {
      const bytes = files.get(name)
      check(bytes, 'missing generated JSON')
      return JSON.parse(bytes.toString('utf8'))
    },
  })
  check(loaded, 'generated catalog must validate')
  check(
    previous.templates.every(t =>
      loaded.templates.some(n => n.basicPrototypeId === t.basicPrototypeId && n.sourceSha256 === t.sourceSha256),
    ),
    'existing templates must remain byte-identical',
  )
  let merchantBinding: unknown = null
  if (merchant) {
    const rebound = {
      ...(structuredClone(input.merchantBuy) as Record<string, unknown>),
      recipeContentIdentity: loaded.identity,
    }
    const next = await content.loadOriginalMerchantBuyContent(rebound, reader, loaded)
    check(next, 'merchant buy binding required')
    check(
      JSON.stringify(next.sourceHashes) === JSON.stringify(merchant.sourceHashes) &&
        JSON.stringify(next.buyList) === JSON.stringify(merchant.buyList),
      'merchant source bytes and buy list must remain unchanged',
    )
    put('rules/OriginalMerchantBuy.json', json(rebound))
    merchantBinding = { previousIdentity: merchant.identity, identity: next.identity }
  }
  let lightBinding: unknown = null
  if (lights) {
    const before = structuredClone(input.objectLights) as OriginalObjectLightDocument,
      next = { ...before, prototypes: [...before.prototypes], owners: [...before.owners] },
      added: number[] = [],
      templateMap = lights.owners.find(row => row.kind === 'template')?.mapId ?? lights.owners[0]!.mapId
    for (const basic of required) {
      const template = loaded.templates.find(row => row.basicPrototypeId === basic)!,
        id = template.prototypeId,
        existing = lights.owners.filter(row => row.kind === 'template' && row.prototypeId === id)
      check(
        existing.length <= 1 && existing.every(row => row.envelope.record.sourceSha256 === template.sourceSha256),
        'existing item light template differs: ' + id,
      )
      if (existing.length) continue
      let prototype = next.prototypes.find(
        row => Number(/\/(\d{6})[^/]*\.pro$/i.exec(row.source.sourceEntry)?.[1]) === id,
      )
      if (prototype) check(prototype.source.sha256 === template.sourceSha256, 'existing light PRO differs: ' + id)
      else {
        const declaration = descriptor.prototypes.find(row => row.prototypeId === id)!,
          bytes = json(template.sourceRaw),
          converted = { path: 'source/SchematicItems/lights/templates/' + id + '.json', sha256: hash(bytes) }
        put(converted.path, bytes)
        prototype = { source: { ...declaration.source, sourceEntry: template.sourceEntry }, converted }
        next.prototypes.push(prototype)
      }
      next.owners.push({
        mapId: templateMap,
        sourcePath: 'source/SchematicItems/lights/owners/' + id + '.json',
        kind: 'template',
        source: { kind: 'prototype', prototypeId: id },
        converted: prototype.converted,
      })
      added.push(id)
    }
    const bound = await content.loadOriginalObjectLightContent(next, reader)
    check(bound, 'extended object light catalog required')
    check(
      lights.owners.every(row =>
        bound.owners.some(
          other =>
            other.sourcePath === row.sourcePath &&
            other.envelope.identity === row.envelope.identity &&
            other.converted.sha256 === row.converted.sha256,
        ),
      ),
      'existing raw light owners must remain unchanged',
    )
    put('rules/OriginalObjectLights.json', json(next))
    lightBinding = { previousIdentity: lights.identity, identity: bound.identity, addedTemplatePrototypes: added }
  }
  put('rules/OriginalInventoryRecipes.json', json(descriptor))
  put('source/SchematicItems/schematic.mes', sourceRules)
  const inventory = [...files]
    .sort(([a], [b]) => a.localeCompare(b, 'en'))
    .map(([path, bytes]) => ({ path, bytes: bytes.length, sha256: hash(bytes) }))
  const contentId = hash(json({ version: 1, selected, inventory })),
    report = {
      format: 'openarcanum-schematic-item-import',
      version: 1,
      contentId,
      previousIdentity: previous.identity,
      identity: loaded.identity,
      merchantBinding,
      lightBinding,
      schematics: selected,
      addedBasicPrototypes: added,
      requestedSuppliers: suppliers,
      addedArt: newArts,
      files: inventory,
      scope:
        'Overlay for an existing converted world. Original stock and creation templates retained. Existing merchant buy and object light suppliers revalidated; exact raw light templates added for requested items. Raw PRO facts and source ART validated by runtime loaders; no gameplay, placed MOB, item-use effect or campaign coverage claim.',
    }
  put('SchematicItemsImport.json', json(report))
  return {
    files,
    descriptor,
    report,
    contentId,
    identity: loaded.identity,
    addedBasicPrototypes: added,
    templates: loaded.templates.length,
  }
}

interface FilePin {
  path: string
  bytes: number
  sha256: string
  stamp: string
}
async function capture(filename: string, maximum: number): Promise<{ bytes: Buffer; pin: FilePin }> {
  const file = await fs.open(filename, constants.O_RDONLY | constants.O_NOFOLLOW)
  try {
    const stamp = (s: import('node:fs').BigIntStats) => [s.dev, s.ino, s.size, s.mtimeNs, s.ctimeNs].join(':'),
      before = await file.stat({ bigint: true })
    check(
      before.isFile() &&
        before.size >= 0n &&
        before.size <= BigInt(maximum) &&
        (await fs.realpath(filename)) === filename,
      'bounded regular physical source required',
    )
    const bytes = Buffer.alloc(Number(before.size) + 1)
    let count = 0
    while (count < bytes.length) {
      const r = await file.read(bytes, count, bytes.length - count, count)
      if (!r.bytesRead) break
      count += r.bytesRead
    }
    const after = await file.stat({ bigint: true }),
      current = await fs.lstat(filename, { bigint: true })
    check(
      count === Number(before.size) &&
        !current.isSymbolicLink() &&
        stamp(before) === stamp(after) &&
        stamp(after) === stamp(current),
      'source changed during capture',
    )
    const raw = Buffer.from(bytes.subarray(0, count))
    return { bytes: raw, pin: { path: filename, bytes: count, sha256: hash(raw), stamp: stamp(after) } }
  } finally {
    await file.close()
  }
}
export interface ImportSchematicItemsOptions {
  baseData: string
  prototypes: string
  archive: string
  schematics: readonly number[]
  output: string
}
export async function importSchematicItems(options: ImportSchematicItemsOptions) {
  const base = path.resolve(options.baseData),
    prototypes = path.resolve(options.prototypes),
    archive = path.resolve(options.archive),
    output = path.resolve(options.output)
  for (const p of [base, prototypes]) {
    const s = await fs.lstat(p)
    check(
      s.isDirectory() && !s.isSymbolicLink() && (await fs.realpath(p)) === p,
      'physical base/prototype directories required',
    )
  }
  check(path.relative(output, base).startsWith('..'), 'output must be separate from the base data and its ancestors')
  const inputs = new Map<string, FilePin>(),
    read = async (name: string, maximum: number) => {
      const value = await capture(name, maximum),
        old = inputs.get(name)
      check(!old || JSON.stringify(old) === JSON.stringify(value.pin), 'source changed between reads')
      inputs.set(name, value.pin)
      return value.bytes
    }
  const descriptor = JSON.parse(
    (await read(path.join(base, 'rules/OriginalInventoryRecipes.json'), 1024 * 1024)).toString('utf8'),
  ) as unknown
  const optional = new Set<string>(),
    optionalJson = async (name: string) => {
      const p = path.join(base, name)
      try {
        return JSON.parse((await read(p, 4 * 1024 * 1024)).toString('utf8')) as unknown
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e
        optional.add(p)
        return undefined
      }
    },
    merchantBuy = await optionalJson('rules/OriginalMerchantBuy.json'),
    objectLights = await optionalJson('rules/OriginalObjectLights.json')
  const schematic = JSON.parse(
    (await read(path.join(base, 'rules/OriginalSchematics.json'), 1024 * 1024)).toString('utf8'),
  ) as { format?: unknown; sources?: { rules?: { path?: unknown; sha256?: unknown; sourceEntry?: unknown } } }
  const ref = schematic.sources?.rules
  check(
    schematic.format === 'openarcanum-original-schematics' &&
      ref?.sourceEntry === 'rules/schematic.mes' &&
      typeof ref.sha256 === 'string',
    'original schematic source declaration required',
  )
  relative(ref.path)
  const rules = await read(path.join(base, ref.path), 4 * 1024 * 1024)
  check(hash(rules) === ref.sha256, 'schematic source hash differs')
  const archiveStat = await fs.lstat(archive, { bigint: true })
  check(
    archiveStat.isFile() &&
      !archiveStat.isSymbolicLink() &&
      archiveStat.size <= 4n * 1024n * 1024n * 1024n &&
      (await fs.realpath(archive)) === archive,
    'bounded physical asset archive required',
  )
  const zip = new StreamZip.async({ file: archive })
  try {
    const entries = await zip.entries(),
      names = Object.keys(entries),
      prototypeNames = await fs.readdir(prototypes)
    const built = await compileSchematicItemOverlay({
      base: descriptor,
      merchantBuy,
      objectLights,
      schematicRules: rules,
      schematics: options.schematics,
      prototypeNames,
      archiveNames: names,
      readBase: async name => {
        relative(name)
        return read(path.join(base, name), 64 * 1024 * 1024)
      },
      readPrototype: async (name, max) => read(path.join(prototypes, name), max),
      readArchive: async (name, max) => {
        const e = entries[name]
        check(e && !e.isDirectory && Number.isSafeInteger(e.size) && e.size <= max, 'bounded archive member required')
        return zip.entryData(name)
      },
    })
    for (const pin of inputs.values()) {
      const current = await capture(pin.path, pin.bytes)
      check(JSON.stringify(current.pin) === JSON.stringify(pin), 'source changed before publication')
    }
    for (const p of optional) {
      let exists = false
      try {
        await fs.lstat(p)
        exists = true
      } catch (e) {
        if ((e as NodeJS.ErrnoException).code !== 'ENOENT') throw e
      }
      check(!exists, 'optional descriptor appeared during import')
    }
    const after = await fs.lstat(archive, { bigint: true })
    check(
      !after.isSymbolicLink() &&
        after.dev === archiveStat.dev &&
        after.ino === archiveStat.ino &&
        after.size === archiveStat.size &&
        after.mtimeNs === archiveStat.mtimeNs &&
        after.ctimeNs === archiveStat.ctimeNs,
      'archive changed before publication',
    )
    const current = await fs.readdir(prototypes)
    for (const p of built.report.requestedSuppliers) {
      const leaf = p.sourceEntry.slice('proto/'.length),
        id = /^\d{6}/.exec(leaf)![0]
      check(
        current.filter(n => n.toLowerCase().startsWith(id) && /\.pro$/i.test(n)).length === 1 && current.includes(leaf),
        'prototype namespace changed before publication',
      )
    }
    return {
      ...(await publishArtFiles(built.files, output, built.contentId)),
      identity: built.identity,
      schematics: built.report.schematics,
      addedBasicPrototypes: built.addedBasicPrototypes,
      templates: built.templates,
      files: built.files.size,
    }
  } finally {
    await zip.close()
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const args = process.argv.slice(2),
    values: Record<string, string> = {}
  for (let i = 0; i < args.length; i += 2) {
    const key = args[i],
      value = args[i + 1]
    check(
      key &&
        ['--base-data', '--prototypes', '--archive', '--schematics', '--output'].includes(key) &&
        value &&
        !Object.hasOwn(values, key),
      'Usage: import-schematic-items --base-data DATA --prototypes ORIGINAL_DATA_PROTO --archive ASSET_ZIP --schematics 4000[,ID] --output OVERLAY',
    )
    values[key] = value
  }
  check(
    ['--base-data', '--prototypes', '--archive', '--schematics', '--output'].every(k => values[k]) &&
      /^\d+(,\d+)*$/.test(values['--schematics']!),
    'all five options and numeric schematic IDs are required',
  )
  console.log(
    JSON.stringify(
      await importSchematicItems({
        baseData: values['--base-data']!,
        prototypes: values['--prototypes']!,
        archive: values['--archive']!,
        schematics: values['--schematics']!.split(',').map(Number),
        output: values['--output']!,
      }),
      null,
      2,
    ),
  )
}
