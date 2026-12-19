/** Owner-private order capabilities; ordinary NPC pose snapshots contain none of these fields. */
export const COMPANION_ORDERS = ['follow', 'wait', 'patrol'] as const
export type CompanionOrderName = (typeof COMPANION_ORDERS)[number]
export interface CompanionAction {
  order: CompanionOrderName
  available: boolean
  reason: string | null
}
export interface CompanionDescriptor {
  id: string
  label: string
  ownerId: string
  order: CompanionOrderName
  actions: CompanionAction[]
}
export interface CompanionView {
  kind: 'companions'
  companions: CompanionDescriptor[]
}
