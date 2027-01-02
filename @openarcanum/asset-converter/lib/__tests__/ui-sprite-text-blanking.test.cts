// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const { parseOriginalMes, parseUtf8Mes } =
  require('@openarcanum/original-formats/mes/OriginalMes') as typeof import('@openarcanum/original-formats/mes/OriginalMes')
const { UI_SPRITE_TEXT_BLANKING_RECIPES, applyUiSpriteTextBlanking } =
  require('../../dist/src/art/UiSpriteTextBlanking.cjs') as typeof import('../../dist/src/art/UiSpriteTextBlanking.cjs')
const { parseOriginalDialogue } =
  require('../../dist/src/scripts/OriginalDialogue.cjs') as typeof import('../../dist/src/scripts/OriginalDialogue.cjs')

test('applyUiSpriteTextBlanking blanks CharMaint attribute and alignment dial rects from clean swatches', () => {
  const width = 800
  const height = 400
  const pixels = new Uint8Array(width * height)
  pixels.fill(12)

  // Paint clean wood swatches with index 42 and dial swatch with index 77
  const recipe = UI_SPRITE_TEXT_BLANKING_RECIPES.charmaint!
  for (const rect of recipe.rects) {
    const swatchVal = rect.label === 'E&G' ? 77 : 42
    for (let y = rect.srcY; y < rect.srcY + rect.srcHeight; y++) {
      for (let x = rect.srcX; x < rect.srcX + rect.srcWidth; x++) {
        pixels[y * width + x] = swatchVal
      }
    }
    // Paint "baked text" pixels inside the target rect with sentinel 250
    for (let y = rect.y; y < rect.y + rect.height; y++) {
      for (let x = rect.x; x < rect.x + rect.width; x++) {
        pixels[y * width + x] = 250
      }
    }
  }

  const changed = applyUiSpriteTextBlanking('CharMaint', 0, pixels, width, height)
  assert.equal(changed, true)

  for (const rect of recipe.rects) {
    const expected = rect.label === 'E&G' ? 77 : 42
    assert.equal(pixels[rect.y * width + rect.x], expected, `rect ${rect.label} top-left should be blanked`)
    assert.equal(
      pixels[(rect.y + rect.height - 1) * width + (rect.x + rect.width - 1)],
      expected,
      `rect ${rect.label} bottom-right should be blanked`,
    )
  }

  // Non-target sprite is left untouched
  assert.equal(applyUiSpriteTextBlanking('PDoll', 0, pixels, width, height), false)
})

test('parseUtf8Mes and auto-encoding parse EU diacritics, Greek, and Cyrillic MES rows', () => {
  const sample = '\uFEFF{1}{Příliš žluťoučký kůň}\r\n{2}{Zażółć gęślą jaźń}\r\n{3}{Καλώς ήρθατε}\r\n{4}{Добре дошли}\r\n'
  const bytes = new TextEncoder().encode(sample)

  const utf8Rows = parseUtf8Mes(bytes)
  assert.equal(utf8Rows.get(1), 'Příliš žluťoučký kůň')
  assert.equal(utf8Rows.get(2), 'Zażółć gęślą jaźń')
  assert.equal(utf8Rows.get(3), 'Καλώς ήρθατε')
  assert.equal(utf8Rows.get(4), 'Добре дошли')

  const autoRows = parseOriginalMes(bytes, { encoding: 'auto' })
  assert.equal(autoRows.get(2), 'Zażółć gęślą jaźń')
  assert.equal(autoRows.get(4), 'Добре дошли')
})

test('parseOriginalDialogue and parseOriginalMes decode legacy EU codepages (CP1250, CP1251, CP1253) and UTF-8', () => {
  // CP1250: 0xC8='Č', 0xE8='č', 0xF8='ř', 0x9A='š', 0x9E='ž' -> "{1}{Ččřšž}{}{}{}{}{}"
  const cp1250Dlg = Uint8Array.from([
    0x7b, 0x31, 0x7d, 0x7b, 0xc8, 0xe8, 0xf8, 0x9a, 0x9e, 0x7d, 0x7b, 0x7d, 0x7b, 0x7d, 0x7b, 0x7d, 0x7b, 0x7d, 0x7b,
    0x7d,
  ])
  const parsed1250 = parseOriginalDialogue(cp1250Dlg, {
    sourceEntry: 'dlg/01324virgil.dlg',
    sourceProfile: 'test-eu',
    encoding: 'windows-1250',
  })
  assert.equal(parsed1250.encoding, 'windows-1250')
  assert.equal(parsed1250.records[0]?.text, 'Ččřšž')

  // CP1251 (Bulgarian/Cyrillic): 0xC4='Д', 0xE0='а' -> "{1}{Да}"
  const cp1251Mes = Uint8Array.from([0x7b, 0x31, 0x7d, 0x7b, 0xc4, 0xe0, 0x7d])
  assert.equal(parseOriginalMes(cp1251Mes, { encoding: 'windows-1251' }).get(1), 'Да')

  // CP1253 (Greek): 0xCD='Ν', 0xE1='α', 0xE9='ι' -> "{1}{Ναι}"
  const cp1253Mes = Uint8Array.from([0x7b, 0x31, 0x7d, 0x7b, 0xcd, 0xe1, 0xe9, 0x7d])
  assert.equal(parseOriginalMes(cp1253Mes, { encoding: 'windows-1253' }).get(1), 'Ναι')

  // UTF-8 with BOM for modern localized dialogue
  const utf8Dlg = new TextEncoder().encode('\uFEFF{1}{Zażółć gęślą jaźń}{Zażółć gęślą jaźń}{}{}{}{}')
  const parsedUtf8 = parseOriginalDialogue(utf8Dlg, {
    sourceEntry: 'dlg/01324virgil.dlg',
    sourceProfile: 'test-eu',
    encoding: 'utf-8',
  })
  assert.equal(parsedUtf8.encoding, 'utf-8')
  assert.equal(parsedUtf8.records[0]?.text, 'Zażółć gęślą jaźń')
})
