// SPDX-License-Identifier: GPL-3.0-or-later
import type { ProfilerSnapshot } from '@zetta-app/microprofiler'
import { writeProfilePair as writeBaseProfilePair } from '@zetta-app/microprofiler/node'

export function writeProfilePair(directory: string, snapshot: ProfilerSnapshot) {
  return writeBaseProfilePair(directory, snapshot, {
    prefix: 'openarcanum-profile',
    title: 'OpenArcanum MicroProfiler',
  })
}
