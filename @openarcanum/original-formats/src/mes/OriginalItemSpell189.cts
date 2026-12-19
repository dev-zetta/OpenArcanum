// SPDX-License-Identifier: GPL-3.0-or-later
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import { parseOriginalMes, ORIGINAL_MES_LIMITS } from './OriginalMes.cjs'
import { parseOriginalSpellList, type OriginalSpellListRow } from './OriginalSpellList.cjs'
import { originalSpellEyeCandyAddress } from './OriginalSpellEyeCandy.cjs'

export interface OriginalItemSpell189Mask {
  readonly low: number
  readonly high: number
}
interface Component {
  readonly row: number
  readonly action: 'begin' | 'end'
  readonly actionIndex: 0 | 2
  readonly targetMask: OriginalItemSpell189Mask
  readonly applyMask: OriginalItemSpell189Mask
  readonly requiredSpellFlags: 0
  readonly forbiddenSpellFlags: 0
  readonly radius: 0
  /** Native component AoE count. Count:25 ALSO populates this field. */
  readonly count: 25 | -1
  /** Zero means unconditional under the definition's Item_Used trigger. */
  readonly itemTriggers: 0 | 0x3000
}
export interface OriginalItemSpell189Effect extends Component {
  readonly kind: 'effect'
  readonly type: 9
  readonly effectId: 318
  readonly operation: 'add' | 'remove'
  readonly operationValue: 0 | 1
  readonly effectCount: 25
  readonly cause: 6
  readonly scaled: 0
}
export interface OriginalItemSpell189Heal extends Component {
  readonly kind: 'heal'
  readonly type: 12
  readonly minimum: 25
  readonly maximum: 25
  /** Native Dmg_Normal0 heals HP; the misleading Dmg_Magic4 heals fatigue. */
  readonly damageType: 0 | 4
  readonly flags: 0
}
export interface OriginalItemSpell189EyeCandy extends Component {
  readonly kind: 'eye-candy'
  readonly type: 11
  readonly componentIndex: 2
  readonly operation: 'add'
  readonly operationValue: 1
  readonly playFlags: 0 | 1
  readonly runtimeId: 1136
  readonly sourceRow: 1892
}
export interface OriginalItemSpell189 {
  readonly profile: 'original-item-spell-189-data-v1'
  readonly id: 189
  readonly baseRow: 12450
  readonly sources: Readonly<{
    spellList: Readonly<{ sha256: string; byteLength: number }>
    componentNames: Readonly<{ sha256: string; byteLength: number }>
  }>
  readonly rows: readonly OriginalSpellListRow[]
  readonly ai: OriginalSpellListRow | null
  readonly minimumIntelligence: 0
  readonly cost: 0
  readonly flags: 13
  readonly range: 2
  readonly resistance: Readonly<{ stat: -1; value: 0 }>
  readonly itemTriggers: 0x3000
  readonly noStack: 1
  readonly maintenance: Readonly<{ cost: 0; period: 0 }>
  readonly duration: Readonly<{ period: 60; stat: -1; level: 0; modifier: 1; triggerCount: 0 }>
  readonly missile: -1
  readonly castingAnimation: -1
  readonly forbiddenMask: OriginalItemSpell189Mask
  readonly cancellingMask: OriginalItemSpell189Mask
  readonly actions: readonly Readonly<{
    index: number
    name: 'begin' | 'maintain' | 'end' | 'callback' | 'end-callback'
    targetMask: OriginalItemSpell189Mask
    requiredSpellFlags: 0
    forbiddenSpellFlags: 0
    radius: 0
    count: -1
  }>[]
  readonly effects: readonly [
    OriginalItemSpell189Effect,
    OriginalItemSpell189Heal,
    OriginalItemSpell189Heal,
    OriginalItemSpell189EyeCandy,
    OriginalItemSpell189Effect,
    OriginalItemSpell189EyeCandy,
  ]
}
function fail(detail: string): never {
  throw Object.assign(new Error('Original item spell189: ' + detail), { code: 'UNSUPPORTED_ORIGINAL_ITEM_SPELL_189' })
}
const typed = Object.getPrototypeOf(Uint8Array.prototype),
  lengthOf = Object.getOwnPropertyDescriptor(typed, 'byteLength')!.get!,
  bufferOf = Object.getOwnPropertyDescriptor(typed, 'buffer')!.get!,
  set = Uint8Array.prototype.set
function copy(input: Uint8Array): Uint8Array {
  if (
    !types.isUint8Array(input) ||
    types.isProxy(input) ||
    types.isSharedArrayBuffer(Reflect.apply(bufferOf, input, []))
  )
    fail('unshared byte source required')
  const length = Reflect.apply(lengthOf, input, []) as number
  if (length <= 0 || length > ORIGINAL_MES_LIMITS.sourceBytes) fail('source must be bounded to4MiB')
  const output = new Uint8Array(length)
  Reflect.apply(set, output, [input])
  return output
}
const mask = (low: number, high: number): OriginalItemSpell189Mask => Object.freeze({ low, high }),
  zero = mask(0, 0),
  begin = mask(0x80000044, 0x2004),
  other = mask(4, 0x2000)
function row(
  value: OriginalSpellListRow | null | undefined,
  expected: string,
  label: string,
): asserts value is OriginalSpellListRow {
  if (!value || value.text !== expected) fail('unsupported ' + label + ' record')
}
/** Data only. Complete SpellList/MagicTech bytes are detached and hashed.
 * Native457650 ORs Begin selectors into the global Tgt_Object mask; it does
 * not replace that mask.458060 gives unqualified components trigger0, effect
 * cause6 and scaling0.4510F0 executes trigger0 unconditionally. Count:25 fills
 * BOTH the component AoE count and the Effect repeat count.4521A0 selects
 * fatigue for Dmg_Magic4. End EyeCandy plays reverse, rather than removing it.
 *
 * This selected grammar does not grant a live run, source, target, timer,
 * mutable effect list or Use capability. Effect318's separate raw rule must
 * also be loaded by the eventual authoritative stat/effect owner. */
export function parseOriginalItemSpell189(
  spellListInput: Uint8Array,
  componentNamesInput: Uint8Array,
): OriginalItemSpell189 {
  const spell = copy(spellListInput),
    names = copy(componentNamesInput),
    catalog = parseOriginalSpellList(spell),
    table = parseOriginalMes(names),
    symbols = Array.from({ length: 25 }, (_, index) => table.get(10 + index))
  if (symbols.some(text => text === undefined || /[^\x20-\x7e]/.test(text)))
    fail('all25 ASCII component names required')
  const first = (name: string) => symbols.findIndex(text => text!.toLowerCase() === name.toLowerCase())
  if (first('Effect') !== 9 || first('EyeCandy') !== 11 || first('Heal') !== 12)
    fail('component-name dispatch differs from9/11/12')
  const definition = catalog.definitions[189]!
  row(
    definition.header[0],
    'AoE: Tgt_Object, [Begin]AoE: Tgt_Obj_T_Critter | Tgt_Obj_No_ST_Critter_Dead | Tgt_Obj_No_ST_Critter_Mechanical',
    'target',
  )
  row(definition.header[1], 'Duration: (60 @ -1), Range: 2, Info: friendly', 'duration/info')
  if (definition.header[2] !== null) fail('projectile/casting record is outside selected profile')
  row(definition.header[3], 'No_Stack: 1, ItemTriggers: Item_Used', 'trigger')
  const expected = [
    '[Begin], Type: Effect, 318, Add, Count: 25',
    '[Begin], ItemTriggers: Item_Used, Type: Heal, DmgType: Dmg_Normal, Dmg: 25',
    '[Begin], ItemTriggers: Item_Used, Type: Heal, DmgType: Dmg_Magic, Dmg: 25',
    '[Begin], ItemTriggers: Item_Used, Type: EyeCandy, 2, Add',
    '[End], Type: Effect, 318, Remove, Count: 25',
    '[End], Type: EyeCandy, 2, Add, Play: Reverse',
  ]
  if (definition.components.length !== expected.length) fail('exact six-component loaded prefix required')
  for (const [index, text] of expected.entries()) row(definition.components[index], text, 'component' + index)
  const common = {
      targetMask: zero,
      applyMask: zero,
      requiredSpellFlags: 0 as const,
      forbiddenSpellFlags: 0 as const,
      radius: 0 as const,
    },
    effect = (index: 0 | 4): OriginalItemSpell189Effect =>
      Object.freeze({
        ...common,
        row: 12455 + index,
        action: index === 0 ? 'begin' : 'end',
        actionIndex: index === 0 ? 0 : 2,
        kind: 'effect',
        type: 9,
        count: 25,
        itemTriggers: 0,
        effectId: 318,
        operation: index === 0 ? 'add' : 'remove',
        operationValue: index === 0 ? 1 : 0,
        effectCount: 25,
        cause: 6,
        scaled: 0,
      }),
    heal = (index: 1 | 2): OriginalItemSpell189Heal =>
      Object.freeze({
        ...common,
        row: 12455 + index,
        action: 'begin',
        actionIndex: 0,
        kind: 'heal',
        type: 12,
        count: -1,
        itemTriggers: 0x3000,
        minimum: 25,
        maximum: 25,
        damageType: index === 1 ? 0 : 4,
        flags: 0,
      })
  const address = originalSpellEyeCandyAddress(189, 2)
  if (address.id !== 1136 || address.row !== 1892) fail('EyeCandy address differs')
  const eye = (index: 3 | 5): OriginalItemSpell189EyeCandy =>
      Object.freeze({
        ...common,
        row: 12455 + index,
        action: index === 3 ? 'begin' : 'end',
        actionIndex: index === 3 ? 0 : 2,
        kind: 'eye-candy',
        type: 11,
        count: -1,
        itemTriggers: index === 3 ? 0x3000 : 0,
        componentIndex: 2,
        operation: 'add',
        operationValue: 1,
        playFlags: index === 3 ? 0 : 1,
        runtimeId: 1136,
        sourceRow: 1892,
      }),
    actionNames = ['begin', 'maintain', 'end', 'callback', 'end-callback'] as const
  return Object.freeze({
    profile: 'original-item-spell-189-data-v1',
    id: 189,
    baseRow: 12450,
    sources: Object.freeze({
      spellList: Object.freeze({ sha256: catalog.sha256, byteLength: catalog.byteLength }),
      componentNames: Object.freeze({
        sha256: createHash('sha256').update(names).digest('hex'),
        byteLength: names.length,
      }),
    }),
    rows: Object.freeze([
      ...definition.header.filter((value): value is OriginalSpellListRow => value !== null),
      ...definition.components,
    ]),
    ai: definition.header[4],
    minimumIntelligence: 0,
    cost: 0,
    flags: 13,
    range: 2,
    resistance: Object.freeze({ stat: -1, value: 0 }),
    itemTriggers: 0x3000,
    noStack: 1,
    maintenance: Object.freeze({ cost: 0, period: 0 }),
    duration: Object.freeze({ period: 60, stat: -1, level: 0, modifier: 1, triggerCount: 0 }),
    missile: -1,
    castingAnimation: -1,
    forbiddenMask: zero,
    cancellingMask: zero,
    actions: Object.freeze(
      actionNames.map((name, index) =>
        Object.freeze({
          index,
          name,
          targetMask: index === 0 ? begin : other,
          requiredSpellFlags: 0 as const,
          forbiddenSpellFlags: 0 as const,
          radius: 0 as const,
          count: -1 as const,
        }),
      ),
    ),
    effects: Object.freeze([effect(0), heal(1), heal(2), eye(3), effect(4), eye(5)] as const),
  })
}
