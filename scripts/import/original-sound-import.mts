// SPDX-License-Identifier: GPL-3.0-or-later
import { parseOriginalMes } from '@openarcanum/original-formats/mes/OriginalMes'
import {
  readSoundSchemeCatalog,
  parseSoundEntry,
  type SoundScheme,
  type SoundTrack,
} from '../../@openarcanum/agate/src/shared/audio/SoundSchemes.ts'

export function selectOriginalSoundSchemes(
  indexBytes: Uint8Array,
  listBytes: Uint8Array,
  requested: readonly number[],
  identifyTrack: (resource: string) => Pick<SoundTrack, 'sha256' | 'file'>,
) {
  const index = parseOriginalMes(indexBytes),
    list = parseOriginalMes(listBytes)
  const schemes: SoundScheme[] = [{ id: 0, base: null, tracks: [] }]
  for (const id of requested) {
    if (!Number.isInteger(id) || id <= 0 || id > 2147483647 || schemes.some(s => s.id === id))
      throw new Error('Unique positive scheme IDs required')
    const description = index.get(id)
    if (description === undefined) throw new Error(`Missing scheme index ${id}`)
    const baseText = description.match(/#(\d+)/),
      base = baseText ? Number(baseText[1]) : null
    const tracks: SoundTrack[] = []
    if (base !== null)
      for (let offset = 0; offset < 100; offset++) {
        const entry = list.get(base + offset)
        if (entry === undefined) continue
        if (tracks.length >= 25) throw new Error('Native sound scheme exceeds 25 entries')
        const { path, ...parameters } = parseSoundEntry(entry)
        tracks.push({ ...parameters, ...identifyTrack(path) })
      }
    schemes.push({ id, base, tracks })
  }
  return readSoundSchemeCatalog({ version: 1, schemes })
}
