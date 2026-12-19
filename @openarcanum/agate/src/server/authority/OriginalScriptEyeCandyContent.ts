// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import { crc32, inflateSync } from 'node:zlib'
import { parseArt, type ArtFrame, type DecodedArt } from '@openarcanum/original-formats/art/BinaryArt'
import { parseOriginalDescriptionMessages } from './OriginalObjectDescription'
import type {
  ScriptEyeCandyCatalog,
  ScriptEyeCandyDefinition,
  ScriptEyeCandyLayer,
} from '../../shared/render/ScriptEyeCandy'

export interface ScriptEyeCandyFile {
  readonly path: string
  readonly sha256: string
}
export interface ScriptEyeCandySource extends ScriptEyeCandyFile {
  readonly sourceEntry: string
}
export interface OriginalScriptEyeCandyArt {
  readonly source: ScriptEyeCandySource
  readonly resourcePath: string
  readonly meta: ScriptEyeCandyFile
  readonly stages: readonly Readonly<{
    rotation: number
    palette: number
    stage: ScriptEyeCandyFile
    texture: ScriptEyeCandyFile
  }>[]
}
export interface OriginalScriptEyeCandyDocument {
  readonly format: 'openarcanum-original-script-eye-candy'
  readonly version: 1
  readonly profile: 'native-healing-eye-candy-v1'
  readonly rules: ScriptEyeCandySource
  readonly names: ScriptEyeCandySource
  readonly sound: ScriptEyeCandySource
  readonly art: readonly OriginalScriptEyeCandyArt[]
}
export interface OriginalScriptEyeCandyContent {
  readonly identity: string
  readonly sources: readonly ScriptEyeCandySource[]
  definition(id: number): ScriptEyeCandyDefinition | null
  projection(): ScriptEyeCandyCatalog
  dispose(): void
}
export const ORIGINAL_SCRIPT_EYE_CANDY_IDS = Object.freeze([35, 36, 37, 38, 39, 40, 41, 42, 47])
const DIRECTIONS = ['North', 'NorthEast', 'East', 'SouthEast', 'South', 'SouthWest', 'West', 'NorthWest'] as const
const MAX_FILE = 64 * 1024 * 1024,
  MAX_TOTAL = 256 * 1024 * 1024
const typedArrayPrototype = Object.getPrototypeOf(Uint8Array.prototype)
const typedArrayBytes = Object.getOwnPropertyDescriptor(typedArrayPrototype, 'byteLength')!.get!
const copyTypedArray = Uint8Array.prototype.set
const hash = (bytes: Uint8Array | string) => createHash('sha256').update(bytes).digest('hex')
const bindings = new WeakMap<object, ScriptEyeCandyCatalog>()
function invalid(detail: string): never {
  throw Object.assign(new Error('Script EyeCandy content: ' + detail), { code: 'INVALID_SCRIPT_EYE_CANDY_CONTENT' })
}
function check(value: unknown, detail: string): asserts value {
  if (!value) invalid(detail)
}
function integer(value: unknown, lo: number, hi: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= lo && value <= hi
}
function record(value: unknown): asserts value is Record<string, unknown> {
  check(
    value &&
      typeof value === 'object' &&
      !types.isProxy(value) &&
      [Object.prototype, null].includes(Object.getPrototypeOf(value)),
    'plain own record required',
  )
}
function exact(value: unknown, keys: readonly string[]): asserts value is Record<string, unknown> {
  record(value)
  check(
    Reflect.ownKeys(value).length === keys.length &&
      keys.every(key => {
        const property = Object.getOwnPropertyDescriptor(value, key)
        return property && Object.hasOwn(property, 'value')
      }),
    'exact own data fields required',
  )
}
function array(value: unknown, maximum: number): readonly unknown[] {
  check(
    Array.isArray(value) &&
      !types.isProxy(value) &&
      value.length <= maximum &&
      Reflect.ownKeys(value).length === value.length + 1,
    'bounded dense array required',
  )
  return Array.from({ length: value.length }, (_, index) => {
    const property = Object.getOwnPropertyDescriptor(value, String(index))
    check(property && Object.hasOwn(property, 'value'), 'array data required')
    return property.value
  })
}
function safe(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= 1024 &&
    value
      .split('/')
      .every(part => /^[A-Za-z0-9_. -]+$/.test(part) && part !== '.' && part !== '..' && part.trim() === part)
  )
}
function file(value: unknown, source = false): ScriptEyeCandySource {
  exact(value, source ? ['path', 'sourceEntry', 'sha256'] : ['path', 'sha256'])
  check(
    safe(value.path) && typeof value.sha256 === 'string' && /^[a-f0-9]{64}$/.test(value.sha256),
    'invalid file identity',
  )
  if (source) check(safe(value.sourceEntry), 'invalid original source entry')
  return Object.freeze({
    path: value.path,
    sha256: value.sha256,
    ...(source ? { sourceEntry: value.sourceEntry as string } : {}),
  }) as ScriptEyeCandySource
}
function json(bytes: Buffer, label: string): unknown {
  try {
    return JSON.parse(bytes.toString('utf8'))
  } catch {
    return invalid('invalid JSON ' + label)
  }
}
function entry(source: ScriptEyeCandySource): string {
  return source.sourceEntry.toLowerCase()
}
function sameEntry(source: ScriptEyeCandySource, required: string): void {
  check(entry(source) === required.toLowerCase(), 'wrong original supplier ' + required)
}
/** The admitted EyeCandy name supplier also contains standalone ASCII section
 * headings outside brace records. Keep the whole original supplier hash and
 * all record lines unchanged; only this names-table lexical view blanks bounded
 * headings. This does not change the shared strict description MES grammar. */
function nameMessages(bytes: Buffer): Map<number, string> {
  const view = Buffer.from(bytes)
  for (let start = 0; start < bytes.length; ) {
    let end = start
    while (end < bytes.length && bytes[end] !== 10 && bytes[end] !== 13) end++
    const line = bytes.toString('latin1', start, end),
      trimmed = line.trim()
    if (trimmed && !trimmed.startsWith('//') && !trimmed.startsWith('{')) {
      check(
        line.length <= 128 && /^[A-Za-z0-9 _-]+$/.test(line) && /[A-Za-z]/.test(line),
        'unsupported standalone name annotation',
      )
      view.fill(32, start, end)
    }
    start = end + 1
  }
  return parseOriginalDescriptionMessages(view)
}
/** Parsed source rows for the common ART verifier. These plain records grant
 * no script, spell, object or playback authority. Each supplier owns its row
 * addressing and grammar before calling the verifier. */
export interface OriginalEyeCandyResourceRule {
  readonly id: number
  readonly number: number
  readonly scale: 50 | 100
  readonly back: boolean
  readonly blend?: 'add' | 'normal'
}
type Rule = OriginalEyeCandyResourceRule
/** This is an explicit selected-row grammar, not a general replacement for the
 * original AnimFx MES parser or a grant to arbitrary effects. */
function rules(bytes: Buffer): readonly Rule[] {
  const rows = parseOriginalDescriptionMessages(bytes)
  return ORIGINAL_SCRIPT_EYE_CANDY_IDS.map(id => {
    const text = rows.get(id),
      match =
        typeof text === 'string' &&
        /^Art: (\d+), Palette: 1, Scale: (50|100)%, Blend: Add, Sound: 24070, Flags: overlay_(f|fb) \| animates$/.exec(
          text,
        )
    check(match && integer(Number(match[1]), 0, 511), 'unsupported or missing selected source row ' + id)
    return Object.freeze({ id, number: Number(match[1]), scale: Number(match[2]) as 50 | 100, back: match[3] === 'fb' })
  })
}
interface Pixels {
  readonly width: number
  readonly height: number
  readonly rows: Buffer
}
function pixels(bytes: Buffer, decoded: DecodedArt, paletteSlot: number): Pixels {
  check(
    bytes.length >= 57 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
    'PNG8 atlas required',
  )
  const palette = decoded.palettes.find(row => row.slot === paletteSlot)
  check(palette, 'missing physical source palette')
  let at = 8,
    width = 0,
    height = 0,
    ended = false,
    plte = false,
    alpha = false
  const compressed: Buffer[] = []
  while (at < bytes.length) {
    check(at + 12 <= bytes.length && !ended, 'invalid PNG chunk boundary')
    const length = bytes.readUInt32BE(at),
      end = at + 12 + length,
      name = bytes.toString('ascii', at + 4, at + 8)
    check(
      end <= bytes.length && crc32(bytes.subarray(at + 4, end - 4)) === bytes.readUInt32BE(end - 4),
      'PNG checksum differs',
    )
    const data = bytes.subarray(at + 8, end - 4)
    if (name === 'IHDR') {
      check(
        at === 8 &&
          length === 13 &&
          data[8] === 8 &&
          data[9] === 3 &&
          data[10] === 0 &&
          data[11] === 0 &&
          data[12] === 0,
        'unmodified PNG8 header required',
      )
      width = data.readUInt32BE()
      height = data.readUInt32BE(4)
      check(
        width > 0 && height > 0 && width <= 4096 && height <= 4096 && width * height <= 16 * 1024 * 1024,
        'bounded atlas canvas required',
      )
    } else if (name === 'PLTE') {
      check(width && !plte && length === 768, 'one complete source palette required')
      for (let i = 0; i < 256; i++) {
        const color = palette.words[i]!
        check(
          data[i * 3] === ((color >>> 16) & 255) &&
            data[i * 3 + 1] === ((color >>> 8) & 255) &&
            data[i * 3 + 2] === (color & 255),
          'atlas palette differs from raw ART',
        )
      }
      plte = true
    } else if (name === 'tRNS') {
      check(
        !alpha && length === 256 && data[0] === 0 && data.subarray(1).every(byte => byte === 255),
        'index0-only transparency required',
      )
      alpha = true
    } else if (name === 'IDAT') {
      check(width && plte && alpha, 'pixels precede PNG metadata')
      compressed.push(data)
    } else if (name === 'IEND') {
      check(length === 0, 'invalid PNG end')
      ended = true
    } else invalid('unreviewed PNG chunk ' + name)
    at = end
  }
  check(ended && compressed.length > 0, 'incomplete PNG')
  const rows = inflateSync(Buffer.concat(compressed), { maxOutputLength: (width + 1) * height })
  check(rows.length === (width + 1) * height, 'decoded PNG size differs')
  for (let y = 0; y < height; y++) check(rows[y * (width + 1)] === 0, 'filter0 PNG rows required')
  return { width, height, rows }
}
function stage(
  document: unknown,
  image: Pixels,
  frames: readonly ArtFrame[],
  resource: string,
  palette: number,
  direction: string,
): void {
  exact(document, ['frames', 'meta'])
  record(document.frames)
  exact(document.meta, ['image', 'size', 'scale'])
  exact(document.meta.size, ['w', 'h'])
  check(
    document.meta.image === 'Sprite.png' &&
      document.meta.scale === '1' &&
      document.meta.size.w === image.width &&
      document.meta.size.h === image.height,
    'atlas image/size differs',
  )
  check(Reflect.ownKeys(document.frames).length === frames.length, 'complete source frame atlas required')
  for (const frame of frames) {
    const key = `${resource}/${palette}/${direction}/${frame.frame}`,
      property = Object.getOwnPropertyDescriptor(document.frames, key)
    check(property && Object.hasOwn(property, 'value'), 'missing own atlas frame')
    const row = property.value
    exact(row, ['frame', 'center', 'delta', 'sourceSize', 'trimmed', 'rotated'])
    exact(row.frame, ['x', 'y', 'w', 'h'])
    exact(row.center, ['x', 'y'])
    exact(row.delta, ['x', 'y'])
    exact(row.sourceSize, ['w', 'h'])
    const rect = row.frame
    check(
      integer(rect.x, 0, image.width - 1) &&
        integer(rect.y, 0, image.height - 1) &&
        rect.w === frame.width &&
        rect.h === frame.height &&
        rect.x + frame.width <= image.width &&
        rect.y + frame.height <= image.height &&
        row.center.x === frame.hotspot.x &&
        row.center.y === frame.hotspot.y &&
        row.delta.x === frame.motion.x &&
        row.delta.y === frame.motion.y &&
        row.sourceSize.w === frame.width &&
        row.sourceSize.h === frame.height &&
        row.trimmed === false &&
        row.rotated === false,
      'atlas geometry differs from raw ART',
    )
    for (let y = 0; y < frame.height; y++) {
      const offset = (rect.y + y) * (image.width + 1) + 1 + rect.x
      check(
        image.rows
          .subarray(offset, offset + frame.width)
          .equals(frame.indices.subarray(y * frame.width, (y + 1) * frame.width)),
        'atlas pixels differ from raw ART',
      )
    }
  }
}
function content(
  catalog: ScriptEyeCandyCatalog,
  sources: readonly ScriptEyeCandySource[],
): OriginalScriptEyeCandyContent {
  const cap: OriginalScriptEyeCandyContent = Object.freeze({
    identity: catalog.identity,
    sources,
    definition(id: number) {
      check(integer(id, 0, 0x7fffffff), 'invalid effect ID')
      return (
        bindings.get(cap)?.definitions.find(row => row.id === id) ??
        (bindings.has(cap) ? null : invalid('disposed content'))
      )
    },
    projection() {
      return bindings.get(cap) ?? invalid('disposed content')
    },
    dispose() {
      bindings.delete(cap)
    },
  })
  bindings.set(cap, catalog)
  return cap
}
export function assertOriginalScriptEyeCandyContent(value: unknown): asserts value is OriginalScriptEyeCandyContent {
  check(value && typeof value === 'object' && bindings.has(value), 'foreign or disposed content')
}
/** Common data-only ART, palette, atlas and pixel verification. The caller
 * supplies its own reviewed row parser; this does not mint either supplier's
 * content brand or permit a world effect. No reader or raw buffers escape. */
/** Verified raw ART header facts for native callbacks. Kept outside the public
 * catalog so adding native execution metadata does not change visual identity. */
export interface OriginalEyeCandyArtMetadata {
  readonly number: number
  readonly kind: 'fore' | 'back'
  readonly fps: number
  readonly frameCount: number
  readonly actionFrame: number
}
export async function loadOriginalEyeCandyResources(
  options: {
    readonly profile: string
    /** Existing healing/spell profiles require the explicitly silent24070 row.
     * Other native lists retain sound metadata without granting audio playback. */
    readonly requiredEmptySound?: number | null
    readonly rules: unknown
    readonly names: unknown
    readonly sound: unknown
    readonly art: unknown
    readonly parseRules: (bytes: Buffer) => readonly OriginalEyeCandyResourceRule[]
  },
  reader: { readBytes(path: string): Promise<Uint8Array | undefined> },
): Promise<{
  readonly catalog: ScriptEyeCandyCatalog
  readonly sources: readonly ScriptEyeCandySource[]
  readonly artMetadata: readonly OriginalEyeCandyArtMetadata[]
}> {
  const profile = options.profile,
    readBytes = reader.readBytes.bind(reader)
  check(typeof profile === 'string' && profile.length > 0 && profile.length <= 128, 'bounded resource profile required')
  const ruleFile = file(options.rules, true),
    nameFile = file(options.names, true),
    soundFile = file(options.sound, true)
  sameEntry(nameFile, 'art/eye_candy/eye_candy.mes')
  sameEntry(soundFile, 'sound/snd_spell.mes')
  const declarations = array(options.art, 32).map(input => {
    exact(input, ['source', 'resourcePath', 'meta', 'stages'])
    const source = file(input.source, true),
      meta = file(input.meta)
    check(
      safe(input.resourcePath) && input.resourcePath.startsWith('Original/eye_candy/'),
      'invalid EyeCandy resource path',
    )
    return Object.freeze({
      source,
      resourcePath: input.resourcePath,
      meta,
      stages: Object.freeze(
        array(input.stages, 32).map(input => {
          exact(input, ['rotation', 'palette', 'stage', 'texture'])
          check(integer(input.rotation, 0, 7) && integer(input.palette, 0, 3), 'invalid physical stage')
          return Object.freeze({
            rotation: input.rotation,
            palette: input.palette,
            stage: file(input.stage),
            texture: file(input.texture),
          })
        }),
      ),
    })
  })
  check(
    declarations.length > 0 && new Set(declarations.map(row => entry(row.source))).size === declarations.length,
    'duplicate or empty ART suppliers',
  )
  const captured = new Map<string, { sha256: string; bytes: Buffer }>()
  let total = 0
  const read = async (ref: ScriptEyeCandyFile, maximum = MAX_FILE): Promise<Buffer> => {
    const before = captured.get(ref.path)
    if (before) {
      check(before.sha256 === ref.sha256 && before.bytes.length <= maximum, 'conflicting source path/hash')
      return before.bytes
    }
    const input = await readBytes(ref.path)
    check(types.isUint8Array(input) && !types.isProxy(input), 'missing or oversized file ' + ref.path)
    const length = Reflect.apply(typedArrayBytes, input, []) as number
    check(length > 0 && length <= maximum, 'missing or oversized file ' + ref.path)
    const bytes = Buffer.alloc(length)
    Reflect.apply(copyTypedArray, bytes, [input])
    check(hash(bytes) === ref.sha256, 'file hash differs ' + ref.path)
    total += bytes.length
    check(total <= MAX_TOTAL, 'aggregate content byte limit exceeded')
    captured.set(ref.path, { sha256: ref.sha256, bytes })
    return bytes
  }
  const selected = options.parseRules(await read(ruleFile, 4 * 1024 * 1024)),
    names = nameMessages(await read(nameFile, 4 * 1024 * 1024)),
    sounds = parseOriginalDescriptionMessages(await read(soundFile, 4 * 1024 * 1024))
  check(
    selected.length > 0 && selected.length <= 256 && new Set(selected.map(row => row.id)).size === selected.length,
    'bounded unique selected effect rows required',
  )
  check(
    selected.every(
      row =>
        integer(row.id, 0, 0x7fffffff) &&
        integer(row.number, 0, 511) &&
        (row.scale === 50 || row.scale === 100) &&
        typeof row.back === 'boolean' &&
        (row.blend === undefined || row.blend === 'add' || row.blend === 'normal'),
    ),
    'unsupported selected resource rule',
  )
  const requiredEmptySound = options.requiredEmptySound === undefined ? 24070 : options.requiredEmptySound
  check(requiredEmptySound === null || integer(requiredEmptySound, 0, 0x7fffffff), 'invalid required silent sound')
  if (requiredEmptySound !== null)
    check(
      sounds.get(requiredEmptySound) === '',
      'selected sound' + requiredEmptySound + ' must be an explicitly empty source row',
    )
  const loaded = new Map<string, ScriptEyeCandyLayer & { fps: number; frameCount: number }>()
  const artMetadata: OriginalEyeCandyArtMetadata[] = []
  const required = new Set<string>()
  for (const rule of selected)
    for (const kind of (rule.back ? ['fore', 'back'] : ['fore']) as ('fore' | 'back')[]) {
      const name = names.get(rule.number)
      check(typeof name === 'string' && /^[A-Za-z0-9_-]+$/.test(name), 'missing or unsafe selected ART name')
      const stem = `${name}_${kind === 'fore' ? 'F' : 'B'}`,
        key = `art/eye_candy/${stem}.art`.toLowerCase(),
        resource = `Original/eye_candy/${stem}`
      required.add(key)
      if (loaded.has(key)) continue
      const declared = declarations.find(row => entry(row.source) === key)
      check(
        declared && declared.resourcePath === resource,
        'ART supplier/resource differs from selected source name/layer',
      )
      const decoded = parseArt(await read(declared.source), declared.source.sourceEntry, { trailingData: 'preserve' })
      check(
        integer(decoded.header.fps, 1, 1000) && integer(decoded.header.framesPerRotation, 1, 128),
        'unsupported EyeCandy playback bounds',
      )
      const effectivePalette = decoded.palettes.some(row => row.slot === 1) ? 1 : 0
      check(
        decoded.palettes.some(row => row.slot === effectivePalette),
        'requested palette1 and fallback palette0 are absent',
      )
      for (const palette of decoded.palettes) {
        const colorKey = palette.words[0]! & 0xffffff
        check(
          decoded.frames.every(frame =>
            frame.indices.every(index => index === 0 || (palette.words[index]! & 0xffffff) !== colorKey),
          ),
          'used nonzero index aliases transparent color',
        )
      }
      const meta = json(await read(declared.meta, 2 * 1024 * 1024), declared.meta.path)
      record(meta)
      check(
        meta.frameRate === decoded.header.fps &&
          meta.frameCount === decoded.header.framesPerRotation &&
          meta.stageCount === decoded.storedRotations &&
          meta.sourceFlags === decoded.header.flags &&
          meta.imageExtension === 'png' &&
          meta.triggerFrame === decoded.header.actionFrame &&
          meta.animated === Boolean(decoded.header.flags & 2) &&
          Array.isArray(meta.paletteSlots) &&
          meta.paletteSlots.length === decoded.palettes.length &&
          meta.paletteSlots.every((slot, index) => slot === decoded.palettes[index]!.slot),
        'Meta playback/source fields differ',
      )
      check(declared.meta.path === `Gfx/2D/${resource}/Meta.json`, 'Meta path differs from source resource')
      check(
        declared.stages.length === decoded.storedRotations * decoded.palettes.length,
        'complete physical stage/palette inventory required',
      )
      const stageKeys = new Set<string>(),
        stages: ScriptEyeCandyLayer['stages'][number][] = []
      for (const input of declared.stages) {
        const key = `${input.palette}:${input.rotation}`
        check(
          !stageKeys.has(key) &&
            input.rotation < decoded.storedRotations &&
            decoded.palettes.some(row => row.slot === input.palette),
          'duplicate or absent physical stage',
        )
        stageKeys.add(key)
        const direction = DIRECTIONS[input.rotation]!,
          prefix = `Gfx/2D/${resource}/${input.palette}/${direction}`
        check(
          input.stage.path === prefix + '/Stage.json' && input.texture.path === prefix + '/Sprite.png',
          'stage path differs from source resource',
        )
        const image = pixels(await read(input.texture), decoded, input.palette)
        stage(
          json(await read(input.stage, 2 * 1024 * 1024), input.stage.path),
          image,
          decoded.frames.filter(frame => frame.rotation === input.rotation),
          resource,
          input.palette,
          direction,
        )
        if (input.palette === effectivePalette)
          stages.push(
            Object.freeze({
              rotation: input.rotation,
              palette: input.palette,
              stagePath: input.stage.path,
              stageHash: input.stage.sha256,
              texturePath: input.texture.path,
              textureHash: input.texture.sha256,
            }),
          )
      }
      stages.sort((a, b) => a.rotation - b.rotation)
      loaded.set(
        key,
        Object.freeze({
          kind,
          resourcePath: resource,
          sourceHash: declared.source.sha256,
          metaPath: declared.meta.path,
          metaHash: declared.meta.sha256,
          stages: Object.freeze(stages),
          fps: decoded.header.fps,
          frameCount: decoded.header.framesPerRotation,
        }),
      )
      artMetadata.push(
        Object.freeze({
          number: rule.number,
          kind,
          fps: decoded.header.fps,
          frameCount: decoded.header.framesPerRotation,
          actionFrame: decoded.header.actionFrame,
        }),
      )
    }
  check(
    required.size === declarations.length && declarations.every(row => required.has(entry(row.source))),
    'unselected ART supplier',
  )
  const definitions: ScriptEyeCandyDefinition[] = selected.map(rule => {
    const name = names.get(rule.number)!,
      fore = loaded.get(`art/eye_candy/${name}_f.art`.toLowerCase())!,
      back = rule.back ? loaded.get(`art/eye_candy/${name}_b.art`.toLowerCase())! : null
    check(!back || (back.fps === fore.fps && back.frameCount === fore.frameCount), 'selected fore/back cadence differs')
    const layers = Object.freeze(
      [fore, ...(back ? [back] : [])].map(({ fps: _fps, frameCount: _count, ...layer }) => Object.freeze(layer)),
    )
    const facts = {
      id: rule.id,
      scalePercent: rule.scale,
      blend: rule.blend ?? 'add',
      fps: fore.fps,
      frameCount: fore.frameCount,
      layers,
    }
    return Object.freeze({
      ...facts,
      identity: hash(
        JSON.stringify({ facts, rules: ruleFile.sha256, names: nameFile.sha256, sound: soundFile.sha256 }),
      ),
    })
  })
  const catalog: ScriptEyeCandyCatalog = Object.freeze({
    version: 1,
    identity: hash(JSON.stringify({ profile, definitions })),
    definitions: Object.freeze(definitions),
  })
  return Object.freeze({
    catalog,
    sources: Object.freeze([ruleFile, nameFile, soundFile, ...declarations.map(row => row.source)]),
    artMetadata: Object.freeze(artMetadata),
  })
}

/** Source data and converted resources are independently pinned. This selected
 * profile admits only the nine reviewed nonlooping Add effects; it grants no
 * world object, script execution, source VFS winner or native save authority. */
export async function loadOriginalScriptEyeCandyContent(
  value: unknown,
  reader: { readBytes(path: string): Promise<Uint8Array | undefined> },
): Promise<OriginalScriptEyeCandyContent> {
  exact(value, ['format', 'version', 'profile', 'rules', 'names', 'sound', 'art'])
  check(
    value.format === 'openarcanum-original-script-eye-candy' &&
      value.version === 1 &&
      value.profile === 'native-healing-eye-candy-v1',
    'unsupported content profile',
  )
  sameEntry(file(value.rules, true), 'rules/scripteyecandy.mes')
  const resources = await loadOriginalEyeCandyResources(
    {
      profile: 'native-healing-eye-candy-v1',
      rules: value.rules,
      names: value.names,
      sound: value.sound,
      art: value.art,
      parseRules: rules,
    },
    reader,
  )
  return content(resources.catalog, resources.sources)
}
