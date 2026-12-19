// SPDX-License-Identifier: GPL-3.0-or-later
import { types } from 'node:util'
import { nativeItemObjectId } from '../entity/NativeItemProjection'

/** Owner-private outcome only. This supplies no public quantity, allocation,
 * transfer permission or command. Public native presentations stay Base/Visual. */
export interface GoldGroundTransferOutcome {
  readonly sourceId: string
  readonly quantity: number
  readonly droppedId?: string
  readonly heldId?: string
  readonly merged?: boolean
}
export function readGoldGroundTransferOutcome(input: unknown, action: 'drop' | 'pickup'): GoldGroundTransferOutcome {
  const fail = (): never => {
    throw new Error('Local server supplied an invalid Gold ground outcome')
  }
  if (
    (action !== 'drop' && action !== 'pickup') ||
    !input ||
    typeof input !== 'object' ||
    types.isProxy(input) ||
    ![Object.prototype, null].includes(Object.getPrototypeOf(input))
  )
    return fail()
  const required = action === 'drop' ? ['sourceId', 'quantity', 'droppedId'] : ['sourceId', 'quantity', 'merged'],
    optional = ['heldId'],
    row: Record<string, unknown> = {}
  if (
    !required.every(key => Object.hasOwn(input, key)) ||
    Reflect.ownKeys(input).some(key => typeof key !== 'string' || (!required.includes(key) && !optional.includes(key)))
  )
    return fail()
  for (const key of Reflect.ownKeys(input) as string[]) {
    const field = Object.getOwnPropertyDescriptor(input, key)!
    if (!Object.hasOwn(field, 'value')) return fail()
    row[key] = field.value
  }
  if (
    !nativeItemObjectId(row.sourceId) ||
    typeof row.quantity !== 'number' ||
    !Number.isInteger(row.quantity) ||
    row.quantity < 1 ||
    row.quantity > 0x7fffffff
  )
    return fail()
  if (action === 'drop') {
    if (
      !nativeItemObjectId(row.droppedId) ||
      row.droppedId === row.sourceId ||
      (Object.hasOwn(row, 'heldId') && !nativeItemObjectId(row.heldId))
    )
      return fail()
    return Object.freeze({
      sourceId: row.sourceId,
      quantity: row.quantity,
      droppedId: row.droppedId,
      ...(Object.hasOwn(row, 'heldId') ? { heldId: row.heldId as string } : {}),
    })
  }
  if ((Object.hasOwn(row, 'heldId') && !nativeItemObjectId(row.heldId)) || typeof row.merged !== 'boolean')
    return fail()
  return Object.freeze({
    sourceId: row.sourceId,
    quantity: row.quantity,
    merged: row.merged,
    ...(Object.hasOwn(row, 'heldId') ? { heldId: row.heldId as string } : {}),
  })
}
