// SPDX-License-Identifier: GPL-3.0-or-later
import { ORIGINAL_OBJECT_SCHEMAS } from '@openarcanum/original-formats/maps/OriginalObject'
import type { AuthorityEntity } from './AuthorityTypes'
import type { OriginalDescriptionIntegerField } from './OriginalObjectDescription'

const itemFlags =
  'Identified WontSell IsMagical TransferLight NoDisplay NoDrop Hexed CanUseBox NeedsTarget LightSmall LightMedium LightLarge LightExtraLarge Persistent MtTriggered Stolen UseIsThrow NoDecay Uber NoNpcPickup NoRangedUse ValidAiAction MpInserted'.split(
    ' ',
  )
const unavailable = (): never => {
  throw Object.assign(new Error('Converted description field is unavailable'), {
    code: 'UNSUPPORTED_ORIGINAL_DESCRIPTION',
  })
}
const integer = (value: unknown): number =>
  typeof value === 'number' && Number.isInteger(value) && value >= -0x80000000 && value <= 0x7fffffff
    ? value
    : unavailable()

/** Current converted aliases used by the modern owner Examine command. These
 * mappings match OriginalEntityProjection; absent fields stay unsupported.
 * This adapter does not grant original field storage, selected-object action
 * permissions, visibility, or the full native selected-refresh host. */
export function readConvertedDescriptionField(object: AuthorityEntity, field: OriginalDescriptionIntegerField): number {
  switch (field) {
    case 335: {
      const schema = ORIGINAL_OBJECT_SCHEMAS.find(row => row.name === object.base.type)
      return schema ? schema.typeId : unavailable()
    }
    case 23:
      return integer(object.base.descIndex)
    case 96:
      return integer(object.item?.magicTechComplexity)
    case 98:
      return integer(object.item?.descriptionUnknown)
    case 186:
      return integer(object.key?.keyId)
    case 240:
      return integer(object.critter && Reflect.get(object.critter, 'descUnknown'))
    case 87: {
      const flags = object.item?.flags
      if (!flags || typeof flags[Symbol.iterator] !== 'function') return unavailable()
      let word = 0,
        count = 0
      for (const flag of flags) {
        const bit = itemFlags.indexOf(flag)
        if (bit < 0 || ++count > itemFlags.length) return unavailable()
        word |= 1 << bit
      }
      return word
    }
  }
}
export function readConvertedPlayerName(object: AuthorityEntity): string | null {
  const pc = Reflect.get(object, 'pc'),
    value = pc && typeof pc === 'object' ? Reflect.get(pc, 'playerName') : undefined
  // Null is a real native absent string. Undefined cannot establish absence.
  return value === null || typeof value === 'string' ? value : unavailable()
}
