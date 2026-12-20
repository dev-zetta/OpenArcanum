// SPDX-License-Identifier: GPL-3.0-or-later
import AGateEngine from './AGate'
import Utils from './shared/misc/Utils'
import { staticGuiScripts } from './client/browser-shims/gui-scripts'
import ArcanumHudController, { resolveHotkeyAction, validateLobbyConfig } from './client/ArcanumHudController'
import ClientAudioEngine from './client/ClientAudioEngine'
import MultiplayerClientSession from './client/MultiplayerClientSession'
import {
  MasterServerClient,
  MasterServerClientError,
  normalizeMasterClientBaseUrl,
} from './client/network/MasterServerClient'
import { AUTHORITY_PROTOCOL_VERSION } from './shared/AuthorityProtocol'

if (staticGuiScripts.length > 0) {
  Utils.registerStaticScripts('client/gui', staticGuiScripts)
}

export default AGateEngine
export {
  Utils,
  ArcanumHudController,
  resolveHotkeyAction,
  validateLobbyConfig,
  ClientAudioEngine,
  MultiplayerClientSession,
  MasterServerClient,
  MasterServerClientError,
  normalizeMasterClientBaseUrl,
  AUTHORITY_PROTOCOL_VERSION,
}
export type {
  MasterAccountSummary,
  MasterAuthSession,
  MasterDirectoryFilter,
  MasterJoinTicket,
  MasterServerClientOptions,
  OpenArcanumDirectoryServer,
  OpenArcanumDirectorySnapshot,
} from './client/network/MasterServerClient'
export { rendererProfile } from './shared/profiler/runtime'
export type {
  ArcanumHudViewModel,
  ArcanumWindowId,
  HotbarSlotEntry,
  HudHotkeyAction,
  LobbyConfig,
  LobbyMode,
} from './client/ArcanumHudController'
export type {
  BetaAudioCueEvent,
  BetaChatEnvelope,
  BetaEpilogueSnapshot,
  BetaFastTravelRouteSnapshot,
  BetaFastTravelSnapshot,
  BetaGameplaySnapshot,
  BetaKickedEvent,
  BetaNpcPresenceSnapshot,
  BetaOverlandEncounterSnapshot,
  BetaRemoteActorPresence,
  BetaSnapshotPushEvent,
  BetaWorldTargetInfo,
  CalledShotZoneKind,
  CombatModeKind,
} from './shared/AuthorityProtocol'
