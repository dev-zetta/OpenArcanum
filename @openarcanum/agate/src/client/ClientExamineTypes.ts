// SPDX-License-Identifier: GPL-3.0-or-later
import { readSelectedObjectDetails, type SelectedObjectDetails } from '../shared/render/SelectedObjectDetails'
/** Owner-private base description, distinct from the native detailed message
 * window and its mode-dependent action dispatcher. Empty native text is valid. */
export interface ExamineView {
  readonly kind: 'examine'
  readonly supported: boolean
  readonly targetId: string | null
  readonly text: string
  readonly defaultAction: 'run' | 'skip'
  readonly details?: SelectedObjectDetails | null
}
export interface ExamineState {
  readonly status: 'pending' | 'ready' | 'stale' | 'rejected'
  readonly targetId: string | null
  readonly text: string
  readonly message: string
  readonly supported: boolean
  readonly defaultAction: 'run' | 'skip'
  readonly revision?: number
  readonly details?: SelectedObjectDetails | null
}
const fail = (detail: string): never => {
  throw new Error(`Invalid authoritative Examine ${detail}`)
}
export const examineTargetId = (value: unknown): value is string =>
  typeof value === 'string' && value.length > 0 && value.length <= 1024 && !/[\x00-\x1f\x7f]/.test(value)
export function readExamineView(input: unknown): ExamineView {
  if (!input || typeof input !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(input)))
    return fail('plain result required')
  const keys = [
    'kind',
    'supported',
    'targetId',
    'text',
    'defaultAction',
    ...(Object.hasOwn(input, 'details') ? ['details'] : []),
  ]
  if (
    Reflect.ownKeys(input).length !== keys.length ||
    !keys.every(key => {
      const field = Object.getOwnPropertyDescriptor(input, key)
      return field && Object.hasOwn(field, 'value')
    })
  )
    return fail('exact data fields required')
  const row = input as Record<string, unknown>
  if (
    row.kind !== 'examine' ||
    typeof row.supported !== 'boolean' ||
    (row.targetId !== null && !examineTargetId(row.targetId)) ||
    typeof row.text !== 'string' ||
    row.text.length > 1999 ||
    row.text.includes('\0') ||
    !['run', 'skip'].includes(row.defaultAction as string) ||
    ((!row.supported || row.targetId === null || row.defaultAction === 'skip') && row.text !== '')
  )
    return fail('result content')
  const details = row.details === null || !Object.hasOwn(row, 'details') ? null : readSelectedObjectDetails(row.details)
  if (details && (!row.supported || row.targetId === null || row.defaultAction === 'skip'))
    return fail('details require a permitted current target')
  return Object.freeze({
    kind: 'examine',
    supported: row.supported,
    targetId: row.targetId as string | null,
    text: row.text,
    defaultAction: row.defaultAction as 'run' | 'skip',
    ...(Object.hasOwn(row, 'details') ? { details } : {}),
  })
}
