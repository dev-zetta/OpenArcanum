// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored selected-grammar suppliers; not a retail MES dump.
const { ownedItemSpell150Source, ownedItemSpell150Names } =
  require('./original-item-spell150.cts') as import('./original-item-spell150.cts').OwnedItemSpell150Fixtures
const ownedItemSpell189Rows = [
  [
    12450,
    'AoE: Tgt_Object, [Begin]AoE: Tgt_Obj_T_Critter | Tgt_Obj_No_ST_Critter_Dead | Tgt_Obj_No_ST_Critter_Mechanical',
  ],
  [12451, 'Duration: (60 @ -1), Range: 2, Info: friendly'],
  [12453, 'No_Stack: 1, ItemTriggers: Item_Used'],
  [12454, 'Owned189 AI text remains opaque'],
  [12455, '[Begin], Type: Effect, 318, Add, Count: 25'],
  [12456, '[Begin], ItemTriggers: Item_Used, Type: Heal, DmgType: Dmg_Normal, Dmg: 25'],
  [12457, '[Begin], ItemTriggers: Item_Used, Type: Heal, DmgType: Dmg_Magic, Dmg: 25'],
  [12458, '[Begin], ItemTriggers: Item_Used, Type: EyeCandy, 2, Add'],
  [12459, '[End], Type: Effect, 318, Remove, Count: 25'],
  [12460, '[End], Type: EyeCandy, 2, Add, Play: Reverse'],
] as const
const ownedItemSpell189Source = (changes: ReadonlyMap<number, string | null> = new Map()) =>
  Buffer.concat([
    ownedItemSpell150Source(),
    Buffer.from(
      '\n' +
        ownedItemSpell189Rows
          .map(([id, text]) => {
            const next = changes.has(id) ? changes.get(id) : text
            return next === null ? '' : '{' + id + '}{' + next + '}'
          })
          .join('\n'),
      'latin1',
    ),
  ])
const ownedItemSpell189Names = () => ownedItemSpell150Names(new Map([[9, 'Effect']]))
export interface OwnedItemSpell189Fixtures {
  ownedItemSpell189Rows: typeof ownedItemSpell189Rows
  ownedItemSpell189Source: typeof ownedItemSpell189Source
  ownedItemSpell189Names: typeof ownedItemSpell189Names
}
module.exports = { ownedItemSpell189Rows, ownedItemSpell189Source, ownedItemSpell189Names }
