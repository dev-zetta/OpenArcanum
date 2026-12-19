// SPDX-License-Identifier: GPL-3.0-or-later
import fs from 'node:fs'
import path from 'node:path'

export interface DesktopUserSettings {
  readonly modulesDirectory?: string
  readonly activeModules?: readonly string[]
}

export function readUserSettings(settingsPath: string): DesktopUserSettings {
  try {
    if (!fs.existsSync(settingsPath)) return Object.freeze({})
    const raw = JSON.parse(fs.readFileSync(settingsPath, 'utf8')) as unknown
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return Object.freeze({})
    const obj = raw as Record<string, unknown>
    const out: { modulesDirectory?: string; activeModules?: readonly string[] } = {}
    if (
      typeof obj.modulesDirectory === 'string' &&
      obj.modulesDirectory.trim().length > 0 &&
      obj.modulesDirectory.length <= 2048 &&
      !/[\x00-\x1f\x7f]/.test(obj.modulesDirectory)
    ) {
      out.modulesDirectory = path.resolve(obj.modulesDirectory.trim())
    }
    if (
      Array.isArray(obj.activeModules) &&
      obj.activeModules.length <= 128 &&
      obj.activeModules.every(m => typeof m === 'string' && /^[a-z0-9][a-z0-9._:-]{1,63}$/.test(m))
    ) {
      out.activeModules = Object.freeze([...new Set(obj.activeModules as string[])])
    }
    return Object.freeze(out)
  } catch {
    return Object.freeze({})
  }
}

export function writeUserSettings(settingsPath: string, next: DesktopUserSettings): void {
  const dir = path.dirname(settingsPath)
  fs.mkdirSync(dir, { recursive: true })
  const payload: Record<string, unknown> = {}
  if (typeof next.modulesDirectory === 'string' && next.modulesDirectory.trim().length > 0) {
    payload.modulesDirectory = path.resolve(next.modulesDirectory.trim())
  }
  if (Array.isArray(next.activeModules) && next.activeModules.length > 0) {
    payload.activeModules = [...new Set(next.activeModules)]
  }
  const tmpPath = `${settingsPath}.${process.pid}.${Date.now()}.tmp`
  fs.writeFileSync(tmpPath, `${JSON.stringify(payload, null, 2)}\n`, { mode: 0o600 })
  fs.renameSync(tmpPath, settingsPath)
}
