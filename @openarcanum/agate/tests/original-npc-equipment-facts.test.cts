// SPDX-License-Identifier: GPL-3.0-or-later
// Owned numeric ports only: no Source, equipment write, asset or actor grant.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents:
          "export * from './server/authority/OriginalNpcEquipmentFacts'; export {ORIGINAL_OBJECT_SCHEMAS} from '@openarcanum/original-formats/maps/OriginalObject'",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'npc-equipment-facts-tests.ts',
        loader: 'ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
function facts(change: Record<string, number> = {}) {
  return api.captureOriginalNpcEquipmentFacts({
    typeId: 7,
    currentAid: 0x60034002,
    inventoryAid: 0x60035012,
    itemFlags: 0,
    genericFlags: 0,
    complexity: 0,
    worth: 20,
    ...change,
  })
}
function eligibility(changes: Record<string, unknown> = {}) {
  const events: any[] = [],
    host: any = {
      actorSpellFlags: () => {
        events.push('spell-flags')
        return 0
      },
      itemComplexity: () => {
        events.push('complexity')
        return 0
      },
      actorComplexityCode: () => {
        events.push('code')
        return 0
      },
      itemCurrentAid: () => {
        events.push('item-aid')
        return 0x60034002
      },
      itemSlot: () => {
        events.push('slot')
        return 1006
      },
      itemType: () => {
        events.push('type')
        return 7
      },
      itemArmorFlags: () => {
        events.push('armor')
        return 2
      },
      actorRace: () => {
        events.push('race')
        return 0
      },
      actorGender: () => {
        events.push('gender')
        return 0
      },
      actorCurrentAid: () => {
        events.push('actor-aid')
        return 0x20000100
      },
      itemUseAidFragment: () => {
        events.push('use-fragment')
        return 0x60000000
      },
      artValidity: (aid: number) => {
        events.push(['asset', aid])
        return 0
      },
      ...changes,
    }
  return { host, events, run: (slot = 1006) => api.originalNpcEquipmentEligibility(host, slot) }
}

test('numeric facts detach own DATA scalars, stay immutable and refuse copied or trapping inputs', () => {
  const input = {
      typeId: 7,
      currentAid: 0x60034002,
      inventoryAid: 0x60035012,
      itemFlags: 0,
      genericFlags: 0,
      complexity: 0,
      worth: 20,
    },
    f = api.captureOriginalNpcEquipmentFacts(input)
  input.worth = 900
  assert.equal(Object.isFrozen(f), true)
  assert.equal(api.originalNpcEquipmentNonweaponScore(f), 20)
  assert.throws(() => api.originalNpcEquipmentSlot({ ...f }), /immutable numeric facts/)
  let calls = 0
  const proxy = new Proxy(input, {
    get() {
      calls++
      throw Error('get')
    },
    getPrototypeOf() {
      calls++
      throw Error('prototype')
    },
  })
  assert.throws(() => api.captureOriginalNpcEquipmentFacts(proxy), /own DATA/)
  assert.equal(calls, 0)
  Object.defineProperty(input, 'worth', {
    get() {
      calls++
      return 20
    },
  })
  assert.throws(() => api.captureOriginalNpcEquipmentFacts(input), /own DATA/)
  assert.equal(calls, 0)
})
test('65C30 and655D0 use inventory ART subtype and the exact seven armor slot mappings', () => {
  const slots = [1006, 1005, 1000, 1007, 1008, 1001, 1003, -1]
  for (let subtype = 0; subtype < 8; subtype++) {
    const f = facts({ inventoryAid: (0x60000000 | (subtype << 14)) >>> 0, currentAid: 0x60000400 })
    assert.equal(api.originalNpcEquipmentArmorSubtype(f), subtype)
    assert.equal(api.originalNpcEquipmentSlot(f), slots[subtype])
  }
  assert.equal(api.originalNpcEquipmentArmorSubtype(null), -1)
  assert.equal(api.originalNpcEquipmentArmorSubtype(facts({ typeId: 5 })), -1)
  assert.equal(
    api.originalNpcEquipmentSlot(facts({ inventoryAid: 0x20000000 })),
    1006,
    'non-type6 decoder returns subtype0',
  )
  assert.equal(api.originalNpcEquipmentSlot(facts({ typeId: 5 })), 1004)
  assert.equal(api.originalNpcEquipmentSlot(facts({ typeId: 14, genericFlags: 1, itemFlags: 0 })), 1005)
  assert.equal(
    api.originalNpcEquipmentSlot(facts({ typeId: 14, genericFlags: 0, itemFlags: 1 })),
    -1,
    'ITEM_FLAGS does not substitute for GENERIC_FLAGS',
  )
  assert.equal(api.originalNpcEquipmentSlot(facts({ typeId: 8 })), -1)
})
test('461F20 distinguishes identifiedness from signed worth and native300 fallback', () => {
  assert.equal(api.originalNpcEquipmentNonweaponScore(null), 300)
  for (const typeId of [4, 15]) assert.equal(api.originalNpcEquipmentNonweaponScore(facts({ typeId })), 300)
  assert.equal(api.originalNpcEquipmentNonweaponScore(facts({ complexity: 1, itemFlags: 0, worth: 999 })), 300)
  assert.equal(api.originalNpcEquipmentNonweaponScore(facts({ complexity: 1, itemFlags: 1, worth: 999 })), 999)
  for (const complexity of [0, -1])
    for (const worth of [-0x80000000, -5, 0, 1, 2, 20])
      assert.equal(api.originalNpcEquipmentNonweaponScore(facts({ complexity, worth })), Math.max(worth, 2))
})
test('5045A0 requires current ART type6 and bit400 independently from inventory classification', () => {
  for (const [aid, expected] of [
    [0x60000400, 0x400],
    [0x60000000, 0],
    [0x20000400, 0],
    [0xd0000400, 0],
  ])
    assert.equal(api.originalNpcCurrentAidEquipPredicate(aid), expected)
  assert.equal(api.originalNpcEquipmentSlot(facts({ currentAid: 0x60000400 })), 1001)
})
test('native race-size lookup contains all eleven stat races and refuses out of range', () => {
  const expected = [2, 1, 2, 2, 1, 1, 2, 4, 2, 4, 2]
  assert.deepEqual(
    expected.map((_, race) => api.originalNpcEquipmentRaceSize(race)),
    expected,
  )
  for (const race of [-1, 11, 1.5]) assert.throws(() => api.originalNpcEquipmentRaceSize(race), /race|signed32/)
})
test('464D20 common refusal order, ring2 normalization and positive complexity query are exact', () => {
  const object = eligibility({ actorSpellFlags: () => 0x20000 })
  assert.equal(object.run(), 9)
  assert.deepEqual(object.events, [])
  const code = eligibility({ itemComplexity: () => 1, actorComplexityCode: () => 0x45 })
  assert.equal(code.run(), 18)
  assert.deepEqual(code.events, ['spell-flags'])
  const badAid = eligibility({ itemCurrentAid: () => 0x60000400 })
  assert.equal(badAid.run(), 7)
  assert.deepEqual(badAid.events, ['spell-flags', 'complexity'])
  const mismatch = eligibility({ itemSlot: () => 1001 })
  assert.equal(mismatch.run(), 3)
  assert.deepEqual(mismatch.events, ['spell-flags', 'complexity', 'item-aid'])
  const ring = eligibility({ itemSlot: () => 1001 })
  assert.equal(ring.run(1002), 0)
  assert.deepEqual(ring.events, ['spell-flags', 'complexity', 'item-aid', 'type'])
  const magic = eligibility({ itemComplexity: () => 5, actorComplexityCode: () => 0x44, itemSlot: () => 1001 })
  assert.equal(magic.run(1001), 0)
  assert.deepEqual(magic.events, ['spell-flags', 'item-aid', 'type'])
})
test('body eligibility checks race-size before sex and respects native male-bit precedence', () => {
  const size = eligibility({ itemArmorFlags: () => 1, actorRace: () => 7 })
  assert.equal(size.run(), 8)
  assert.deepEqual(size.events, ['spell-flags', 'complexity', 'item-aid', 'slot', 'type'])
  const male = eligibility({ itemArmorFlags: () => 2 | 8, actorGender: () => 0 })
  assert.equal(male.run(), 10)
  assert.equal(male.events.includes('actor-aid'), false)
  const female = eligibility({ itemArmorFlags: () => 2 | 0x10, actorGender: () => 1 })
  assert.equal(female.run(), 10)
  const both = eligibility({ itemArmorFlags: () => 2 | 8 | 0x10, actorGender: () => 1 })
  assert.equal(both.run(), 0, '8 branch takes precedence when both sex bits are set')
  const ogre = eligibility({ itemArmorFlags: () => 4, actorRace: () => 7 })
  assert.equal(ogre.run(), 0)
})
test('body native type13, failed composition and actual candidate asset status reject in order', () => {
  const type13 = eligibility({ actorCurrentAid: () => 0xd0000000 })
  assert.equal(type13.run(), 9)
  assert.equal(type13.events.includes('use-fragment'), false)
  const failed = eligibility({ itemUseAidFragment: () => 0x60000240 })
  assert.equal(failed.run(), 9)
  assert.equal(
    failed.events.some(row => Array.isArray(row)),
    false,
  )
  const candidate = 0x20300110,
    missing = eligibility({
      itemUseAidFragment: () => 0x600000d0,
      artValidity: (aid: number) => {
        assert.equal(aid, candidate)
        return 16
      },
    })
  assert.equal(missing.run(), 9)
  const found = eligibility({ itemUseAidFragment: () => 0x600000d0 })
  assert.equal(found.run(), 0)
  assert.deepEqual(found.events.slice(-2), ['actor-aid', ['asset', candidate]])
  assert.equal(
    found.events.filter(row => row === 'actor-aid').length,
    2,
    '65AE0 rereads current actor word after the earlier type13 check',
  )
})
test('weapon and shield branches require their distinct ports after preceding native gates', () => {
  for (const slot of [1004, 1005]) {
    const f = eligibility({ itemSlot: () => slot })
    assert.throws(() => f.run(slot), /weapon\/shield/)
    assert.equal(f.events.includes('armor'), false)
  }
  const refused = eligibility({ actorSpellFlags: () => 4 })
  assert.equal(refused.run(1004), 9)
})

test('weapon eligibility checks both hand bits only for a two-handed weapon and shield before injury', () => {
  const weapon = (flags: number, actorFlags: number, shield = false) =>
    eligibility({
      itemSlot: () => 1004,
      itemType: () => 5,
      itemWeaponFlags: () => flags,
      actorCritterFlags: () => actorFlags,
      hasWornShield: () => shield,
      actorCombatAid: () => 0x20000501,
      itemUseAidFragment: () => 0x60000080,
    })
  assert.equal(weapon(12, 0, true).run(1004), 4)
  assert.equal(weapon(12, 0x100).run(1004), 5)
  assert.equal(weapon(12, 0x200).run(1004), 5)
  for (const flags of [0, 4, 8]) {
    assert.equal(weapon(flags, 0x100, true).run(1004), 0)
    assert.equal(weapon(flags, 0x200).run(1004), 5)
  }
  const order = eligibility({
    itemSlot: () => 1004,
    itemWeaponFlags: () => 12,
    hasWornShield: () => true,
    actorCritterFlags: () => {
      throw Error('injury after shield refusal')
    },
  })
  assert.equal(order.run(1004), 4)
})
test('weapon eligibility composes4650D0 AID with the item selector and validates that exact candidate', () => {
  let seen = -1
  const f = eligibility({
    itemSlot: () => 1004,
    itemType: () => 5,
    itemWeaponFlags: () => 0,
    actorCritterFlags: () => 0,
    actorCombatAid: () => 0xc0080521,
    itemUseAidFragment: () => 0x60000280,
    artValidity: (aid: number) => {
      seen = aid
      return 0
    },
  })
  assert.equal(f.run(1004), 0)
  assert.equal(seen, 0xc008052a)
  const malformed = eligibility({
    itemSlot: () => 1004,
    itemWeaponFlags: () => 0,
    actorCritterFlags: () => 0,
    actorCombatAid: () => 0x20000500,
    itemUseAidFragment: () => 0x600003c0,
    artValidity: () => {
      throw Error('range15 fallback fails before asset')
    },
  })
  assert.equal(malformed.run(1004), 9)
})
test('weapon eligibility preserves noncritter decoder and native asset refusal', () => {
  const base = {
    itemSlot: () => 1004,
    itemType: () => 5,
    itemWeaponFlags: () => 0,
    actorCritterFlags: () => 0,
    actorCombatAid: () => 0x90000000,
  }
  assert.equal(
    eligibility({
      ...base,
      itemUseAidFragment: () => 0x60000040,
      artValidity: () => {
        throw Error('selector mismatch')
      },
    }).run(1004),
    9,
  )
  assert.equal(
    eligibility({
      ...base,
      itemUseAidFragment: () => 0x90000000,
      artValidity: (aid: number) => {
        assert.equal(aid, 0x90000000)
        return 1
      },
    }).run(1004),
    9,
  )
})
test('shield eligibility refuses a two-handed weapon before injury, then checks both hand bits', () => {
  const f = (flags: number | null, injury: number) =>
    eligibility({
      itemSlot: () => 1005,
      itemType: () => 14,
      wornWeaponFlags: () => flags,
      actorCritterFlags: () => injury,
      actorCombatAid: () => {
        throw Error('generic shield has no asset query')
      },
    })
  assert.equal(f(12, 0).run(1005), 4)
  for (const flags of [null, 0, 4, 8]) {
    assert.equal(f(flags, 0).run(1005), 0)
    assert.equal(f(flags, 0x100).run(1005), 5)
    assert.equal(f(flags, 0x200).run(1005), 5)
  }
})
test('armor shield composes only the shield bit of actual combat AID before ART validation', () => {
  let seen = -1
  const f = eligibility({
    itemSlot: () => 1005,
    itemType: () => 7,
    wornWeaponFlags: () => null,
    actorCritterFlags: () => 0,
    actorCombatAid: () => 0x2000050a,
    artValidity: (aid: number) => {
      seen = aid
      return 0
    },
  })
  assert.equal(f.run(1005), 0)
  assert.equal(seen, 0x2008050a)
  assert.equal(
    eligibility({
      itemSlot: () => 1005,
      itemType: () => 7,
      wornWeaponFlags: () => null,
      actorCritterFlags: () => 0,
      actorCombatAid: () => 0x90000000,
      artValidity: (aid: number) => {
        assert.equal(aid, 0x90000000)
        return 9
      },
    }).run(1005),
    9,
  )
})
test('weapon and shield ports reject asynchronous, malformed and absent results before later reads', () => {
  const base = {
    itemSlot: () => 1004,
    itemWeaponFlags: () => 12,
    hasWornShield: () => false,
    actorCritterFlags: () => 0,
    actorCombatAid: () => 0x20000501,
    itemUseAidFragment: () => 0x60000040,
  }
  assert.throws(() => eligibility({ ...base, hasWornShield: () => Promise.resolve(false) }).run(1004), /synchronously/)
  assert.throws(() => eligibility({ ...base, hasWornShield: () => 0 }).run(1004), /boolean/)
  assert.throws(() => eligibility({ ...base, actorCritterFlags: () => 0x100000000 }).run(1004), /DWORD/)
  assert.throws(() => eligibility({ ...base, actorCombatAid: undefined }).run(1004), /4650D0/)
  assert.throws(() => eligibility({ ...base, artValidity: () => Promise.resolve(0) }).run(1004), /synchronously/)
})
test('numeric native ports refuse malformed and asynchronous results without later provider calls', () => {
  const malformed = eligibility({ actorRace: () => 11 })
  assert.throws(() => malformed.run(), /eleven-entry/)
  assert.equal(malformed.events.includes('actor-aid'), false)
  const async = eligibility({ itemUseAidFragment: () => Promise.resolve(0x60000000) })
  assert.throws(() => async.run(), /synchronously/)
  assert.equal(
    async.events.some(row => Array.isArray(row)),
    false,
  )
  const badAsset = eligibility({ artValidity: () => true })
  assert.throws(() => badAsset.run(), /signed32/)
  for (const value of [NaN, 0.5, 0x100000000])
    assert.throws(() => api.originalNpcCurrentAidEquipPredicate(value), /DWORD/)
})

test('65AE0 composes actual type2 armor and palette while preserving all other word bits', () => {
  const current = 0x28a9abcd,
    fragment = 0x60000170 // graphic5, palette3
  const expected = ((current & 0xff0fffff) | (5 << 20)) >>> 0,
    withPalette = ((expected & 0xffffffcf) | 0x30) >>> 0
  assert.equal(api.composeOriginalNpcEquipmentBodyAid(current, fragment), withPalette)
  assert.equal(api.composeOriginalNpcEquipmentBodyAid(0x20000000, 0x60000200), 0x20800000, 'human graphic8 is admitted')
  assert.equal(
    api.composeOriginalNpcEquipmentBodyAid(current, 0x60000240),
    null,
    'human graphic9 fallback0 fails equality',
  )
  assert.equal(
    api.composeOriginalNpcEquipmentBodyAid(current, 0x600003c0),
    null,
    'human graphic15 fallback0 fails equality',
  )
})
test('65AE0 type12 uses three graphic bits and retains the separate bit23', () => {
  const current = 0xc0ffffff,
    fragment = 0x600001d0 // graphic7,palette1
  const expected = (((current & 0xff8fffff) | (7 << 20)) & 0xffffffcf) | 0x10
  assert.equal(api.composeOriginalNpcEquipmentBodyAid(current, fragment), expected >>> 0)
  assert.equal(
    api.composeOriginalNpcEquipmentBodyAid(current, 0x60000200),
    null,
    'type12 graphic8 fallback cannot pass equality',
  )
  assert.equal((api.composeOriginalNpcEquipmentBodyAid(current, 0x60000000) & 0x800000) !== 0, true)
})
test('65AE0 null item takes palette from base AID and non-armor types retain native fallback behavior', () => {
  assert.equal(api.composeOriginalNpcEquipmentBodyAid(0x20700000, null, 0x20000020), 0x20000020)
  assert.equal(
    api.composeOriginalNpcEquipmentBodyAid(0x20700000, null, 0x90000030),
    0x20000000,
    'base type9 palette getter is0',
  )
  assert.equal(
    api.composeOriginalNpcEquipmentBodyAid(0x20700000, 0x90000030),
    0x20000000,
    'non-type6 use graphic decoder returns0 and type9 palette getter returns0',
  )
  assert.equal(
    api.composeOriginalNpcEquipmentBodyAid(0x90000120, 0x60000030),
    0x90000120,
    'type9 setter leaves entire candidate unchanged',
  )
  assert.equal(
    api.composeOriginalNpcEquipmentBodyAid(0xb0000120, null, 0x20000000),
    0xb0000120,
    'type11 palette setter is a no-op',
  )
  assert.equal(
    api.composeOriginalNpcEquipmentBodyAid(0x10000100, 0x60000040),
    null,
    'unsupported actor graphic decoder0 differs from item graphic1',
  )
  assert.throws(() => api.composeOriginalNpcEquipmentBodyAid(0x20000000, null), /DWORD/)
})
test('body eligibility observes the second current word used by65AE0 and forwards its real composed candidate', () => {
  let reads = 0,
    seen = -1
  const f = eligibility({
    actorCurrentAid: () => {
      reads++
      return reads === 1 ? 0x20000100 : 0xc0800100
    },
    itemUseAidFragment: () => 0x60000190,
    artValidity: (aid: number) => {
      seen = aid
      return 0
    },
  })
  assert.equal(f.run(), 0)
  assert.equal(reads, 2)
  assert.equal(seen, 0xc0e00110)
})

test('equipment admission reads native SPELL_FLAGS0x14 independently from Base FLAGS0x13', () => {
  const base = api.ORIGINAL_OBJECT_SCHEMAS.find((row: any) => row.name === 'Npc').sections.find(
    (row: any) => row.name === 'base',
  ).fields
  assert.equal(base.find((field: any) => field.id === 0x14).name, 'SPELL_FLAGS')
  assert.equal(base.find((field: any) => field.id === 0x13).name, 'FLAGS')
  const normal = eligibility({
    actorObjectFlags: () => {
      throw Error('Base FLAGS must not replace SPELL_FLAGS')
    },
  })
  assert.equal(normal.run(), 0)
  const forbidden = eligibility({ actorSpellFlags: () => 0x20000 })
  assert.equal(forbidden.run(), 9)
})
