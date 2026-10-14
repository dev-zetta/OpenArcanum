export type CompanionOrder = 'follow' | 'wait' | 'patrol'
export interface CompanionAction { order: CompanionOrder; available: boolean; reason: string | null }
/** Owner-private capabilities. They never enter public NPC pose snapshots. */
export interface CompanionView { id: string; label: string; ownerId: string; order: CompanionOrder; actions: CompanionAction[] }
export interface CompanionState {
  status: 'pending' | 'ready' | 'stale' | 'rejected'
  companions: CompanionView[]
  revision?: number
  message: string
}
