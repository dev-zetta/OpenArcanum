// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { constants, createReadStream, createWriteStream, type Stats } from 'node:fs'
import { lstat, mkdir, open, readFile, readdir, realpath, rm, writeFile, type FileHandle } from 'node:fs/promises'
import path from 'node:path'
import { Readable, Transform } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { parseArgs } from 'node:util'
import { createInflate } from 'node:zlib'
import { parseOriginalDatFooter } from '@openarcanum/original-formats/maps/OriginalDatFooter'
import {
  ORIGINAL_DAT_DIRECTORY_MAX_BYTES,
  originalDatPath,
  parseOriginalDatDirectory,
  type OriginalDatMember,
} from '@openarcanum/original-formats/maps/OriginalDatDirectory'
import { parseOriginalMapList, parseOriginalMapProperties } from '@openarcanum/original-formats/maps/OriginalMap'
import { alphaSourceProfile as profile, alphaRegions } from './alpha-source-profile.mts'

const executable = ['Arcanum.exe', 'a07f9ac1bb5aa9df4904a53cbe81ff4cdb217fb1751b9a40b8a9d0232bbf9e99'] as const
const baseArchives = [
  ['tig.dat', 'c9b48eb6396c514eba3805fb4847df67db3c67ef9f13a79ea21bbf7dd329a09b'],
  ['arcanum1.dat', '7a3ce000b1765f5c11d5af7c3b0126ae5e2ba5f0693dd82dd1d3e3e687f4ca31'],
  ['arcanum2.dat', '3f7e9faa639e83b235b6dda13b303b324043850bead6ee1e0d43be4a0e0e6ce7'],
  ['arcanum3.dat', '3759a19a70c56b98bc393d245984749363ecbb633c04ab439c4b16a5af551370'],
] as const
const moduleArchives = [
  ['modules/Arcanum.dat', '534cee358d41868a68f3468da4417b0269335757452a5f0dcc32a98be3b50c99'],
  ['modules/arcanum.patch0', '52ee07f97388ea465c83a83a34730699c1d8890fb615e4c5dee90429698e983f'],
] as const
const mapNames = Object.values(alphaRegions).map(region => region.name.toLowerCase())
const aggregates = Object.values(alphaRegions).map(region => region.aggregate)
const sharedRoots = new Set([
  'art',
  'dlg',
  'mes',
  'oemes',
  'players',
  'portrait',
  'proto',
  'rules',
  'scr',
  'semes',
  'sound',
  'terrain',
  'worldmap',
])
const maxMemberBytes = 128 * 1024 * 1024

type Archive = { handle: FileHandle; source: string; sha256: string; stat: Stats }
type Supplier = { archive: Archive; member: OriginalDatMember } | { loose: string }

function selected(resource: string): boolean {
  const [root, map, file] = resource.split('/')
  return (
    aggregates.some(row => row.stagedPath === resource) ||
    Boolean(map && (sharedRoots.has(root) || (root === 'maps' && file && mapNames.includes(map))))
  )
}

async function readSlice(handle: FileHandle, offset: number, length: number): Promise<Buffer> {
  const bytes = Buffer.alloc(length)
  let filled = 0
  while (filled < length) {
    const { bytesRead } = await handle.read(bytes, filled, length - filled, offset + filled)
    if (bytesRead === 0) throw new Error('Original archive ended during a metadata read')
    filled += bytesRead
  }
  return bytes
}

function sameFile(before: Stats, after: Stats): boolean {
  return (
    before.dev === after.dev &&
    before.ino === after.ino &&
    before.size === after.size &&
    before.mtimeMs === after.mtimeMs &&
    before.ctimeMs === after.ctimeMs
  )
}

async function openInput(root: string, source: string): Promise<FileHandle> {
  const filename = path.join(root, source)
  if ((await realpath(filename)) !== filename)
    throw new Error(`Expected an original file without symlink aliases at ${source}`)
  return open(filename, constants.O_RDONLY | constants.O_NOFOLLOW)
}

async function fingerprint(handle: FileHandle, source: string, expected: string): Promise<Stats> {
  const before = await handle.stat()
  if (!before.isFile()) throw new Error(`Expected an original file at ${source}`)
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(source, { fd: handle.fd, start: 0, autoClose: false })) hash.update(chunk)
  if (!sameFile(before, await handle.stat()) || hash.digest('hex') !== expected) {
    throw new Error(`Unsupported or changed original file ${source}. Expected SHA-256 ${expected} for ${profile}.`)
  }
  return before
}

async function indexArchive(
  root: string,
  source: string,
  sha256: string,
  archives: Archive[],
  resources: Map<string, Supplier>,
): Promise<void> {
  try {
    await lstat(path.join(root, `${source}.ignore`))
    throw new Error(`The ${profile} profile does not support ${source}.ignore`)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
  }
  const handle = await openInput(root, source)
  let archive: Archive
  try {
    archive = { handle, source, sha256, stat: await fingerprint(handle, source, sha256) }
  } catch (error) {
    await handle.close()
    throw error
  }
  archives.push(archive)
  const size = archive.stat.size
  const footer = parseOriginalDatFooter(await readSlice(handle, size - 24, 24), size, source)
  const directoryLength = size - footer.directoryTableOffset - (footer.variant === 'DAT1' ? 28 : 12)
  if (directoryLength < 8 || directoryLength > ORIGINAL_DAT_DIRECTORY_MAX_BYTES) {
    throw new Error(`Original DAT directory exceeds the supported bounds in ${source}`)
  }
  const directory = await readSlice(handle, footer.directoryTableOffset, directoryLength)
  for (const member of parseOriginalDatDirectory(directory, footer)) {
    if (selected(member.path)) resources.set(member.path, { archive, member })
  }
}

async function indexLoose(game: string, root: string, resources: Map<string, Supplier>): Promise<void> {
  const indexed = new Set<string>()
  async function visit(directory: string): Promise<void> {
    for (const entry of await readdir(path.join(game, root, directory), { withFileTypes: true })) {
      const filename = path.posix.join(directory, entry.name)
      const resource = originalDatPath(filename)
      const isBranch =
        sharedRoots.has(resource) || resource === 'maps' || mapNames.some(map => resource === `maps/${map}`)
      if (!isBranch && !selected(resource)) continue
      if (entry.isDirectory()) {
        await visit(filename)
      } else if (selected(resource)) {
        if (!entry.isFile() || indexed.has(resource))
          throw new Error(`Invalid or ambiguous loose resource ${root}/${filename}`)
        indexed.add(resource)
        resources.set(resource, { loose: `${root}/${filename}` })
      } else if (entry.isSymbolicLink()) {
        throw new Error(`Loose resource directory is a symlink at ${root}/${filename}`)
      }
    }
  }
  if (!(await lstat(path.join(game, root))).isDirectory())
    throw new Error(`Expected a loose resource directory at ${root}`)
  await visit('')
}

async function writeResource(game: string, output: string, resource: string, input: Supplier) {
  const filename = path.join(output, resource)
  await mkdir(path.dirname(filename), { recursive: true })
  const loose = 'loose' in input
  const handle = loose ? await openInput(game, input.loose) : input.archive.handle
  try {
    const before = loose ? await handle.stat() : input.archive.stat
    if (!before.isFile()) throw new Error(`Expected a regular resource at ${resource}`)
    const size = loose ? before.size : input.member.byteLength
    const packed = loose ? size : input.member.packedByteLength
    const offset = loose ? 0 : input.member.dataOffset
    if (Math.max(size, packed) > maxMemberBytes) throw new Error(`Resource exceeds extraction bounds at ${resource}`)
    // The archive owner retains the descriptor. Numeric descriptors avoid
    // attaching one persistent FileHandle close listener per archive member.
    const source = packed
      ? createReadStream(loose ? input.loose : input.archive.source, {
          fd: handle.fd,
          start: offset,
          end: offset + packed - 1,
          autoClose: false,
        })
      : Readable.from([])
    const hash = createHash('sha256')
    let bytes = 0
    const measure = new Transform({
      transform(chunk: Buffer, _encoding, callback) {
        bytes += chunk.length
        if (bytes > size) {
          callback(new Error(`Resource exceeds its declared size at ${resource}`))
          return
        }
        hash.update(chunk)
        callback(null, chunk)
      },
    })
    const decoded = !loose && input.member.storage === 'zlib' ? [createInflate()] : []
    await pipeline([source, ...decoded, measure, createWriteStream(filename, { flags: 'wx', mode: 0o600 })])
    if (bytes !== size || (loose && !sameFile(before, await handle.stat())))
      throw new Error(`Incomplete or changed resource at ${resource}`)
    return {
      path: resource,
      bytes,
      sha256: hash.digest('hex'),
      source: loose
        ? { loose: input.loose }
        : {
            archive: input.archive.source,
            offset,
            packedBytes: packed,
            recordOffset: input.member.recordOffset,
            storage: input.member.storage,
          },
    }
  } finally {
    if (loose) await handle.close()
  }
}

async function stage(game: string, out: string): Promise<void> {
  const output = path.join(await realpath(path.dirname(out)), path.basename(out))
  const withinGame = path.relative(game, output)
  if (
    withinGame === '' ||
    (!withinGame.startsWith(`..${path.sep}`) && withinGame !== '..' && !path.isAbsolute(withinGame))
  ) {
    throw new Error('Choose an output directory outside the original installation')
  }
  const resources = new Map<string, Supplier>(),
    archives: Archive[] = []
  const exe = await openInput(game, executable[0])
  try {
    await fingerprint(exe, ...executable)
  } finally {
    await exe.close()
  }
  const known = new Set<string>([...baseArchives, ...moduleArchives].map(([filename]) => filename))
  const candidates = (await readdir(game)).filter(name => /^(?:tig|arcanum.*)\.dat$/i.test(name))
  const modules = (await readdir(path.join(game, 'modules'))).filter(name => /^arcanum\.(?:dat|patch\d+)$/i.test(name))
  for (const filename of [...candidates, ...modules.map(name => `modules/${name}`)]) {
    if (!known.has(filename)) throw new Error(`Unsupported archive ${filename} for ${profile}`)
  }
  try {
    for (const [source, sha256] of baseArchives) await indexArchive(game, source, sha256, archives, resources)
    await indexLoose(game, 'data', resources)
    for (const [source, sha256] of moduleArchives) await indexArchive(game, source, sha256, archives, resources)
    await indexLoose(game, 'modules/Arcanum', resources)
    await mkdir(output, { mode: 0o700 })
    try {
      const files = []
      for (const resource of [...resources.keys()].sort())
        files.push(await writeResource(game, output, resource, resources.get(resource)!))
      for (const aggregate of aggregates) {
        const file = files.find(row => row.path === aggregate.stagedPath)
        if (
          file &&
          (file.sha256 !== aggregate.sha256 || !('loose' in file.source) || file.source.loose !== aggregate.sourceEntry)
        ) {
          throw new Error(`Unsupported native mobile aggregate at ${aggregate.sourceEntry}`)
        }
      }
      for (const archive of archives) {
        if (!sameFile(archive.stat, await archive.handle.stat()))
          throw new Error(`Original archive changed during extraction at ${archive.source}`)
      }
      const registry = parseOriginalMapList(await readFile(path.join(output, 'rules/maplist.mes')))
      const maps = []
      for (const name of mapNames) {
        const map = registry.maps.find(row => row.name.toLowerCase() === name)
        if (!map) throw new Error(`The original map registry does not declare ${name}`)
        const properties = `maps/${name}/map.prp`
        parseOriginalMapProperties(await readFile(path.join(output, properties)), properties)
        if (!files.some(file => file.path.startsWith(`maps/${name}/`) && file.path.endsWith('.sec')))
          throw new Error(`No sectors staged for ${name}`)
        maps.push({
          name: map.name,
          registryKey: map.registryKey,
          runtimeMapId: map.runtimeMapId,
          originalStart: map.originalStart,
        })
      }
      const manifest = {
        format: 'openarcanum-alpha-source',
        version: 1,
        profile,
        executable: { path: executable[0], sha256: executable[1] },
        archives: archives.map(row => ({ path: row.source, bytes: row.stat.size, sha256: row.sha256 })),
        maps,
        files,
      }
      await writeFile(path.join(output, 'source-manifest.json'), JSON.stringify(manifest, null, 2) + '\n', {
        flag: 'wx',
        mode: 0o600,
      })
      console.info(`Staged ${files.length} original resources for ${maps.length} maps in ${output}`)
    } catch (error) {
      await rm(output, { recursive: true, force: true })
      throw error
    }
  } finally {
    await Promise.all(archives.map(row => row.handle.close()))
  }
}

try {
  const { values } = parseArgs({ options: { game: { type: 'string' }, out: { type: 'string' } } })
  if (!values.game || !values.out)
    throw new Error('Usage: npm run stage:alpha-source -- --game <original installation> --out <new directory>')
  await stage(await realpath(values.game), path.resolve(values.out))
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error))
  process.exitCode = 1
}
