// SPDX-License-Identifier: GPL-3.0-or-later
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { createProfilerHtml } from './html'
import { profilerSnapshotToTrace } from './trace'
import type { ProfilerSnapshot } from './types'

export async function writeProfilePair(directory: string, snapshot: ProfilerSnapshot) {
  const root = path.resolve(directory)
  await mkdir(root, {recursive: true, mode: 0o700})
  const stamp = new Date().toISOString().replace(/[:.]/g, '-')
  const folder = await mkdtemp(path.join(root, 'openarcanum-profile-' + stamp + '-'))
  const html = path.join(folder, 'capture.html')
  const trace = path.join(folder, 'capture.trace.json')
  try {
    const document = profilerSnapshotToTrace(snapshot)
    await writeFile(trace, JSON.stringify(document) + '\n', {flag: 'wx', mode: 0o600})
    await writeFile(html, createProfilerHtml(document, {title: 'OpenArcanum MicroProfiler'}), {flag: 'wx', mode: 0o600})
    return {html, trace}
  } catch (error) {
    await rm(folder, {recursive: true, force: true})
    throw error
  }
}
