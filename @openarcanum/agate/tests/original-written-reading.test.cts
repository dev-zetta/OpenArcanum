// SPDX-License-Identifier: GPL-3.0-or-later
// Owned text/font fixtures. This suite grants no original World/Use permission.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  crypto = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(p: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: [
          "export * from './server/authority/OriginalWrittenReading'",
          "export * from './server/authority/OriginalWrittenContent'",
          "export * from './shared/written/OriginalWrittenFont'",
          "export * from './shared/written/OriginalWrittenLayout'",
          "export {parseOriginalMes,parseOriginalMesTextMode} from '@openarcanum/original-formats/mes/OriginalMes'",
        ].join('\n'),
        resolveDir: path.join(root, '@openarcanum/agate/src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    })
  const mod = new Module(__filename + '.bundle.cjs', module) as any
  mod.filename = __filename + '.bundle.cjs'
  mod.paths = Module._nodeModulePaths(root)
  mod._compile(built.outputFiles[0]!.text, mod.filename)
  api = mod.exports
})
const hash = (v: Uint8Array) => crypto.createHash('sha256').update(v).digest('hex')
function source() {
  const texts = {
    book: '{1000}{37c Owned heading}{1001}{497l Owned body.}',
    note: '{1000}{57 Mulligan Lane}{1001}{}',
    telegram: '{1000}{Header}{1011}{Owned footer}{1012}{ STOP }{1020}{First}{1021}{Second}',
    plaque: '{1000}{28c Owned inscription}',
  }
  const bytes = Object.fromEntries(Object.entries(texts).map(([k, v]) => [k, Buffer.from(v, 'latin1')])),
    sources = Object.fromEntries(
      Object.entries(bytes).map(([k, v]) => [
        k,
        { sourceEntry: 'mes/game' + k + '.mes', path: 'owned/' + k + '.mes', sha256: hash(v) },
      ]),
    )
  const declaration = {
    format: 'openarcanum-original-written-content',
    version: 1,
    profile: 'source-arcanum-written-v1',
    sources,
  }
  return {
    bytes,
    declaration,
    reader: {
      async readBytes(p: string) {
        return bytes[path.basename(p, '.mes')]
      },
    },
  }
}
const uniform = (height = 10) => ({ glyph: () => ({ width: 10, height, advance: 10 }) })
function ownedArt(lastInk = false, spaceHeight = 3, glyphHeight = 3) {
  const header = Buffer.alloc(132),
    palette = Buffer.alloc(1024),
    frames: Buffer[] = [],
    pixels: Buffer[] = []
  palette.writeUInt32LE(0x4080ff, 4)
  header.writeUInt32LE(1, 0)
  header.writeUInt32LE(8, 4)
  header.writeUInt32LE(8, 8)
  header.writeUInt32LE(1, 12)
  header.writeUInt32LE(96, 32)
  for (let i = 0; i < 96; i++) {
    const width = i === 0 ? 1 : i === 95 ? 7 : 3,
      height = i === 1 ? spaceHeight : i === 34 ? glyphHeight : 3,
      row = Buffer.alloc(28)
    row.writeUInt32LE(width, 0)
    row.writeUInt32LE(height, 4)
    row.writeUInt32LE(width * height, 8)
    row.writeInt32LE(width, 12)
    frames.push(row)
    const ink = Buffer.alloc(width * height)
    if (i === 34 || (lastInk && i === 95)) {
      ink[0] = 1
      ink[width * height - 1] = 1
    }
    pixels.push(ink)
  }
  return Buffer.concat([header, palette, ...frames, ...pixels])
}
test('books and plaques retain ten formatted rows, gaps, empty rows and signed addition', () => {
  const rows = new Map(Array.from({ length: 12 }, (_, i) => [1000 + i, '37l row' + i]))
  let doc = api.readOriginalWritten(rows, 'book', 1000)
  assert.equal(doc.paragraphs.length, 10)
  assert.equal(doc.paragraphs[0].text, 'row0')
  assert.deepEqual(doc.columns, [
    { x: 227, y: 57, width: 200, height: 290 },
    { x: 476, y: 57, width: 200, height: 290 },
  ])
  assert.equal(doc.background, 477)
  rows.set(1001, '37c ')
  rows.delete(1002)
  doc = api.readOriginalWritten(rows, 'plaque', 1000)
  assert.equal(doc.subtype, 6)
  assert.equal(doc.background, 633)
  assert.deepEqual(
    doc.paragraphs.map((r: any) => [r.rowId, r.text, r.alignment]),
    [
      [1000, 'row0', 'left'],
      [1001, '', 'center'],
    ],
  )
  assert.ok(Object.isFrozen(doc) && Object.isFrozen(doc.paragraphs) && Object.isFrozen(doc.columns[0]))
  assert.equal(api.readOriginalWritten(new Map([[0x7fffffff, '37l edge']]), 'book', 0x7fffffff).paragraphs.length, 0)
  assert.throws(() => api.readOriginalWritten(rows, 'image', 1000), /text mode/)
  assert.throws(() => api.readOriginalWritten(rows, 'book', 1.5), /signed32/)
})
test('notes preserve literal digits and empty rows while telegrams append the declared separator after the final row', () => {
  const note = api.readOriginalWritten(
    new Map([
      [1000, '57 Road'],
      [1001, ''],
      [1003, 'after gap'],
    ]),
    'note',
    1000,
  )
  assert.deepEqual(
    note.paragraphs.map((r: any) => [r.text, r.font]),
    [
      ['57 Road', 497],
      ['', 497],
    ],
  )
  assert.equal(note.separator, '\n')
  const layout = api.layoutOriginalWritten(note, () => uniform())
  assert.equal(layout.columns[0].fragments[0].text, '57 Road\n\n')
  const telegram = api.readOriginalWritten(
    new Map([
      [1000, 'Class'],
      [1011, 'Footer'],
      [1012, ' STOP '],
      [1020, 'First'],
      [1021, 'Second'],
    ]),
    'telegram',
    1020,
  )
  assert.equal(telegram.elements.length, 11)
  assert.deepEqual(telegram.elements[0], { font: 481, rowId: 1000, x: 342, y: 35, alignment: 'center', text: 'Class' })
  assert.equal(telegram.elements[5].font, 479)
  assert.equal(telegram.footer.paragraph.text, 'Footer')
  assert.equal(
    api.layoutOriginalWritten(telegram, () => uniform()).columns[0].fragments[0].text,
    'First STOP Second STOP ',
  )
})
test('the source catalog hashes complete detached bytes and captures all references before asynchronous reads', async () => {
  const f = source(),
    expected = structuredClone(f.declaration)
  const content = await api.loadOriginalWrittenContent(f.declaration, {
    async readBytes(p: string) {
      f.declaration.sources.note.path = 'unavailable'
      return f.reader.readBytes(p)
    },
  })
  api.assertOriginalWrittenContent(content)
  assert.equal(content.read('book', 1000).paragraphs[0].text, 'Owned heading')
  assert.equal(content.sources.note.path, expected.sources.note.path)
  f.bytes.book.fill(0)
  assert.equal(content.read('book', 1000).paragraphs[0].text, 'Owned heading')
  assert.throws(() => api.assertOriginalWrittenContent({ ...content }), /uncaptured/)
  const other = source(),
    again = await api.loadOriginalWrittenContent(other.declaration, other.reader)
  assert.equal(content.identity, again.identity)
  other.bytes.book[other.bytes.book.length - 2] = 33
  await assert.rejects(api.loadOriginalWrittenContent(other.declaration, other.reader), /changed/)
  assert.equal(
    await api.loadOriginalWrittenContent(null, {
      readBytes() {
        assert.fail('disabled catalog must not read')
      },
    }),
    null,
  )
})
test('source intake rejects accessor/proxy/path confusion, catalog substitutions and malformed MES', async () => {
  for (const change of [
    (d: any) => {
      d.sources.book.sourceEntry = 'mes/gamenote.mes'
    },
    (d: any) => {
      d.sources.note.path = '../outside'
    },
    (d: any) => {
      d.extra = true
    },
    (d: any) => {
      d.sources.book.sha256 = '0'.repeat(64)
    },
  ]) {
    const f = source()
    change(f.declaration)
    await assert.rejects(api.loadOriginalWrittenContent(f.declaration, f.reader), /source|changed|DATA/)
  }
  let reads = 0
  const f = source(),
    getter = { ...f.declaration }
  Object.defineProperty(getter, 'sources', {
    enumerable: true,
    get() {
      reads++
      return f.declaration.sources
    },
  })
  await assert.rejects(api.loadOriginalWrittenContent(getter, f.reader), /DATA/)
  await assert.rejects(
    api.loadOriginalWrittenContent(
      new Proxy(f.declaration, {
        ownKeys() {
          reads++
          return []
        },
      }),
      f.reader,
    ),
    /DATA/,
  )
  assert.equal(reads, 0)
  f.bytes.book = Buffer.from('{1000}{one}{1000}{two}')
  f.declaration.sources.book.sha256 = hash(f.bytes.book)
  await assert.rejects(api.loadOriginalWrittenContent(f.declaration, f.reader), /duplicate/)
})
test('bitmap fonts preserve native last-frame control lookup, positive overflow fallback and TAB advance', () => {
  const raw = ownedArt(),
    font = api.createOriginalWrittenFont(raw, { id: 37, sourceEntry: 'owned/font.art', sha256: hash(raw) })
  assert.deepEqual(font.glyph(0), { width: 7, height: 3, advance: 7 })
  assert.deepEqual(font.glyph(9), { width: 7, height: 3, advance: 27 })
  assert.deepEqual(font.glyph(13), { width: 7, height: 3, advance: 7 })
  assert.deepEqual(font.glyph(255), { width: 1, height: 3, advance: 1 })
  raw.fill(0)
  assert.equal(font.glyph(32).width, 3)
  assert.deepEqual(api.originalWrittenBytes('é’ÿ\t\r\n'), [233, 146, 255, 9, 13, 10])
  assert.throws(() => api.originalWrittenBytes('😀'), /Windows1252/)
  assert.throws(() => font.glyph(-1), /unsigned/)
  assert.throws(
    () => api.createOriginalWrittenFont(ownedArt(), { id: 37, sourceEntry: 'owned/font.art', sha256: '0'.repeat(64) }),
    /identity/,
  )
})
test('glyph wrapping preserves space and hyphen boundaries, empty/trailing LF and native unbreakable-word failure', () => {
  const font = uniform(),
    measure = (s: string, w = 30) => api.measureOriginalWritten(s, font, w)
  assert.deepEqual(measure('a b').lines, [{ start: 0, count: 3, width: 30 }])
  assert.deepEqual(measure('a bc').lines, [
    { start: 0, count: 1, width: 10 },
    { start: 2, count: 2, width: 20 },
  ])
  assert.deepEqual(measure('ab-cd').lines, [
    { start: 0, count: 2, width: 30 },
    { start: 3, count: 2, width: 20 },
  ])
  assert.equal(measure('').height, 10)
  assert.equal(measure('a\n').height, 20)
  assert.equal(measure('abcd').height, 0)
  assert.equal(measure('abcd').failed, true)
  const unequal = { glyph: () => ({ width: 15, height: 10, advance: 10 }) }
  assert.equal(api.measureOriginalWritten('a', unequal, 10).failed, true)
  assert.equal(api.measureOriginalWritten('aa', unequal, 25).failed, false)
})
test('book continuations preserve byte580 across the two native columns and consume every source byte exactly once', () => {
  const text = 'one '.repeat(200),
    doc = api.readOriginalWritten(new Map([[1000, '37l ' + text]]), 'book', 1000),
    layout = api.layoutOriginalWritten(doc, () => uniform())
  assert.equal(layout.columns.length, 2)
  assert.deepEqual(layout.columns[0].next, { paragraph: 0, byte: 580 })
  assert.deepEqual(layout.columns[1].start, { paragraph: 0, byte: 580 })
  assert.deepEqual(layout.columns[1].next, { paragraph: 1, byte: 0 })
  assert.equal(layout.columns.flatMap((c: any) => c.fragments.map((f: any) => f.text)).join(''), text)
  assert.equal(layout.capped, false)
  assert.equal(layout.columns[0].fragments[0].rect.height, 290)
  assert.ok(Object.isFrozen(layout) && Object.isFrozen(layout.columns[0].next))
})
test('multiple formatted rows retain order and the native100-column ceiling does not invent progress', () => {
  const rows = new Map(Array.from({ length: 10 }, (_, i) => [1000 + i, '37l ' + 'a '.repeat(900)])),
    doc = api.readOriginalWritten(rows, 'book', 1000),
    layout = api.layoutOriginalWritten(doc, () => uniform())
  assert.equal(layout.columns.length % 2, 0)
  assert.ok(layout.columns.length > 2)
  assert.equal(layout.capped, false)
  for (const row of doc.paragraphs)
    assert.equal(
      layout.columns
        .flatMap((c: any) => c.fragments)
        .filter((f: any) => f.rowId === row.rowId)
        .map((f: any) => f.text)
        .join(''),
      row.text,
    )
  const capped = api.layoutOriginalWritten(
    api.readOriginalWritten(new Map([[1000, '37l no-break']]), 'book', 1000),
    () => uniform(300),
  )
  assert.equal(capped.columns.length, 100)
  assert.equal(capped.capped, true)
  assert.deepEqual(capped.columns.at(-1).next, { paragraph: 0, byte: 0 })
  const plaque = api.layoutOriginalWritten(
    api.readOriginalWritten(new Map([[1000, '37l ' + 'x '.repeat(900)]]), 'plaque', 1000),
    () => uniform(),
  )
  assert.equal(plaque.columns.length, 1)
  assert.equal(plaque.capped, false)
})

test('owned bitmap glyph projection preserves exact tint, clipping, independent pixel buffers and font ownership', () => {
  const raw = ownedArt(),
    font = api.createOriginalWrittenFont(raw, { id: 37, sourceEntry: 'owned/font.art', sha256: hash(raw) }),
    at = (image: any, x: number, y: number) =>
      Array.from(image.pixels.subarray((y * image.width + x) * 4, (y * image.width + x + 1) * 4))
  const white = api.rasterizeOriginalWrittenText('A', font, 5, 3, 'center', 'white')
  assert.deepEqual(at(white, 1, 0), [64, 128, 255, 255])
  assert.deepEqual(at(white, 3, 2), [64, 128, 255, 255])
  assert.deepEqual(at(white, 0, 0), [0, 0, 0, 0])
  const black = api.rasterizeOriginalWrittenText('A', font, 5, 3, 'left', 'black')
  assert.deepEqual(at(black, 0, 0), [0, 0, 0, 255])
  assert.equal(black.pixels.length, 60)
  assert.equal(black.pixels.filter((_: number, i: number) => i % 4 === 3 && black.pixels[i] === 255).length, 2)
  white.pixels.fill(255)
  assert.deepEqual(at(api.rasterizeOriginalWrittenText('A', font, 5, 3, 'center', 'white'), 0, 0), [0, 0, 0, 0])
  assert.throws(() => api.rasterizeOriginalWrittenText('A', { ...font }, 5, 3, 'left', 'black'), /genuine/)
  assert.throws(() => api.rasterizeOriginalWrittenText('A', font, 8192, 8192, 'left', 'black'), /bounded/)
})

test('native rt MES projection removes only CRLF before lexing and preserves bare CR and raw-source access', async () => {
  const bytes = Buffer.from('{1000}{37l A\r\nB\rC\nD\r}', 'latin1'),
    copy = Buffer.from(bytes)
  assert.equal(api.parseOriginalMes(bytes).get(1000), '37l A\r\nB\rC\nD\r')
  assert.equal(api.parseOriginalMesTextMode(bytes).get(1000), '37l A\nB\rC\nD\r')
  assert.deepEqual(bytes, copy)
  const f = source()
  f.bytes.book = bytes
  f.declaration.sources.book.sha256 = hash(bytes)
  const content = await api.loadOriginalWrittenContent(f.declaration, f.reader)
  assert.equal(content.read('book', 1000).paragraphs[0].text, 'A\nB\rC\nD\r')
  assert.throws(() => api.parseOriginalMesTextMode(Buffer.from('{1}{a}{1}{b}')), /duplicate/)
  assert.throws(() => api.parseOriginalMesTextMode(Buffer.from('{1}{a\0b}')), /NUL/)
})

test('native drawing skips TAB ink, uses SPACE row height and refuses partial text rows', () => {
  const raw = ownedArt(true, 3, 5),
    font = api.createOriginalWrittenFont(raw, { id: 37, sourceEntry: 'owned/font.art', sha256: hash(raw) })
  const tab = api.rasterizeOriginalWrittenText('\tA', font, 40, 5, 'left', 'black'),
    alpha = (image: any, x: number, y: number) => image.pixels[(y * image.width + x) * 4 + 3]
  assert.equal(alpha(tab, 0, 0), 0, 'TAB fallback frame must supply advance without drawing its ink')
  assert.equal(alpha(tab, 27, 0), 255, 'the following glyph retains TAB advance')
  const rows = api.rasterizeOriginalWrittenText('A\nA', font, 40, 6, 'left', 'black')
  assert.equal(alpha(rows, 0, 3), 255, 'SPACE height3 positions the second row despite first glyph height5')
  assert.equal(
    api.rasterizeOriginalWrittenText('A', font, 40, 2, 'left', 'black').pixels.some((v: number) => v !== 0),
    false,
    'a region shorter than SPACE height draws no row',
  )
  const prefix = api.rasterizeOriginalWrittenText('A\nBBBB', font, 5, 6, 'left', 'black')
  assert.equal(alpha(prefix, 0, 0), 255, 'a later unbreakable word does not erase a previously drawn row')
  assert.equal(alpha(prefix, 0, 3), 0, 'the failing row itself remains undrawn')
})
