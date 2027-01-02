// SPDX-License-Identifier: GPL-3.0-or-later
import fs from 'node:fs/promises'
import path from 'node:path'
import { parseArgs } from 'node:util'
import { RetailDatVirtualFs } from '@openarcanum/original-formats/maps/RetailDatVirtualFs'
import { parseOriginalMapList } from '@openarcanum/original-formats/maps/OriginalMap'
import { parseOriginalSector } from '@openarcanum/original-formats/maps/OriginalSector'
import { indexDialogue, parseScript } from '@openarcanum/original-formats/scripts/BinaryScript'
import { actionCatalog } from '@openarcanum/original-formats/scripts/OpcodeCatalog'

const CATALOG_ACTION_NAMES = new Set(actionCatalog.map(op => op.name))

const { values } = parseArgs({
  options: {
    source: { type: 'string' },
    out: { type: 'string' },
    help: { type: 'boolean' },
  },
})

if (values.help || !values.source) {
  console.info('Usage: node scripts/verify/audit-retail-script-corpus.mts --source <ArcanumDir> [--out report.json]')
  process.exit(values.help ? 0 : 1)
}

const vfs = await RetailDatVirtualFs.open(values.source)
try {
  const mapList = parseOriginalMapList(await vfs.readBytes('rules/maplist.mes'), 'rules/MapList.mes')
  const maps = mapList.maps.map(entry => {
    const mapPrefix = `maps/${entry.name.toLowerCase()}/`
    const sectorFiles = vfs
      .list(mapPrefix)
      .filter(e => e.normalizedPath.endsWith('.sec'))
      .map(e => e.displayPath)
    return { name: entry.name, sectorFiles }
  })
  const totalSectors = maps.reduce((sum, m) => sum + m.sectorFiles.length, 0)

  // Sample offline sector parsing across key campaign maps (Crash Site/Shrouded Hills/Tarant/Caladon/Vendigroth/Void)
  const sampleMapNames = ['Arcanum1-024-fixed', 'Void', 'Vendigroth']
  const sectorSamples: unknown[] = []
  for (const mapName of sampleMapNames) {
    const match = maps.find(m => m.name.toLowerCase().includes(mapName.toLowerCase()))
    if (match && match.sectorFiles.length > 0) {
      for (const sectorFile of match.sectorFiles.slice(0, 2)) {
        const parsed = parseOriginalSector(await vfs.readBytes(sectorFile), sectorFile)
        sectorSamples.push({
          mapName: match.name,
          sectorFile,
          lights: parsed.lights.length,
          tileScripts: parsed.tileScripts.length,
          objects: parsed.objects.length,
          musicScheme: parsed.metadata?.sounds.musicScheme ?? 0,
          ambientScheme: parsed.metadata?.sounds.ambientScheme ?? 0,
        })
      }
    }
  }

  const allEntries = vfs.list('')
  const scrEntries = allEntries.filter(e => e.normalizedPath.endsWith('.scr'))
  const dlgEntries = allEntries.filter(e => e.normalizedPath.endsWith('.dlg'))

  let parsedScr = 0
  let failedScr = 0
  let totalActionOps = 0
  let supportedActionOps = 0
  const actionCounts = new Map<string, number>()
  const unsupportedActionCounts = new Map<string, number>()

  for (const entry of scrEntries) {
    try {
      const bytes = await vfs.readBytes(entry.normalizedPath)
      const script = parseScript(bytes, entry.displayPath)
      parsedScr += 1
      for (const row of script.rows) {
        for (const op of [row.action, row.otherwise]) {
          totalActionOps += 1
          actionCounts.set(op.name, (actionCounts.get(op.name) ?? 0) + 1)
          if (CATALOG_ACTION_NAMES.has(op.name)) {
            supportedActionOps += 1
          } else {
            unsupportedActionCounts.set(op.name, (unsupportedActionCounts.get(op.name) ?? 0) + 1)
          }
        }
      }
    } catch {
      failedScr += 1
    }
  }

  let parsedDlg = 0
  let failedDlg = 0
  let totalDlgLines = 0
  for (const entry of dlgEntries) {
    try {
      const bytes = await vfs.readBytes(entry.normalizedPath)
      const dlg = indexDialogue(bytes, entry.displayPath)
      parsedDlg += 1
      totalDlgLines += dlg.rows
    } catch {
      failedDlg += 1
    }
  }

  const topUnsupported = [...unsupportedActionCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 20)
    .map(([name, count]) => ({ name, count }))

  const coveragePercent = totalActionOps > 0 ? Number(((supportedActionOps / totalActionOps) * 100).toFixed(2)) : 100

  const report = {
    format: 'openarcanum-retail-corpus-audit',
    version: 1,
    indexedResources: vfs.entryCount,
    archivesMounted: vfs.archiveNames,
    mapsIndexed: maps.length,
    sectorsIndexed: totalSectors,
    sectorSamplesParsed: sectorSamples,
    scripts: {
      total: scrEntries.length,
      parsed: parsedScr,
      failed: failedScr,
      totalActionOpInstances: totalActionOps,
      supportedActionOpInstances: supportedActionOps,
      actionOpcodeCoveragePercent: coveragePercent,
      uniqueActionOpcodes: actionCounts.size,
      topUnsupportedActions: topUnsupported,
    },
    dialogues: {
      total: dlgEntries.length,
      parsed: parsedDlg,
      failed: failedDlg,
      totalIndexedLines: totalDlgLines,
    },
    cacheBytesPeak: vfs.cacheBytes,
    rssMiB: Number((process.memoryUsage().rss / (1024 * 1024)).toFixed(1)),
  }

  if (values.out) {
    await fs.mkdir(path.dirname(path.resolve(values.out)), { recursive: true })
    await fs.writeFile(path.resolve(values.out), JSON.stringify(report, null, 2) + '\n')
  }
  console.info(JSON.stringify(report, null, 2))
} finally {
  await vfs.close()
}
