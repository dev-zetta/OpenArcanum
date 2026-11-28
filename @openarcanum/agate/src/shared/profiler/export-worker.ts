// SPDX-License-Identifier: GPL-3.0-or-later
import { parentPort } from 'node:worker_threads'
import { writeProfilePair } from './write-report'
import type { ProfilerSnapshot } from './types'

parentPort?.once('message', async (request: {directory: string; snapshot: ProfilerSnapshot}) => {
  try {
    const files = await writeProfilePair(request.directory, request.snapshot)
    parentPort?.postMessage({ok: true, files})
  } catch {
    parentPort?.postMessage({ok: false, message: 'Could not save the capture to the selected directory.'})
  }
})
