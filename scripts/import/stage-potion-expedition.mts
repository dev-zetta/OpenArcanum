// SPDX-License-Identifier: GPL-3.0-or-later
/** Compose owned character/travel gameplay with an explicitly supplied local
 * potion import. This tool never extracts retail data, compiles scripts or
 * starts a world. Its output contains private suppliers and must stay local. */
import * as fs from 'node:fs/promises'
import { constants } from 'node:fs'
import * as path from 'node:path'
import { createHash } from 'node:crypto'
import Module, { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { types } from 'node:util'
import { parseOriginalPrototype } from '@openarcanum/original-formats/maps/OriginalObject'
import { parseOriginalMes } from '@openarcanum/original-formats/mes/OriginalMes'

const MAX_FILE = 64 * 1024 * 1024,
  MAX_TOTAL = 256 * 1024 * 1024,
  MAX_FILES = 30000
const IDS = [10094, 10154, 10155, 10156] as const
const hash = (value: Uint8Array) => createHash('sha256').update(value).digest('hex')
const json = (value: unknown) => Buffer.from(JSON.stringify(value, null, 2) + '\n')
function check(value: unknown, detail: string): asserts value {
  if (!value) throw Error('Potion expedition staging: ' + detail)
}
function safe(value: unknown): asserts value is string {
  check(
    typeof value === 'string' &&
      value.length > 0 &&
      value.length <= 1024 &&
      value === value.trim() &&
      !/[\\:\x00-\x1f\x7f?#%]/.test(value) &&
      value.split('/').every(part => !!part && part !== '.' && part !== '..'),
    'unsafe relative file identity',
  )
}
const typed = Object.getPrototypeOf(Uint8Array.prototype)
const getBytes = Object.getOwnPropertyDescriptor(typed, 'byteLength')!.get!
const getOffset = Object.getOwnPropertyDescriptor(typed, 'byteOffset')!.get!
const getBuffer = Object.getOwnPropertyDescriptor(typed, 'buffer')!.get!
/** Unchanged buffers are shared DATA, not capabilities. Neither input Map nor
 * its bytes are modified; sharing avoids retaining three complete art graphs. */
function files(value: ReadonlyMap<string, Uint8Array>): Map<string, Buffer> {
  const result = new Map<string, Buffer>()
  let total = 0
  Map.prototype.forEach.call(value, (bytes: unknown, name: unknown) => {
    safe(name)
    check(result.size < MAX_FILES && types.isUint8Array(bytes), 'bounded byte file map required')
    const length = getBytes.call(bytes) as number,
      buffer = getBuffer.call(bytes) as ArrayBuffer
    check(
      buffer instanceof ArrayBuffer && length > 0 && length <= MAX_FILE && (total += length) <= MAX_TOTAL,
      'file or aggregate byte bound exceeded',
    )
    result.set(name, Buffer.from(buffer, getOffset.call(bytes) as number, length))
  })
  return result
}
function doc(input: ReadonlyMap<string, Buffer>, name: string): any {
  safe(name)
  const bytes = input.get(name)
  check(bytes && bytes.length <= 4 * 1024 * 1024, 'missing/bounded JSON: ' + name)
  let value: unknown
  try {
    value = JSON.parse(bytes.toString('utf8'))
  } catch {
    throw Error('Potion expedition staging: invalid JSON: ' + name)
  }
  check(value && typeof value === 'object' && !Array.isArray(value), 'JSON object required: ' + name)
  return value
}
const same = (left: unknown, right: unknown) => JSON.stringify(left) === JSON.stringify(right)
function mergeScripts(
  creation: ReadonlyMap<string, Buffer>,
  potions: ReadonlyMap<string, Buffer>,
  output: Map<string, Buffer>,
  potion: any,
): void {
  const scripts = new Map<string, any>(),
    suppliers = new Map<string, any>()
  let symbols: unknown
  for (const source of [creation, potions]) {
    const manifest = doc(source, 'scripts/manifest.json')
    check(
      manifest.apiVersion === 1 &&
        Array.isArray(manifest.scripts) &&
        manifest.scripts.length <= 4096 &&
        Array.isArray(manifest.files ?? []),
      'invalid compiled script manifest',
    )
    for (const entry of manifest.scripts) {
      check(
        entry && typeof entry.id === 'string' && ['server', 'client'].includes(entry.realm),
        'invalid compiled script identity',
      )
      for (const [key, digest] of [
        ['source', 'sourceSha256'],
        ['compiled', 'sha256'],
      ]) {
        safe(entry[key!])
        check(
          /^[a-f0-9]{64}$/.test(entry[digest!]) &&
            hash(source.get('scripts/' + entry[key!]) ?? Buffer.alloc(0)) === entry[digest!],
          'compiled script source/hash mismatch',
        )
      }
      const previous = scripts.get(entry.id)
      check(!previous || same(previous, entry), 'conflicting compiled script identity')
      scripts.set(entry.id, entry)
    }
    for (const row of manifest.files ?? []) {
      safe(row.path)
      check(
        /^[a-f0-9]{64}$/.test(row.sha256) && hash(source.get('scripts/' + row.path) ?? Buffer.alloc(0)) === row.sha256,
        'script supplier hash mismatch',
      )
      check(!suppliers.has(row.path) || same(suppliers.get(row.path), row), 'conflicting script supplier')
      suppliers.set(row.path, row)
    }
    if (manifest.symbols !== undefined) {
      check(symbols === undefined || same(symbols, manifest.symbols), 'conflicting script symbol tables')
      symbols = manifest.symbols
    }
    for (const [name, bytes] of source)
      if (name.startsWith('scripts/') && name !== 'scripts/manifest.json') {
        const old = output.get(name)
        check(!old || old.equals(bytes), 'conflicting script file')
        output.set(name, bytes)
      }
  }
  const use = scripts.get(potion.script.id)
  check(
    use?.realm === 'server' &&
      use.original?.sha256 === potion.script.source.sha256 &&
      use.original?.sourceEntry === potion.script.source.sourceEntry,
    'potion compiled script lacks its exact original SCR supplier',
  )
  output.set(
    'scripts/manifest.json',
    json({
      apiVersion: 1,
      scripts: [...scripts.values()].sort((a, b) => a.id.localeCompare(b.id)),
      files: [...suppliers.values()].sort((a, b) => a.path.localeCompare(b.path)),
      ...(symbols === undefined ? {} : { symbols }),
    }),
  )
}

/** Pure DATA composition for the two-map owned creation generator. Callers may
 * omit render sheets/archives in headless tests. Canonical Food prototype JSON
 * must be supplied separately from placement-overridden instance documents. */
export function composeFiles(
  creationFiles: ReadonlyMap<string, Uint8Array>,
  potionFiles: ReadonlyMap<string, Uint8Array>,
): Map<string, Buffer> {
  const creation = files(creationFiles),
    potions = files(potionFiles),
    output = new Map<string, Buffer>()
  check(
    [...creation.values(), ...potions.values()].reduce((total, bytes) => total + bytes.length, 0) <= MAX_TOTAL,
    'combined input byte bound exceeded',
  )
  const travel = doc(creation, 'rules/Travel.json'),
    create = doc(creation, 'rules/Creation.json'),
    skills = doc(creation, 'rules/CharacterSkills.json'),
    combat = doc(creation, 'rules/Combat.json'),
    potion = doc(potions, 'rules/OriginalPotions.json'),
    fx = doc(potions, 'rules/OriginalScriptEyeCandy.json')
  check(
    travel.format === 'openarcanum-travel' &&
      travel.version === 1 &&
      Array.isArray(travel.maps) &&
      travel.maps.length === 2 &&
      travel.maps[0].id === travel.entryMapId &&
      travel.maps[0].id !== travel.maps[1].id,
    'complete two-map creation travel rules required',
  )
  check(
    create.format === 'openarcanum-character-creation' &&
      create.actorId === '16086.json' &&
      skills.profile === 'original-skill-points-v1' &&
      skills.actorId === create.actorId &&
      combat.actorId === create.actorId &&
      Array.isArray(combat.actors),
    'matching creation/skills/combat declarations required',
  )
  check(
    potion.format === 'openarcanum-original-potions' &&
      potion.profile === 'original-scripted-potions-v1' &&
      Array.isArray(potion.items) &&
      potion.prototypes?.length === 4 &&
      IDS.every(id => potion.prototypes.some((row: any) => row.prototypeId === id)) &&
      fx.format === 'openarcanum-original-script-eye-candy' &&
      Array.isArray(fx.art),
    'complete source potion and EyeCandy declarations required',
  )
  // Preserve the generated owned archives, including Gfx.zip. Imported
  // suppliers and new Food declarations remain explicit loose additions.
  for (const [name, bytes] of creation) if (name !== 'scripts/manifest.json') output.set(name, bytes)
  // Only source assets are imported. The old private workshop's maps, actor,
  // geometry, rules and archives do not become expedition declarations.
  const gfxPrefixes = [
    'Gfx/2D/Original/',
    ...fx.art.map((row: any) => {
      safe(row.resourcePath)
      return 'Gfx/2D/' + row.resourcePath + '/'
    }),
  ]
  for (const [name, bytes] of potions)
    if (name.startsWith('source/') || gfxPrefixes.some(prefix => name.startsWith(prefix))) {
      const previous = output.get(name)
      check(!previous || previous.equals(bytes), 'conflicting source asset: ' + name)
      output.set(name, bytes)
    }
  const suppliers = (value: unknown): void => {
    if (!value || typeof value !== 'object') return
    if (Array.isArray(value)) {
      for (const row of value) suppliers(row)
      return
    }
    const row = value as Record<string, unknown>
    if (typeof row.path === 'string' && typeof row.sha256 === 'string') {
      safe(row.path)
      const bytes = potions.get(row.path)
      check(bytes && hash(bytes) === row.sha256, 'declared source supplier missing or changed')
      const old = output.get(row.path)
      check(!old || old.equals(bytes), 'conflicting declared supplier')
      output.set(row.path, bytes)
    }
    for (const child of Object.values(row)) suppliers(child)
  }
  const { items: _oldPlacements, ...sourceDeclaration } = potion
  suppliers(sourceDeclaration)
  suppliers(fx)
  const bindings = doc(creation, 'rules/ScriptBindings.json'),
    descriptions = doc(creation, 'mes/Description.json')
  check(
    bindings.objects && typeof bindings.objects === 'object' && Array.isArray(descriptions.Description),
    'creation script/name declarations required',
  )
  const originalDescriptions = potions.get(potion.description.path)
  check(
    originalDescriptions && hash(originalDescriptions) === potion.description.sha256,
    'potion description source/hash required',
  )
  const sourceDescriptions = parseOriginalMes(originalDescriptions)
  const placed = structuredClone(potion)
  placed.items = []
  const placements = [
    [0, 3, 6],
    [1, 2, 6],
    [0, 4, 6],
    [1, 3, 6],
  ] as const
  for (const [index, id] of IDS.entries()) {
    const prototypePath = `Prototypes/Food/${id}.json`,
      prototype = doc(potions, prototypePath)
    check(
      prototype.Base?.type === 'Food' &&
        prototype.Base.prototype === id &&
        prototype.Item?.parent === null &&
        Array.isArray(prototype.Base.flags) &&
        !prototype.Base.flags.includes('Inventory'),
      'canonical Food prototype required',
    )
    const old = potion.items.find((row: any) => row.prototypeId === id)
    check(old, 'each Food requires a captured initial item declaration')
    const oldDocument = doc(potions, old.document.path),
      item = structuredClone(oldDocument)
    check(hash(potions.get(old.document.path)!) === old.document.sha256, 'captured Food placement hash differs')
    const [mapIndex, x, y] = placements[index]!,
      mapId = travel.maps[mapIndex].id
    safe(mapId)
    const sector = doc(creation, `${mapId}/Sector/0/0/Sector.json`)
    check(sector.tiles?.[x]?.[y]?.type, 'owned potion placement is outside admitted floor geometry')
    item.Base.location = [x, y]
    item.Base.offset = [0, 0]
    item.Base.flags = item.Base.flags.filter((flag: string) => flag !== 'Inventory')
    item.Item.parent = null
    const itemId = `${mapId}/Sector/0/0/Food/private-potion-${id}.json`,
      bytes = json(item)
    check(!output.has(itemId), 'potion placement conflicts with creation source')
    output.set(itemId, bytes)
    const priorPrototype = output.get(prototypePath)
    check(!priorPrototype || priorPrototype.equals(potions.get(prototypePath)!), 'Food prototype conflict')
    output.set(prototypePath, potions.get(prototypePath)!)
    placed.items.push({ id: itemId, mapId, prototypeId: id, document: { path: itemId, sha256: hash(bytes) } })
    // Header bytes come from the supplied whole native PRO, never from an
    // invented empty attachment or the old world's mutable binding state.
    const source = potion.prototypes.find((row: any) => row.prototypeId === id).source,
      raw = potions.get(source.path)
    check(raw && hash(raw) === source.sha256, 'potion prototype source/hash required')
    const record = parseOriginalPrototype(raw, source.sourceEntry),
      slots = record.fields.SCRIPTS_IDX
    check(
      slots &&
        typeof slots === 'object' &&
        'kind' in slots &&
        slots.kind === 'sparse-array' &&
        slots.elementSize === 12 &&
        slots.entries.length === 1 &&
        slots.entries[0]!.slot === 1,
      'captured potion Use header required',
    )
    const header = Buffer.from(slots.entries[0]!.bytes, 'hex')
    check(
      header.length === 12 && header.readInt32LE(8) === 30282 && header.readUInt32LE(0) === 0,
      'unsupported source potion attachment',
    )
    bindings.objects[itemId] = {
      1: { scriptId: potion.script.id, flags: header.readUInt32LE(0), counters: [...header.subarray(4, 8)] },
    }
    const descriptionId = prototype.Base.descIndex,
      text = sourceDescriptions.get(descriptionId),
      existing = descriptions.Description.find((row: any) => row.id === descriptionId)
    check(
      text !== undefined && (!existing || existing.text === text),
      'Food description absent or conflicts with owned text',
    )
    if (!existing) descriptions.Description.push({ id: descriptionId, text })
  }
  output.set('rules/OriginalPotions.json', json(placed))
  output.set('rules/OriginalScriptEyeCandy.json', json(fx))
  output.set('rules/ScriptBindings.json', json(bindings))
  output.set('mes/Description.json', json(descriptions))
  mergeScripts(creation, potions, output, potion)
  const sectors: any[] = []
  for (const row of travel.maps) {
    safe(row.id)
    const map = doc(creation, `${row.id}/Map.json`)
    check(
      Number.isInteger(map.width) &&
        map.width > 0 &&
        Number.isInteger(map.height) &&
        map.height > 0 &&
        map.width * map.height <= 4096,
      'bounded owned map dimensions required',
    )
    for (let x = 0; x < map.width; x++)
      for (let y = 0; y < map.height; y++) {
        check(sectors.length < 4096, 'aptitude sector coverage exceeds profile')
        sectors.push({ mapId: row.id, x, y, adjustment: 0 })
      }
  }
  output.set(
    'rules/MagicTech.json',
    json({
      format: 'openarcanum-magic-tech',
      version: 1,
      profile: 'original-aptitude-no-spells-v1',
      player: { id: '0', sourcePath: create.actorId, magicPoints: 0 },
      npcs: combat.actors
        .filter((row: any) => row.id !== '0')
        .map((row: any) => ({ id: row.id, effectiveMagicPoints: 0, effectiveTechnologyPoints: 0 })),
      sectors,
    }),
  )
  output.set(
    'rules/ItemDecay.json',
    json({
      format: 'openarcanum-item-decay',
      version: 1,
      profile: 'owned-game-time-origin-v1',
      origin: { days: 0, milliseconds: 0 },
      initialProcessCount: 1,
      editor: false,
    }),
  )
  const geometry: any[] = [],
    ownedTypes = new Set(['Weapon', 'Armor', 'Ammo', 'Generic', 'Key'])
  for (const [name, bytes] of creation)
    if (travel.maps.some((row: any) => name.startsWith(row.id + '/Sector/')) && name.endsWith('.json')) {
      const instance = doc(creation, name)
      if (!instance.Item || !instance.Base || !Number.isSafeInteger(instance.Base.prototype)) continue
      const candidates = [...creation.keys()].filter(
        key => /^Prototypes\/[^/]+\/\d+\.json$/.test(key) && key.endsWith('/' + instance.Base.prototype + '.json'),
      )
      check(candidates.length === 1, 'owned item prototype is ambiguous')
      const prototype = doc(creation, candidates[0]!)
      if (!ownedTypes.has(prototype.Base?.type)) continue
      check(
        Number.isInteger(instance.Item.invLocation) &&
          instance.Item.invLocation >= 0 &&
          instance.Item.invLocation < 1000 &&
          geometry.length < 128,
        'owned gear must declare its initial inventory cell',
      )
      // Deliberate owned1x1 layout metadata, not an inference from retail ART.
      geometry.push({ id: name, document: { path: name, sha256: hash(bytes) }, columns: 1, rows: 1 })
    }
  output.set(
    'rules/OwnedInventoryGeometry.json',
    json({ format: 'openarcanum-owned-inventory-geometry', version: 1, items: geometry }),
  )
  check(
    output.size <= MAX_FILES && [...output.values()].reduce((total, bytes) => total + bytes.length, 0) <= MAX_TOTAL,
    'composed output bound exceeded',
  )
  return output
}

export interface StagePotionExpeditionOptions {
  readonly potionData: string
  readonly output?: string
  readonly creationScripts?: string
}
interface InputPin {
  path: string
  bytes: number
  sha256: string
  device: string
  inode: string
  mtimeNs: string
  ctimeNs: string
}
const seal = (s: import('node:fs').BigIntStats) => ({
  device: String(s.dev),
  inode: String(s.ino),
  mtimeNs: String(s.mtimeNs),
  ctimeNs: String(s.ctimeNs),
})
async function readBounded(filename: string): Promise<{ bytes: Buffer; pin: InputPin }> {
  check((await fs.realpath(filename)) === filename, 'symlink source rejected')
  const handle = await fs.open(filename, constants.O_RDONLY | constants.O_NOFOLLOW)
  try {
    const before = await handle.stat({ bigint: true })
    check(before.isFile() && before.size > 0n && before.size <= BigInt(MAX_FILE), 'source file size/type bound')
    const bytes = Buffer.alloc(Number(before.size) + 1)
    let length = 0
    while (length < bytes.length) {
      const row = await handle.read(bytes, length, bytes.length - length, length)
      if (!row.bytesRead) break
      length += row.bytesRead
    }
    const after = await handle.stat({ bigint: true }),
      current = await fs.lstat(filename, { bigint: true })
    check(
      length === Number(before.size) &&
        after.size === before.size &&
        current.size === before.size &&
        same(seal(before), seal(after)) &&
        same(seal(before), seal(current)) &&
        !current.isSymbolicLink(),
      'source changed during bounded read',
    )
    const data = bytes.subarray(0, length)
    return { bytes: data, pin: { path: filename, bytes: length, sha256: hash(data), ...seal(before) } }
  } finally {
    await handle.close()
  }
}
async function tree(directory: string, pins: Map<string, InputPin>): Promise<Map<string, Buffer>> {
  check(
    (await fs.realpath(directory)) === directory && (await fs.lstat(directory)).isDirectory(),
    'regular source directory required',
  )
  const result = new Map<string, Buffer>()
  let total = 0,
    entries = 0
  const walk = async (folder: string, depth: number): Promise<void> => {
    check(depth <= 32, 'source directory depth exceeded')
    for (const row of (await fs.readdir(path.join(directory, folder), { withFileTypes: true })).sort((a, b) =>
      a.name.localeCompare(b.name),
    )) {
      check(++entries <= MAX_FILES * 3 && !row.isSymbolicLink(), 'source entry bound/symlink')
      const name = folder ? folder + '/' + row.name : row.name
      safe(name)
      if (row.isDirectory()) await walk(name, depth + 1)
      else {
        check(row.isFile() && result.size < MAX_FILES, 'source file count/type bound')
        const value = await readBounded(path.join(directory, name))
        check((total += value.bytes.length) <= MAX_TOTAL, 'source tree byte bound')
        result.set(name, value.bytes)
        pins.set(value.pin.path, value.pin)
      }
    }
  }
  await walk('', 0)
  return result
}
async function membership(directory: string): Promise<string[]> {
  const result: string[] = []
  let entries = 0
  const walk = async (folder: string, depth: number): Promise<void> => {
    check(depth <= 32, 'source directory depth changed')
    for (const row of await fs.readdir(path.join(directory, folder), { withFileTypes: true })) {
      check(++entries <= MAX_FILES * 3 && !row.isSymbolicLink(), 'source membership/symlink changed')
      const name = folder ? folder + '/' + row.name : row.name
      safe(name)
      if (row.isDirectory()) await walk(name, depth + 1)
      else {
        check(row.isFile() && result.length < MAX_FILES, 'source file membership bound')
        result.push(name)
      }
    }
  }
  await walk('', 0)
  return result.sort()
}
async function validate(
  root: string,
  output: ReadonlyMap<string, Buffer>,
): Promise<{ potionIdentity: string; fxIdentity: string }> {
  const { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: `export {loadOriginalPotionContent} from '../@openarcanum/agate/src/server/authority/OriginalPotionContent';
    export {loadOriginalScriptEyeCandyContent} from '../@openarcanum/agate/src/server/authority/OriginalScriptEyeCandyContent';`,
      resolveDir: root,
    },
    bundle: true,
    platform: 'node',
    target: 'node24',
    format: 'cjs',
    write: false,
    external: ['electron', 'workerpool'],
  })
  const Ctor = Module as typeof Module & { _nodeModulePaths(directory: string): string[] }
  const compiled = new Ctor(path.join(root, 'local-tmp/potion-expedition-validator.cjs')) as InstanceType<
    typeof Module
  > & { _compile(code: string, filename: string): void }
  compiled.filename = path.join(root, 'local-tmp/potion-expedition-validator.cjs')
  compiled.paths = Ctor._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  const api = compiled.exports as {
    loadOriginalPotionContent(value: unknown, reader: unknown): Promise<any>
    loadOriginalScriptEyeCandyContent(value: unknown, reader: unknown): Promise<any>
  }
  const reader = {
    readBytes: async (name: string) => output.get(name),
    readJson: async (name: string) => doc(output, name),
  }
  const potions = await api.loadOriginalPotionContent(doc(output, 'rules/OriginalPotions.json'), reader)
  check(potions?.items.length === 4, 'composed potion catalog failed genuine admission')
  const fx = await api.loadOriginalScriptEyeCandyContent(doc(output, 'rules/OriginalScriptEyeCandy.json'), reader)
  try {
    check(fx, 'composed EyeCandy catalog failed genuine admission')
    return { potionIdentity: potions.identity, fxIdentity: fx.identity }
  } finally {
    fx?.dispose()
  }
}
/** Fresh-output CLI/API. File pins and complete input membership are rechecked;
 * an unsuccessful publication is retained as a diagnostic, never overwritten. */
export async function stagePotionExpedition(options: StagePotionExpeditionOptions): Promise<unknown> {
  const root = path.resolve('.'),
    potionData = path.resolve(options.potionData),
    output = path.resolve(options.output ?? 'local-data/workshops/potion-expedition'),
    scriptDirectory = path.resolve(options.creationScripts ?? 'examples/creation-workshop/data/scripts')
  check(
    ![potionData, scriptDirectory].some(source => output === source || output.startsWith(source + path.sep)),
    'output overlaps an input',
  )
  try {
    await fs.lstat(output)
    throw Error('Potion expedition staging: fresh output required')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
  }
  const pins = new Map<string, InputPin>(),
    potionFiles = await tree(potionData, pins),
    scriptFiles = await tree(scriptDirectory, pins)
  const potionNames = [...potionFiles.keys()].sort(),
    scriptNames = [...scriptFiles.keys()].sort()
  const sourceNames = [
    'examples/creation-workshop/generate.cts',
    'examples/travel-workshop/generate.cts',
    'examples/travel-workshop/byte-source.cts',
    'examples/combat-workshop/generate.cts',
    'examples/inventory-workshop/generate.cts',
    'examples/inventory-workshop/byte-source.cts',
    'examples/inventory-workshop/townmap-source.cts',
    'examples/inventory-workshop/selected-detail-source.cts',
    'scripts/import/stage-potion-expedition.mts',
  ]
  for (const name of sourceNames) {
    const value = await readBounded(path.join(root, name))
    pins.set(value.pin.path, value.pin)
  }
  const require = createRequire(path.join(root, 'package.json')),
    generator = require(path.join(root, 'examples/creation-workshop/generate.cts')) as {
      buildFiles(): Map<string, Buffer>
    }
  const creationFiles = generator.buildFiles()
  for (const [name, bytes] of scriptFiles) {
    check(!creationFiles.has('scripts/' + name), 'generator/compiled script collision')
    creationFiles.set('scripts/' + name, bytes)
  }
  const staged = composeFiles(creationFiles, potionFiles)
  creationFiles.clear()
  scriptFiles.clear()
  potionFiles.clear()
  const identities = await validate(root, staged)
  const review = async () => {
    check(
      same(potionNames, await membership(potionData)) && same(scriptNames, await membership(scriptDirectory)),
      'source file membership changed',
    )
    for (const expected of pins.values()) {
      const actual = (await readBounded(expected.path)).pin
      check(same(actual, expected), 'input changed: ' + expected.path)
    }
  }
  await review()
  await fs.mkdir(path.dirname(output), { recursive: true })
  check((await fs.realpath(path.dirname(output))) === path.dirname(output), 'output parent symlink rejected')
  await fs.mkdir(output)
  let published = false
  try {
    for (const [name, bytes] of staged) {
      const filename = path.join(output, 'data', name)
      await fs.mkdir(path.dirname(filename), { recursive: true })
      await fs.writeFile(filename, bytes, { flag: 'wx' })
    }
    const travel = doc(staged, 'rules/Travel.json'),
      entry = doc(staged, travel.entryMapId + '/Map.json')
    await fs.writeFile(
      path.join(output, 'module.json'),
      json({
        format: 'openarcanum-private-research-workshop',
        version: 1,
        id: 'potion-expedition',
        name: 'Created-character potion expedition',
        mapId: travel.entryMapId,
        data: 'data',
        spawn: entry.startLocation,
        redistribution: 'local suppliers only; do not redistribute retail data',
        scope:
          'Owned creation/travel/combat/quest world with four exact source Food templates, original script and source-bound FX. Explicit owned geometry/clock; no merchant, native bootstrap, campaign acquisition or spell-engine claim.',
      }),
      { flag: 'wx' },
    )
    await review()
    const rows = [...staged].map(([name, bytes]) => ({ path: name, bytes: bytes.length, sha256: hash(bytes) }))
    const report = {
      format: 'openarcanum-potion-expedition-staging',
      version: 1,
      completed: true,
      output,
      mapId: travel.entryMapId,
      mapIds: travel.maps.map((row: any) => row.id),
      ...identities,
      files: rows,
      originalInputsUnchanged: true,
      inputPins: [...pins.values()],
      noWorldLoaded: true,
      noScriptsCompiled: true,
      layoutPolicy:
        'Explicit authored1x1 owned item footprints, pinned initial instance JSON/cells; source Food footprint remains derived from its actual inventory ART.',
    }
    await fs.writeFile(path.join(output, 'staging-report.json'), json(report), { flag: 'wx' })
    published = true
    return {
      output,
      mapId: travel.entryMapId,
      maps: travel.maps.length,
      files: rows.length,
      ...identities,
      reportSha256: hash(json(report)),
    }
  } finally {
    if (!published)
      await fs
        .writeFile(
          path.join(output, 'staging-failure.json'),
          json({ completed: false, output, preservedPartialOutput: true }),
          { flag: 'wx' },
        )
        .catch(() => {})
  }
}
async function main(): Promise<void> {
  const args = process.argv.slice(2),
    options: Record<string, string> = {}
  check(
    args.length > 0 && args.length % 2 === 0,
    'usage: --potion-data DIR [--output FRESH_DIR] [--creation-scripts DIR]',
  )
  for (let at = 0; at < args.length; at += 2) {
    const key = args[at]!
    check(
      ['--potion-data', '--output', '--creation-scripts'].includes(key) &&
        !Object.hasOwn(options, key) &&
        !!args[at + 1],
      'invalid CLI option',
    )
    options[key] = args[at + 1]!
  }
  check(options['--potion-data'], '--potion-data is required')
  console.log(
    JSON.stringify(
      await stagePotionExpedition({
        potionData: options['--potion-data'],
        output: options['--output'],
        creationScripts: options['--creation-scripts'],
      }),
      null,
      2,
    ),
  )
}
if (
  typeof import.meta.url === 'string' &&
  process.argv[1] &&
  pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url
)
  void main().catch(error => {
    console.error((error as Error).message)
    process.exitCode = 1
  })
