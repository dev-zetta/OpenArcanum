// SPDX-License-Identifier: GPL-3.0-or-later
import type { OriginalDatFooter } from './OriginalDatFooter.cjs'

export const ORIGINAL_DAT_DIRECTORY_MAX_BYTES = 16 * 1024 * 1024

export interface OriginalDatMember {
  readonly path: string
  readonly recordOffset: number
  readonly dataOffset: number
  readonly storage: 'stored' | 'zlib'
  readonly byteLength: number
  readonly packedByteLength: number
}

/** Arcanum compares these paths case-insensitively. Canonical names can also
 * be used as relative destination paths by the offline source stager. */
export function originalDatPath(name: string): string {
  const parts = name.replaceAll('\\', '/').split('/')
  if (
    name.length > 1024 ||
    /[^\x20-\x7e]|[:<>"|?*]/.test(name) ||
    parts.some(part => part === '' || part === '.' || part === '..')
  ) {
    throw new Error(`Invalid original resource path ${JSON.stringify(name)}`)
  }
  return parts.join('/').toLowerCase()
}

/** Parse the directory slice at the offset returned by parseOriginalDatFooter.
 * The caller supplies bytes up to the start of the trailer. */
export function parseOriginalDatDirectory(bytes: Buffer, footer: OriginalDatFooter): readonly OriginalDatMember[] {
  const invalid = (detail: string): never => {
    throw new Error(`Original DAT ${footer.sourceEntry}: ${detail}`)
  }
  const trailerBytes = footer.variant === 'DAT1' ? 28 : 12
  if (
    bytes.length < 8 ||
    bytes.length > ORIGINAL_DAT_DIRECTORY_MAX_BYTES ||
    bytes.length + footer.directoryTableOffset + trailerBytes !== footer.archiveByteLength
  )
    invalid('invalid directory extent')
  const dataBase = footer.archiveByteLength - footer.directoryOffsetFromEnd - bytes.readUInt32LE(0)
  const entries = bytes.readUInt32LE(4)
  if (
    dataBase < 0 ||
    dataBase > footer.directoryTableOffset ||
    entries === 0 ||
    entries > Math.floor((bytes.length - 8) / 26)
  ) {
    invalid('invalid directory header')
  }

  let cursor = 8,
    nameBytes = 0
  const seen = new Set<string>(),
    result: OriginalDatMember[] = []
  for (let index = 0; index < entries; index++) {
    if (cursor + 4 > bytes.length) invalid(`missing name length in entry ${index}`)
    const recordOffset = footer.directoryTableOffset + cursor
    const length = bytes.readUInt32LE(cursor)
    cursor += 4
    if (length < 2 || length > 1025 || cursor + length + 20 > bytes.length || bytes[cursor + length - 1] !== 0) {
      invalid(`invalid name in entry ${index}`)
    }
    const name = originalDatPath(bytes.toString('latin1', cursor, cursor + length - 1))
    if (seen.has(name)) invalid(`duplicate entry ${name}`)
    seen.add(name)
    cursor += length
    nameBytes += length

    // The first DWORD is a serialized pointer. Native loading replaces it.
    const flags = bytes.readUInt32LE(cursor + 4)
    const byteLength = bytes.readUInt32LE(cursor + 8)
    const packedByteLength = bytes.readUInt32LE(cursor + 12)
    const dataOffset = dataBase + bytes.readUInt32LE(cursor + 16)
    cursor += 20

    if (flags === 0x400) {
      if (byteLength !== 0 || packedByteLength !== 0) invalid(`directory entry carries a payload at ${name}`)
      continue
    }
    if (flags !== 1 && flags !== 2) invalid(`unsupported entry flags ${flags} at ${name}`)
    if (flags === 1 ? packedByteLength !== byteLength : packedByteLength === 0)
      invalid(`invalid stored length at ${name}`)
    if (dataOffset + packedByteLength > footer.directoryTableOffset) invalid(`payload overlaps directory at ${name}`)
    result.push({
      path: name,
      recordOffset,
      dataOffset,
      storage: flags === 1 ? 'stored' : 'zlib',
      byteLength,
      packedByteLength,
    })
  }
  if (cursor !== bytes.length || nameBytes !== footer.nameTableByteLength)
    invalid('directory count or name table length differs')
  return result
}
