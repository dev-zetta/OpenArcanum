const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const os = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path')
const StreamZip = require('node-stream-zip') as typeof import('node-stream-zip')
const parser =
  require('../../dist/src/converters/parsers/AIBehaviourParser.cjs') as typeof import('../../dist/src/converters/parsers/AIBehaviourParser.cjs')
const AIBehaviour =
  require('../../dist/src/classes/AIBehaviour.cjs') as typeof import('../../dist/src/classes/AIBehaviour.cjs')
const Record = require('../../dist/src/classes/Record.cjs') as typeof import('../../dist/src/classes/Record.cjs')

const fields = [
  'fleeWhenHealthBelowPercent',
  'fleeWhenSurroundedBy',
  'fleeWhenEnemyIsStrongerByLevels',
  'dontFleeWhenEnemyHealthBelowPercent',
  'fleeDistance',
  'followWhenHeroReactionBelow',
  'followWhenHeroAlignmentAbove',
  'followWhenHeroAlignmentBelow',
  'followWhenHeroLevelBelowNPCNotMoreThan',
  'nonAccidentalHitTolerated',
  'killOnSightWhenHeroReactionBelow',
  'killOnSightWhenAlignmentDifferenceNotMoreThan',
  'killOnSightWhenAlignmentLevelAboveWhichGoodAlignedFollowersWillNotAttack',
  'chanceOfCastingDefensiveSpell',
  'chanceOfCastingHealingSpellInCombat',
  'minimumDistanceInCombat',
] as const
const numbers = [10, 2, 3, 20, 5, -12, 18, 21, 4, -7, -15, 30, 25, 45, 35, 1, 0]

test('AI packets preserve signed integer fields, identity and description with explicit portal permission', () => {
  const [closed, open] = parser.parseRecords([
    new Record(701, numbers.join(' '), 'Owned cautious profile'),
    new Record(702, [...numbers.slice(0, 16), 1].map(value => (value >= 0 ? `+${value}` : value)).join('\t')),
  ]).ai_params
  assert.equal(closed.recordKey, 701)
  assert.equal(closed.description, 'Owned cautious profile')
  for (const [index, field] of fields.entries()) {
    assert.equal(closed[field], numbers[index], field)
    assert.equal(typeof closed[field], 'number', field)
  }
  assert.equal(closed.canOpenDoors, false)
  assert.equal(open.canOpenDoors, true)
  assert.equal(open.description, undefined)
})

test('AI packets reject malformed counts, noninteger tokens, overflow, duplicate identities and nonboolean portal values', () => {
  for (const input of [
    numbers.slice(1).join(' '),
    [...numbers, 0].join(' '),
    numbers.map((value, index) => (index === 2 ? '3.5' : value)).join(' '),
    numbers.map((value, index) => (index === 2 ? '3x' : value)).join(' '),
    numbers.map((value, index) => (index === 2 ? '2147483648' : value)).join(' '),
    numbers.map((value, index) => (index === 2 ? '-2147483649' : value)).join(' '),
    [...numbers.slice(0, 16), 2].join(' '),
    [...numbers.slice(0, 16), -1].join(' '),
  ]) {
    assert.throws(() => parser.parseRecords([new Record(701, input)]), /17 signed|permission must be 0 or 1/)
  }
  assert.throws(
    () => parser.parseRecords([new Record(701, numbers.join(' ')), new Record(701, numbers.join(' '))]),
    /Duplicate AI packet/,
  )
  assert.throws(() => new AIBehaviour(Array(17), 701), /17 signed/)
  assert.throws(() => new AIBehaviour(numbers, -1), /identity/)
})

test('local original AI table retains every signed parameter and both portal permissions', async t => {
  const archivePath = path.resolve(__dirname, '../../../../local-data/unpacked_data.zip')
  try {
    await fs.access(archivePath)
  } catch {
    t.skip('Privately supplied original archive is unavailable')
    return
  }
  const archive = new StreamZip.async({ file: archivePath })
  t.after(() => archive.close())
  const original = await archive.entryData('rules/ai_params.mes')
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'openarcanum-ai-packets-'))
  t.after(() => fs.rm(directory, { recursive: true, force: true }))
  await fs.writeFile(path.join(directory, 'owned-local-check.mes'), original)
  const converted = parser.parseAI('owned-local-check', `${directory}${path.sep}`)!.ai_params
  const source = [...original.toString('latin1').matchAll(/\{(\d+)\}\{([^}]+)\}/g)].map(match => ({
    id: Number(match[1]),
    values: match[2].trim().split(/\s+/).map(Number),
  }))
  assert.equal(source.length, 41)
  assert.equal(converted.length, source.length)
  let negativeValues = 0,
    closedPortals = 0,
    openPortals = 0
  for (const row of source) {
    const actual = converted.find(packet => packet.recordKey === row.id)!
    assert.ok(actual, `Original packet ${row.id}`)
    for (const [index, field] of fields.entries()) {
      assert.equal(actual[field], row.values[index], `Packet ${row.id} field ${index + 1}`)
      if (row.values[index] < 0) negativeValues++
    }
    assert.equal(actual.canOpenDoors, row.values[16] === 1, `Packet ${row.id} portal permission`)
    if (actual.canOpenDoors) openPortals++
    else closedPortals++
  }
  assert.ok(negativeValues > 0, 'Original negative values exercise signed conversion')
  assert.ok(closedPortals > 0 && openPortals > 0, 'Original data exercises both permissions')
})
