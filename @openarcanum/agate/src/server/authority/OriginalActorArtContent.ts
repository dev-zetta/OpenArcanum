// SPDX-License-Identifier: GPL-3.0-or-later
/** Dispatch by private content ownership, never a caller's profile string. */
import {
  assertOriginalActorRotationWord as assertRotationWord,
  assertOriginalNpcRotationArtActor,
  type OriginalActorRotationContent as RotationContent,
  type OriginalNpcRotationArtContent,
} from './OriginalNpcRotationArtContent'
import {
  isOriginalNpcCombatArtContent,
  assertOriginalNpcCombatArtWord,
  assertOriginalNpcCombatArtActor,
  type OriginalNpcCombatArtContent,
} from './OriginalNpcCombatArtContent'
export type OriginalNativeNpcArtContent = OriginalNpcRotationArtContent | OriginalNpcCombatArtContent
export type OriginalActorRotationContent = RotationContent | OriginalNpcCombatArtContent
export function assertOriginalActorRotationWord(content: OriginalActorRotationContent, aid: number): void {
  if (isOriginalNpcCombatArtContent(content)) assertOriginalNpcCombatArtWord(content, aid)
  else assertRotationWord(content, aid)
}
export function assertOriginalNativeNpcArtActor(
  content: OriginalNativeNpcArtContent,
  expected: Parameters<typeof assertOriginalNpcRotationArtActor>[1],
): void {
  if (isOriginalNpcCombatArtContent(content)) assertOriginalNpcCombatArtActor(content, expected)
  else assertOriginalNpcRotationArtActor(content, expected)
}
