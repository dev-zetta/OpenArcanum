// SPDX-License-Identifier: GPL-3.0-or-later
import fs from 'node:fs/promises'
import path from 'node:path'
import CheckpointStore from './CheckpointStore'

export const DEFAULT_CHECKPOINT_SLOT = 'default' as const
export const QUICKSAVE_SLOT = 'quicksave' as const
export const AUTOSAVE_SLOT = 'autosave' as const
export const MAX_NAMED_CHECKPOINT_SLOTS = 64

const NAMED_SLOT_PATTERN = /^[a-z0-9][a-z0-9_-]{0,47}$/
const RESERVED_SLOTS = new Set<string>([DEFAULT_CHECKPOINT_SLOT, QUICKSAVE_SLOT, AUTOSAVE_SLOT])

export interface CheckpointSlotSummary {
  readonly slot: string
  readonly bytes: number
  readonly savedAt: string | null
  readonly modifiedMs: number
  readonly version: number | null
  readonly mapId: string | null
}

function invalidSlotError(slot: unknown): Error {
  return Object.assign(
    new Error(`Invalid checkpoint slot name: ${typeof slot === 'string' ? slot.slice(0, 64) : typeof slot}`),
    { code: 'INVALID_CHECKPOINT_SLOT' },
  )
}

export function isValidCheckpointSlot(slot: unknown): slot is string {
  return typeof slot === 'string' && NAMED_SLOT_PATTERN.test(slot)
}

export function normalizeCheckpointSlot(slot: unknown): string {
  if (slot === undefined || slot === null || slot === '') return DEFAULT_CHECKPOINT_SLOT
  if (!isValidCheckpointSlot(slot)) throw invalidSlotError(slot)
  return slot
}

/**
 * Server-owned multi-slot checkpoint manager built over CheckpointStore.
 * Preserves the exact default checkpointPath for singleplayer/Alpha callers
 * while adding validated quicksave, autosave, and named slots inside a
 * dedicated server-controlled saves directory. Never accepts raw file paths.
 */
export default class MultiSlotCheckpointStore {
  readonly defaultStore: CheckpointStore
  readonly savesDir: string
  readonly fs: typeof fs

  constructor(
    defaultCheckpointFilename: string,
    { savesDir, filesystem = fs }: { savesDir?: string; filesystem?: typeof fs } = {},
  ) {
    this.defaultStore = new CheckpointStore(defaultCheckpointFilename, { filesystem })
    this.savesDir = path.resolve(savesDir ?? path.dirname(this.defaultStore.filename))
    this.fs = filesystem
  }

  private storeForSlot(slot: string): CheckpointStore {
    const normalized = normalizeCheckpointSlot(slot)
    if (normalized === DEFAULT_CHECKPOINT_SLOT) return this.defaultStore
    const basename =
      normalized === QUICKSAVE_SLOT
        ? 'quicksave.json'
        : normalized === AUTOSAVE_SLOT
          ? 'autosave.json'
          : `slot-${normalized}.json`
    const resolved = path.resolve(this.savesDir, basename)
    if (path.dirname(resolved) !== this.savesDir) throw invalidSlotError(slot)
    return new CheckpointStore(resolved, { filesystem: this.fs })
  }

  private slotNameFromFilename(filename: string): string | null {
    if (path.resolve(this.savesDir, filename) === this.defaultStore.filename) return DEFAULT_CHECKPOINT_SLOT
    if (filename === 'quicksave.json') return QUICKSAVE_SLOT
    if (filename === 'autosave.json') return AUTOSAVE_SLOT
    if (filename.startsWith('slot-') && filename.endsWith('.json')) {
      const candidate = filename.slice('slot-'.length, -'.json'.length)
      if (!RESERVED_SLOTS.has(candidate) && NAMED_SLOT_PATTERN.test(candidate)) return candidate
    }
    return null
  }

  async writeSlot(slot: string | undefined, document: unknown): Promise<string> {
    const normalized = normalizeCheckpointSlot(slot)
    if (!RESERVED_SLOTS.has(normalized)) {
      const existing = await this.listSlots()
      const alreadyExists = existing.some(entry => entry.slot === normalized)
      const namedCount = existing.filter(entry => !RESERVED_SLOTS.has(entry.slot)).length
      if (!alreadyExists && namedCount >= MAX_NAMED_CHECKPOINT_SLOTS) {
        throw Object.assign(new Error(`Checkpoint slot limit (${MAX_NAMED_CHECKPOINT_SLOTS}) reached`), {
          code: 'CHECKPOINT_SLOT_LIMIT',
        })
      }
    }
    const store = this.storeForSlot(normalized)
    await store.write(document)
    return normalized
  }

  async readSlot(slot: string | undefined): Promise<unknown> {
    const store = this.storeForSlot(normalizeCheckpointSlot(slot))
    return store.read()
  }

  async deleteSlot(slot: string): Promise<boolean> {
    const normalized = normalizeCheckpointSlot(slot)
    if (normalized === DEFAULT_CHECKPOINT_SLOT) {
      throw Object.assign(new Error('The default checkpoint slot cannot be deleted'), {
        code: 'INVALID_CHECKPOINT_SLOT',
      })
    }
    const store = this.storeForSlot(normalized)
    try {
      const dirStat = await this.fs.lstat(path.dirname(store.filename))
      if (!dirStat.isDirectory() || dirStat.isSymbolicLink()) {
        throw Object.assign(new Error('Save directory is invalid'), { code: 'CHECKPOINT_IO_ERROR' })
      }
      const stat = await this.fs.lstat(store.filename)
      if (!stat.isFile() || stat.isSymbolicLink()) {
        throw Object.assign(new Error('Checkpoint target is invalid'), { code: 'CHECKPOINT_IO_ERROR' })
      }
      await this.fs.unlink(store.filename)
      return true
    } catch (error) {
      const code =
        error && typeof error === 'object' && 'code' in error ? (error as { code?: unknown }).code : undefined
      if (code === 'ENOENT') return false
      throw error
    }
  }

  async listSlots(): Promise<readonly CheckpointSlotSummary[]> {
    const seen = new Map<string, string>()
    seen.set(DEFAULT_CHECKPOINT_SLOT, this.defaultStore.filename)
    try {
      const dirStat = await this.fs.lstat(this.savesDir)
      if (dirStat.isDirectory() && !dirStat.isSymbolicLink()) {
        const entries = await this.fs.readdir(this.savesDir, { withFileTypes: true })
        for (const entry of entries) {
          if (!entry.isFile() || entry.isSymbolicLink()) continue
          const slot = this.slotNameFromFilename(entry.name)
          if (slot && !seen.has(slot)) seen.set(slot, path.join(this.savesDir, entry.name))
        }
      }
    } catch (error) {
      const code =
        error && typeof error === 'object' && 'code' in error ? (error as { code?: unknown }).code : undefined
      if (code !== 'ENOENT')
        throw Object.assign(new Error('Unable to inspect checkpoint directory', { cause: error }), {
          code: 'CHECKPOINT_IO_ERROR',
        })
    }

    const summaries: CheckpointSlotSummary[] = []
    for (const [slot, filename] of seen) {
      try {
        const stat = await this.fs.lstat(filename)
        if (!stat.isFile() || stat.isSymbolicLink()) continue
        let savedAt: string | null = null
        let version: number | null = null
        let mapId: string | null = null
        try {
          const parsed = (await new CheckpointStore(filename, { filesystem: this.fs }).read()) as Record<
            string,
            unknown
          >
          if (parsed && typeof parsed === 'object') {
            if (typeof parsed.savedAt === 'string') savedAt = parsed.savedAt
            if (typeof parsed.version === 'number' && Number.isSafeInteger(parsed.version)) version = parsed.version
            if (typeof parsed.mapId === 'string') mapId = parsed.mapId
          }
        } catch {
          // Keep slot visible in listings even if schema/body fails full read;
          // loading it will surface the strict validation error.
        }
        summaries.push(
          Object.freeze({
            slot,
            bytes: stat.size,
            savedAt,
            modifiedMs: Math.trunc(stat.mtimeMs),
            version,
            mapId,
          }),
        )
      } catch {
        // Missing default slot or concurrently deleted file: skip cleanly.
      }
    }

    summaries.sort((a, b) => b.modifiedMs - a.modifiedMs || a.slot.localeCompare(b.slot))
    return Object.freeze(summaries)
  }
}
