// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash, randomUUID } from 'node:crypto'
import { createReadStream } from 'node:fs'
import * as fs from 'node:fs/promises'
import { createRequire } from 'node:module'
import * as path from 'node:path'
import { pathToFileURL } from 'node:url'
const require = createRequire(import.meta.url)
const StreamZip = require('node-stream-zip') as typeof import('node-stream-zip')
const parser =
  require('../../@openarcanum/asset-converter/dist/src/converters/parsers/AIBehaviourParser.cjs') as typeof import('../../@openarcanum/asset-converter/lib/src/converters/parsers/AIBehaviourParser.cjs')
const Record =
  require('../../@openarcanum/asset-converter/dist/src/classes/Record.cjs') as typeof import('../../@openarcanum/asset-converter/lib/src/classes/Record.cjs')

const ENTRY = 'rules/ai_params.mes'
const defaults = {
  archive: 'local-data/unpacked_data.zip',
  output: 'local-data/rules/AiPackets.json',
  report: 'local-data/research/ai/packet-import-report.json',
}
const sha256 = (bytes: Buffer) => createHash('sha256').update(bytes).digest('hex')
async function hashFile(filename: string): Promise<string> {
  const hash = createHash('sha256')
  for await (const bytes of createReadStream(filename)) hash.update(bytes)
  return hash.digest('hex')
}
async function readExisting(filename: string): Promise<Buffer | null> {
  try {
    return await fs.readFile(filename)
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null
    throw error
  }
}
async function createAtomically(filename: string, bytes: Buffer): Promise<void> {
  await fs.mkdir(path.dirname(filename), { recursive: true })
  const temporary = `${filename}.${randomUUID()}.tmp`
  try {
    await fs.writeFile(temporary, bytes, { flag: 'wx', mode: 0o600 })
    // Link installs a complete file atomically and refuses to replace a file
    // created or edited by another writer between inspection and publication.
    await fs.link(temporary, filename)
  } finally {
    await fs.rm(temporary, { force: true })
  }
}
async function writeReport(filename: string, value: unknown): Promise<void> {
  await fs.mkdir(path.dirname(filename), { recursive: true })
  const temporary = `${filename}.${randomUUID()}.tmp`
  try {
    await fs.writeFile(temporary, `${JSON.stringify(value, null, 2)}\n`, { flag: 'wx', mode: 0o600 })
    await fs.rename(temporary, filename)
  } finally {
    await fs.rm(temporary, { force: true })
  }
}

/** Preserve original packet IDs and only the supported D17 capability. The
 * existing converter validates all 17 signed int32 values and explicit 0/1. */
export function convertAiPackets(bytes: Buffer) {
  const records = [...bytes.toString('latin1').matchAll(/\{(\d+)\}\{([^}]+)\}/g)].map(
    match => new Record(match[1], match[2]),
  )
  if (!records.length) throw new Error('The original AI packet table is empty')
  const packets = parser
    .parseRecords(records)
    .ai_params.map(packet => ({ id: packet.recordKey, canOpenDoors: packet.canOpenDoors }))
    .sort((left, right) => left.id - right.id)
  return { format: 'openarcanum-ai-packets', version: 1, packets }
}

export async function importAiPackets(options: { archive?: string; output?: string; report?: string } = {}) {
  const archivePath = path.resolve(options.archive || defaults.archive)
  const outputPath = path.resolve(options.output || defaults.output)
  const reportPath = path.resolve(options.report || defaults.report)
  if (new Set([archivePath, outputPath, reportPath]).size !== 3)
    throw new Error('Archive, output and report paths must be distinct')
  const before = await fs.stat(archivePath),
    zip = new StreamZip.async({ file: archivePath })
  let source: Buffer
  try {
    const entries = await zip.entries(),
      entry = entries[ENTRY]
    if (!entry || entry.isDirectory || entry.size < 1 || entry.size > 2 * 1024 * 1024)
      throw new Error('Missing or oversized original rules/ai_params.mes')
    source = await zip.entryData(ENTRY)
  } finally {
    await zip.close()
  }
  const catalog = convertAiPackets(source),
    bytes = Buffer.from(`${JSON.stringify(catalog, null, 2)}\n`),
    outputHash = sha256(bytes)
  const archiveHash = await hashFile(archivePath),
    after = await fs.stat(archivePath)
  if (before.size !== after.size || before.mtimeMs !== after.mtimeMs || before.ino !== after.ino)
    throw new Error('The original archive changed while importing')
  let selected = outputPath,
    disposition: 'created' | 'unchanged' | 'candidate' = 'created'
  const current = await readExisting(outputPath)
  if (current?.equals(bytes)) disposition = 'unchanged'
  else if (current) {
    const extension = path.extname(outputPath),
      stem = extension ? outputPath.slice(0, -extension.length) : outputPath
    selected = `${stem}.candidate-${outputHash.slice(0, 12)}${extension || '.json'}`
    if (selected === reportPath || selected === archivePath)
      throw new Error('Candidate path conflicts with an input/report')
    disposition = 'candidate'
  }
  if (disposition !== 'unchanged') {
    try {
      await createAtomically(selected, bytes)
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST' || !(await readExisting(selected))?.equals(bytes)) {
        throw new Error(`Refusing to overwrite existing AI packet content: ${selected}`, { cause: error })
      }
    }
  }
  const report = {
    format: 'openarcanum-ai-packet-import-report',
    version: 1,
    source: {
      archive: archivePath,
      archiveSha256: archiveHash,
      archiveSize: before.size,
      entry: ENTRY,
      entrySha256: sha256(source),
    },
    output: { requested: outputPath, filename: selected, sha256: outputHash, disposition },
    packets: catalog.packets.length,
    canOpenDoors: catalog.packets.filter(packet => packet.canOpenDoors).length,
    ...(current && !current.equals(bytes) ? { preservedOutputSha256: sha256(current) } : {}),
  }
  await writeReport(reportPath, report)
  return { ...report, report: reportPath }
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const options: Record<string, string> = {}
  const args = process.argv.slice(2)
  for (let index = 0; index < args.length; index += 2) {
    const key = args[index]?.replace(/^--/, '')
    if (!key || !['archive', 'output', 'report'].includes(key) || !args[index + 1]) {
      throw new Error('Usage: node scripts/import/import-ai-packets.mts [--archive ZIP] [--output JSON] [--report JSON]')
    }
    options[key] = args[index + 1]
  }
  console.log(JSON.stringify(await importAiPackets(options), null, 2))
}
