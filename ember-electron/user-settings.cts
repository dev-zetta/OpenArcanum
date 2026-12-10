// SPDX-License-Identifier: GPL-3.0-or-later
import fs from 'node:fs'
import path from 'node:path'

export interface DesktopUserSettings {
  readonly retailDirectory?: string
}

export type RetailDirectorySource = 'cli' | 'env' | 'settings' | 'none'

export interface ResolvedRetailDirectory {
  readonly directory: string | undefined
  readonly source: RetailDirectorySource
}

export function readUserSettings(settingsPath: string): DesktopUserSettings {
  try {
    if (!fs.existsSync(settingsPath)) return Object.freeze({})
    const raw = JSON.parse(fs.readFileSync(settingsPath, 'utf8')) as unknown
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return Object.freeze({})
    const dir = (raw as Record<string, unknown>).retailDirectory
    if (typeof dir === 'string' && dir.trim().length > 0 && dir.length <= 2048 && !/[\x00-\x1f\x7f]/.test(dir)) {
      return Object.freeze({ retailDirectory: path.resolve(dir.trim()) })
    }
    return Object.freeze({})
  } catch {
    return Object.freeze({})
  }
}

export function writeUserSettings(settingsPath: string, next: DesktopUserSettings): void {
  const dir = path.dirname(settingsPath)
  fs.mkdirSync(dir, { recursive: true })
  const payload: Record<string, string> = {}
  if (typeof next.retailDirectory === 'string' && next.retailDirectory.trim().length > 0) {
    payload.retailDirectory = path.resolve(next.retailDirectory.trim())
  }
  const tmpPath = `${settingsPath}.${process.pid}.${Date.now()}.tmp`
  fs.writeFileSync(tmpPath, `${JSON.stringify(payload, null, 2)}\n`, { mode: 0o600 })
  fs.renameSync(tmpPath, settingsPath)
}

function parseCliRetailDir(argv: readonly string[]): string | undefined {
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!
    if (arg.startsWith('--retail-dir=')) {
      const value = arg.slice('--retail-dir='.length).trim()
      if (value) return path.resolve(value)
    } else if (arg === '--retail-dir') {
      const next = argv[i + 1]?.trim()
      if (next && !next.startsWith('--')) return path.resolve(next)
    }
  }
  return undefined
}

export function resolveRetailDirectory(options: {
  readonly argv: readonly string[]
  readonly env: Readonly<Record<string, string | undefined>>
  readonly settings: DesktopUserSettings
}): ResolvedRetailDirectory {
  const cli = parseCliRetailDir(options.argv)
  if (cli) return Object.freeze({ directory: cli, source: 'cli' })
  const envDir = options.env.OPENARCANUM_RETAIL_DIR?.trim()
  if (envDir) return Object.freeze({ directory: path.resolve(envDir), source: 'env' })
  if (options.settings.retailDirectory) {
    return Object.freeze({ directory: path.resolve(options.settings.retailDirectory), source: 'settings' })
  }
  return Object.freeze({ directory: undefined, source: 'none' })
}

export function countMapsInRetailList(entries: readonly string[]): { readonly mapsIndexed: number; readonly sectorsIndexed: number } {
  const maps = new Set<string>()
  let sectorsIndexed = 0
  for (const entry of entries) {
    if (!entry.startsWith('maps/')) continue
    const parts = entry.split('/')
    if (parts.length < 3) continue
    const mapName = parts[1]!
    if (entry.endsWith('.sec')) {
      maps.add(mapName)
      sectorsIndexed++
    } else if (parts[2] === 'map.prp') {
      maps.add(mapName)
    }
  }
  return Object.freeze({ mapsIndexed: maps.size, sectorsIndexed })
}

export function mimeTypeForVirtualPath(virtualPath: string): string {
  const ext = path.extname(virtualPath).toLowerCase()
  switch (ext) {
    case '.mp3': return 'audio/mpeg'
    case '.wav': return 'audio/wav'
    case '.json': return 'application/json; charset=utf-8'
    case '.mes':
    case '.txt':
    case '.dlg': return 'text/plain; charset=utf-8'
    case '.png': return 'image/png'
    case '.bmp': return 'image/bmp'
    default: return 'application/octet-stream'
  }
}
