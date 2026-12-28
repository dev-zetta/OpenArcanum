// SPDX-License-Identifier: GPL-3.0-or-later
export {
  evaluateDataStatus,
  unavailableDataStatus,
  type DataStatus,
  type DataStatusConfig,
  type DataFileSystem,
  type DataPaths,
} from '../DataStatus'
export { MainAssetHost, type AssetDirectoryListing } from './MainAssetHost'
export {
  EditorFileHost,
  type EditorCatalogCategory,
  type EditorCatalogEntry,
  type EditorCreateMapOptions,
  type EditorCreateMapResult,
  type EditorDeleteResult,
  type EditorExportOamodResult,
  type EditorWriteJsonResult,
} from './EditorFileHost'
export { AssetWorkerPool, type AssetWorkerReadJob } from './AssetWorkerPool'
export {
  UdpAuthorityServer,
  UdpPeerSocket,
  UdpClientSocket,
  createUdpAuthoritySocket,
  discoverUdpServers,
  MAX_UDP_DECOMPRESSED_BYTES,
  MAX_UDP_FRAGMENTS,
  MAX_UDP_RECV_RELIABLE_QUEUE,
  MAX_UDP_UNRELIABLE_ASSEMBLIES,
  type UdpClientOptions,
  type UdpServerOptions,
  type UdpTransportStats,
} from '../network/UdpAuthorityTransport'
export {
  AUTHORITY_PROTOCOL_VERSION,
  type AuthorityProtocolVersion,
  type FastTickActorEntry,
  type WorldFastTickEvent,
} from '../AuthorityProtocol'
export {
  SnapshotDeltaEncoder,
  SnapshotDeltaDecoder,
  BetaSnapshotDeltaEncoder,
  BetaSnapshotDeltaDecoder,
  applyWorldFastTickToGameplaySnapshot,
  createSocketSnapshotStreamDecoder,
  freezeBaselineStaticCatalogs,
  getOrCreateSocketSnapshotEncoder,
  getOrCreateSocketBetaEncoder,
  resetSocketDeltaEncoders,
  installSocketDeltaDecoder,
  deepValueEqual,
  encodeKeyedListDelta,
  decodeKeyedListDelta,
  type BetaSnapshotBaselineWireFrame,
  type BetaSnapshotDeltaWireFrame,
  type BetaSnapshotWireFrame,
  type KeyedListDelta,
  type NestedCatalogBoxDelta,
  type SnapshotBaselineWireFrame,
  type SnapshotDeltaWireFrame,
  type SnapshotWireFrame,
} from '../network/SnapshotDeltaCodec'
export {
  filterWorldSnapshotByAoi,
  filterGameplaySnapshotByAoi,
  DEFAULT_AOI_RADIUS_TILES,
} from '../../server/authority/SpatialInterestFilter'
export {
  NetworkImpairment,
  NETWORK_IMPAIRMENT_PRESETS,
  NETWORK_IMPAIRMENT_PRESET_NAMES,
  createNetworkImpairmentPreset,
  isNetworkImpairmentPreset,
  parseNetworkImpairmentFromEnv,
  resolveNetworkImpairmentConfig,
  type NetworkImpairmentConfig,
  type NetworkImpairmentDirectionConfig,
  type NetworkImpairmentPresetName,
  type NetworkImpairmentSide,
  type NetworkImpairmentStats,
} from '../network/NetworkImpairment'
export {
  encodeFlatBufferEnvelope,
  decodeFlatBufferEnvelope,
  FB_NET_IDENTIFIER,
  PayloadCodec,
  type DecodedWireEnvelope,
} from '../network/UdpFlatBuffersCodec'
export { ClientScriptHost, type ClientScriptInitReply, type ClientScriptRunReply } from './ClientScriptHost'
export {
  OamodArchiveReader,
  OamodArchiveWriter,
  writeOamodArchive,
  normalizeOamodPath,
  hashOamodPath64,
  OAMOD_ALIGNMENT,
  OAMOD_INDEX_ENTRY_NAME,
  type OamodArchiveReceipt,
  type OamodBuildOptions,
  type OamodCompression,
  type OamodEntryInput,
  type OamodIndexedRecord,
  type OamodTextCompression,
  type OamodWriteEntry,
} from '../modules/OamodArchive'
export {
  RuntimeFlatBufferCache,
  FlatBufferReader,
  SectorFlatBufferView,
  AtlasStageFlatBufferView,
  KeyValueBankFlatBufferView,
  compileSectorFlatBuffer,
  compileAtlasStageFlatBuffer,
  compileKeyValueBankFlatBuffer,
  FB_CACHE_SCHEMA_VERSION,
} from '../cache/RuntimeFlatBufferCache'
export {
  ModWorkspaceHost,
  type CreateModWorkspaceOptions,
  type ModLoadOrderDocument,
  type ModLoadOrderEntry,
  type ResolvedModStack,
} from './ModWorkspaceHost'
export {
  ModGitHost,
  classifyModFileDomain,
  computeSemanticJsonDiff,
  type GitAuthorIdentity,
  type ModGitCommitEntry,
  type ModGitFileDiffReport,
  type ModGitFileStatus,
  type ModGitLogReport,
  type ModGitStatusReport,
  type SemanticPropertyChange,
} from './ModGitHost'
export {
  ModPackageHost,
  type ExportModPackageOptions,
  type ExportModPackageResult,
  type ImportModPackageOptions,
} from './ModPackageHost'
export {
  ModAssetImporter,
  inspectPngHeader,
  validateAudioHeader,
  type CustomArtCategory,
  type ImportAudioOptions,
  type ImportAudioResult,
  type ImportPortraitOptions,
  type ImportPortraitResult,
  type ImportSpriteAtlasOptions,
  type ImportSpriteAtlasResult,
} from './ModAssetImporter'
export {
  SPARSE_OVERRIDE_DOMAINS,
  applySparseOverridePatch,
  buildSparseOverridePath,
  canonicalJsonStringify,
  computeSparseOverridePatch,
  type SparseOverrideDomain,
} from '../modules/DatabaseOverrideMerger'
export {
  parseModuleManifest,
  resolveModuleLoadOrder,
  satisfiesSemverRange,
  type ActiveModDescriptor,
  type ModOverlaySpec,
  type ModuleContentProfile,
  type ModuleDependency,
  type ModuleManifest,
  type ModuleRulesProfile,
  type ResolvedModuleSet,
} from '../modules/ModuleManifest'
export type {
  StudioAuthorityReply,
  StudioAuthorityRequest,
  StudioEntityTransform,
  StudioScriptDiagnostic,
  StudioSectorRoofPatch,
  StudioSectorTilePatch,
  StudioSimMode,
  StudioStatusSnapshot,
} from '../editor/StudioProtocol'
