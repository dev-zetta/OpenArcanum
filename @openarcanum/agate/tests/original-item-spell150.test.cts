// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
type Api = typeof import('../../original-formats/src/mes/OriginalItemSpell150.cjs')
let api: Api
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    entryPoints: [path.join(root, '@openarcanum/original-formats/src/mes/OriginalItemSpell150.cts')],
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
const {
  ownedItemSpell150Rows: sourceRows,
  ownedItemSpell150Source: source,
  ownedItemSpell150Names: names,
} = require('./fixtures/original-item-spell150.cts') as import('./fixtures/original-item-spell150.cts').OwnedItemSpell150Fixtures
const parse = (spells = source(), symbols = names()) => api.parseOriginalItemSpell150(spells, symbols)
const unsupported = (fn: () => unknown) => assert.throws(fn, { code: 'UNSUPPORTED_ORIGINAL_ITEM_SPELL_150' })

test('selected150 preserves native addresses and ordered typed Heal then EyeCandy components', () => {
  const value = parse()
  assert.equal(value.id, 150)
  assert.equal(value.baseRow, 10500)
  assert.equal(value.profile, 'original-item-spell-150-data-v1')
  assert.deepEqual(
    value.rows.map(row => row.id),
    [10500, 10501, 10503, 10504, 10505, 10506],
  )
  assert.deepEqual(
    value.effects.map(row => [row.row, row.kind, row.type, row.action, row.actionIndex]),
    [
      [10505, 'heal', 12, 'begin', 0],
      [10506, 'eye-candy', 11, 'begin', 0],
    ],
  )
  assert.deepEqual(
    [value.effects[0].minimum, value.effects[0].maximum, value.effects[0].damageType, value.effects[0].flags],
    [20, 20, 0, 0],
  )
  assert.deepEqual(
    [
      value.effects[1].componentIndex,
      value.effects[1].operation,
      value.effects[1].operationValue,
      value.effects[1].playFlags,
      value.effects[1].runtimeId,
      value.effects[1].sourceRow,
    ],
    [2, 'add', 1, 0, 902, 1502],
  )
})
test('five action masks keep implicit NoInvulnerable highDWORD and selected Begin target bits', () => {
  const value = parse()
  assert.deepEqual(
    value.actions.map(action => [action.index, action.name, action.targetMask]),
    [
      [0, 'begin', { low: 0x80100044, high: 0x2004 }],
      [1, 'maintain', { low: 0, high: 0x2000 }],
      [2, 'end', { low: 0, high: 0x2000 }],
      [3, 'callback', { low: 0, high: 0x2000 }],
      [4, 'end-callback', { low: 0, high: 0x2000 }],
    ],
  )
  for (const action of value.actions)
    assert.deepEqual(
      [action.requiredSpellFlags, action.forbiddenSpellFlags, action.radius, action.count],
      [0, 0, 0, -1],
    )
  for (const effect of value.effects)
    assert.deepEqual(
      [
        effect.targetMask,
        effect.applyMask,
        effect.requiredSpellFlags,
        effect.forbiddenSpellFlags,
        effect.radius,
        effect.count,
        effect.itemTriggers,
      ],
      [{ low: 0, high: 0 }, { low: 0, high: 0 }, 0, 0, 0, -1, 0x3000],
    )
})
test('reviewed defaults remain explicit rather than inferred from component names', () => {
  const value = parse()
  assert.deepEqual(
    [
      value.minimumIntelligence,
      value.cost,
      value.flags,
      value.range,
      value.noStack,
      value.itemTriggers,
      value.missile,
      value.castingAnimation,
    ],
    [0, 0, 13, 2, 0, 0x3000, -1, -1],
  )
  assert.deepEqual(value.resistance, { stat: -1, value: 0 })
  assert.deepEqual(value.maintenance, { cost: 0, period: 0 })
  assert.deepEqual(value.duration, { period: 0, stat: -1, level: 0, modifier: 1, triggerCount: 0 })
  assert.deepEqual(value.forbiddenMask, { low: 0, high: 0 })
  assert.deepEqual(value.cancellingMask, { low: 0, high: 0 })
})
test('the separately supplied complete component table must map first exact matches to11 and12', () => {
  assert.deepEqual(
    parse(
      source(),
      names(
        new Map([
          [11, 'eyecandy'],
          [12, 'hEaL'],
        ]),
      ),
    ).effects.map(row => row.type),
    [12, 11],
  )
  for (const changes of [
    new Map([
      [11, 'Heal'],
      [12, 'EyeCandy'],
    ]),
    new Map([[0, 'Heal']]),
    new Map([[1, 'EYECANDY']]),
    new Map([[12, 'Heal ']]),
  ]) {
    unsupported(() => parse(source(), names(changes)))
  }
})
test('missing component-name rows reject even when the selected pair is present', () => {
  for (const index of [0, 10, 11, 12, 24]) unsupported(() => parse(source(), names(new Map([[index, null]]))))
  unsupported(() => parse(source(), names(new Map([[24, 'nonASCIIé']]))))
})
test('whole supplier identities include annotations and irrelevant rows without inventing execution grants', () => {
  const spells = Buffer.concat([
      Buffer.from('owned source annotation\r\n'),
      source(),
      Buffer.from('\r\n{10508}{ignored after gap}'),
    ]),
    symbols = names()
  const value = parse(spells, symbols)
  assert.equal(value.sources.spellList.sha256, createHash('sha256').update(spells).digest('hex'))
  assert.equal(value.sources.spellList.byteLength, spells.length)
  assert.equal(value.sources.componentNames.sha256, createHash('sha256').update(symbols).digest('hex'))
  assert.equal(value.sources.componentNames.byteLength, symbols.length)
  assert.equal(value.effects.length, 2)
  assert.notEqual(
    parse(Buffer.concat([spells, Buffer.from('\r\nchanged annotation')]), symbols).sources.spellList.sha256,
    value.sources.spellList.sha256,
  )
  assert.notEqual(
    parse(spells, Buffer.concat([symbols, Buffer.from('\r\nchanged annotation')])).sources.componentNames.sha256,
    value.sources.componentNames.sha256,
  )
})
test('the old7500 association cannot substitute for150 required header records', () => {
  unsupported(() => parse(Buffer.from(source().toString('latin1').replaceAll('1050', '750'))))
  const value = parse(Buffer.concat([Buffer.from('{7500}{unrelated spell}{7505}{unrelated component}\r\n'), source()]))
  assert.equal(value.baseRow, 10500)
  assert.equal(value.effects[0].row, 10505)
})
test('missing or extra contiguous components and reversed component order reject safely', () => {
  for (const id of [10505, 10506]) unsupported(() => parse(source(new Map([[id, null]]))))
  unsupported(() => parse(Buffer.concat([source(), Buffer.from('{10507}{}')])))
  unsupported(() =>
    parse(
      source(
        new Map([
          [10505, sourceRows[5][1]],
          [10506, sourceRows[4][1]],
        ]),
      ),
    ),
  )
})
test('changed Heal ranges and EyeCandy operations are outside the selected source profile', () => {
  for (const text of [
    '[Begin], ItemTriggers: Item_Used, Type: Heal, Dmg: 21',
    '[Begin], ItemTriggers: Item_Used, Type: Heal, Dmg: 20-20',
    '[Begin], ItemTriggers: Item_Used, Type: Heal, Dmg: 20, Dmg_Flags: Full',
  ]) {
    unsupported(() => parse(source(new Map([[10505, text]]))))
  }
  for (const text of [
    '[Begin], ItemTriggers: Item_Used, Type: EyeCandy, 2, Remove',
    '[Begin], ItemTriggers: Item_Used, Type: EyeCandy, 3, Add',
    '[Begin], ItemTriggers: Item_Used, Type: EyeCandy, 2, Add, Play: reverse',
  ]) {
    unsupported(() => parse(source(new Map([[10506, text]]))))
  }
})
test('target, range and trigger changes cannot smuggle another predicate or lifecycle into150', () => {
  for (const [id, text] of [
    [10500, sourceRows[0][1].replace('Tgt_Obj_Damaged', 'Tgt_None')],
    [10500, sourceRows[0][1] + ' | Tgt_Obj_No_ST_Critter_Undead'],
    [10501, 'Range: 3, Info: friendly'],
    [10501, 'Info: friendly, Range: 2'],
    [10503, 'No_Stack: 1, ItemTriggers: Item_Used'],
    [10503, 'No_Stack: 0, ItemTriggers: Item_Used, unknown: 1'],
  ] as const) {
    unsupported(() => parse(source(new Map([[id, text]]))))
  }
  unsupported(() => parse(Buffer.concat([source(), Buffer.from('{10502}{}')])))
})
test('AI text is retained as opaque optional source data and never grants an AI operation', () => {
  const value = parse()
  assert.deepEqual(value.ai, { id: 10504, text: 'Owned AI metadata is deliberately opaque' })
  assert.equal(parse(source(new Map([[10504, null]]))).ai, null)
  assert.equal(parse(source(new Map([[10504, 'unknown AI name: 999']]))).ai?.text, 'unknown AI name: 999')
})
test('all returned records are detached and frozen across source mutation', () => {
  const spells = source(),
    symbols = names(),
    value = parse(spells, symbols)
  spells.fill(0)
  symbols.fill(0)
  assert.equal(value.effects[0].minimum, 20)
  assert.equal(value.rows[0].id, 10500)
  const objects = [
    value,
    value.sources,
    value.sources.spellList,
    value.sources.componentNames,
    value.rows,
    ...value.rows,
    value.actions,
    ...value.actions,
    ...value.actions.map(action => action.targetMask),
    value.effects,
    ...value.effects,
    ...value.effects.flatMap(row => [row.targetMask, row.applyMask]),
    value.resistance,
    value.maintenance,
    value.duration,
    value.forbiddenMask,
    value.cancellingMask,
  ]
  assert.equal(objects.every(Object.isFrozen), true)
})
test('intrinsic byte guards ignore shadow hooks and malformed suppliers return no partial definition', () => {
  const spells = source(),
    symbols = names()
  let touched = 0
  for (const bytes of [spells, symbols]) {
    Object.defineProperty(bytes, 'byteLength', {
      get() {
        touched++
        throw Error('shadow length')
      },
    })
    Object.defineProperty(bytes, Symbol.iterator, {
      value() {
        touched++
        throw Error('iterator')
      },
    })
  }
  assert.equal(parse(spells, symbols).id, 150)
  assert.equal(touched, 0)
  for (const value of ['source', null, {}, new Uint16Array(3), new Proxy(new Uint8Array(3), {})]) {
    unsupported(() => api.parseOriginalItemSpell150(value as Uint8Array, names()))
    unsupported(() => api.parseOriginalItemSpell150(source(), value as Uint8Array))
  }
  const oversized = new Uint8Array(4 * 1024 * 1024 + 1)
  Object.defineProperty(oversized, 'byteLength', {
    get() {
      touched++
      return 0
    },
  })
  unsupported(() => api.parseOriginalItemSpell150(oversized, names()))
  unsupported(() => api.parseOriginalItemSpell150(source(), oversized))
  assert.equal(touched, 0)
  for (const malformed of [
    Buffer.concat([source(), Buffer.from('{10505}{duplicate}')]),
    Buffer.from('{10500}{nested{bad}}'),
    Buffer.concat([names(), Buffer.from('{21}{duplicate}')]),
  ]) {
    assert.throws(() => api.parseOriginalItemSpell150(malformed, malformed), { code: 'UNSUPPORTED_ORIGINAL_MES' })
  }
})
module.exports = {}
