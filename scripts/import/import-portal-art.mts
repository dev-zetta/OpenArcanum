// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash, randomUUID } from 'node:crypto'
import { createReadStream } from 'node:fs'
import * as fs from 'node:fs/promises'
import * as path from 'node:path'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
const require = createRequire(import.meta.url),
  Zip = require('node-stream-zip') as typeof import('node-stream-zip')
const sha = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex')
async function existing(file: string): Promise<Buffer | null> {
  try {
    return await fs.readFile(file)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw error
  }
}
async function install(file: string, bytes: Buffer): Promise<'created' | 'unchanged'> {
  const old = await existing(file)
  if (old) {
    if (!old.equals(bytes)) throw new Error('Refusing to overwrite edited Portal source: ' + file)
    return 'unchanged'
  }
  await fs.mkdir(path.dirname(file), { recursive: true })
  const temporary = file + '.' + randomUUID() + '.tmp'
  try {
    await fs.writeFile(temporary, bytes, { flag: 'wx' })
    await fs.link(temporary, file)
  } finally {
    await fs.rm(temporary, { force: true })
  }
  return 'created'
}
/** Private retail sources remain in the selected data root. Identical imports
 * are a no-op; edited files are never replaced. No compiled game scripts run. */
export async function importPortalArt(archive: string, dataPath: string, reportPath: string) {
  const archivePath = path.resolve(archive),
    root = path.resolve(dataPath),
    report = path.resolve(reportPath),
    before = await fs.stat(archivePath),
    zip = new Zip.async({ file: archivePath })
  if (report === archivePath || root === archivePath) throw new Error('Archive and output paths must be distinct')
  const refs: { path: string; sourceEntry: string; sha256: string }[] = [],
    outputs: { path: string; disposition: 'created' | 'unchanged' }[] = []
  try {
    const all = await zip.entries(),
      entries = Object.values(all)
        .filter(row => !row.isDirectory && /^art\/portal\/[A-Za-z0-9_. -]+\.(art|mes)$/i.test(row.name))
        .sort((a, b) => a.name.localeCompare(b.name)),
      seen = new Set<string>()
    if (entries.length < 2 || entries.length > 4096) throw new Error('Bounded original Portal source set required')
    for (const row of entries) {
      const key = row.name.toLowerCase()
      if (seen.has(key) || row.size < 1 || row.size > 32 * 1024 * 1024)
        throw new Error('Invalid or ambiguous Portal source ' + row.name)
      seen.add(key)
      if (!key.endsWith('.art') && key !== 'art/portal/portal.mes') continue
      const raw = await zip.entryData(row.name),
        relative = 'source/OriginalPortalArt/' + path.posix.basename(row.name),
        destination = path.join(root, relative)
      if (raw.length !== row.size) throw new Error('Original Portal entry length changed')
      outputs.push({ path: relative, disposition: await install(destination, raw) })
      refs.push({ path: relative, sourceEntry: row.name, sha256: sha(raw) })
    }
  } finally {
    await zip.close()
  }
  const mes = refs.find(row => row.sourceEntry.toLowerCase() === 'art/portal/portal.mes')
  if (!mes) throw new Error('Original Portal MES missing')
  const declaration = {
      format: 'openarcanum-original-portal-art',
      version: 1,
      mes,
      arts: refs.filter(row => row !== mes),
    },
    file = path.join(root, 'rules/OriginalPortalArt.json'),
    bytes = Buffer.from(JSON.stringify(declaration, null, 2) + '\n')
  const disposition = await install(file, bytes),
    hash = createHash('sha256')
  for await (const chunk of createReadStream(archivePath)) hash.update(chunk)
  const after = await fs.stat(archivePath)
  if (before.ino !== after.ino || before.size !== after.size || before.mtimeMs !== after.mtimeMs)
    throw new Error('Original archive changed during Portal import')
  await fs.mkdir(path.dirname(report), { recursive: true })
  await fs.writeFile(
    report,
    JSON.stringify(
      {
        completed: true,
        archive: { path: archivePath, bytes: after.size, sha256: hash.digest('hex') },
        dataPath: root,
        declaration: { path: file, sha256: sha(bytes), disposition },
        arts: declaration.arts.length,
        outputs,
      },
      null,
      2,
    ) + '\n',
    { flag: 'wx' },
  )
  return { arts: declaration.arts.length, disposition, report }
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  if (process.argv.length !== 5)
    throw new Error('Usage: npm run local -- node scripts/import/import-portal-art.mts ARCHIVE DATA_ROOT FRESH_REPORT')
  console.log(await importPortalArt(process.argv[2]!, process.argv[3]!, process.argv[4]!))
}
