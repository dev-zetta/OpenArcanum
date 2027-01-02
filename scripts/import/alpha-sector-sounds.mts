// SPDX-License-Identifier: GPL-3.0-or-later
import { originalDatPath } from '@openarcanum/original-formats/maps/OriginalDatDirectory'
import { parseOriginalSector } from '@openarcanum/original-formats/maps/OriginalSector'
import { assertSoundLoopPcmHeader } from '../../@openarcanum/agate/src/shared/audio/SoundSchemes.ts'
import { alphaGroundSourceKey } from './alpha-source-profile.mts'
import type { openAlphaStage } from './alpha-source-stage.mts'
import { selectOriginalSoundSchemes } from './original-sound-import.mts'

export async function writeAlphaSectorSounds(
  stage: ReturnType<typeof openAlphaStage>,
  sources: readonly { sourceEntry: string; sha256: string }[],
  write: (name: string, bytes: Buffer) => Promise<void>,
) {
  const schemeIds = new Set<number>()
  for (const source of sources) {
    const name = alphaGroundSourceKey(source.sourceEntry)
    if (stage.references.get(name)?.sha256 !== source.sha256)
      throw new Error(`Staged sector sound source differs at ${source.sourceEntry}`)
    const sounds = parseOriginalSector(stage.read(name), source.sourceEntry).metadata?.sounds
    if (!sounds || sounds.flags !== 0) throw new Error(`Unsupported sector sound defaults in ${source.sourceEntry}`)
    schemeIds.add(sounds.musicScheme)
    schemeIds.add(sounds.ambientScheme)
  }
  schemeIds.delete(0)
  const tracks = new Map<string, string>()
  const indexed = new Map<string, { sha256: string; file: string }>()
  const index = 'sound/schemeindex.mes',
    list = 'sound/schemelist.mes'
  const catalog = selectOriginalSoundSchemes(
    stage.read(index),
    stage.read(list),
    [...schemeIds].sort((a, b) => a - b),
    resource => {
      const name = originalDatPath(`sound/${resource}`),
        existing = indexed.get(name)
      if (existing) return existing
      const bytes = stage.read(name)
      assertSoundLoopPcmHeader(bytes.subarray(0, 44), bytes.length)
      const sha256 = stage.references.get(name)!.sha256,
        file = sha256 + '.wav'
      tracks.set(file, name)
      const track = { sha256, file }
      indexed.set(name, track)
      return track
    },
  )
  const json = (value: unknown) => Buffer.from(JSON.stringify(value, null, 2) + '\n')
  for (const [file, name] of tracks) await write(`Sound/${file}`, stage.read(name))
  await write('Sound/catalog.json', json(catalog))
  await write(
    'Sound/provenance.json',
    json({
      tables: [index, list].map(name => stage.references.get(name)),
      tracks: [...indexed.keys()].map(name => stage.references.get(name)),
      sectors: sources,
    }),
  )
  const calendarSource = 'rules/gameinit.mes',
    calendarPath = 'source/alpha/' + calendarSource
  await write(calendarPath, stage.read(calendarSource))
  await write(
    'rules/OriginalCalendar.json',
    json({
      format: 'openarcanum-original-calendar',
      version: 1,
      profile: 'source-arcanum-calendar-v1',
      sourceEntry: calendarSource,
      source: { path: calendarPath, sha256: stage.references.get(calendarSource)!.sha256 },
    }),
  )
  await write('rules/OriginalSectorSounds.json', json({ format: 'openarcanum-original-sector-sounds', version: 1 }))
}
