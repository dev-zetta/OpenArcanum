// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module'),
  crypto = require('node:crypto') as typeof import('node:crypto')
let api: typeof import('../src/server/authority/OriginalNewspaperReading') &
  typeof import('../src/server/authority/OriginalNewspaperContent') &
  typeof import('../src/server/authority/OriginalCalendar')
const sha = (v: Uint8Array) => crypto.createHash('sha256').update(v).digest('hex')
before(async () => {
  const { build } = await import('esbuild'),
    result = await build({
      stdin: {
        contents: [
          "export * from './server/authority/OriginalNewspaperReading'",
          "export * from './server/authority/OriginalNewspaperContent'",
          "export * from './server/authority/OriginalCalendar'",
        ].join('\n'),
        resolveDir: path.resolve(__dirname, '../src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    })
  const mod = new Module(__filename + '.bundle.cjs', module) as any
  mod.filename = __filename + '.bundle.cjs'
  mod.paths = module.paths
  mod._compile(result.outputFiles[0]!.text, mod.filename)
  api = mod.exports
})
const records = (entries: readonly (readonly [number, string])[]) => new Map<number, string>(entries)
const owned = () =>
  records([
    [0, 'Extra'],
    [1, 'Owned Tarantian'],
    [2, '2 coins'],
    [3, 'News'],
    [4, 'Owned Vendigroth'],
    [5, 'Old news'],
    [10, '492c Filler heading'],
    [11, '483l Filler body'],
    [12, '483l Another filler'],
    [1000, '490c Headline\r\nTwo lines'],
    [1001, '492c Subheading'],
    [1002, '483l Body\r\n\twith padding'],
  ])
test('native paragraph decoding preserves line breaks and all but one whitespace after the style', () => {
  assert.deepEqual(api.originalWrittenParagraph(1000, '490C  Head\r\nline'), {
    rowId: 1000,
    font: 490,
    alignment: 'center',
    text: ' Head\r\nline',
  })
  assert.deepEqual(api.originalWrittenParagraph(1001, '483l\t\tBody'), {
    rowId: 1001,
    font: 483,
    alignment: 'left',
    text: '\tBody',
  })
  assert.equal(api.originalNewspaperHeadline('490C  Head\r\nline'), ' Head\r line')
  for (const source of ['', '490', '490x Text', '483l\n\rBody'])
    assert.equal(
      api.originalWrittenParagraph(0, source).text.replaceAll('\n', ' '),
      api.originalNewspaperHeadline(source),
    )
})
test('font atoi and the style cursor are independent even for unusual prefixes', () => {
  assert.deepEqual(api.originalWrittenParagraph(0, ' -483c body'), {
    rowId: 0,
    font: -483,
    alignment: 'left',
    text: '-483c body',
  })
  assert.deepEqual(api.originalWrittenParagraph(0, '+483c body'), {
    rowId: 0,
    font: 483,
    alignment: 'left',
    text: '483c body',
  })
  assert.deepEqual(api.originalWrittenParagraph(0, 'c body'), { rowId: 0, font: 0, alignment: 'center', text: 'body' })
  assert.throws(() => api.originalWrittenParagraph(0, '2147483648l bad'), /overflow/)
  assert.throws(() => api.originalWrittenParagraph(0, '483l A\0B'), /NUL/)
})
test('story rows are consecutive, capped at nine, and do not consume the next edition', () => {
  const rows = owned()
  for (let i = 1; i <= 11; i++) rows.set(1000 + i, '483l Part ' + i)
  const doc = api.readOriginalNewspaper(rows, 1000, 'tarantian')
  assert.deepEqual(
    doc.paragraphs.map(row => row.rowId),
    Array.from({ length: 9 }, (_, i) => 1001 + i),
  )
  rows.delete(1003)
  assert.deepEqual(
    api.readOriginalNewspaper(rows, 1000, 'tarantian').paragraphs.map(row => row.rowId),
    [1001, 1002],
  )
})
test('a missing headline does not suppress an existing body; a missing first body suppresses filler', () => {
  const rows = owned()
  rows.delete(1000)
  const body = api.readOriginalNewspaper(rows, 1000, 'tarantian')
  assert.equal(body.headline, null)
  assert.equal(body.paragraphs.length, 2)
  assert.equal(body.filler.rows.length, 3)
  rows.set(1000, '490c Only headline')
  rows.delete(1001)
  const headline = api.readOriginalNewspaper(rows, 1000, 'tarantian')
  assert.equal(headline.headline?.text, 'Only headline')
  assert.deepEqual(headline.paragraphs, [])
  assert.deepEqual(headline.filler.rows, [])
  assert.equal(headline.filler.repeatFrom, null)
})
test('filler starts from article division, resets at the count bound, and wraps reproducibly', () => {
  const rows = owned(),
    at = (id: number) => api.readOriginalNewspaper(rows, id, 'tarantian')
  rows.set(20, '490c Local headline')
  rows.set(21, '483l Local body')
  // Five keys in10..999: start12, then13 is missing. Count is not max-key.
  assert.equal(at(20).filler.count, 5)
  assert.equal(at(20).filler.startRowId, 12)
  assert.deepEqual(
    at(20).filler.rows.map(r => r.rowId),
    [12],
  )
  assert.equal(at(20).filler.repeatFrom, null)
  rows.delete(20)
  rows.delete(21)
  const first = at(1000)
  assert.equal(first.filler.startRowId, 10)
  assert.equal(first.filler.repeatFrom, 0)
  assert.deepEqual(
    first.filler.rows.map(r => r.rowId),
    [10, 11, 12],
  )
  assert.deepEqual(at(1000), first)
})
test('sparse filler uses the native count rather than modulo, highest key or skipped gaps', () => {
  const rows = records([
    [10, '483l A'],
    [12, '483l C'],
    [1000, '490c Main'],
    [1001, '483l Body'],
  ])
  const doc = api.readOriginalNewspaper(rows, 1000, 'tarantian')
  assert.equal(doc.filler.count, 2)
  assert.deepEqual(
    doc.filler.rows.map(r => r.rowId),
    [10],
  )
  assert.equal(doc.filler.repeatFrom, null)
  rows.delete(10)
  const missing = api.readOriginalNewspaper(rows, 1000, 'tarantian')
  assert.equal(missing.filler.count, 0)
  assert.deepEqual(missing.filler.rows, [])
})
test('filler count requires exact key10 and includes999 while excluding1000', () => {
  const rows = records([
    [10, '483l First'],
    [999, '483l Last'],
    [1000, '490c Main'],
    [1001, '483l Body'],
  ])
  assert.equal(api.readOriginalNewspaper(rows, 1000, 'tarantian').filler.count, 2)
  rows.delete(10)
  assert.equal(api.readOriginalNewspaper(rows, 1000, 'tarantian').filler.count, 0)
})
test('empty present rows remain addressable paragraphs, including empty filler', () => {
  const rows = records([
      [10, ''],
      [1000, ''],
      [1001, ''],
      [1003, '483l After gap'],
    ]),
    doc = api.readOriginalNewspaper(rows, 1000, 'tarantian')
  assert.equal(doc.headline?.text, '')
  assert.deepEqual(
    doc.paragraphs.map(r => r.rowId),
    [1001],
  )
  assert.equal(doc.filler.rows[0]?.text, '')
  assert.equal(doc.filler.repeatFrom, 0)
})
test('both editions preserve native element ordering and distinct masthead rows and fonts', () => {
  const a = api.readOriginalNewspaper(owned(), 1000, 'tarantian'),
    b = api.readOriginalNewspaper(owned(), 1000, 'vendigroth')
  assert.deepEqual(
    a.elements.map(r => [r.rowId, r.font, r.x, r.y, r.alignment]),
    [
      [0, 485, 216, 44, 'center'],
      [1, 484, 453, 41, 'center'],
      [0, 485, 689, 44, 'center'],
      [2, 482, 194, 76, 'left'],
      [3, 482, 449, 76, 'center'],
      [2, 482, 712, 76, 'right'],
    ],
  )
  assert.deepEqual(
    b.elements.map(r => r.rowId),
    [0, 4, 0, 2, 5, 2],
  )
  assert.equal(b.elements[1]?.font, 815)
  assert.equal(b.elements[1]?.text, 'Owned Vendigroth')
  assert.deepEqual(a.headlineRect, { x: 186, y: 97, width: 255, height: 90 })
  assert.deepEqual(
    a.columns.map(r => [r.width, r.height]),
    [
      [120, 175],
      [120, 175],
      [120, 270],
      [120, 270],
    ],
  )
})
test('documents are immutable snapshots without MES handles, source paths or mutable records', () => {
  const rows = owned(),
    doc = api.readOriginalNewspaper(rows, 1000, 'tarantian')
  const deep = (v: unknown): void => {
    if (v && typeof v === 'object') {
      assert.ok(Object.isFrozen(v))
      for (const child of Object.values(v)) deep(child)
    }
  }
  deep(doc)
  rows.set(1001, '483l Changed later')
  assert.equal(doc.paragraphs[0]?.text, 'Subheading')
  assert.equal(JSON.stringify(doc).includes('sourceEntry'), false)
  assert.deepEqual(JSON.parse(JSON.stringify(doc)), doc)
})
test('signed IDs and edition validation do not silently clamp or reinterpret article identities', () => {
  for (const id of [NaN, Infinity, 1.1, 2147483648, -2147483649])
    assert.throws(() => api.readOriginalNewspaper(owned(), id, 'tarantian'))
  for (const id of [-2147483648, 2147483647]) {
    const doc = api.readOriginalNewspaper(owned(), id, 'tarantian')
    assert.equal(doc.articleId, id)
    assert.equal(doc.headline, null)
    assert.deepEqual(doc.paragraphs, [])
  }
  assert.throws(() => api.readOriginalNewspaper(owned(), 1000, 'unknown' as any))
})
test('admitted content decodes Windows1252 and exposes isolated read-only editions without changing content identity', async () => {
  const init = Buffer.from('{4}{1885}{5}{15}'),
    calendar = await api.loadOriginalCalendar(
      {
        format: 'openarcanum-original-calendar',
        version: 1,
        profile: 'source-arcanum-calendar-v1',
        sourceEntry: 'rules/gameinit.mes',
        source: { path: 'source/init.mes', sha256: sha(init) },
      },
      { readBytes: async () => init },
    )
  assert.ok(calendar)
  const bytes = Buffer.concat([
      Buffer.from('{5000}{490c '),
      Buffer.from([0x93]),
      Buffer.from('Owned'),
      Buffer.from([0x94]),
      Buffer.from('}{5001}{483l Text\r\nwith padding}'),
    ]),
    descriptor = {
      format: 'openarcanum-original-newspapers',
      version: 1,
      profile: 'source-arcanum-newspapers-v1',
      calendarIdentity: calendar.identity,
      source: { sourceEntry: 'mes/gamenewspaper.mes', path: 'source/news.mes', sha256: sha(bytes) },
    }
  const news = await api.loadOriginalNewspaperContent(descriptor, { readBytes: async () => bytes }, calendar)
  assert.ok(news)
  const identity = news.identity
  assert.equal(news.read(5000).headline?.text, '“Owned”')
  assert.equal(news.read(5000).paragraphs[0]?.text, 'Text\nwith padding')
  assert.equal(news.read(5000, 'vendigroth').edition, 'vendigroth')
  bytes.fill(0)
  assert.equal(news.read(5000).headline?.text, '“Owned”')
  assert.equal(news.identity, identity)
})
