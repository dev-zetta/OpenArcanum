// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const { parseOriginalDatFooter } =
  require('@openarcanum/original-formats/maps/OriginalDatFooter') as typeof import('@openarcanum/original-formats/maps/OriginalDatFooter')
const { parseOriginalDatDirectory } =
  require('@openarcanum/original-formats/maps/OriginalDatDirectory') as typeof import('@openarcanum/original-formats/maps/OriginalDatDirectory')

type Row = { name: string; flags: number; bytes: number; packed: number; offset: number }
const rows: Row[] = [
  { name: 'Maps', flags: 0x400, bytes: 0, packed: 0, offset: 0 },
  { name: 'Maps\\Owned\\MAP.PRP', flags: 1, bytes: 6, packed: 6, offset: 0 },
  { name: 'Rules\\Test.mes', flags: 2, bytes: 8, packed: 13, offset: 6 },
]

function fixture(entries: readonly Row[] = rows, variant: 'DAT' | 'DAT1' = 'DAT1') {
  const header = Buffer.alloc(8),
    offset = 64
  header.writeUInt32LE(offset + 4, 0)
  header.writeUInt32LE(entries.length, 4)
  let names = 0
  const records = entries.map(entry => {
    const name = Buffer.from(entry.name + '\0', 'latin1')
    names += name.length
    const row = Buffer.alloc(24 + name.length)
    row.writeUInt32LE(name.length)
    name.copy(row, 4)
    row.writeUInt32LE(0x4f423132, 4 + name.length) // Serialized pointer, ignored.
    row.writeUInt32LE(entry.flags, 8 + name.length)
    row.writeUInt32LE(entry.bytes, 12 + name.length)
    row.writeUInt32LE(entry.packed, 16 + name.length)
    row.writeUInt32LE(entry.offset, 20 + name.length)
    return row
  })
  const directory = Buffer.concat([header, ...records])
  const trailerBytes = variant === 'DAT1' ? 28 : 12
  const size = offset + directory.length + trailerBytes
  const tail = Buffer.alloc(variant === 'DAT1' ? 24 : 12)
  tail.writeUInt32LE(variant === 'DAT1' ? 0x44415431 : 0x44415420, tail.length - 12)
  tail.writeUInt32LE(names, tail.length - 8)
  tail.writeUInt32LE(size - offset - 4, tail.length - 4)
  return { directory, footer: parseOriginalDatFooter(tail, size, 'owned.dat') }
}

test('DAT and DAT1 directories retain canonical member paths and archive positions', () => {
  for (const variant of ['DAT', 'DAT1'] as const) {
    const { directory, footer } = fixture(rows, variant)
    assert.deepEqual(
      parseOriginalDatDirectory(directory, footer).map(row => [
        row.path,
        row.dataOffset,
        row.storage,
        row.byteLength,
        row.packedByteLength,
      ]),
      [
        ['maps/owned/map.prp', 0, 'stored', 6, 6],
        ['rules/test.mes', 6, 'zlib', 8, 13],
      ],
    )
  }
})

test('DAT directories reject traversal, aliased names and payload offsets into metadata', () => {
  const file = rows[1]
  for (const [entries, error] of [
    [[{ ...file, name: '../escape.dat' }], /Invalid original resource path/],
    [[file, { ...file, name: file.name.toLowerCase() }], /duplicate entry/],
    [[{ ...file, offset: 60 }], /payload overlaps directory/],
    [[{ ...file, flags: 3 }], /unsupported entry flags/],
    [[{ ...file, packed: 3 }], /invalid stored length/],
  ] as const) {
    const { directory, footer } = fixture(entries)
    assert.throws(() => parseOriginalDatDirectory(directory, footer), error)
  }
})

test('DAT directories require the complete declared records and name table', () => {
  const { directory, footer } = fixture()
  assert.throws(() => parseOriginalDatDirectory(directory.subarray(0, -1), footer), /directory extent/)
  assert.throws(
    () => parseOriginalDatDirectory(directory, { ...footer, nameTableByteLength: footer.nameTableByteLength + 1 }),
    /name table length/,
  )
  directory[16] = 1 // Break the first entry's name terminator.
  assert.throws(() => parseOriginalDatDirectory(directory, footer), /invalid name/)
})

export type {}
