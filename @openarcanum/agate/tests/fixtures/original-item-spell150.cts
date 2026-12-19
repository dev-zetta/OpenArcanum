// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored selected-grammar fixture; no retail supplier payload.
const ownedItemSpell150Rows = [
  [
    10500,
    'AoE: Tgt_None, [Begin]AoE: Tgt_Obj_T_Critter | Tgt_Obj_No_ST_Critter_Dead | Tgt_Obj_No_ST_Critter_Mechanical | Tgt_Obj_Damaged',
  ],
  [10501, 'Range: 2, Info: friendly'],
  [10503, 'No_Stack: 0, ItemTriggers: Item_Used'],
  [10504, 'Owned AI metadata is deliberately opaque'],
  [10505, '[Begin], ItemTriggers: Item_Used, Type: Heal, Dmg: 20'],
  [10506, '[Begin], ItemTriggers: Item_Used, Type: EyeCandy, 2, Add'],
] as const
const ownedItemSpell150Source = (changes: ReadonlyMap<number, string | null> = new Map()) =>
  Buffer.from(
    ownedItemSpell150Rows
      .map(([id, text]) => {
        const next = changes.has(id) ? changes.get(id) : text
        return next === null ? '' : `{${id}}{${next}}`
      })
      .join('\r\n'),
    'latin1',
  )
const ownedItemSpell150Names = (changes: ReadonlyMap<number, string | null> = new Map()) =>
  Buffer.from(
    Array.from({ length: 25 }, (_, id) => {
      const value = changes.has(id)
        ? changes.get(id)
        : id === 11
          ? 'EyeCandy'
          : id === 12
            ? 'Heal'
            : 'OwnedComponent' + id
      return value === null ? '' : `{${10 + id}}{${value}}`
    }).join('\r\n'),
    'latin1',
  )
export interface OwnedItemSpell150Fixtures {
  ownedItemSpell150Rows: typeof ownedItemSpell150Rows
  ownedItemSpell150Source: typeof ownedItemSpell150Source
  ownedItemSpell150Names: typeof ownedItemSpell150Names
}
module.exports = { ownedItemSpell150Rows, ownedItemSpell150Source, ownedItemSpell150Names }
