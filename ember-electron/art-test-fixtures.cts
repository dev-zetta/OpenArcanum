// Small, independently encoded ZIP fixtures; no original game payloads.
const zlib = require('node:zlib') as typeof import('node:zlib')
function ownedZip(entries: [string, Buffer][]): Buffer {
  const local: Buffer[] = [],
    central: Buffer[] = []
  let offset = 0
  for (const [name, bytes] of entries) {
    const filename = Buffer.from(name),
      crc = zlib.crc32(bytes),
      header = Buffer.alloc(30),
      index = Buffer.alloc(46)
    header.writeUInt32LE(0x04034b50)
    header.writeUInt16LE(20, 4)
    header.writeUInt32LE(crc, 14)
    header.writeUInt32LE(bytes.length, 18)
    header.writeUInt32LE(bytes.length, 22)
    header.writeUInt16LE(filename.length, 26)
    index.writeUInt32LE(0x02014b50)
    index.writeUInt16LE(20, 4)
    index.writeUInt16LE(20, 6)
    index.writeUInt32LE(crc, 16)
    index.writeUInt32LE(bytes.length, 20)
    index.writeUInt32LE(bytes.length, 24)
    index.writeUInt16LE(filename.length, 28)
    index.writeUInt32LE(offset, 42)
    local.push(header, filename, bytes)
    central.push(index, filename)
    offset += header.length + filename.length + bytes.length
  }
  const directory = Buffer.concat(central),
    end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50)
  end.writeUInt16LE(entries.length, 8)
  end.writeUInt16LE(entries.length, 10)
  end.writeUInt32LE(directory.length, 12)
  end.writeUInt32LE(offset, 16)
  return Buffer.concat([...local, directory, end])
}
export type OwnedZip = typeof ownedZip
module.exports = { ownedZip }
