// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { parseArt } from '@openarcanum/original-formats/art/BinaryArt'
import { resolveOriginalVisualArt } from '@openarcanum/original-formats/art/OriginalVisualArt'
import { parseOriginalMes } from '@openarcanum/original-formats/mes/OriginalMes'
import { originalInventoryFootprint } from '../trade/OriginalInventoryGrid'
import { exactKeys, integer } from './AuthorityTypes'

export async function loadOriginalPcDaggerInventoryArt(
  value: unknown,
  read: (path: string) => Promise<Uint8Array | null | undefined>,
) {
  const namesEntry = 'art/item/item_inven.mes'
  if (
    !exactKeys(value, ['format', 'version', 'aid', 'names', 'art']) ||
    value.format !== 'openarcanum-pc-dagger-inventory-art' ||
    value.version !== 1 ||
    !integer(value.aid) ||
    value.aid < 0 ||
    value.aid > 0xffffffff
  )
    throw Error('Invalid original dagger inventory ART declaration')
  const readSource = async (ref: unknown) => {
    if (
      !exactKeys(ref, ['path', 'sourceEntry', 'sha256']) ||
      typeof ref.path !== 'string' ||
      !/^source\/OriginalPcMotion\/[a-zA-Z0-9_.-]+$/.test(ref.path) ||
      typeof ref.sourceEntry !== 'string' ||
      typeof ref.sha256 !== 'string' ||
      !/^[a-f0-9]{64}$/.test(ref.sha256)
    )
      throw Error('Invalid dagger inventory ART source')
    const bytes = await read(ref.path)
    if (
      !(bytes instanceof Uint8Array) ||
      bytes.byteLength > 1024 * 1024 ||
      createHash('sha256').update(bytes).digest('hex') !== ref.sha256
    )
      throw Error('Dagger inventory ART source bytes differ')
    return { bytes, entry: ref.sourceEntry }
  }
  const [names, raw] = await Promise.all([readSource(value.names), readSource(value.art)])
  if (names.entry.toLowerCase() !== namesEntry) throw Error('Original item inventory MES required')
  const resolved = resolveOriginalVisualArt(value.aid, { mes: new Map([[namesEntry, parseOriginalMes(names.bytes)]]) })
  if (resolved.sourceEntry.toLowerCase() !== raw.entry.toLowerCase())
    throw Error('Original dagger inventory AID resolves to another ART')
  const art = parseArt(raw.bytes, raw.entry, { trailingData: 'preserve' })
  const frame = art.frames.find(row => row.rotation === resolved.visual.rotation && row.frame === resolved.visual.frame)
  if (!frame) throw Error('Original dagger inventory ART frame is missing')
  const identity = createHash('sha256').update(names.bytes).update(raw.bytes).digest('hex')
  return Object.freeze({ aid: value.aid, identity, footprint: originalInventoryFootprint(frame) })
}
