// SPDX-License-Identifier: GPL-3.0-or-later
import type { OriginalPoint, OriginalLocomotionState } from '../../shared/ai/OriginalLocomotion'

export interface OriginalNpcMotionSnapshot {
  readonly profile: 'selected-source-npc17106-private-walk-v1'
  readonly revision: number
  readonly location: OriginalPoint
  readonly runRequested: boolean
  readonly locomotion: OriginalLocomotionState
  readonly segmentCompleted: boolean
  readonly currentAid: number
}
