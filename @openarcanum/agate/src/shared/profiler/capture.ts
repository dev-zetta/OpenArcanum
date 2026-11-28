// SPDX-License-Identifier: GPL-3.0-or-later
import type {ProfilerContextSnapshot, ProfilerSnapshot} from './types'
import {mergeProfilerSnapshots} from './profiler'

export function mergeProfileCapture(sessionId: string, startUs: number, paused: boolean,
  contexts: readonly ProfilerContextSnapshot[], expected: readonly string[], reason: string): ProfilerSnapshot {
  const ids = new Set(contexts.map(lane => lane.context.id))
  return mergeProfilerSnapshots({
    schemaVersion: 1, sessionId, capturedAt: new Date().toISOString(), captureStartUs: startUs, captureEndUs: startUs,
    paused, contexts: [], incompleteContexts: [], metadata: {application: 'OpenArcanum', captureReason: reason}
  }, contexts, expected.filter(id => !ids.has(id)))
}
