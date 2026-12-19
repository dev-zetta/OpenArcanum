import type { AuthorityProtocolVersion } from '../shared/AuthorityProtocol'
export type { AuthorityPresentation } from '../shared/written/WrittenPresentationEvent'
/** Owner-only notification. Item identities remain in private query responses. */
export interface AuthorityInventoryInvalidation {
  version: AuthorityProtocolVersion
  epoch: number
  revision: number
}
export interface ScriptMessageState {
  text: string
  targetId?: string
  epoch: number
  sequence: number
}
export interface ScriptObjectState {
  id: string
  off: boolean
}
