// SPDX-License-Identifier: GPL-3.0-or-later
// Original content/metrics witness only. No World, item, Use or GUI admission.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs') as typeof import('node:fs'),
  path = require('node:path') as typeof import('node:path'),
  crypto = require('node:crypto') as typeof import('node:crypto')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(p: string): string[] }
// Deterministic test artifact, using the same Node zlib primitives as ArtAtlas.
function rgbaPng(width: number, height: number, data: Uint8Array): Buffer {
  const { crc32, deflateSync } = require('node:zlib') as typeof import('node:zlib')
  const chunk = (name: string, body: Buffer) => {
    const kind = Buffer.from(name),
      out = Buffer.alloc(body.length + 12)
    out.writeUInt32BE(body.length, 0)
    kind.copy(out, 4)
    body.copy(out, 8)
    out.writeUInt32BE(crc32(Buffer.concat([kind, body])), body.length + 8)
    return out
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header[8] = 8
  header[9] = 6
  const rows = Buffer.alloc((width * 4 + 1) * height)
  for (let y = 0; y < height; y++) rows.set(data.subarray(y * width * 4, (y + 1) * width * 4), y * (width * 4 + 1) + 1)
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(rows)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}
test('actual patched Written MES and original bitmap metrics retain every selected book byte across native page columns', {
  skip: process.env.OPENARCANUM_WRITTEN_RETAIL !== '1',
}, async t => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents: [
          "export * from './server/authority/OriginalWrittenReading'",
          "export * from './server/authority/OriginalWrittenContent'",
          "export * from './shared/written/OriginalWrittenFont'",
          "export * from './shared/written/OriginalWrittenLayout'",
          "export {parseArt} from '@openarcanum/original-formats/art/BinaryArt'",
          "export {parseOriginalMes} from '@openarcanum/original-formats/mes/OriginalMes'",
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
  const api = mod.exports
  const extraction = JSON.parse(fs.readFileSync(process.env.OPENARCANUM_WRITTEN_MES!, 'utf8')),
    assets = JSON.parse(fs.readFileSync(process.env.OPENARCANUM_WRITTEN_ASSETS!, 'utf8')),
    sources: any = {},
    fonts = new Map<number, any>(),
    hash = (v: Uint8Array | string) => crypto.createHash('sha256').update(v).digest('hex')
  const kindEntry = {
      book: 'mes/gamebook.mes',
      note: 'mes/gamenote.mes',
      telegram: 'mes/gametelegram.mes',
      plaque: 'mes/gameplaque.mes',
    },
    counts: any = {}
  for (const [kind, entry] of Object.entries(kindEntry)) {
    const selected = extraction.selected[entry],
      raw = fs.readFileSync(selected.source.path)
    assert.equal(hash(raw), selected.source.sha256)
    assert.equal(selected.archive, 'local-data/reference/oracle/game/modules/arcanum.patch0')
    sources[kind] = { sourceEntry: entry, path: selected.source.path, sha256: selected.source.sha256 }
    counts[kind] = api.parseOriginalMes(raw).size
  }
  assert.deepEqual(counts, { book: 330, note: 24, telegram: 34, plaque: 35 })
  const content = await api.loadOriginalWrittenContent(
    { format: 'openarcanum-original-written-content', version: 1, profile: 'source-arcanum-written-v1', sources },
    {
      async readBytes(p: string) {
        return fs.readFileSync(p)
      },
    },
  )
  for (const source of assets.assets.filter((r: any) => [28, 37, 171, 480, 481, 497, 744].includes(r.id))) {
    const raw = fs.readFileSync(source.source.path)
    assert.equal(hash(raw), source.source.sha256)
    const art = api.parseArt(raw, source.sourceEntry),
      font = api.createOriginalWrittenFont(raw, {
        id: source.id,
        sourceEntry: source.sourceEntry,
        sha256: source.source.sha256,
      })
    fonts.set(source.id, font)
    for (const byte of [0, 9, 13, 32, 65, 146, 233, 255]) {
      const frame = art.frames[byte < 31 ? art.frames.length - 1 : byte - 31 >= art.frames.length ? 0 : byte - 31]
      assert.deepEqual(font.glyph(byte), {
        width: frame.width,
        height: frame.height,
        advance: frame.hotspot.x + (byte === 9 ? 20 : 0),
      })
    }
  }
  assert.equal(api.measureOriginalWritten('A\nB', fonts.get(37), 200).height, 30)
  assert.equal(api.measureOriginalWritten('5', fonts.get(744), 200).height, 186)
  const observations: any[] = []
  for (const [kind, start] of [
    ['book', 1010],
    ['book', 1020],
    ['book', 1050],
    ['book', 1240],
    ['note', 1080],
    ['note', 1150],
    ['telegram', 1020],
    ['plaque', 1000],
  ] as const) {
    const document = content.read(kind, start)
    assert.equal(
      document.paragraphs.some((r: any) => r.text.includes('\r')),
      false,
      'patched source CRLF is projected before paragraph reading',
    )
    const layout = api.layoutOriginalWritten(document, (id: number) => {
      const font = fonts.get(id)
      assert.ok(font, 'selected font ' + id)
      return font
    })
    assert.ok(document.paragraphs.length > 0)
    assert.ok(layout.columns.length > 0)
    assert.equal(layout.capped, false)
    if (kind === 'book')
      for (const row of document.paragraphs)
        assert.equal(
          layout.columns
            .flatMap((c: any) => c.fragments)
            .filter((f: any) => f.rowId === row.rowId)
            .map((f: any) => f.text)
            .join(''),
          row.text,
        )
    observations.push({
      kind,
      start,
      rows: document.paragraphs.map((r: any) => ({ id: r.rowId, font: r.font, characters: r.text.length })),
      columns: layout.columns.map((c: any) => ({
        index: c.index,
        start: c.start,
        next: c.next,
        fragments: c.fragments.length,
      })),
      textSha256: hash(JSON.stringify(document.paragraphs)),
      capped: layout.capped,
    })
  }
  assert.ok(
    observations.some(v => v.kind === 'book' && v.columns.length > 2),
    'real book needs later native spreads',
  )
  const previews: any[] = []
  if (process.env.OPENARCANUM_WRITTEN_REPORT) {
    const background = assets.assets.find((r: any) => r.id === 477),
      art = api.parseArt(fs.readFileSync(background.source.path), background.sourceEntry),
      frame = art.frames[0],
      palette = art.palettes.find((p: any) => p.slot === 0).words
    for (const start of [1010, 1020]) {
      const document = content.read('book', start),
        layout = api.layoutOriginalWritten(document, (id: number) => fonts.get(id)),
        pixels = Buffer.alloc(frame.width * frame.height * 4)
      for (let i = 0; i < frame.indices.length; i++) {
        const index = frame.indices[i]
        if (!index) continue
        const word = palette[index]
        pixels[i * 4] = (word >>> 16) & 255
        pixels[i * 4 + 1] = (word >>> 8) & 255
        pixels[i * 4 + 2] = word & 255
        pixels[i * 4 + 3] = 255
      }
      for (const column of layout.columns.slice(0, 2))
        for (const fragment of column.fragments) {
          const image = api.rasterizeOriginalWrittenText(
              fragment.text,
              fonts.get(fragment.font),
              fragment.rect.width,
              fragment.rect.height,
              fragment.alignment,
              'black',
            ),
            left = fragment.rect.x - 132,
            top = fragment.rect.y
          for (let y = 0; y < image.height; y++)
            for (let x = 0; x < image.width; x++) {
              const a = (y * image.width + x) * 4,
                b = ((top + y) * frame.width + left + x) * 4
              if (
                image.pixels[a + 3] &&
                left + x >= 0 &&
                left + x < frame.width &&
                top + y >= 0 &&
                top + y < frame.height
              )
                pixels.set(image.pixels.subarray(a, a + 4), b)
            }
        }
      const file = process.env.OPENARCANUM_WRITTEN_REPORT.replace(/\.json$/, '.book' + start + '.png'),
        png = rgbaPng(frame.width, frame.height, pixels)
      fs.writeFileSync(file, png, { flag: 'wx' })
      previews.push({
        path: file,
        sha256: hash(png),
        width: frame.width,
        height: frame.height,
        sourceBackgroundSha256: background.source.sha256,
        scope: 'Source bitmap composition preview; not native UI/Wine acceptance.',
      })
    }
  }
  const report = {
    completed: true,
    counts,
    contentIdentity: content.identity,
    observations,
    fonts: [...fonts.keys()],
    previews,
    originalDataMutable: false,
    worldUseOrUiAccepted: false,
    scope:
      'Native archive rt catalog projection and executable-backed font/page kernel with original glyph/background composition previews. No held-item hooks, owner delivery, GUI, Wine or full campaign acceptance.',
  }
  t.diagnostic(JSON.stringify(report))
  if (process.env.OPENARCANUM_WRITTEN_REPORT)
    fs.writeFileSync(process.env.OPENARCANUM_WRITTEN_REPORT, JSON.stringify(report, null, 2) + '\n', { flag: 'wx' })
})
