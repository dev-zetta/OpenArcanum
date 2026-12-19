// SPDX-License-Identifier: GPL-3.0-or-later
// Independently assembled selected-grammar fixtures; no full retail supplier.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { parseOriginalItemSpell189 } =
  require('@openarcanum/original-formats/mes/OriginalItemSpell189') as typeof import('@openarcanum/original-formats/mes/OriginalItemSpell189')
const hash = (v: Uint8Array) => createHash('sha256').update(v).digest('hex')
function fixture() {
  const rows = new Map<number, string>([
      [
        12450,
        'AoE: Tgt_Object, [Begin]AoE: Tgt_Obj_T_Critter | Tgt_Obj_No_ST_Critter_Dead | Tgt_Obj_No_ST_Critter_Mechanical',
      ],
      [12451, 'Duration: (60 @ -1), Range: 2, Info: friendly'],
      [12453, 'No_Stack: 1, ItemTriggers: Item_Used'],
      [12454, 'Owned AI text remains opaque'],
      [12455, '[Begin], Type: Effect, 318, Add, Count: 25'],
      [12456, '[Begin], ItemTriggers: Item_Used, Type: Heal, DmgType: Dmg_Normal, Dmg: 25'],
      [12457, '[Begin], ItemTriggers: Item_Used, Type: Heal, DmgType: Dmg_Magic, Dmg: 25'],
      [12458, '[Begin], ItemTriggers: Item_Used, Type: EyeCandy, 2, Add'],
      [12459, '[End], Type: Effect, 318, Remove, Count: 25'],
      [12460, '[End], Type: EyeCandy, 2, Add, Play: Reverse'],
    ]),
    names = Array.from({ length: 25 }, (_, i) =>
      i === 9 ? 'Effect' : i === 11 ? 'EyeCandy' : i === 12 ? 'Heal' : 'Owned' + i,
    )
  return {
    rows,
    names,
    spell: () => Buffer.from([...rows].map(([id, text]) => '{' + id + '}{' + text + '}').join('\n')),
    components: () => Buffer.from(names.map((name, i) => '{' + (10 + i) + '}{' + name + '}').join('\n')),
  }
}
test('189 retains timed Begin/End order, Count alias, unconditional components and separate HP/fatigue healing', () => {
  const f = fixture(),
    d = parseOriginalItemSpell189(f.spell(), f.components())
  assert.equal(d.id, 189)
  assert.equal(d.baseRow, 12450)
  assert.equal(d.noStack, 1)
  assert.deepEqual(d.duration, { period: 60, stat: -1, level: 0, modifier: 1, triggerCount: 0 })
  assert.deepEqual(
    d.effects.map(e => [e.row, e.action, e.kind, e.itemTriggers, e.count]),
    [
      [12455, 'begin', 'effect', 0, 25],
      [12456, 'begin', 'heal', 0x3000, -1],
      [12457, 'begin', 'heal', 0x3000, -1],
      [12458, 'begin', 'eye-candy', 0x3000, -1],
      [12459, 'end', 'effect', 0, 25],
      [12460, 'end', 'eye-candy', 0, -1],
    ],
  )
  assert.deepEqual(
    d.effects.filter(e => e.kind === 'effect').map(e => [e.effectId, e.operation, e.effectCount, e.cause, e.scaled]),
    [
      [318, 'add', 25, 6, 0],
      [318, 'remove', 25, 6, 0],
    ],
  )
  assert.deepEqual(
    d.effects.filter(e => e.kind === 'heal').map(e => [e.minimum, e.maximum, e.damageType]),
    [
      [25, 25, 0],
      [25, 25, 4],
    ],
  )
  assert.deepEqual(
    d.effects.filter(e => e.kind === 'eye-candy').map(e => [e.runtimeId, e.sourceRow, e.operation, e.playFlags]),
    [
      [1136, 1892, 'add', 0],
      [1136, 1892, 'add', 1],
    ],
  )
  assert.equal(d.ai?.text, 'Owned AI text remains opaque')
})
test('Begin omits Damaged while all five action masks retain the original global Object selector', () => {
  const f = fixture(),
    d = parseOriginalItemSpell189(f.spell(), f.components())
  assert.deepEqual(
    d.actions.map(a => a.targetMask),
    [{ low: 0x80000044, high: 0x2004 }, ...Array.from({ length: 4 }, () => ({ low: 4, high: 0x2000 }))],
  )
  assert.ok(
    d.effects.every(
      e => e.targetMask.low === 0 && e.targetMask.high === 0 && e.applyMask.low === 0 && e.applyMask.high === 0,
    ),
  )
})
test('complete suppliers are hashed and returned definitions are detached and deeply frozen', () => {
  const f = fixture(),
    spell = f.spell(),
    names = f.components(),
    d = parseOriginalItemSpell189(spell, names)
  assert.deepEqual(d.sources, {
    spellList: { sha256: hash(spell), byteLength: spell.length },
    componentNames: { sha256: hash(names), byteLength: names.length },
  })
  spell.fill(0)
  names.fill(0)
  assert.equal(d.effects[0].effectCount, 25)
  const visit = (v: any) => {
    if (v && typeof v === 'object') {
      assert.equal(Object.isFrozen(v), true)
      for (const child of Object.values(v)) visit(child)
    }
  }
  visit(d)
  const annotated = parseOriginalItemSpell189(
    Buffer.concat([f.spell(), Buffer.from('\n// Owned annotation')]),
    f.components(),
  )
  assert.notEqual(annotated.sources.spellList.sha256, d.sources.spellList.sha256)
  assert.deepEqual(annotated.effects, d.effects)
})
test('missing, reordered, changed or extra loaded components and unsupported headers are refused', () => {
  const changes = [
    (f: ReturnType<typeof fixture>) => f.rows.delete(12455),
    (f: ReturnType<typeof fixture>) => f.rows.delete(12459),
    (f: ReturnType<typeof fixture>) => f.rows.set(12455, f.rows.get(12459)!),
    (f: ReturnType<typeof fixture>) => f.rows.set(12451, 'Duration: (30 @ -1), Range: 2, Info: friendly'),
    (f: ReturnType<typeof fixture>) => f.rows.set(12453, 'No_Stack: 0, ItemTriggers: Item_Used'),
    (f: ReturnType<typeof fixture>) => f.rows.set(12455, '[Begin], Type: Effect, 318, Add, Count: 24'),
    (f: ReturnType<typeof fixture>) => f.rows.set(12460, '[End], Type: EyeCandy, 2, Remove'),
    (f: ReturnType<typeof fixture>) => f.rows.set(12461, '[End], Type: NoOp'),
    (f: ReturnType<typeof fixture>) => f.rows.set(12452, 'CastingAnim: 1'),
    (f: ReturnType<typeof fixture>) => f.rows.set(12450, f.rows.get(12450)! + ' | Tgt_Obj_Damaged'),
  ]
  for (const change of changes) {
    const f = fixture()
    change(f)
    assert.throws(() => parseOriginalItemSpell189(f.spell(), f.components()), {
      code: 'UNSUPPORTED_ORIGINAL_ITEM_SPELL_189',
    })
  }
})
test('component dispatch preserves first case-insensitive name matching', () => {
  const f = fixture()
  f.names[9] = 'eFfEcT'
  assert.equal(parseOriginalItemSpell189(f.spell(), f.components()).effects[0].type, 9)
  f.names[0] = 'Effect'
  assert.throws(() => parseOriginalItemSpell189(f.spell(), f.components()), /dispatch/)
  const g = fixture()
  g.names[12] = 'Owned missing Heal'
  assert.throws(() => parseOriginalItemSpell189(g.spell(), g.components()), /dispatch/)
})
test('shared, proxied, empty and oversized supplier bytes are refused', () => {
  const f = fixture()
  for (const bad of [
    new Uint8Array(new SharedArrayBuffer(8)),
    new Proxy(f.spell(), {}),
    new Uint8Array(),
    new Uint8Array(4 * 1024 * 1024 + 1),
  ])
    assert.throws(() => parseOriginalItemSpell189(bad, f.components()))
})
