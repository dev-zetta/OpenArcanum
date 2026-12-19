// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const dialogue =
  require('../../dist/src/scripts/OriginalDialogue.cjs') as typeof import('../src/scripts/OriginalDialogue.cjs')
const { indexDialogue } =
  require('../../dist/src/scripts/BinaryScript.cjs') as typeof import('../src/scripts/BinaryScript.cjs')
const source = { sourceEntry: 'dlg/01000Owned.dlg', sourceProfile: 'owned-test-v1' }
const fields = (values: readonly string[]) => values.map(value => `{${value}}`).join('')
const npc = (id = '1', changes: Record<number, string> = {}) =>
  fields(
    ['' + id, 'Welcome.', 'Welcome, traveller.', '', '73', '', 'lf1 1'].map((value, index) => changes[index] ?? value),
  )
const pc = (id = '2', changes: Record<number, string> = {}) =>
  fields(
    ['' + id, 'I will help.', '', '5', 'ch9, lf1 1', '-11', 'jo 0 73'].map((value, index) => changes[index] ?? value),
  )
const parse = (text: string) => dialogue.parseOriginalDialogue(Buffer.from(text, 'latin1'), source)
function code(
  expected: import('../src/scripts/OriginalDialogue.cjs').OriginalDialogueErrorCode,
  recordId?: number,
  fieldIndex?: number,
) {
  return (error: unknown) => {
    assert.ok(error instanceof dialogue.OriginalDialogueError)
    assert.equal(error.code, expected)
    assert.equal(error.sourceEntry, source.sourceEntry)
    if (recordId !== undefined) assert.equal(error.recordId, recordId)
    if (fieldIndex !== undefined) assert.equal(error.fieldIndex, fieldIndex)
    assert.ok(error.source.offset >= 0 && error.source.line >= 1 && error.source.column >= 1)
    return true
  }
}

test('sequential DLG parsing distinguishes NPC speech IDs, PC conditions and exact raw fields', () => {
  const input = npc() + '\r\n' + pc(),
    value = parse(input)
  assert.equal(value.id, 1000)
  assert.equal(value.format, 'openarcanum-original-dialogue')
  assert.equal(value.version, 1)
  assert.equal(value.encoding, 'windows-1252')
  assert.equal(value.sourceProfile, source.sourceProfile)
  assert.equal(value.sha256, createHash('sha256').update(Buffer.from(input, 'latin1')).digest('hex'))
  assert.equal(value.records.length, 2)
  const [speaker, response] = value.records
  assert.equal(speaker.kind, 'npc')
  assert.equal(response.kind, 'pc')
  if (speaker.kind !== 'npc' || response.kind !== 'pc') throw new Error('Owned record kinds')
  assert.equal(speaker.iq, 0)
  assert.equal(speaker.speechIdText, '73')
  assert.equal(speaker.femaleText, 'Welcome, traveller.')
  assert.equal(Object.hasOwn(speaker, 'conditions'), false)
  assert.equal(response.conditions, 'ch9, lf1 1')
  assert.equal(response.iq, 5)
  assert.equal(response.gender, null)
  assert.equal(response.target, -11)
  assert.equal(response.effects, 'jo 0 73')
  assert.equal(Object.hasOwn(response, 'speechIdText'), false)
  assert.deepEqual(response.rawFields, ['2', 'I will help.', '', '5', 'ch9, lf1 1', '-11', 'jo 0 73'])
  assert.deepEqual(response.source, { offset: npc().length + 2, line: 2, column: 1 })
})

test('brace fields can cross physical lines and comments are recognized only outside fields', () => {
  const data =
    '// owned header {ignored}\n{9}\n{A // literal URL https://example.test\r\nSecond line.}\n' +
    '// comment between fields }{\n{Female text.}{}\n{19}{}{lf2 1}\n' +
    pc('10') +
    ' // trailing comment without newline'
  const value = parse(data),
    row = value.records[0]
  assert.equal(row.kind, 'npc')
  assert.equal(row.text, 'A // literal URL https://example.test\r\nSecond line.')
  assert.deepEqual(row.source, { offset: data.indexOf('{9}'), line: 2, column: 1 })
  assert.equal(row.rawFields[4], '19')
  assert.equal(value.records[1].source.line, 8)
  assert.equal(value.records[1].id, 10)
})

test('Windows1252 bytes, subarray offsets and declared source hashes retain original input identity', () => {
  const bytes = Buffer.from(npc('1', { 1: 'Price \x80; quoted \x93text\x94.' }), 'latin1')
  const expectedSha256 = createHash('sha256').update(bytes).digest('hex')
  const backing = Buffer.concat([Buffer.from('prefix'), bytes, Buffer.from('tail')])
  const view = backing.subarray(6, 6 + bytes.length)
  const value = dialogue.parseOriginalDialogue(view, {
    ...source,
    sourceEntry: 'module\\dlg\\01000Owned.DLG',
    expectedSha256,
  })
  assert.equal(value.sha256, expectedSha256)
  assert.equal(value.sourceEntry, 'module\\dlg\\01000Owned.DLG')
  assert.equal(value.records[0].text, 'Price €; quoted “text”.')
  assert.equal(value.records[0].source.offset, 0)
  view.fill(0)
  assert.equal(value.records[0].text, 'Price €; quoted “text”.')
  assert.throws(
    () => dialogue.parseOriginalDialogue(Buffer.from(npc()), { ...source, expectedSha256 }),
    code('HASH_MISMATCH'),
  )
})

test('original numeric record IDs are sorted independently of physical source order, including ID zero', () => {
  const data = pc('20') + '\n' + npc('0') + '\n' + npc('10'),
    value = parse(data)
  assert.deepEqual(
    value.records.map(row => row.id),
    [0, 10, 20],
  )
  assert.equal(value.records[2].source.offset, 0)
  assert.equal(value.records[0].source.line, 2)
  assert.equal(value.records[1].source.line, 3)
})

test('signed IQ and native gender identities preserve minimum, maximum and either-gender reply gates', () => {
  const value = parse(
    pc('1', { 2: '0', 3: '-4' }) +
      pc('2', { 2: '1', 3: '+5' }) +
      pc('3', { 2: '-1', 3: ' 12 ' }) +
      pc('4', { 2: '', 3: '-2147483647' }),
  )
  assert.deepEqual(
    value.records.map(row => (row.kind === 'pc' ? [row.iq, row.gender] : null)),
    [
      [-4, 0],
      [5, 1],
      [12, null],
      [-2147483647, null],
    ],
  )
  for (const value of ['0', '-0', '+0', ' ', '5, -17', '5junk', '1.5', '2147483648', '-2147483648']) {
    assert.throws(() => parse(pc('2', { 3: value })), code('INVALID_INTEGER', 2, 3))
  }
  assert.throws(() => parse(pc('2', { 2: '2' })), code('INVALID_GENDER', 2, 2))
  assert.throws(() => parse(pc('2', { 2: 'lf1 1' })), code('INVALID_INTEGER', 2, 2))
})

test('signed targets distinguish dialogue, close/default and arbitrary SCR entries without evaluating effects', () => {
  assert.deepEqual(dialogue.decodeDialogueTarget(37), { kind: 'dialogue-line', line: 37 })
  assert.deepEqual(dialogue.decodeDialogueTarget(0), { kind: 'close' })
  assert.deepEqual(dialogue.decodeDialogueTarget(-11), { kind: 'script-entry', entryLine: 11 })
  assert.deepEqual(dialogue.decodeDialogueTarget(-0), { kind: 'close' })
  assert.equal(Object.isFrozen(dialogue.decodeDialogueTarget(-11)), true)
  const value = parse(
    pc('1', { 5: '  ' }) +
      pc('2', { 5: '-0' }) +
      pc('3', { 5: '+2147483647' }) +
      pc('4', { 5: '-2147483647', 6: 'futureOperation 7' }),
  )
  assert.deepEqual(
    value.records.map(row => row.target),
    [0, 0, 2147483647, -2147483647],
  )
  assert.equal(value.records[0].rawFields[5], '  ')
  assert.equal(value.records[1].rawFields[5], '-0')
  assert.equal(value.records[3].effects, 'futureOperation 7')
  for (const value of [NaN, Infinity, 1.5, 2147483648, -2147483648])
    assert.throws(() => dialogue.decodeDialogueTarget(value), RangeError)
  for (const value of ['fl 37', '1.5', '-2147483648'])
    assert.throws(() => parse(pc('2', { 5: value })), code('INVALID_INTEGER', 2, 5))
})

test('strict malformed input never emits a partial record or silently ignores trailing source', () => {
  for (const value of ['}', 'junk ' + npc(), npc() + ' trailing', '{1}{nested{field}}{}{}{}{}{}', '{1}{unfinished']) {
    assert.throws(() => parse(value), code('MALFORMED_FIELD'))
  }
  for (let count = 1; count < 7; count++)
    assert.throws(
      () => parse(fields(['1', 'Owned', '', '', '', '', ''].slice(0, count))),
      code('INCOMPLETE_RECORD', 1, count),
    )
  for (const byte of ['\0', '\x01', '\x7f'])
    assert.throws(() => parse(npc('1', { 1: `Owned${byte}text` })), code('MALFORMED_FIELD', 1, 1))
  for (const value of ['', '-1', '3bad', '2147483648'])
    assert.throws(() => parse(npc(value)), code('INVALID_INTEGER', undefined, 0))
  const repeated = npc('4') + '\n' + pc('04')
  assert.throws(
    () => parse(repeated),
    error => {
      assert.ok(code('DUPLICATE_ID', 4, 0)(error))
      assert.equal((error as InstanceType<typeof dialogue.OriginalDialogueError>).source.line, 2)
      return true
    },
  )
})

test('source profiles, archive paths and hashes must be explicit and valid before parsing', () => {
  const raw = Buffer.from(npc())
  for (const options of [
    { ...source, sourceProfile: '' },
    { ...source, sourceProfile: 'Implicit Profile' },
    { ...source, sourceEntry: '../dlg/01000Owned.dlg' },
    { ...source, sourceEntry: '/dlg/01000Owned.dlg' },
    { ...source, sourceEntry: 'C:\\dlg\\01000Owned.dlg' },
    { ...source, sourceEntry: 'dlg/1000Owned.dlg' },
    { ...source, sourceEntry: 'dlg/010000Owned.dlg' },
    { ...source, expectedSha256: 'f'.repeat(63) },
    { ...source, expectedSha256: 'F'.repeat(64) },
    { ...source, unexpected: true },
  ]) {
    assert.throws(
      () => dialogue.parseOriginalDialogue(raw, options),
      error => error instanceof dialogue.OriginalDialogueError && error.code === 'INVALID_SOURCE',
    )
  }
  assert.throws(() => dialogue.parseOriginalDialogue('text' as unknown as Uint8Array, source), code('INVALID_SOURCE'))
  assert.equal(parse('// comment-only owned file\n').records.length, 0)
})

test('field and byte limits reject hostile sizes while accepted documents are deeply immutable', () => {
  const value = parse(npc('1', { 1: 'x'.repeat(999) }))
  assert.equal(value.records[0].text.length, 999)
  assert.throws(() => parse(npc('1', { 1: 'x'.repeat(1000) })), code('LIMIT_EXCEEDED', 1, 1))
  assert.throws(
    () => dialogue.parseOriginalDialogue(Buffer.alloc(dialogue.ORIGINAL_DIALOGUE_LIMITS.maxFileBytes + 1), source),
    code('LIMIT_EXCEEDED'),
  )
  assert.ok(
    Object.isFrozen(value) &&
      Object.isFrozen(value.records) &&
      Object.isFrozen(value.records[0]) &&
      Object.isFrozen(value.records[0].rawFields) &&
      Object.isFrozen(value.records[0].source),
  )
  assert.equal(Reflect.set(value.records[0], 'text', 'mutated'), false)
  assert.equal(value.records[0].text, 'x'.repeat(999))
  assert.throws(() => (value.records as unknown[]).push({}), TypeError)
})

test('new strict parsing leaves the legacy tolerant index wire contract unchanged', () => {
  const legacy = indexDialogue(Buffer.from('{1}{Owned}{Female}{0}{73}{2}{lf1 1}\nmalformed'), source.sourceEntry)
  assert.equal(legacy.rows, 1)
  assert.deepEqual(legacy.dependencyText, [{ line: 1, condition: '73', effect: 'lf1 1' }])
  assert.equal(legacy.diagnostics.length, 1)
  assert.throws(() => parse('{1}{Owned}{Female}{0}{73}{2}{lf1 1}'), code('INVALID_INTEGER', 1, 3))
})
