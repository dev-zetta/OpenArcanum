// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import {
  OriginalObjectReader,
  readOriginalObject,
  encodeOriginalObject,
  type OriginalObject,
  type OriginalSourceSpan,
} from './OriginalObject.cjs'

export interface OriginalSectorScript {
  readonly flags: number
  readonly counters: number
  readonly scriptId: number
}
export interface OriginalTileScript extends OriginalSectorScript {
  readonly ordinal: number
  readonly nodeFlags: number
  readonly location: number
  readonly x: number
  readonly y: number
  /** Historical serialized next pointer, normally zero; retained as opaque bytes. */
  readonly next: number
  readonly source: OriginalSourceSpan
}
export interface OriginalSectorLight {
  readonly ordinal: number
  readonly objectHandle: { readonly low: number; readonly high: number }
  /** Original packed axes, prior to runtime transposition/rebasing. */
  readonly location: { readonly x: number; readonly y: number }
  readonly offset: { readonly x: number; readonly y: number }
  readonly flags: number
  readonly artId: number
  readonly color: { readonly red: number; readonly blue: number; readonly green: number; readonly padding: number }
  readonly tintColor: number
  readonly palette: number
  readonly padding44: number
  readonly source: OriginalSourceSpan
}
export interface OriginalSectorMetadata {
  readonly townmapInfo: number
  readonly aptitudeAdjustment: number
  readonly lightScheme: number
  readonly sounds: { readonly flags: number; readonly musicScheme: number; readonly ambientScheme: number }
}
export interface OriginalSectorObject extends OriginalObject {
  readonly ordinal: number
  readonly typeOrdinal: number
}
export interface OriginalSector {
  readonly format: 'openarcanum-original-sector'
  readonly version: 1
  readonly sourceEntry: string
  readonly sourceSha256: string
  readonly source: OriginalSourceSpan
  /** Original sector axes, not runtime axes. */
  readonly sector: { readonly x: number; readonly y: number }
  readonly packedId: string
  readonly lights: readonly OriginalSectorLight[]
  /** Complete original row-major y*64+x table; all AID bits are retained. */
  readonly groundAids: readonly number[]
  readonly roof: { readonly emptyMarker: 0 | 1; readonly aids: readonly number[] | null }
  readonly sectionMarker: number
  readonly tileScripts: readonly OriginalTileScript[]
  readonly sectorScript: OriginalSectorScript | null
  readonly metadata: OriginalSectorMetadata | null
  /** 128 raw UINT32 words, or null when the section version omits the mask. */
  readonly blockMask: readonly number[] | null
  readonly objects: readonly OriginalSectorObject[]
  readonly footerCount: number
  readonly spans: Readonly<Record<string, OriginalSourceSpan>>
}
export const ORIGINAL_SECTOR_LIMITS = Object.freeze({
  maxFileBytes: 8 * 1024 * 1024,
  maxLights: 65536,
  maxTileScripts: 65536,
  maxObjects: 65536,
})
const span = (offset: number, length: number): OriginalSourceSpan => Object.freeze({ offset, length })
const hash = (bytes: Uint8Array): string => createHash('sha256').update(bytes).digest('hex')
const uint = (value: number, max = 0xffffffff): number => {
  if (!Number.isSafeInteger(value) || value < 0 || value > max) throw new Error('Invalid original SEC unsigned integer')
  return value
}
const sint = (value: number): number => {
  if (!Number.isSafeInteger(value) || value < -0x80000000 || value > 0x7fffffff)
    throw new Error('Invalid original SEC signed integer')
  return value
}
function sectorIdentity(sourceEntry: string): { packedId: string; sector: { x: number; y: number } } {
  const match = typeof sourceEntry === 'string' ? sourceEntry.replaceAll('\\', '/').match(/(?:^|\/)(\d+)\.sec$/i) : null
  if (!match || match[1]!.length > 16) throw new Error('Original SEC entry requires a numeric sector filename')
  const id = BigInt(match[1]!)
  if (id >> 52n) throw new Error('Original SEC sector identity exceeds coordinate range')
  return {
    packedId: id.toString(),
    sector: Object.freeze({ x: Number(id & 0x3ffffffn), y: Number((id >> 26n) & 0x3ffffffn) }),
  }
}

/** Complete sequential SEC reader. Section order follows sector.c, including
 * 48-byte light records, optional roof table, versioned metadata, and the final
 * object-count footer. It does not invent identifiers for null-ID statics. */
export function parseOriginalSector(input: Uint8Array, sourceEntry: string): OriginalSector {
  if (!(input instanceof Uint8Array) || input.byteLength > ORIGINAL_SECTOR_LIMITS.maxFileBytes || input.byteLength < 20)
    throw new Error('Invalid original SEC byte size')
  const bytes = Buffer.from(input),
    identity = sectorIdentity(sourceEntry)
  const reader = new OriginalObjectReader(bytes, sourceEntry, 0, bytes.length - 4),
    spans: Record<string, OriginalSourceSpan> = {}
  const mark = <T,>(name: string, read: () => T): T => {
    const offset = reader.offset,
      value = read()
    spans[name] = span(offset, reader.offset - offset)
    return value
  }
  const lights = mark('lights', () => {
    const count = reader.u32()
    if (count > ORIGINAL_SECTOR_LIMITS.maxLights) reader.fail('SEC light count exceeds limit')
    return Object.freeze(
      Array.from({ length: count }, (_, ordinal): OriginalSectorLight => {
        const offset = reader.offset,
          data = reader.take(48)
        return Object.freeze({
          ordinal,
          objectHandle: Object.freeze({ low: data.readUInt32LE(), high: data.readUInt32LE(4) }),
          location: Object.freeze({ x: data.readUInt32LE(8), y: data.readUInt32LE(12) }),
          offset: Object.freeze({ x: data.readInt32LE(16), y: data.readInt32LE(20) }),
          flags: data.readUInt32LE(24),
          artId: data.readUInt32LE(28),
          color: Object.freeze({ red: data[32]!, blue: data[33]!, green: data[34]!, padding: data[35]! }),
          tintColor: data.readUInt32LE(36),
          palette: data.readInt32LE(40),
          padding44: data.readUInt32LE(44),
          source: span(offset, 48),
        })
      }),
    )
  })
  const groundAids = mark('ground', () => Object.freeze(Array.from({ length: 4096 }, () => reader.u32())))
  const roof = mark('roof', () => {
    const emptyMarker = reader.u32()
    if (emptyMarker !== 0 && emptyMarker !== 1) return reader.fail('Invalid SEC roof empty marker')
    return Object.freeze({
      emptyMarker,
      aids: emptyMarker === 0 ? Object.freeze(Array.from({ length: 256 }, () => reader.u32())) : null,
    })
  })
  const sectionMarker = mark('sectionMarker', () => reader.u32())
  if (sectionMarker < 0xaa0000 || sectionMarker > 0xaa0004) reader.fail('Invalid SEC section marker')
  const tileScripts =
    sectionMarker >= 0xaa0001
      ? mark('tileScripts', () => {
          const count = reader.u32()
          if (count > ORIGINAL_SECTOR_LIMITS.maxTileScripts) reader.fail('SEC tile-script count exceeds limit')
          return Object.freeze(
            Array.from({ length: count }, (_, ordinal): OriginalTileScript => {
              const offset = reader.offset,
                nodeFlags = reader.u32(),
                location = reader.u32(),
                flags = reader.u32(),
                counters = reader.u32(),
                scriptId = reader.i32(),
                next = reader.u32()
              if (location >= 4096) reader.fail('SEC tile script is outside its sector')
              return Object.freeze({
                ordinal,
                nodeFlags,
                location,
                x: location & 63,
                y: location >>> 6,
                flags,
                counters,
                scriptId,
                next,
                source: span(offset, 24),
              })
            }),
          )
        })
      : Object.freeze([])
  const sectorScript =
    sectionMarker >= 0xaa0002
      ? mark('sectorScript', () =>
          Object.freeze({ flags: reader.u32(), counters: reader.u32(), scriptId: reader.i32() }),
        )
      : null
  const metadata =
    sectionMarker >= 0xaa0003
      ? mark('metadata', () =>
          Object.freeze({
            townmapInfo: reader.i32(),
            aptitudeAdjustment: reader.i32(),
            lightScheme: reader.i32(),
            sounds: Object.freeze({ flags: reader.u32(), musicScheme: reader.i32(), ambientScheme: reader.i32() }),
          }),
        )
      : null
  const blockMask =
    sectionMarker >= 0xaa0004
      ? mark('blockMask', () => Object.freeze(Array.from({ length: 128 }, () => reader.u32())))
      : null
  const footerCount = bytes.readUInt32LE(bytes.length - 4)
  if (footerCount > ORIGINAL_SECTOR_LIMITS.maxObjects) reader.fail('SEC object count exceeds limit')
  const typeCounts = new Map<number, number>()
  const objects = mark('objects', () =>
    Object.freeze(
      Array.from({ length: footerCount }, (_, ordinal): OriginalSectorObject => {
        const object = readOriginalObject(reader, 'static'),
          typeOrdinal = typeCounts.get(object.typeId) ?? 0
        typeCounts.set(object.typeId, typeOrdinal + 1)
        return Object.freeze({ ...object, ordinal, typeOrdinal })
      }),
    ),
  )
  if (reader.offset !== reader.end) reader.fail('SEC object boundary/footer mismatch')
  spans.footer = span(reader.end, 4)
  return Object.freeze({
    format: 'openarcanum-original-sector',
    version: 1,
    sourceEntry,
    sourceSha256: hash(bytes),
    source: span(0, bytes.length),
    ...identity,
    lights,
    groundAids,
    roof,
    sectionMarker,
    tileScripts,
    sectorScript,
    metadata,
    blockMask,
    objects,
    footerCount,
    spans: Object.freeze(spans),
  })
}

function words(values: readonly number[], signed = false): Buffer {
  const bytes = Buffer.alloc(values.length * 4)
  values.forEach((value, index) =>
    signed ? bytes.writeInt32LE(sint(value), index * 4) : bytes.writeUInt32LE(uint(value), index * 4),
  )
  return bytes
}
/** Reconstructs every section from parsed values, including otherwise unused
 * padding and serialized pointer words; no original full-file buffer is kept. */
export function encodeOriginalSector(record: OriginalSector): Buffer {
  if (record.format !== 'openarcanum-original-sector' || record.version !== 1)
    throw new Error('Invalid original SEC document')
  const identity = sectorIdentity(record.sourceEntry)
  if (
    identity.packedId !== record.packedId ||
    identity.sector.x !== record.sector.x ||
    identity.sector.y !== record.sector.y
  )
    throw new Error('Original SEC identity differs from filename')
  if (
    record.lights.length > ORIGINAL_SECTOR_LIMITS.maxLights ||
    record.groundAids.length !== 4096 ||
    record.sectionMarker < 0xaa0000 ||
    record.sectionMarker > 0xaa0004 ||
    !Number.isInteger(record.sectionMarker)
  )
    throw new Error('Invalid original SEC section dimensions')
  const lightData = record.lights.map((light, ordinal) => {
    if (light.ordinal !== ordinal) throw new Error('Original SEC light order differs')
    const bytes = Buffer.alloc(48)
    bytes.writeUInt32LE(uint(light.objectHandle.low))
    bytes.writeUInt32LE(uint(light.objectHandle.high), 4)
    bytes.writeUInt32LE(uint(light.location.x), 8)
    bytes.writeUInt32LE(uint(light.location.y), 12)
    bytes.writeInt32LE(sint(light.offset.x), 16)
    bytes.writeInt32LE(sint(light.offset.y), 20)
    bytes.writeUInt32LE(uint(light.flags), 24)
    bytes.writeUInt32LE(uint(light.artId), 28)
    ;[light.color.red, light.color.blue, light.color.green, light.color.padding].forEach((value, index) => {
      bytes[32 + index] = uint(value, 255)
    })
    bytes.writeUInt32LE(uint(light.tintColor), 36)
    bytes.writeInt32LE(sint(light.palette), 40)
    bytes.writeUInt32LE(uint(light.padding44), 44)
    return bytes
  })
  if (
    (record.roof.emptyMarker !== 0 && record.roof.emptyMarker !== 1) ||
    (record.roof.emptyMarker === 0 ? record.roof.aids?.length !== 256 : record.roof.aids !== null)
  )
    throw new Error('Invalid original SEC roof dimensions')
  const parts = [
    words([record.lights.length]),
    ...lightData,
    words(record.groundAids),
    words([record.roof.emptyMarker]),
    ...(record.roof.aids === null ? [] : [words(record.roof.aids)]),
    words([record.sectionMarker]),
  ]
  if (record.sectionMarker >= 0xaa0001) {
    if (record.tileScripts.length > ORIGINAL_SECTOR_LIMITS.maxTileScripts)
      throw new Error('Original SEC tile-script count exceeds limit')
    parts.push(words([record.tileScripts.length]))
    record.tileScripts.forEach((script, ordinal) => {
      if (
        script.ordinal !== ordinal ||
        uint(script.location, 4095) !== script.y * 64 + script.x ||
        !Number.isInteger(script.x) ||
        !Number.isInteger(script.y) ||
        script.x < 0 ||
        script.x > 63 ||
        script.y < 0 ||
        script.y > 63
      )
        throw new Error('Invalid original SEC tile-script location/order')
      parts.push(
        words([script.nodeFlags, script.location, script.flags, script.counters]),
        words([script.scriptId], true),
        words([script.next]),
      )
    })
  } else if (record.tileScripts.length) throw new Error('Original SEC version omits tile scripts')
  if (record.sectionMarker >= 0xaa0002) {
    if (!record.sectorScript) throw new Error('Original SEC version requires sector script')
    parts.push(
      words([record.sectorScript.flags, record.sectorScript.counters]),
      words([record.sectorScript.scriptId], true),
    )
  } else if (record.sectorScript !== null) throw new Error('Original SEC version omits sector script')
  if (record.sectionMarker >= 0xaa0003) {
    if (!record.metadata) throw new Error('Original SEC version requires metadata')
    const meta = record.metadata
    parts.push(
      words([meta.townmapInfo, meta.aptitudeAdjustment, meta.lightScheme], true),
      words([meta.sounds.flags]),
      words([meta.sounds.musicScheme, meta.sounds.ambientScheme], true),
    )
  } else if (record.metadata !== null) throw new Error('Original SEC version omits metadata')
  if (record.sectionMarker >= 0xaa0004) {
    if (record.blockMask?.length !== 128) throw new Error('Original SEC version requires 512-byte block mask')
    parts.push(words(record.blockMask))
  } else if (record.blockMask !== null) throw new Error('Original SEC version omits block mask')
  if (record.objects.length > ORIGINAL_SECTOR_LIMITS.maxObjects || record.footerCount !== record.objects.length)
    throw new Error('Original SEC object count differs from footer')
  const typeCounts = new Map<number, number>()
  record.objects.forEach((object, ordinal) => {
    const typeOrdinal = typeCounts.get(object.typeId) ?? 0
    typeCounts.set(object.typeId, typeOrdinal + 1)
    if (object.storage !== 'static' || object.ordinal !== ordinal || object.typeOrdinal !== typeOrdinal)
      throw new Error('Original SEC object order/storage differs')
    parts.push(encodeOriginalObject(object))
  })
  parts.push(words([record.footerCount]))
  const bytes = Buffer.concat(parts)
  if (bytes.length > ORIGINAL_SECTOR_LIMITS.maxFileBytes) throw new Error('Original SEC exceeds byte limit')
  return bytes
}
