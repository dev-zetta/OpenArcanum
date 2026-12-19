const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const { resolveOriginalVisualArt: resolve, applyOriginalVisualArtPresentation: present } =
  require('../../dist/src/art/OriginalVisualArt.cjs') as typeof import('../src/art/OriginalVisualArt.cjs')
type Options = import('../src/art/OriginalVisualArt.cjs').OriginalVisualArtOptions
function options(): Options {
  const mes = new Map<string, Map<number, string>>([
    [
      'art/wall/structure.mes',
      new Map([
        [0, 'Int0 Ext2 tile roof'],
        [19, 'Ext1 Int3 tile roof'],
      ]),
    ],
    [
      'art/wall/wallname.mes',
      new Map([
        [0, 'Int5'],
        [7, 'Ext7'],
      ]),
    ],
    [
      'art/portal/portal.mes',
      new Map([
        [0, 'DoorU2.art 2031'],
        [1001, 'WindU3.art 2033'],
      ]),
    ],
    ['art/scenery/scenery.mes', new Map([[22043, 'owned/nested-scenery.ART']])],
    ['art/container/container.mes', new Map([[3007, 'box.ART']])],
    ['art/item/item_ground.mes', new Map([[2599, 'ground-armor.ART']])],
    ['art/item/item_inven.mes', new Map([[2599, 'inven-armor.ART']])],
    ['art/item/item_paper.mes', new Map([[2599, 'paper-armor.ART']])],
    ['art/item/item_schematic.mes', new Map([[2599, 'schematic-armor.ART']])],
    [
      'art/roof/roofname.mes',
      new Map([
        [0, 'one'],
        [9, 'second'],
      ]),
    ],
    ['art/light/light.mes', new Map([[3, 'lamp']])],
    ['art/unique_npc/unique_npc.mes', new Map(Array.from({ length: 40 }, (_, id) => [id, `un${id}`]))],
  ])
  const missingArt = Buffer.alloc(332)
  missingArt.writeInt32LE(123)
  return { mes, missingArt, monsterNames: Array.from({ length: 32 }, (_, id) => `sp${id}`) }
}
function wall(piece: number, rotation = 0, damage = 0, variation = 0, material = 0, palette = 0, flags = 0) {
  return (
    (0x10000000 |
      (material << 20) |
      (piece << 14) |
      (rotation << 11) |
      (variation << 8) |
      damage |
      (palette << 4) |
      flags) >>>
    0
  )
}
test('wall filenames select interior/exterior and structure ordinals instead of confusing MES keys or palette', () => {
  const ctx = options()
  for (let rotation = 0; rotation < 8; rotation++) {
    const parsed = resolve(wall(22, rotation, 0, 3, 0, 2, 1), ctx)
    assert.equal(parsed.sourceEntry, `art/wall/${[0, 1, 6, 7].includes(rotation) ? 'Int' : 'Ext'}d3aU3.art`)
    assert.equal(parsed.visual.variant, 2)
    assert.equal(parsed.visual.palette, 2)
    assert.equal(parsed.visual.flipped, true)
    assert.equal(parsed.visual.resourcePath, parsed.resourcePath)
    assert.equal(parsed.visual.artIdentityVersion, 1)
  }
  const ordinal = resolve(wall(0, 0, 0, 0, 1), ctx)
  assert.equal(ordinal.sourceEntry, 'art/wall/ExtbseU0.art', 'AID structure1 refers to second entry at key19')
  assert.equal((ordinal.provenance.fields as { structureKey: number }).structureKey, 19)
})
test('actual executable wall damage includes piece1, swaps sides by rotation and normalizes end caps', () => {
  const ctx = options()
  assert.equal(
    resolve(wall(1, 0, 0x80), ctx).sourceEntry,
    'art/wall/IntlfcL0.art',
    'EXE uses1..6, unlike supplemental-source2..6',
  )
  assert.equal(resolve(wall(0, 0, 0x80), ctx).sourceEntry, 'art/wall/IntbseR0.art')
  assert.equal(resolve(wall(1, 2, 0x80), ctx).sourceEntry, 'art/wall/ExtlfcL0.art')
  assert.equal(resolve(wall(7, 0, 0x400), ctx).sourceEntry, 'art/wall/IntbseL0.art')
  assert.equal(resolve(wall(8, 0, 0x80), ctx).sourceEntry, 'art/wall/IntbseR0.art')
  assert.equal(resolve(wall(8, 0, 0x480), ctx).sourceEntry, 'art/wall/IntlecL0.art')
  assert.throws(() => resolve(wall(46), ctx), /wall piece/)
})
test('Portal uses Window0 plus1001, Door1 plain key, first filename token and original damaged suffix', () => {
  const ctx = options()
  const window = resolve((0x30000000 | (4 << 14) | (7 << 11) | (2 << 4) | 0x200 | 1) >>> 0, ctx)
  assert.equal(window.sourceEntry, 'art/portal/WindD3.art')
  assert.equal(window.visual.frame, 4)
  assert.equal(window.visual.stage, 'NorthWest')
  assert.equal(window.visual.palette, 2)
  assert.equal(window.visual.flipped, true)
  const door = resolve(0x30000400, ctx)
  assert.equal(door.sourceEntry, 'art/portal/DoorU2.art')
  assert.equal((door.provenance.fields as { portalType: number }).portalType, 1)
})
test('Scenery and Container source keys combine subtype and nine-bit number while presentation stays independent', () => {
  const ctx = options(),
    raw = (0x40000000 | (43 << 19) | (22 << 6) | (7 << 14) | (5 << 11) | (3 << 4)) >>> 0
  const scenery = resolve(raw, ctx)
  assert.equal(scenery.sourceEntry, 'art/scenery/owned/nested-scenery.ART')
  assert.equal(scenery.resourcePath, 'Original/scenery/owned/nested-scenery')
  assert.equal(scenery.visual.frame, 7)
  assert.equal(scenery.visual.stage, 'SouthWest')
  assert.equal(scenery.visual.palette, 3)
  assert.equal(scenery.visual.flipped, false)
  const container = resolve((0x70000000 | (7 << 19) | (3 << 6) | (2 << 14) | (6 << 11) | (1 << 4)) >>> 0, ctx)
  assert.equal(container.sourceEntry, 'art/container/box.ART')
  assert.equal(container.visual.type, 'Container')
  assert.equal(container.visual.frame, 2)
})
test('Item uses eleven-bit number, armor coverage and exact disposition table; damage/palette do not alter path', () => {
  const ctx = options(),
    base = (0x60000000 | (19 << 17) | (3 << 14) | (4 << 6) | 2 | 0x800 | 0x400 | (3 << 4)) >>> 0
  for (const [disposition, prefix] of ['ground', 'inven', 'paper', 'schematic'].entries()) {
    const item = resolve((base | (disposition << 12)) >>> 0, ctx)
    assert.equal(item.sourceEntry, `art/item/${prefix}-armor.ART`)
    assert.equal(item.visual.frame, 0)
    assert.equal(item.visual.palette, 3)
    assert.equal((item.provenance.fields as { key: number }).key, 2599)
    assert.equal((item.provenance.fields as { damaged: boolean }).damaged, true)
    assert.equal((item.provenance.fields as { destroyed: boolean }).destroyed, true)
  }
  const mes = new Map(ctx.mes)
  mes.set('art/item/item_ground.mes', new Map([[999 + 9000, 'wide-number.ART']]))
  assert.equal(resolve((0x60000000 | (999 << 17) | 9) >>> 0, { ...ctx, mes }).sourceEntry, 'art/item/wide-number.ART')
})
test('Roof preserves frame/palette/flip/fill/fade and ordinal name lookup; Light uses optional32-direction side suffix', () => {
  const ctx = options(),
    roof = resolve((0xa0000000 | (1 << 19) | (3 << 14) | 0x2000 | 0x1000 | (1 << 4) | 1) >>> 0, ctx)
  assert.equal(roof.sourceEntry, 'art/roof/second.art')
  assert.equal(roof.visual.frame, 3)
  assert.equal(roof.visual.flipped, true)
  assert.equal(roof.visual.palette, 1)
  assert.equal((roof.provenance.fields as { piece: number }).piece, 12)
  assert.equal((roof.provenance.fields as { fill: boolean }).fill, true)
  assert.equal((roof.provenance.fields as { fade: boolean }).fade, true)
  const special = resolve((0x90000000 | (3 << 19) | (9 << 12) | (5 << 9) | (21 << 4) | 1) >>> 0, ctx)
  assert.equal(special.sourceEntry, 'art/light/lamp_s2.art')
  assert.equal(special.visual.stage, 'SouthWest')
  assert.equal(special.visual.frame, 9)
  assert.equal(special.visual.palette, 0)
  assert.equal(special.visual.flipped, false)
  assert.equal(resolve((0x90000000 | (3 << 19) | (7 << 9)) >>> 0, ctx).sourceEntry, 'art/light/lamp.art')
})
test('dynamic Critter and Monster resolve missing-art data while keeping animation resource paths editable', () => {
  const ctx = options(),
    human = resolve(0x28000000, ctx)
  assert.equal(human.sourceEntry, 'art/critter/hmm/hmmuwxaa.ART')
  assert.equal(human.resourcePath, 'Critter/Human/Male/Underwear/None/Unarmed/Stand')
  assert.equal(
    Object.hasOwn(human.visual, 'resourcePath'),
    false,
    'fixed static atlas must not pin later animation changes',
  )
  const missingArt = Buffer.from(ctx.missingArt!)
  missingArt.writeUInt32LE(8, 4 + 1 * 4)
  const normalized = resolve(0x28000000, { ...ctx, missingArt })
  assert.equal(normalized.visual.weapon, 'Default')
  assert.equal(normalized.sourceEntry, 'art/critter/hmm/hmmuwxba.ART')
  const monster = resolve(0xc0000000, ctx)
  assert.equal(monster.sourceEntry, 'art/monster/sp0/sp0uwxaa.ART')
  assert.equal(Object.hasOwn(monster.visual, 'resourcePath'), false)
  const without = { mes: ctx.mes }
  assert.throws(() => resolve(0x28000000, without), /missing.dat/)
})
test('Unique NPC uses its own source code and mask tail with the checked shared animation kernel', () => {
  const ctx = options(),
    id = (0xd0000000 | (1 << 20) | (1 << 19) | 7 | (3 << 11) | (2 << 4)) >>> 0
  const parsed = resolve(id, ctx)
  assert.equal(parsed.sourceEntry, 'art/unique_npc/un1/un1sda.ART')
  assert.equal(parsed.resourcePath, 'UniqueNpc/HumanTownsperson/Shield/Sword/Stand')
  assert.equal(parsed.visual.type, 'UniqueNpc')
  assert.equal(parsed.visual.stage, 'SouthEast')
  assert.equal(parsed.visual.variant, 2)
  assert.equal(Object.hasOwn(parsed.visual, 'resourcePath'), false)
  const missingArt = Buffer.from(ctx.missingArt!)
  missingArt.writeUInt32LE(8, 172 + 4)
  assert.equal(resolve(0xd0100000, { ...ctx, missingArt }).sourceEntry, 'art/unique_npc/un1/un1xba.ART')
  assert.equal(resolve(((id & ~0x7c0) | (24 << 6)) >>> 0, ctx).sourceEntry, 'art/unique_npc/un1/un1xay.ART')
  assert.throws(() => resolve(id, { ...ctx, missingArt: Buffer.alloc(172) }), /tail differs/)
  missingArt.writeUInt32LE(0x80000, 172 + 39 * 4)
  assert.throws(() => resolve(id, { ...ctx, missingArt }), /Unknown Unique NPC/)
})
test('source presentation retains requested evidence and applies original physical palette/rotation aliases', () => {
  const ctx = options(),
    requested = resolve(wall(3, 3, 0, 0, 0, 2, 5), ctx)
  const physical = present(requested, { sourceFlags: 0, storedRotations: 8, framesPerRotation: 1, paletteSlots: [0] })
  assert.equal(physical.sourceEntry, requested.sourceEntry)
  assert.equal(physical.visual.stage, 'East')
  assert.equal(physical.visual.palette, 0)
  assert.equal(physical.visual.flipped, true)
  assert.deepEqual(
    Object.fromEntries(
      Object.entries(physical.provenance.presentation as object).filter(([key]) =>
        /^(requested|normalized|physical)/.test(key),
      ),
    ),
    {
      requestedRotation: 3,
      requestedPalette: 2,
      requestedFlags: 5,
      normalizedRotation: 2,
      normalizedPalette: 1,
      normalizedFlags: 1,
      physicalRotation: 2,
      physicalPalette: 0,
    },
  )
  const single = present(requested, { sourceFlags: 1, storedRotations: 1, framesPerRotation: 1, paletteSlots: [0, 1] })
  assert.equal(single.visual.stage, 'North')
  assert.equal(single.visual.palette, 1)
  const roof = present(resolve((0xa0000000 | (1 << 4) | 1) >>> 0, ctx), {
    sourceFlags: 1,
    storedRotations: 1,
    framesPerRotation: 13,
    paletteSlots: [0],
  })
  assert.equal(roof.visual.palette, 0)
  assert.equal(roof.visual.flipped, true)
  const human = resolve((0x28000000 | (5 << 11) | (2 << 4)) >>> 0, ctx)
  const dynamic = present(human, { sourceFlags: 1, storedRotations: 1, framesPerRotation: 1, paletteSlots: [0] })
  assert.equal(dynamic.visual.stage, 'SouthWest')
  assert.equal(dynamic.visual.variant, 2, 'future animation loads retain the requested palette')
  assert.equal((dynamic.provenance.presentation as { physicalPalette: number }).physicalPalette, 0)
  assert.deepEqual(
    present(single, { sourceFlags: 1, storedRotations: 1, framesPerRotation: 1, paletteSlots: [0, 1] }),
    single,
    'source projection is idempotent',
  )
})
test('presentation rejects unavailable frames, nonexistent palette0 and contradictory source metadata', () => {
  const parsed = resolve(wall(0), options())
  assert.throws(
    () => present(parsed, { sourceFlags: 0, storedRotations: 1, framesPerRotation: 1, paletteSlots: [0] }),
    /metadata/,
  )
  assert.throws(
    () => present(parsed, { sourceFlags: 1, storedRotations: 1, framesPerRotation: 1, paletteSlots: [2] }),
    /palette0/,
  )
  assert.throws(
    () =>
      present(
        { ...parsed, visual: { ...parsed.visual, frame: 1 } },
        { sourceFlags: 1, storedRotations: 1, framesPerRotation: 1, paletteSlots: [0] },
      ),
    /frame/,
  )
})
test('MES errors, unsupported families and invalid source paths never fall back to guessed artwork', () => {
  const ctx = options()
  for (const raw of [-1, 0x100000000, 1.5, 0, 0x50000000, 0xb0000000, 0xe0000000])
    assert.throws(() => resolve(raw, ctx))
  assert.throws(() => resolve(0x40000000, ctx), /Missing\/invalid source MES/)
  const mes = new Map(ctx.mes)
  mes.set('art/portal/portal.mes', new Map([[0, '../escape.art']]))
  assert.throws(() => resolve(0x30000400, { ...ctx, mes }), /Invalid source artwork filename/)
  mes.set(
    'art/wall/wallname.mes',
    new Map([
      [0, 'Int1'],
      [1, 'int2'],
      [2, 'Ext3'],
    ]),
  )
  assert.throws(() => resolve(wall(0), { ...ctx, mes }), /ambiguous wall material/)
  assert.equal(Object.isFrozen(resolve(wall(0), ctx).visual), true)
})
