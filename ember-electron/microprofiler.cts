// SPDX-License-Identifier: GPL-3.0-or-later
import {
  HostMicroProfiler as BaseHostMicroProfiler,
  isProfileExport as isBaseProfileExport,
  PROFILE_CAPACITY,
  saveDesktopProfile as saveBaseDesktopProfile,
  type ProfileExportReply,
  type ProfilerSnapshot,
} from '@openarcanum/agate/microprofiler'

export type { ProfileExportReply }

export class HostMicroProfiler extends BaseHostMicroProfiler {
  constructor() {
    super({
      context: {
        id: 'host',
        processName: 'OpenArcanum Electron',
        threadName: 'Electron host',
        processId: 3,
        threadId: 1,
      },
      capacity: 2048,
      counterPrefix: 'Electron',
    })
  }
}

export function isProfileExport(value: unknown): value is ProfilerSnapshot {
  return isBaseProfileExport(value, 8, PROFILE_CAPACITY)
}

export function saveDesktopProfile(
  entry: string,
  directory: string,
  snapshot: ProfilerSnapshot,
): Promise<ProfileExportReply> {
  return saveBaseDesktopProfile(entry, directory, snapshot, {
    prefix: 'openarcanum-profile',
    title: 'OpenArcanum MicroProfiler',
  })
}
