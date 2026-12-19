// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import { parseOriginalMes, ORIGINAL_MES_LIMITS } from './OriginalMes.cjs'
import { parseOriginalSpellList, type OriginalSpellListRow } from './OriginalSpellList.cjs'
import { parseOriginalNumberRange } from './OriginalNumberRange.cjs'
import { originalSpellEyeCandyAddress } from './OriginalSpellEyeCandy.cjs'

export interface OriginalItemSpell150Mask {
  readonly low: number
  readonly high: number
}
export interface OriginalItemSpell150EffectBase {
  readonly row: number
  readonly action: 'begin'
  readonly actionIndex: 0
  readonly targetMask: OriginalItemSpell150Mask
  readonly requiredSpellFlags: 0
  readonly forbiddenSpellFlags: 0
  readonly radius: 0
  readonly count: -1
  readonly applyMask: OriginalItemSpell150Mask
  readonly itemTriggers: 0x3000
}
export interface OriginalItemSpell150Heal extends OriginalItemSpell150EffectBase {
  readonly kind: 'heal'
  readonly type: 12
  readonly minimum: 20
  readonly maximum: 20
  readonly damageType: 0
  readonly flags: 0
}
export interface OriginalItemSpell150EyeCandy extends OriginalItemSpell150EffectBase {
  readonly kind: 'eye-candy'
  readonly type: 11
  readonly componentIndex: 2
  readonly operation: 'add'
  readonly operationValue: 1
  readonly playFlags: 0
  readonly runtimeId: 902
  readonly sourceRow: 1502
}
export interface OriginalItemSpell150Action {
  readonly index: number
  readonly name: 'begin' | 'maintain' | 'end' | 'callback' | 'end-callback'
  readonly targetMask: OriginalItemSpell150Mask
  readonly requiredSpellFlags: 0
  readonly forbiddenSpellFlags: 0
  readonly radius: 0
  readonly count: -1
}
export interface OriginalItemSpell150 {
  readonly profile: 'original-item-spell-150-data-v1'
  readonly id: 150
  readonly baseRow: 10500
  readonly sources: Readonly<{
    spellList: Readonly<{ sha256: string; byteLength: number }>
    componentNames: Readonly<{ sha256: string; byteLength: number }>
  }>
  /** Raw supplied records remain data; especially AI text is not interpreted. */
  readonly rows: readonly OriginalSpellListRow[]
  readonly ai: OriginalSpellListRow | null
  readonly minimumIntelligence: 0
  readonly cost: 0
  readonly flags: 13
  readonly range: 2
  readonly resistance: Readonly<{ stat: -1; value: 0 }>
  readonly itemTriggers: 0x3000
  readonly noStack: 0
  readonly maintenance: Readonly<{ cost: 0; period: 0 }>
  readonly duration: Readonly<{ period: 0; stat: -1; level: 0; modifier: 1; triggerCount: 0 }>
  readonly missile: -1
  readonly castingAnimation: -1
  readonly forbiddenMask: OriginalItemSpell150Mask
  readonly cancellingMask: OriginalItemSpell150Mask
  readonly actions: readonly OriginalItemSpell150Action[]
  readonly effects: readonly [OriginalItemSpell150Heal, OriginalItemSpell150EyeCandy]
}
function fail(detail: string): never {
  throw Object.assign(new Error(`Original item spell150: ${detail}`), { code: 'UNSUPPORTED_ORIGINAL_ITEM_SPELL_150' })
}
const typedArray = Object.getPrototypeOf(Uint8Array.prototype) as object
const byteLength = Object.getOwnPropertyDescriptor(typedArray, 'byteLength')!.get!
const set = Uint8Array.prototype.set
function copy(input: Uint8Array): Uint8Array {
  if (!types.isUint8Array(input)) fail('byte source required')
  const length = Reflect.apply(byteLength, input, []) as number
  if (length > ORIGINAL_MES_LIMITS.sourceBytes) fail('source exceeds4MiB')
  const bytes = new Uint8Array(length)
  Reflect.apply(set, bytes, [input])
  return bytes
}
const mask = (low: number, high: number): OriginalItemSpell150Mask => Object.freeze({ low, high })
const zero = mask(0, 0)
// Accepted00596140/005BB... tables and00457650: implicit NoInvulnerable adds
// ONLY highDWORD0x2000. It does not add the low object-selector bit.
const beginMask = mask(0x80100044, 0x2004)
const otherMask = mask(0, 0x2000)
const expectedTarget =
  'AoE: Tgt_None, [Begin]AoE: Tgt_Obj_T_Critter | Tgt_Obj_No_ST_Critter_Dead | Tgt_Obj_No_ST_Critter_Mechanical | Tgt_Obj_Damaged'
const expectedInfo = 'Range: 2, Info: friendly'
const expectedTriggers = 'No_Stack: 0, ItemTriggers: Item_Used'
const expectedHeal = '[Begin], ItemTriggers: Item_Used, Type: Heal, Dmg: 20'
const expectedEyeCandy = '[Begin], ItemTriggers: Item_Used, Type: EyeCandy, 2, Add'
function equalRow(
  row: OriginalSpellListRow | null | undefined,
  text: string,
  label: string,
): asserts row is OriginalSpellListRow {
  // This narrow profile deliberately requires the original reviewed spelling
  // and spacing. It is not a general reorder/search/token-recovery parser.
  if (!row || row.text !== text) fail('unsupported ' + label + ' record')
}

/** Data-only selected-definition reader. Exact0044FE30/00450090/004501D0
 * address slot150 at10500 and visit contiguous components10505/10506.
 * 00457580/00457650/004578F0/00458060 prove the defaults and masks below.
 * 0044EF50 loads25 component names from Rules\magictech.mes rows10..34;
 * its selected first matches must map EyeCandy11 and Heal12 before those
 * numeric dispatch types may be attached to the text.
 *
 * This admits only the reviewed150 grammar, not arbitrary spells or modified
 * effect lists. Both complete detached supplier hashes are retained. It does
 * not establish VFS winners, actor identity, eligibility, resources, a queued
 * cast, source lifetime or permission to execute any component. AI text stays
 * opaque. Non-Begin action masks retain implicit NoInvulnerable highDWORD.
 * Native target admission also requires current SafeOff/sleeping/dead/injury
 * and invulnerability state; this reader never substitutes a HP comparison. */
export function parseOriginalItemSpell150(
  spellListInput: Uint8Array,
  componentNamesInput: Uint8Array,
): OriginalItemSpell150 {
  const spellBytes = copy(spellListInput),
    namesBytes = copy(componentNamesInput)
  const catalog = parseOriginalSpellList(spellBytes),
    names = parseOriginalMes(namesBytes)
  const symbols = Array.from({ length: 25 }, (_, index) => names.get(10 + index))
  if (symbols.some(value => value === undefined || /[^\x20-\x7e]/.test(value)))
    fail('all25 reviewed ASCII component-name records required')
  // Native00531EE0 returns the FIRST case-insensitive exact string match.
  const first = (name: string) => symbols.findIndex(value => value!.toLowerCase() === name.toLowerCase())
  if (first('EyeCandy') !== 11 || first('Heal') !== 12) fail('component-name dispatch differs from selected11/12')
  const definition = catalog.definitions[150]
  equalRow(definition.header[0], expectedTarget, 'target')
  equalRow(definition.header[1], expectedInfo, 'info')
  if (definition.header[2] !== null) fail('projectile/casting record is outside selected profile')
  equalRow(definition.header[3], expectedTriggers, 'trigger')
  if (definition.components.length !== 2) fail('exact two-component loaded prefix required')
  equalRow(definition.components[0], expectedHeal, 'first Heal')
  equalRow(definition.components[1], expectedEyeCandy, 'second EyeCandy')
  const healText = definition.components[0].text
  const range = parseOriginalNumberRange(healText, healText.indexOf('Dmg: ') + 5)
  if (range.minimum !== 20 || range.maximum !== 20 || range.cursor !== null) fail('selected fixed Heal range differs')
  const eye = originalSpellEyeCandyAddress(150, 2)
  if (eye.id !== 902 || eye.row !== 1502) fail('selected EyeCandy address differs')
  const common = {
    action: 'begin' as const,
    actionIndex: 0 as const,
    targetMask: zero,
    requiredSpellFlags: 0 as const,
    forbiddenSpellFlags: 0 as const,
    radius: 0 as const,
    count: -1 as const,
    applyMask: zero,
    itemTriggers: 0x3000 as const,
  }
  const heal: OriginalItemSpell150Heal = Object.freeze({
    ...common,
    row: definition.components[0].id,
    kind: 'heal',
    type: 12,
    minimum: range.minimum,
    maximum: range.maximum,
    damageType: 0,
    flags: 0,
  })
  const eyeCandy: OriginalItemSpell150EyeCandy = Object.freeze({
    ...common,
    row: definition.components[1].id,
    kind: 'eye-candy',
    type: 11,
    componentIndex: 2,
    operation: 'add',
    operationValue: 1,
    playFlags: 0,
    runtimeId: 902,
    sourceRow: 1502,
  })
  const actionNames = ['begin', 'maintain', 'end', 'callback', 'end-callback'] as const
  const actions = actionNames.map(
    (name, index): OriginalItemSpell150Action =>
      Object.freeze({
        index,
        name,
        targetMask: index === 0 ? beginMask : otherMask,
        requiredSpellFlags: 0,
        forbiddenSpellFlags: 0,
        radius: 0,
        count: -1,
      }),
  )
  const rows = [
    ...definition.header.filter((row): row is OriginalSpellListRow => row !== null),
    ...definition.components,
  ]
  return Object.freeze({
    profile: 'original-item-spell-150-data-v1',
    id: 150,
    baseRow: 10500,
    sources: Object.freeze({
      spellList: Object.freeze({ sha256: catalog.sha256, byteLength: catalog.byteLength }),
      componentNames: Object.freeze({
        sha256: createHash('sha256').update(namesBytes).digest('hex'),
        byteLength: namesBytes.length,
      }),
    }),
    rows: Object.freeze(rows),
    ai: definition.header[4],
    minimumIntelligence: 0,
    cost: 0,
    flags: 13,
    range: 2,
    resistance: Object.freeze({ stat: -1, value: 0 }),
    itemTriggers: 0x3000,
    noStack: 0,
    maintenance: Object.freeze({ cost: 0, period: 0 }),
    duration: Object.freeze({ period: 0, stat: -1, level: 0, modifier: 1, triggerCount: 0 }),
    missile: -1,
    castingAnimation: -1,
    forbiddenMask: zero,
    cancellingMask: zero,
    actions: Object.freeze(actions),
    effects: Object.freeze([heal, eyeCandy] as const),
  })
}
