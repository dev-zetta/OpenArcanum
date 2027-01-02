// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs') as typeof import('node:fs')
const path = require('node:path') as typeof import('node:path')

const LOCALES_DIR = path.resolve(process.cwd(), 'app/lib/locales')

test('every UI locale JSON contains all keys from en.json with non-empty strings', () => {
  const en = JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, 'en.json'), 'utf8')) as Record<string, string>
  const enKeys = Object.keys(en).sort()
  assert.ok(enKeys.length > 0, 'en.json must define UI message keys')

  const files = fs
    .readdirSync(LOCALES_DIR)
    .filter(f => f.endsWith('.json'))
    .sort()
  assert.equal(files.length, 24, `expected all 24 EU locale files, found ${files.length}`)

  for (const file of files) {
    const table = JSON.parse(fs.readFileSync(path.join(LOCALES_DIR, file), 'utf8')) as Record<string, unknown>
    const missing: string[] = []
    const empty: string[] = []
    for (const key of enKeys) {
      if (!(key in table)) {
        missing.push(key)
      } else if (typeof table[key] !== 'string' || table[key].trim().length === 0) {
        empty.push(key)
      }
    }
    const extra = Object.keys(table).filter(k => !(k in en))
    assert.deepEqual(missing, [], `${file} is missing keys from en.json`)
    assert.deepEqual(empty, [], `${file} has empty or non-string values`)
    assert.deepEqual(extra, [], `${file} has unknown keys not present in en.json`)
  }
})
