// SPDX-License-Identifier: GPL-3.0-or-later
import {
  mergeProfileCapture as mergeBaseProfileCapture,
  type ProfilerContextSnapshot,
  type ProfilerSnapshot,
} from '@zetta-app/microprofiler'

export function mergeProfileCapture(
  sessionId: string,
  startUs: number,
  paused: boolean,
  contexts: readonly ProfilerContextSnapshot[],
  expected: readonly string[],
  reason: string,
): ProfilerSnapshot {
  return mergeBaseProfileCapture(sessionId, startUs, paused, contexts, expected, reason, {
    application: 'OpenArcanum',
  })
}
