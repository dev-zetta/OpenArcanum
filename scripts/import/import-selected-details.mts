// SPDX-License-Identifier: GPL-3.0-or-later
import * as fs from 'node:fs/promises'
import { constants } from 'node:fs'
import * as path from 'node:path'
import { createHash } from 'node:crypto'
import Module from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { publishArtFiles } from './import-art.mts'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const maximumBytes = 4 * 1024 * 1024
const hash = (value: Uint8Array) => createHash('sha256').update(value).digest('hex')
const json = (value: unknown) => Buffer.from(JSON.stringify(value, null, 2) + '\n')
export interface ImportSelectedDetailsOptions {
  intgame: string
  sourceEntry: string
  output: string
}
type ContentApi = {
  loadOriginalSelectedDetailContent(
    value: unknown,
    reader: {
      readBytes(name: string): Promise<Uint8Array | undefined>
    },
  ): Promise<{ identity: string; message(id: number): string | null }>
}
let api: Promise<ContentApi> | undefined
function check(value: unknown, detail: string): asserts value {
  if (!value) throw new Error(`Selected detail import: ${detail}`)
}
async function contentApi(): Promise<ContentApi> {
  return (api ??= (async () => {
    const { build } = await import('esbuild')
    const built = await build({
      stdin: {
        contents:
          "export {loadOriginalSelectedDetailContent} from '../@openarcanum/agate/src/server/authority/OriginalSelectedDetailContent';",
        resolveDir: root,
        sourcefile: 'selected-detail-import-api.ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    })
    const ctor = Module as typeof Module & { _nodeModulePaths(directory: string): string[] }
    const filename = path.join(root, 'local-tmp', 'selected-detail-import-api.cjs')
    const compiled = new ctor(filename) as InstanceType<typeof Module> & {
      _compile(source: string, file: string): void
    }
    compiled.filename = filename
    compiled.paths = ctor._nodeModulePaths(root)
    compiled._compile(built.outputFiles[0]!.text, filename)
    return compiled.exports as ContentApi
  })())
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
async function capture(filename: string): Promise<{ bytes: Buffer; pin: InputPin }> {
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
        before.size <= BigInt(maximumBytes) &&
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
/** Explicit loose supplier only. The source entry is provenance supplied by the
 * caller, never an inferred archive winner. Publication preserves installed
 * edits and emits a separate candidate; no retail text is baked into code. */
export async function importSelectedDetails(options: ImportSelectedDetailsOptions) {
  check(options && typeof options === 'object', 'explicit options required')
  for (const key of ['intgame', 'sourceEntry', 'output'] as const) {
    const field = Object.getOwnPropertyDescriptor(options, key)
    check(
      field && Object.hasOwn(field, 'value') && typeof field.value === 'string' && field.value.length > 0,
      `explicit ${key} required`,
    )
  }
  // Capture all caller choices before the first await.
  const filename = path.resolve(options.intgame),
    output = path.resolve(options.output),
    sourceEntry = options.sourceEntry
  const selected = await capture(filename)
  const target = 'source/SelectedDetails/intgame.mes'
  const descriptor = {
    format: 'openarcanum-original-selected-details',
    version: 1,
    profile: 'native-selected-detail-text-v1',
    intgame: { path: target, sourceEntry, sha256: selected.pin.sha256 },
  }
  const files = new Map<string, Buffer>([[target, selected.bytes]])
  const content = await (await contentApi()).loadOriginalSelectedDetailContent(descriptor, {
    async readBytes(name) {
      return files.get(name)
    },
  })
  const current = await capture(filename)
  check(JSON.stringify(current.pin) === JSON.stringify(selected.pin), 'source changed before publication')
  files.set('rules/OriginalSelectedDetails.json', json(descriptor))
  files.set(
    'SelectedDetailsImport.json',
    json({
      format: 'openarcanum-selected-details-import',
      version: 1,
      identity: content.identity,
      inputs: [selected.pin],
      requiredStatusIds: [9, 10, 26, 27],
      scope:
        'Whole explicit intgame.mes text supplier only. No inferred VFS, object visibility, selected-window drawing, script or AP admission.',
    }),
  )
  return { ...(await publishArtFiles(files, output, content.identity)), identity: content.identity }
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const args = process.argv.slice(2),
    values: Record<string, string> = {}
  for (let index = 0; index < args.length; index += 2) {
    const name = args[index],
      value = args[index + 1]
    check(
      name && ['--output', '--intgame', '--source-entry'].includes(name) && value && !Object.hasOwn(values, name),
      'Usage: import-selected-details --output DIR --intgame FILE --source-entry mes/intgame.mes',
    )
    values[name] = value
  }
  console.log(
    JSON.stringify(
      await importSelectedDetails({
        output: values['--output']!,
        intgame: values['--intgame']!,
        sourceEntry: values['--source-entry']!,
      }),
      null,
      2,
    ),
  )
}
