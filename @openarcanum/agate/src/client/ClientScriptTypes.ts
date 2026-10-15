export interface AuthorityPresentation {
  version: 6
  epoch: number
  sequence: number
  revision: number
  type: 'message'
  targetId?: string
  text: string
}
/** Owner-only notification. Item identities remain in private query responses. */
export interface AuthorityInventoryInvalidation {
  version: 6
  epoch: number
  revision: number
}
export interface ScriptMessageState {
  text: string
  targetId?: string
  epoch: number
  sequence: number
}
export interface ScriptObjectState { id: string; off: boolean }
