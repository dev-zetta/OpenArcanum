// SPDX-License-Identifier: GPL-3.0-or-later

/** Detached native fields only. This decoder grants no allocation, source,
 * spell-definition, target or execution authority. */
export interface OriginalItemSpellFields {
  readonly slots: readonly [number, number, number, number, number]
  readonly spellManaStore: number
  readonly itemFlags: number
  readonly complexity: number
}

export function readOriginalItemSpellFields(fields: Readonly<Record<string, unknown>>): OriginalItemSpellFields {
  const read = (name: string, maximum = 0x7fffffff): number => {
    const descriptor = fields && Object.getOwnPropertyDescriptor(fields, name),
      value: unknown = descriptor && Object.hasOwn(descriptor, 'value') ? descriptor.value : undefined
    if (!Number.isInteger(value) || (value as number) < -0x80000000 || (value as number) > maximum)
      throw new Error(`Original item spells: explicit native ${name} is required`)
    return value as number
  }
  // A MOB's missing override is not a sentinel. Its source loader must already
  // have resolved the canonical PRO/default before this boundary is reached.
  const slots = Object.freeze([
    read('ITEM_SPELL_1'),
    read('ITEM_SPELL_2'),
    read('ITEM_SPELL_3'),
    read('ITEM_SPELL_4'),
    read('ITEM_SPELL_5'),
  ]) as OriginalItemSpellFields['slots']
  return Object.freeze({
    slots,
    spellManaStore: read('ITEM_SPELL_MANA_STORE'),
    itemFlags: read('ITEM_FLAGS', 0xffffffff) >>> 0,
    complexity: read('ITEM_MAGIC_TECH_COMPLEXITY'),
  })
}
