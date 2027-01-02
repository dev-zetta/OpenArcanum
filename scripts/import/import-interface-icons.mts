// SPDX-License-Identifier: GPL-3.0-or-later
import * as fs from 'node:fs/promises'
import { constants } from 'node:fs'
import * as path from 'node:path'
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import Module, { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { publishArtFiles } from './import-art.mts'

const require = createRequire(import.meta.url)
const { buildArtAtlases } =
  require('../../@openarcanum/asset-converter/dist/src/art/ArtAtlas.cjs') as typeof import('../../@openarcanum/asset-converter/lib/src/art/ArtAtlas.cjs')
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const hash = (value: Uint8Array) => createHash('sha256').update(value).digest('hex')
const json = (value: unknown) => Buffer.from(JSON.stringify(value, null, 2) + '\n')
const maximumFileBytes = 64 * 1024 * 1024,
  maximumTotalBytes = 256 * 1024 * 1024
export interface ImportInterfaceIconsOptions {
  names: string
  artRoot: string
  indexes?: readonly number[]
  output: string
}
interface Policy {
  readonly label: string
  readonly indexes: readonly number[]
  readonly required: boolean
  readonly assets: string
  readonly format: string
  readonly profile: string
  readonly rule: string
  readonly report: string
  readonly reportFormat: string
  readonly scope: string
  readonly load: 'loadOriginalSelectedIconContent' | 'loadOriginalTownmapNoteIconContent'
}
type ContentApi = {
  parseOriginalDescriptionMessages(bytes: Uint8Array): Map<number, string>
  originalSelectedIconSourceEntry(name: string): string
  originalTownmapNoteIconSourceEntry(name: string): string
  loadOriginalSelectedIconContent(value: unknown, reader: Reader): Promise<Loaded>
  loadOriginalTownmapNoteIconContent(value: unknown, reader: Reader): Promise<Loaded>
}
interface Reader {
  readBytes(name: string): Promise<Uint8Array | undefined>
}
interface Loaded {
  identity: string
  maximumFrameDimensions?: { readonly width: number; readonly height: number }
  types?: readonly { readonly type: number; readonly index: number; readonly enabled: true }[]
}
let api: Promise<ContentApi> | undefined
async function contentApi(): Promise<ContentApi> {
  return (api ??= (async () => {
    const { build } = await import('esbuild')
    const built = await build({
      stdin: {
        contents:
          "export {parseOriginalDescriptionMessages} from '../@openarcanum/agate/src/server/authority/OriginalObjectDescription'; export {originalSelectedIconSourceEntry,loadOriginalSelectedIconContent} from '../@openarcanum/agate/src/server/authority/OriginalSelectedIconContent'; export {originalTownmapNoteIconSourceEntry,loadOriginalTownmapNoteIconContent} from '../@openarcanum/agate/src/server/authority/OriginalTownmapNoteIconContent';",
        resolveDir: root,
        sourcefile: 'interface-icon-import-api.ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    })
    const ctor = Module as typeof Module & { _nodeModulePaths(directory: string): string[] }
    const filename = path.join(root, 'local-tmp', 'interface-icon-import-api.cjs')
    const compiled = new ctor(filename) as InstanceType<typeof Module> & {
      _compile(source: string, file: string): void
    }
    compiled.filename = filename
    compiled.paths = ctor._nodeModulePaths(root)
    compiled._compile(built.outputFiles[0]!.text, filename)
    return compiled.exports as ContentApi
  })())
}
/** Shared bounded loose supplier and publication path; callers supply fixed
 * feature policy, never a user-selected loader or asset namespace. */
export function createInterfaceIconImporter(input: Policy) {
  const policy = Object.freeze({ ...input, indexes: Object.freeze([...input.indexes]) })
  function check(value: unknown, detail: string): asserts value {
    if (!value) throw new Error(`${policy.label}: ${detail}`)
  }
  interface InputPin {
    path: string
    sha256: string
    bytes: number
    dev: string
    ino: string
    mtimeNs: string
    ctimeNs: string
  }
  async function capture(filename: string, maximum = maximumFileBytes): Promise<{ bytes: Buffer; pin: InputPin }> {
    const handle = await fs.open(filename, constants.O_RDONLY | constants.O_NOFOLLOW)
    try {
      const before = await handle.stat({ bigint: true }),
        link = await fs.lstat(filename, { bigint: true })
      check(
        before.isFile() &&
          !link.isSymbolicLink() &&
          before.dev === link.dev &&
          before.ino === link.ino &&
          before.size >= 0n &&
          before.size <= BigInt(maximum) &&
          (await fs.realpath(filename)) === filename,
        'regular bounded non-symlink source required',
      )
      const raw = Buffer.alloc(Number(before.size) + 1)
      let length = 0
      while (length < raw.length) {
        const next = await handle.read(raw, length, raw.length - length, length)
        if (!next.bytesRead) break
        length += next.bytesRead
      }
      const after = await handle.stat({ bigint: true }),
        current = await fs.lstat(filename, { bigint: true })
      check(
        length === Number(before.size) &&
          after.isFile() &&
          !current.isSymbolicLink() &&
          before.dev === after.dev &&
          before.ino === after.ino &&
          before.size === after.size &&
          before.mtimeNs === after.mtimeNs &&
          before.ctimeNs === after.ctimeNs &&
          after.dev === current.dev &&
          after.ino === current.ino &&
          after.size === current.size &&
          after.mtimeNs === current.mtimeNs &&
          after.ctimeNs === current.ctimeNs,
        'source changed during bounded read',
      )
      const bytes = Buffer.from(raw.subarray(0, length))
      return {
        bytes,
        pin: {
          path: filename,
          sha256: hash(bytes),
          bytes: length,
          dev: after.dev.toString(),
          ino: after.ino.toString(),
          mtimeNs: after.mtimeNs.toString(),
          ctimeNs: after.ctimeNs.toString(),
        },
      }
    } finally {
      await handle.close()
    }
  }
  /** The root is explicitly the physical art/interface directory, not a VFS
   * mount search. Every path component has exactly one case-insensitive match. */
  async function resolveLoose(directory: string, relative: string): Promise<string> {
    let current = directory
    const parts = relative.split('/')
    for (let index = 0; index < parts.length; index++) {
      const directory = await fs.opendir(current),
        matches: import('node:fs').Dirent[] = []
      let count = 0
      for await (const entry of directory) {
        check(++count <= 100000, 'loose ART directory entry bound')
        if (entry.name.toLowerCase() === parts[index]!.toLowerCase()) matches.push(entry)
        check(matches.length <= 1, 'missing or case-ambiguous loose ART supplier')
      }
      check(matches.length === 1, 'missing or case-ambiguous loose ART supplier')
      const selected = matches[0]!
      check(
        !selected.isSymbolicLink() && (index === parts.length - 1 ? selected.isFile() : selected.isDirectory()),
        'regular contained loose ART supplier required',
      )
      current = path.join(current, selected.name)
    }
    check((await fs.realpath(current)) === current, 'loose ART symlink path is unsupported')
    return current
  }
  async function importIcons(options: ImportInterfaceIconsOptions) {
    check(options && typeof options === 'object' && !types.isProxy(options), 'explicit options required')
    for (const key of ['names', 'artRoot', 'output'] as const) {
      const field = Object.getOwnPropertyDescriptor(options, key)
      check(
        field && Object.hasOwn(field, 'value') && typeof field.value === 'string' && field.value.length > 0,
        `explicit ${key} required`,
      )
    }
    let indexes: readonly number[]
    if (policy.required) {
      check(!Object.hasOwn(options, 'indexes'), 'note icon indexes are fixed by the required profile')
      indexes = policy.indexes
    } else {
      const indexesField = Object.getOwnPropertyDescriptor(options, 'indexes')
      check(
        indexesField &&
          Object.hasOwn(indexesField, 'value') &&
          Array.isArray(indexesField.value) &&
          !types.isProxy(indexesField.value) &&
          indexesField.value.length > 0 &&
          indexesField.value.length <= 64,
        'explicit bounded indexes required',
      )
      indexes = Array.from({ length: indexesField.value.length }, (_, index) => {
        const field = Object.getOwnPropertyDescriptor(indexesField.value, String(index))
        check(
          field &&
            Object.hasOwn(field, 'value') &&
            typeof field.value === 'number' &&
            Number.isInteger(field.value) &&
            policy.indexes.includes(field.value),
          'unsupported noncritter index',
        )
        return field.value as number
      })
      check(new Set(indexes).size === indexes.length, 'duplicate index')
    }
    const namesFile = path.resolve(options.names),
      artRoot = path.resolve(options.artRoot),
      output = path.resolve(options.output)
    const rootStat = await fs.lstat(artRoot, { bigint: true })
    check(
      rootStat.isDirectory() && !rootStat.isSymbolicLink() && (await fs.realpath(artRoot)) === artRoot,
      'explicit regular art/interface root required',
    )
    const selectedNames = await capture(namesFile, 4 * 1024 * 1024),
      content = await contentApi()
    const table = content.parseOriginalDescriptionMessages(selectedNames.bytes)
    const names = {
      path: `source/${policy.assets}/interface.mes`,
      sourceEntry: 'art/interface/interface.mes',
      sha256: selectedNames.pin.sha256,
    }
    const files = new Map<string, Buffer>([[names.path, selectedNames.bytes]]),
      inputs = [selectedNames.pin]
    const icons: {
      index: number
      source: { path: string; sourceEntry: string; sha256: string }
      image: { path: string; sha256: string; width: number; height: number }
      frame: { x: number; y: number; width: number; height: number }
    }[] = []
    const derivations: unknown[] = [],
      selectedPaths: { relative: string; filename: string }[] = []
    let retainedBytes = selectedNames.bytes.length
    for (const index of indexes) {
      const name = table.get(index)
      check(name !== undefined, `missing exact interface MES row ${index}`)
      const sourceEntry = (
          policy.required ? content.originalTownmapNoteIconSourceEntry : content.originalSelectedIconSourceEntry
        )(name),
        relative = sourceEntry.slice('art/interface/'.length)
      const filename = await resolveLoose(artRoot, relative),
        selected = await capture(filename)
      const resourcePath = `${policy.assets}/${index}`,
        built = buildArtAtlases(selected.bytes, sourceEntry, resourcePath, { trailingData: 'preserve' })
      const sheet = built.sheets.find(row => row.paletteSlot === 0 && row.direction === 'North')
      const first = sheet?.stage.frames[`${resourcePath}/0/North/0`]
      check(sheet && first && !first.trimmed && !first.rotated, 'missing exact palette0/North/frame0 atlas')
      const source = { path: `source/${policy.assets}/${index}.art`, sourceEntry, sha256: selected.pin.sha256 }
      const image = {
        path: `Gfx/2D/${policy.assets}/${index}/Sprite.png`,
        sha256: hash(sheet.png),
        width: sheet.stage.meta.size.w,
        height: sheet.stage.meta.size.h,
      }
      const frame = { x: first.frame.x, y: first.frame.y, width: first.frame.w, height: first.frame.h }
      retainedBytes += selected.bytes.length + sheet.png.length
      check(retainedBytes <= maximumTotalBytes, 'aggregate retained source/image budget exceeded')
      files.set(source.path, selected.bytes)
      files.set(image.path, Buffer.from(sheet.png))
      inputs.push(selected.pin)
      selectedPaths.push({ relative, filename })
      icons.push({ index, source, image, frame })
      derivations.push({
        index,
        resourcePath,
        source: built.source,
        selected: { palette: 0, rotation: 0, frame: 0 },
        image,
        frame,
        meta: built.meta,
        frameMetadata: first,
        stageImage: sheet.stage.meta,
        stageFrameCount: Object.keys(sheet.stage.frames).length,
      })
    }
    const descriptor = { format: policy.format, version: 1, profile: policy.profile, names, icons }
    const validated = await content[policy.load](descriptor, {
      async readBytes(name) {
        return files.get(name)
      },
    })
    for (const selected of selectedPaths)
      check(
        (await resolveLoose(artRoot, selected.relative)) === selected.filename,
        'loose namespace changed before publication',
      )
    const afterRoot = await fs.lstat(artRoot, { bigint: true })
    check(
      afterRoot.isDirectory() &&
        !afterRoot.isSymbolicLink() &&
        afterRoot.dev === rootStat.dev &&
        afterRoot.ino === rootStat.ino,
      'ART root changed before publication',
    )
    for (const input of inputs) {
      const current = await capture(input.path, input.path === namesFile ? 4 * 1024 * 1024 : maximumFileBytes)
      check(JSON.stringify(current.pin) === JSON.stringify(input), 'source changed before publication')
    }
    files.set(policy.rule, json(descriptor))
    files.set(
      policy.report,
      json({
        format: policy.reportFormat,
        version: 1,
        identity: validated.identity,
        inputs,
        derivations,
        ...(policy.required
          ? { types: validated.types, maximumFrameDimensions: validated.maximumFrameDimensions }
          : {}),
        scope: policy.scope,
      }),
    )
    return {
      ...(await publishArtFiles(files, output, validated.identity)),
      identity: validated.identity,
      indexes: Object.freeze([...indexes]),
      ...(policy.required ? { maximumFrameDimensions: validated.maximumFrameDimensions } : {}),
    }
  }
  return importIcons
}
