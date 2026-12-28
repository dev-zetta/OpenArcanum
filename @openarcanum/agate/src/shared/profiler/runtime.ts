// SPDX-License-Identifier: GPL-3.0-or-later
import { createNetworkBandwidthTracker, ProfileLane } from '@zetta-app/microprofiler'

export {
  attachNodeDgramDiagnostics,
  attachWebSocketDiagnostics,
  createNetworkBandwidthTracker,
  PROFILE_CAPACITY,
  PROFILE_IPC_VERSION,
  PROFILE_REFRESH_MS,
  PROFILE_RETENTION_MS,
  PROFILE_TIMEOUT_MS,
  ProfileLane,
  profileNowUs,
  readProfileRequest,
  type NetworkBandwidthTracker,
  type ProfileAction,
  type ProfileRequest,
  type ProfileResponse,
} from '@zetta-app/microprofiler'

export const rendererProfile = new ProfileLane({
  id: 'renderer',
  processName: 'OpenArcanum Renderer',
  threadName: 'Renderer',
  processId: 1,
  threadId: 1,
})

export const authorityProfile = new ProfileLane({
  id: 'authority',
  processName: 'OpenArcanum Authority',
  threadName: 'Authority',
  processId: 2,
  threadId: 1,
})

export const authorityNetworkTracker = createNetworkBandwidthTracker(authorityProfile)
