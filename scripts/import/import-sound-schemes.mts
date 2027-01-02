// SPDX-License-Identifier: GPL-3.0-or-later
// Explicit import of selected native hour-controlled PCM loop/empty schemes.
// Other native entry types remain errors until their playback is implemented.
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { assertSoundLoopPcmHeader } from '../../@openarcanum/agate/src/shared/audio/SoundSchemes.ts'
import { selectOriginalSoundSchemes } from './original-sound-import.mts'
const [indexFile, listFile, sourceDirectory, output, ...requested] = process.argv.slice(2)
if (!indexFile || !listFile || !sourceDirectory || !output || !requested.length || fs.existsSync(output))
  throw Error('Expected INDEX LIST SOUND_ROOT NEW_OUTPUT ID...')
const sourceRoot = fs.realpathSync(sourceDirectory),
  read = (p: string, maximum = 1048576) => {
    const s = fs.lstatSync(p)
    if (!s.isFile() || s.isSymbolicLink() || s.size > maximum) throw Error('Bounded regular input required')
    return fs.readFileSync(p)
  },
  pin = (file: string) => {
    const h = createHash('sha256'),
      fd = fs.openSync(file, 'r'),
      b = Buffer.allocUnsafe(65536)
    let bytes = 0
    try {
      for (;;) {
        const n = fs.readSync(fd, b, 0, b.length, null)
        if (!n) break
        bytes += n
        h.update(b.subarray(0, n))
      }
    } finally {
      fs.closeSync(fd)
    }
    return { path: file, bytes, sha256: h.digest('hex') }
  },
  tracks = new Map<string, ReturnType<typeof pin>>()
const catalog = selectOriginalSoundSchemes(read(indexFile), read(listFile), requested.map(Number), resource => {
  const segments = resource.replace(/\\/g, '/').split('/')
  if (segments.some(s => !s || s === '.' || s === '..')) throw Error('Contained track path required')
  let file = sourceRoot
  for (const segment of segments) {
    const matches = fs.readdirSync(file).filter(n => n.toLowerCase() === segment)
    if (matches.length !== 1) throw Error('Missing or ambiguous sound asset ' + resource)
    file = path.join(file, matches[0]!)
  }
  if (!fs.realpathSync(file).startsWith(sourceRoot + path.sep)) throw Error('Sound asset escaped source root')
  const stat = fs.lstatSync(file)
  if (!stat.isFile() || stat.isSymbolicLink() || stat.size > 64 * 1024 * 1024)
    throw Error('Bounded regular PCM file required')
  const fd = fs.openSync(file, 'r'),
    header = Buffer.alloc(44)
  try {
    if (fs.readSync(fd, header, 0, 44, 0) !== 44) throw Error('Truncated PCM header')
  } finally {
    fs.closeSync(fd)
  }
  assertSoundLoopPcmHeader(header, stat.size)
  const source = pin(file),
    name = source.sha256 + '.wav'
  tracks.set(name, source)
  return { sha256: source.sha256, file: name }
})
fs.mkdirSync(output, { recursive: false })
for (const [name, file] of tracks) fs.copyFileSync(file.path, path.join(output, name), fs.constants.COPYFILE_EXCL)
fs.writeFileSync(path.join(output, 'catalog.json'), JSON.stringify(catalog) + '\n', { flag: 'wx' })
fs.writeFileSync(
  path.join(output, 'provenance.json'),
  JSON.stringify(
    {
      index: pin(indexFile),
      list: pin(listFile),
      tracks: [...tracks.values()],
      catalog: pin(path.join(output, 'catalog.json')),
      scope:
        'Exact requested native SchemeIndex/List entries and original referenced PCM bytes. Exact PCM loop and ambient entries; transition/anchor playback remains unsupported.',
    },
    null,
    2,
  ) + '\n',
  { flag: 'wx' },
)
console.log(
  JSON.stringify({
    schemes: catalog.schemes.map(s => s.id),
    tracks: tracks.size,
    catalog: pin(path.join(output, 'catalog.json')),
  }),
)
