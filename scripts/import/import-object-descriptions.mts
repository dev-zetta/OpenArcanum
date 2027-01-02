// SPDX-License-Identifier: GPL-3.0-or-later
import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import { createHash } from 'node:crypto'
import Module from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { publishArtFiles } from './import-art.mts'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const hash = (value: Uint8Array) => createHash('sha256').update(value).digest('hex')
const json = (value: unknown) => Buffer.from(JSON.stringify(value, null, 2) + '\n')
export interface ImportObjectDescriptionsOptions {
  output: string
  description: string
  gamedesc?: string
  gamekey?: string
}
type ContentApi = {
  loadOriginalObjectDescriptionContent(
    value: unknown,
    reader: { readBytes(name: string): Promise<Uint8Array | undefined> },
  ): Promise<{ identity: string; maximumDescriptionId: number }>
}
let api: Promise<ContentApi> | undefined
function check(value: unknown, detail: string): asserts value {
  if (!value) throw new Error(`Object description import: ${detail}`)
}
async function contentApi(): Promise<ContentApi> {
  return (api ??= (async () => {
    const { build } = await import('esbuild'),
      built = await build({
        stdin: {
          contents:
            "export {loadOriginalObjectDescriptionContent} from '../@openarcanum/agate/src/server/authority/OriginalObjectDescription';",
          resolveDir: root,
          sourcefile: 'object-description-import-api.ts',
        },
        bundle: true,
        platform: 'node',
        format: 'cjs',
        target: 'node24',
        write: false,
      })
    const ctor = Module as typeof Module & { _nodeModulePaths(directory: string): string[] },
      filename = path.join(root, 'local-tmp', 'object-description-import-api.cjs')
    const compiled = new ctor(filename) as InstanceType<typeof Module> & {
      _compile(source: string, file: string): void
    }
    compiled.filename = filename
    compiled.paths = ctor._nodeModulePaths(root)
    compiled._compile(built.outputFiles[0]!.text, filename)
    return compiled.exports as ContentApi
  })())
}
/** Explicit loose MES suppliers only, never an inferred archive/VFS winner.
 * Complete source bytes are retained; changed output is candidate-published by
 * the common importer and can never overwrite an installed description rule. */
export async function importObjectDescriptions(options: ImportObjectDescriptionsOptions) {
  check(
    options &&
      typeof options === 'object' &&
      typeof options.output === 'string' &&
      options.output.length > 0 &&
      typeof options.description === 'string' &&
      options.description.length > 0,
    'output and system description supplier required',
  )
  const output = path.resolve(options.output),
    selected = [options.description, options.gamedesc, options.gamekey]
  check(
    selected.every(value => value === undefined || (typeof value === 'string' && value.length > 0)),
    'explicit source filenames required',
  )
  const filenames = selected.map(value => (value === undefined ? null : path.resolve(value))),
    names = ['description', 'gamedesc', 'gamekey']
  check(
    new Set(filenames.filter(value => value !== null)).size === filenames.filter(value => value !== null).length,
    'source suppliers must be distinct',
  )
  const files = new Map<string, Buffer>(),
    inputs: {
      path: string
      sha256: string
      bytes: number
      dev: number
      ino: number
      mtimeMs: number
      ctimeMs: number
    }[] = []
  const references: ({ path: string; sourceEntry: string; sha256: string } | null)[] = []
  for (let index = 0; index < filenames.length; index++) {
    const filename = filenames[index]!
    if (filename === null) {
      references.push(null)
      continue
    }
    const handle = await fs.open(filename, 'r')
    try {
      const before = await handle.stat(),
        link = await fs.lstat(filename)
      check(
        before.isFile() &&
          !link.isSymbolicLink() &&
          before.size >= 0 &&
          before.size <= 4 * 1024 * 1024 &&
          (await fs.realpath(filename)) === filename,
        'regular bounded source required',
      )
      const raw = Buffer.alloc(before.size + 1)
      let length = 0
      while (length < raw.length) {
        const next = await handle.read(raw, length, raw.length - length, length)
        if (!next.bytesRead) break
        length += next.bytesRead
      }
      const after = await handle.stat()
      check(
        length === before.size &&
          before.dev === after.dev &&
          before.ino === after.ino &&
          before.size === after.size &&
          before.mtimeMs === after.mtimeMs &&
          before.ctimeMs === after.ctimeMs,
        'source changed during read',
      )
      const bytes = Buffer.from(raw.subarray(0, length)),
        target = `source/ObjectDescriptions/${names[index]}.mes`,
        sha256 = hash(bytes)
      files.set(target, bytes)
      references.push({ path: target, sourceEntry: `mes/${names[index]}.mes`, sha256 })
      inputs.push({
        path: filename,
        sha256,
        bytes: length,
        dev: after.dev,
        ino: after.ino,
        mtimeMs: after.mtimeMs,
        ctimeMs: after.ctimeMs,
      })
    } finally {
      await handle.close()
    }
  }
  const descriptor = {
    format: 'openarcanum-original-object-descriptions',
    version: 1,
    profile: 'native-object-examine-v1',
    description: references[0],
    gamedesc: references[1],
    gamekey: references[2],
  }
  const content = await (await contentApi()).loadOriginalObjectDescriptionContent(descriptor, {
    async readBytes(name) {
      return files.get(name)
    },
  })
  for (const input of inputs) {
    const stat = await fs.lstat(input.path)
    check(
      stat.isFile() &&
        !stat.isSymbolicLink() &&
        stat.dev === input.dev &&
        stat.ino === input.ino &&
        stat.size === input.bytes &&
        stat.mtimeMs === input.mtimeMs &&
        stat.ctimeMs === input.ctimeMs &&
        hash(await fs.readFile(input.path)) === input.sha256,
      'source changed before publication',
    )
  }
  files.set('rules/OriginalObjectDescriptions.json', json(descriptor))
  files.set(
    'ObjectDescriptionsImport.json',
    json({
      format: 'openarcanum-object-descriptions-import',
      version: 1,
      identity: content.identity,
      inputs,
      maximumDescriptionId: content.maximumDescriptionId,
      scope:
        'Explicit whole loose MES suppliers and description selection only. No archive/VFS winner, native detailed window/action, hover visibility or script admission claim.',
    }),
  )
  return {
    ...(await publishArtFiles(files, output, content.identity)),
    identity: content.identity,
    maximumDescriptionId: content.maximumDescriptionId,
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const args = process.argv.slice(2),
    values: Record<string, string> = {}
  for (let index = 0; index < args.length; index += 2) {
    const name = args[index],
      value = args[index + 1]
    check(
      ['--output', '--description', '--gamedesc', '--gamekey'].includes(name) &&
        !!value &&
        !Object.hasOwn(values, name),
      'Usage: import-object-descriptions --output DIR --description FILE [--gamedesc FILE] [--gamekey FILE]',
    )
    values[name] = value
  }
  console.log(
    JSON.stringify(
      await importObjectDescriptions({
        output: values['--output'],
        description: values['--description'],
        gamedesc: values['--gamedesc'],
        gamekey: values['--gamekey'],
      }),
      null,
      2,
    ),
  )
}
