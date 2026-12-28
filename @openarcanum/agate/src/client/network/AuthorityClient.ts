import { rendererProfile } from '../../shared/profiler/runtime'
import { readSoundSchemeSelection } from '../../shared/audio/SoundSchemes'
import { readSnapshotMovementModes } from '../../shared/MovementModes'
import {
  AUTHORITY_PROTOCOL_VERSION,
  type BetaAudioCueEvent,
  type BetaChatEnvelope,
  type BetaEpilogueSnapshot,
  type BetaKickedEvent,
  type BetaSnapshotPushEvent,
  type GameplaySnapshot,
  type WorldFastTickEvent,
} from '../../shared/AuthorityProtocol'
import {
  applyWorldFastTickToGameplaySnapshot,
  BetaSnapshotDeltaDecoder,
  freezeBaselineStaticCatalogs,
  SnapshotDeltaDecoder,
} from '../../shared/network/SnapshotDeltaCodec'
import { AUTHORITY_COMMAND_TIMEOUT_MS, AUTHORITY_CHECKPOINT_TIMEOUT_MS } from '../../shared/AuthorityTimeouts'
import { readScriptedConversationEvent, type ScriptedConversationEvent } from '../../shared/ScriptedConversation'
import type { AuthorityPresentation, AuthorityInventoryInvalidation } from '../ClientScriptTypes'
import { readAuthorityPresentation } from '../../shared/written/WrittenPresentationEvent'
import type { Socket } from 'socket.io-client'
import type {
  NetworkImpairmentConfig,
  NetworkImpairmentPresetName,
  NetworkImpairmentStats,
} from '../../shared/network/NetworkImpairment'
import type { UdpTransportStats } from '../../shared/network/UdpAuthorityTransport'
import type { AuthoritySession, AuthoritySnapshot, CommandAck, MovementAck, JoinAck } from '../ClientTypes'
import { isRecord, isInteger, errorMessage } from '../SessionTypes'
import { snapshotNpcs, readActorSourcePose } from '../ClientNpcTypes'
import { readManagedNpcSnapshot } from '../ClientManagedNpcs'
import { readCritterTerrainSnapshot, publishedCritterTerrainIds } from '../ClientCritterTerrain'
import { readGeneratedNpcSnapshot, validateGeneratedNpcTimeline } from '../ClientGeneratedNpcs'
import { readItemLifecycleSnapshot } from '../ClientItemLifecycle'
import { readNativeItemSnapshot, validateNativeItemTimeline } from '../../shared/entity/NativeItemProjection'
import {
  readNativeContainerSnapshot,
  validateNativeContainerTimeline,
} from '../../shared/entity/NativeContainerProjection'
import { readNativeBloodSnapshot, validateNativeBloodTimeline } from '../../shared/entity/NativeBloodProjection'
import type { CompanionOrder } from '../ClientCompanionTypes'
import type { CreationBuild } from '../ClientCreationTypes'
import type { EquipmentSlot } from '../PrivateInventoryTypes'
import { readActorAppearance } from '../PrivateInventory'
import { readCombatSnapshot } from '../ClientCombatTypes'
import { readResourcesSnapshot, validateResourcesTimeline, type ResourceActor } from '../ClientResourcesTypes'
import { readTownmapInvalidation, type TownmapInvalidation } from '../ClientTownmapTypes'
import { readLightProjection } from '../../shared/render/LightProjection'
import { readOriginalOverlayPresentation } from '../../shared/render/OriginalOverlayPresentation'
import {
  readOriginalFloatingSpeechEnvelope,
  readOriginalFloatingSpeechState,
  type OriginalFloatingSpeechEnvelope,
} from '../../shared/render/OriginalFloatingSpeech'
import {
  readEyeCandyPlaybackState,
  readEyeCandyRemovalEvent,
  readScriptEyeCandyEvent,
  readScriptEyeCandyState,
  readSpellEyeCandyEvent,
  readSpellEyeCandyState,
  type EyeCandyPlaybackAction,
  type EyeCandyRemovalEvent,
  type ScriptEyeCandyEvent,
} from '../../shared/render/ScriptEyeCandy'
import { readNativePickupTargets } from '../ClientNativePickupTargets'
import {
  readPositionPresentationAcknowledgement,
  readPositionPresentationEvent,
  readPositionPresentationMarker,
  samePositionPresentationSession,
  type PositionPresentationEvent,
} from '../../shared/render/PositionPresentation'
import { readTravelSnapshot, readScriptUseTargets, travelMapId } from '../ClientTravelTypes'
import { io } from 'socket.io-client'

// This connection carries intentions and server state. Rendering never writes
// through it directly to the simulation's entities or clock.
export default class AuthorityClient {
  declare onScriptedConversation?: (event: ScriptedConversationEvent) => void
  private conversationConnectionId: string | null = null
  private scriptedConversationQueue: ScriptedConversationEvent[] = []
  private scriptedConversationSequence = 0
  private scriptedConversationFingerprint = ''
  declare session: AuthoritySession
  declare onSnapshot: (snapshot: AuthoritySnapshot) => void
  declare onPresentation?: (event: AuthorityPresentation) => void
  declare onInventoryInvalidated?: (event: AuthorityInventoryInvalidation) => void
  declare onTownmap?: (event: TownmapInvalidation) => void
  declare onPosition?: (event: PositionPresentationEvent) => void
  declare onScriptEyeCandy?: (event: ScriptEyeCandyEvent) => void
  declare onSpellEyeCandy?: (event: ScriptEyeCandyEvent) => void
  declare onEyeCandyRemoval?: (event: EyeCandyRemovalEvent) => void
  declare onOriginalFloatingSpeech?: (event: OriginalFloatingSpeechEnvelope, receivedAtMs: number) => void
  declare onBetaSnapshot?: (event: BetaSnapshotPushEvent) => void
  declare onAudioCue?: (event: BetaAudioCueEvent) => void
  declare onEnding?: (event: { readonly version: number; readonly epilogue: BetaEpilogueSnapshot }) => void
  declare onChat?: (event: BetaChatEnvelope) => void
  declare onKicked?: (event: BetaKickedEvent) => void
  declare role: 'owner' | 'player' | 'observer'
  private readonly presentationNow: () => number
  private floatingSpeechQueue: { event: OriginalFloatingSpeechEnvelope; receivedAtMs: number }[] = []
  private floatingSpeechSequence = 0
  private floatingSpeechRevision = -1
  private floatingSpeechFingerprints = new Map<number, string>()
  private floatingSpeechActors = new Map<string, string>()
  private eyeCandyRemovalQueue: EyeCandyRemovalEvent[] = []
  private spellEyeCandyQueue: ScriptEyeCandyEvent[] = []
  private spellEyeCandySequence = 0
  private spellEyeCandyLast = ''
  private eyeCandyQueue: ScriptEyeCandyEvent[] = []
  private eyeCandySequence = 0
  private eyeCandyLast = ''
  private sharedEyeCandySequence = 0
  private sharedEyeCandyLast = ''
  private sharedEyeCandyPending = new Map<number, string>()
  private resourceEpoch = 0
  private resourceHistory = new Map<string, ResourceActor>()
  presentationQueue: AuthorityPresentation[] = []
  presentationSequence = 0
  private inventoryInvalidation: AuthorityInventoryInvalidation | null = null
  private inventoryInvalidationRevision = -1
  private townmapInvalidation: TownmapInvalidation | null = null
  private townmapLast?: TownmapInvalidation
  private readonly snapshotDecoder = new SnapshotDeltaDecoder()
  private readonly betaDecoder = new BetaSnapshotDeltaDecoder()
  private joinBaselineSeeded = false
  private earlySnapshotFrames: unknown[] = []
  private latestBetaSnapshot: GameplaySnapshot | null = null
  private lastFastTickRevision = 0
  private lastFrozenRawScriptCatalog: unknown = null
  private lastFrozenRawSpellCatalog: unknown = null
  private lastFrozenRawFloatingFont: unknown = null
  private lastFrozenRawTravelMapIds: unknown = null
  declare onError: (error: Error) => void
  declare socketFactory: typeof io
  declare nextId: number
  declare closed: boolean
  declare snapshot: AuthoritySnapshot | null
  declare pending: Set<{ reject(reason: unknown): void }>
  declare startPromise: Promise<JoinAck> | undefined
  declare socket: Socket
  declare actorId: string
  declare closeError: InstanceType<typeof Error>

  constructor(
    session: AuthoritySession,
    {
      onSnapshot,
      onError,
      onPresentation,
      onInventoryInvalidated,
      onTownmap,
      onPosition,
      onScriptEyeCandy,
      onSpellEyeCandy,
      onEyeCandyRemoval,
      onOriginalFloatingSpeech,
      onScriptedConversation,
      onBetaSnapshot,
      onAudioCue,
      onEnding,
      onChat,
      onKicked,
      presentationNow = () => Math.floor(performance.now()) >>> 0,
      socketFactory = io,
    }: {
      onSnapshot: (snapshot: AuthoritySnapshot) => void
      onError: (error: Error) => void
      onPresentation?: (event: AuthorityPresentation) => void
      onInventoryInvalidated?: (event: AuthorityInventoryInvalidation) => void
      onTownmap?: (event: TownmapInvalidation) => void
      onPosition?: (event: PositionPresentationEvent) => void
      onScriptEyeCandy?: (event: ScriptEyeCandyEvent) => void
      onSpellEyeCandy?: (event: ScriptEyeCandyEvent) => void
      onEyeCandyRemoval?: (event: EyeCandyRemovalEvent) => void
      onOriginalFloatingSpeech?: (event: OriginalFloatingSpeechEnvelope, receivedAtMs: number) => void
      onScriptedConversation?: (event: ScriptedConversationEvent) => void
      onBetaSnapshot?: (event: BetaSnapshotPushEvent) => void
      onAudioCue?: (event: BetaAudioCueEvent) => void
      onEnding?: (event: { readonly version: number; readonly epilogue: BetaEpilogueSnapshot }) => void
      onChat?: (event: BetaChatEnvelope) => void
      onKicked?: (event: BetaKickedEvent) => void
      presentationNow?: () => number
      socketFactory?: typeof io
    },
  ) {
    this.session = session
    this.role = session.role ?? 'owner'
    this.onSnapshot = onSnapshot
    this.onScriptedConversation = onScriptedConversation
    this.onBetaSnapshot = onBetaSnapshot
    this.onAudioCue = onAudioCue
    this.onEnding = onEnding
    this.onChat = onChat
    this.onKicked = onKicked
    this.onError = onError
    this.onPresentation = onPresentation
    this.onInventoryInvalidated = onInventoryInvalidated
    this.onTownmap = onTownmap
    this.onPosition = onPosition
    this.onScriptEyeCandy = onScriptEyeCandy
    this.onSpellEyeCandy = onSpellEyeCandy
    this.onEyeCandyRemoval = onEyeCandyRemoval
    this.onOriginalFloatingSpeech = onOriginalFloatingSpeech
    this.presentationNow = presentationNow
    this.socketFactory = socketFactory
    this.nextId = 1
    this.closed = false
    this.snapshot = null
    this.pending = new Set()
  }

  start() {
    if (this.closed) return Promise.reject(this.closeError)
    if (!this.startPromise) this.startPromise = this.connectAndJoin()
    return this.startPromise
  }

  async connectAndJoin(): Promise<JoinAck> {
    if (this.session.protocolVersion !== AUTHORITY_PROTOCOL_VERSION)
      throw new Error('Unsupported local server protocol')
    const authPayload = {
      version: AUTHORITY_PROTOCOL_VERSION,
      ...(this.session.token ? { token: this.session.token } : {}),
      ...(this.session.role && this.session.role !== 'owner' ? { role: this.session.role } : {}),
      ...(this.session.displayName ? { displayName: this.session.displayName } : {}),
      ...(this.session.password ? { password: this.session.password } : {}),
      ...(this.session.playerId ? { playerId: this.session.playerId } : {}),
      ...(this.session.resumeToken ? { resumeToken: this.session.resumeToken } : {}),
      ...(this.session.masterTicket ? { masterTicket: this.session.masterTicket } : {}),
    }
    const desktopUdpFactory = (
      globalThis as {
        openArcanumDesktop?: {
          createUdpSocket?: (url: string, options: { auth: Record<string, unknown>; timeout: number }) => Socket
        }
      }
    ).openArcanumDesktop?.createUdpSocket
    const udpTarget =
      typeof this.session.udpUrl === 'string' && this.session.udpUrl.startsWith('udp://')
        ? this.session.udpUrl
        : typeof this.session.url === 'string' && this.session.url.startsWith('udp://')
          ? this.session.url
          : null
    if (this.socketFactory === io && udpTarget && desktopUdpFactory) {
      this.socket = desktopUdpFactory(udpTarget, { auth: authPayload, timeout: 10000 })
    } else {
      this.socket = this.socketFactory(this.session.url, {
        auth: authPayload,
        transports: ['websocket'],
        autoConnect: false,
        reconnection: false,
        timeout: 10000,
      })
    }
    this.socket.on('authority:snapshot', frame => this.receiveWireSnapshot(frame))
    this.socket.on('authority:scripted-conversation', event => this.receiveScriptedConversation(event))
    this.socket.on('authority:presentation', event => this.receivePresentation(event))
    this.socket.on('authority:inventory-invalidated', event => this.receiveInventoryInvalidated(event))
    this.socket.on('authority:townmap', event => this.receiveTownmap(event))
    this.socket.on('authority:position', event => this.receivePosition(event))
    this.socket.on('authority:script-eye-candy', event => this.receiveScriptEyeCandy(event))
    this.socket.on('authority:spell-eye-candy', event => this.receiveSpellEyeCandy(event))
    this.socket.on('authority:overlay-eye-candy', event => this.receiveEyeCandyRemoval(event))
    this.socket.on('authority:original-floating-speech', event => this.receiveOriginalFloatingSpeech(event))
    this.socket.on('authority:beta-snapshot', event => {
      if (this.closed) return
      let decoded: BetaSnapshotPushEvent | null = null
      try {
        decoded = this.betaDecoder.decode(event)
      } catch {
        this.betaDecoder.reset()
        decoded = null
      }
      if (!decoded) {
        this.socket.emit('authority:resync-request')
        return
      }
      this.latestBetaSnapshot = decoded.snapshot
      this.onBetaSnapshot?.(decoded)
    })
    this.socket.on('authority:fast-tick', event => {
      if (
        this.closed ||
        !this.latestBetaSnapshot ||
        !isRecord(event) ||
        event.version !== AUTHORITY_PROTOCOL_VERSION ||
        typeof event.mapId !== 'string' ||
        !Number.isSafeInteger(event.revision) ||
        (event.revision as number) <= this.lastFastTickRevision ||
        !Array.isArray(event.entries)
      ) {
        return
      }
      this.lastFastTickRevision = event.revision as number
      const updated = applyWorldFastTickToGameplaySnapshot(
        this.latestBetaSnapshot,
        event as unknown as WorldFastTickEvent,
        this.actorId || '0',
      )
      if (updated !== this.latestBetaSnapshot) {
        this.latestBetaSnapshot = updated
        this.onBetaSnapshot?.({
          version: AUTHORITY_PROTOCOL_VERSION,
          actorId: this.actorId || '0',
          snapshot: updated,
        })
      }
    })
    this.socket.on('authority:audio', event => {
      if (
        this.closed ||
        !isRecord(event) ||
        event.version !== AUTHORITY_PROTOCOL_VERSION ||
        typeof event.soundId !== 'string'
      )
        return
      this.onAudioCue?.(event as unknown as BetaAudioCueEvent)
    })
    this.socket.on('authority:ending', event => {
      if (this.closed || !isRecord(event) || event.version !== AUTHORITY_PROTOCOL_VERSION || !isRecord(event.epilogue))
        return
      this.onEnding?.(event as unknown as { readonly version: number; readonly epilogue: BetaEpilogueSnapshot })
    })
    this.socket.on('authority:chat', event => {
      if (this.closed || !isRecord(event) || event.version !== AUTHORITY_PROTOCOL_VERSION || !isRecord(event.message))
        return
      this.onChat?.(event as unknown as BetaChatEnvelope)
    })
    this.socket.on('authority:kicked', event => {
      if (this.closed || !isRecord(event) || event.version !== AUTHORITY_PROTOCOL_VERSION) return
      const reason = typeof event.reason === 'string' ? event.reason : 'KICKED'
      this.onKicked?.({ version: AUTHORITY_PROTOCOL_VERSION, reason })
    })
    this.socket.on('disconnect', reason => {
      if (!this.closed) this.fail(new Error(`Local server disconnected: ${reason}`))
    })
    try {
      await this.wait(
        () =>
          new Promise<void>((resolve, reject) => {
            const connected = () => {
              this.socket.off('connect_error', failed)
              resolve()
            }
            const failed = (error: Error) => {
              this.socket.off('connect', connected)
              reject(error)
            }
            this.socket.once('connect', connected)
            this.socket.once('connect_error', failed)
            this.socket.connect()
          }),
      )
      const joinRequest: Record<string, unknown> = {
        version: AUTHORITY_PROTOCOL_VERSION,
        ...(this.session.displayName ? { displayName: this.session.displayName } : {}),
        ...(this.session.resumeToken ? { resumeToken: this.session.resumeToken } : {}),
      }
      const joined: unknown = await this.wait(() =>
        this.socket.timeout(10000).emitWithAck('authority:join', joinRequest),
      )
      const expectedRemote =
        this.session.remote === true || this.session.role === 'player' || this.session.role === 'observer'
      const validRole =
        isRecord(joined) &&
        (joined.role === 'owner' || (expectedRemote && (joined.role === 'player' || joined.role === 'observer')))
      if (!isRecord(joined) || !joined.ok || joined.version !== AUTHORITY_PROTOCOL_VERSION || !validRole) {
        throw new Error(
          isRecord(joined) && typeof joined.message === 'string'
            ? joined.message
            : 'Local server did not grant player ownership',
        )
      }
      if (
        typeof joined.actorId !== 'string' ||
        !joined.actorId ||
        !isInteger(joined.nextCommandId) ||
        joined.nextCommandId < 1
      ) {
        throw new Error('Local server supplied invalid player ownership information')
      }
      this.role = joined.role as 'owner' | 'player' | 'observer'
      this.actorId = joined.actorId
      if (this.role === 'owner') {
        if (
          typeof joined.conversationConnectionId !== 'string' ||
          !/^[a-f0-9]{32}$/.test(joined.conversationConnectionId)
        )
          throw Error('Missing private conversation connection identity')
        this.conversationConnectionId = joined.conversationConnectionId
      } else if (
        typeof joined.conversationConnectionId === 'string' &&
        /^[a-f0-9]{32}$/.test(joined.conversationConnectionId)
      ) {
        this.conversationConnectionId = joined.conversationConnectionId
      }
      const earlyConversations = this.scriptedConversationQueue.splice(0)
      const earlySnapshots = this.earlySnapshotFrames.splice(0)
      this.nextId = joined.nextCommandId
      if (isRecord(joined.snapshot)) {
        freezeBaselineStaticCatalogs(joined.snapshot)
        this.snapshotDecoder.seedBaseline(joined.snapshot)
      }
      this.joinBaselineSeeded = true
      this.receiveSnapshot(joined.snapshot)
      for (const earlyFrame of earlySnapshots) {
        this.receiveWireSnapshot(earlyFrame)
      }
      if (Array.isArray(joined.chatHistory)) {
        for (const msg of joined.chatHistory) {
          if (isRecord(msg) && typeof msg.text === 'string') {
            this.onChat?.({ version: AUTHORITY_PROTOCOL_VERSION, message: msg as BetaChatEnvelope['message'] })
          }
        }
      }
      for (const event of earlyConversations) this.receiveScriptedConversation(event)
      this.flushScriptedConversations()
      if (this.closed) throw this.closeError
      return joined as unknown as JoinAck
    } catch (error) {
      this.close()
      throw error
    }
  }

  private receiveWireSnapshot(frame: unknown): void {
    if (this.closed) return
    const isWireDelta = isRecord(frame) && frame.kind === 'delta'
    const isWireBaseline = isRecord(frame) && frame.kind === 'baseline' && isRecord(frame.snapshot)
    if (isWireDelta && !this.joinBaselineSeeded) {
      if (this.earlySnapshotFrames.length < 16) this.earlySnapshotFrames.push(frame)
      return
    }
    if (isWireDelta || isWireBaseline) {
      let decoded: Record<string, unknown> | null = null
      try {
        decoded = this.snapshotDecoder.decode(frame)
      } catch {
        this.snapshotDecoder.reset()
        decoded = null
      }
      if (!decoded) {
        this.socket?.emit('authority:resync-request')
        return
      }
      this.receiveSnapshot(decoded)
      return
    }
    // Non-wire-wrapped input (e.g. already decoded by UdpClientSocket or direct unit-test fixture)
    if (isRecord(frame)) {
      this.snapshotDecoder.seedBaseline(frame)
    }
    this.receiveSnapshot(frame)
  }

  receiveSnapshot(snapshot: unknown) {
    const profileSpan = rendererProfile.begin('snapshot', 'Decode and dispatch snapshot')
    try {
      if (this.closed) return
      try {
        if (
          !isRecord(snapshot) ||
          snapshot.version !== AUTHORITY_PROTOCOL_VERSION ||
          !isInteger(snapshot.revision) ||
          snapshot.revision < 0 ||
          !isInteger(snapshot.mutationRevision) ||
          snapshot.mutationRevision < 0 ||
          snapshot.mutationRevision > snapshot.revision ||
          !Array.isArray(snapshot.actors) ||
          !isInteger(snapshot.scriptEpoch) ||
          snapshot.scriptEpoch < 1 ||
          !Array.isArray(snapshot.scriptObjects) ||
          snapshot.scriptObjects.length > 4096 ||
          snapshot.scriptObjects.some(
            (row: unknown) =>
              !isRecord(row) ||
              Object.keys(row).length !== 2 ||
              typeof row.id !== 'string' ||
              !row.id ||
              row.id.length > 1024 ||
              typeof row.off !== 'boolean',
          ) ||
          new Set(snapshot.scriptObjects.map(row => row.id)).size !== snapshot.scriptObjects.length
        ) {
          throw new Error('Invalid authoritative world snapshot')
        }
        if (Object.hasOwn(snapshot, 'soundScheme')) readSoundSchemeSelection(snapshot.soundScheme)
        if (this.snapshot && snapshot.revision <= this.snapshot.revision) return
        const movementModes = readSnapshotMovementModes(snapshot)
        if (this.snapshot && (this.snapshot.movementModes !== undefined) !== (movementModes !== undefined))
          throw new Error('Authoritative movement request profile changed')
        if (this.snapshot && snapshot.mutationRevision < this.snapshot.mutationRevision)
          throw new Error('Authoritative mutation revision regressed')
        if (
          (this.snapshot?.objectLights !== undefined && snapshot.objectLights === undefined) ||
          (this.snapshot && (this.snapshot.objectLights == null) !== (snapshot.objectLights == null))
        )
          throw new Error('Authoritative object light profile changed')
        const objectLights =
          snapshot.objectLights == null ? snapshot.objectLights : readLightProjection(snapshot.objectLights)
        if (
          objectLights &&
          (objectLights.epoch !== snapshot.scriptEpoch ||
            objectLights.mapId !== snapshot.mapId ||
            objectLights.revision !== snapshot.revision)
        )
          throw new Error('Authoritative object light timeline differs from its snapshot')
        const eyeCandyField = Object.getOwnPropertyDescriptor(snapshot, 'scriptEyeCandy')
        if (eyeCandyField && !Object.hasOwn(eyeCandyField, 'value'))
          throw new Error('Authoritative EyeCandy state must be own data')
        const scriptEyeCandy = eyeCandyField ? readScriptEyeCandyState(eyeCandyField.value) : undefined
        if (this.snapshot && (this.snapshot.scriptEyeCandy !== undefined) !== (scriptEyeCandy !== undefined))
          throw new Error('Authoritative EyeCandy profile changed')
        const rawScriptCatalog = isRecord(eyeCandyField?.value) ? eyeCandyField.value.catalog : undefined
        const scriptCatalogFrozenSame =
          rawScriptCatalog !== undefined &&
          rawScriptCatalog !== null &&
          typeof rawScriptCatalog === 'object' &&
          Object.isFrozen(rawScriptCatalog) &&
          rawScriptCatalog === this.lastFrozenRawScriptCatalog
        if (
          this.snapshot?.scriptEyeCandy &&
          scriptEyeCandy &&
          (this.snapshot.scriptEyeCandy.catalog?.identity !== scriptEyeCandy.catalog?.identity ||
            (!scriptCatalogFrozenSame &&
              JSON.stringify(this.snapshot.scriptEyeCandy.catalog) !== JSON.stringify(scriptEyeCandy.catalog)) ||
            (this.snapshot.scriptEpoch === snapshot.scriptEpoch &&
              scriptEyeCandy.animationMs < this.snapshot.scriptEyeCandy.animationMs))
        )
          throw new Error('Authoritative EyeCandy catalog or Animation clock changed')
        const spellEyeCandyField = Object.getOwnPropertyDescriptor(snapshot, 'spellEyeCandy')
        if (spellEyeCandyField && !Object.hasOwn(spellEyeCandyField, 'value'))
          throw new Error('Authoritative spell EyeCandy state must be own data')
        const spellEyeCandy = spellEyeCandyField ? readSpellEyeCandyState(spellEyeCandyField.value) : undefined
        if (this.snapshot && (this.snapshot.spellEyeCandy !== undefined) !== (spellEyeCandy !== undefined))
          throw new Error('Authoritative spell EyeCandy profile changed')
        const rawSpellCatalog = isRecord(spellEyeCandyField?.value) ? spellEyeCandyField.value.catalog : undefined
        const spellCatalogFrozenSame =
          rawSpellCatalog !== undefined &&
          rawSpellCatalog !== null &&
          typeof rawSpellCatalog === 'object' &&
          Object.isFrozen(rawSpellCatalog) &&
          rawSpellCatalog === this.lastFrozenRawSpellCatalog
        if (
          this.snapshot?.spellEyeCandy &&
          spellEyeCandy &&
          (this.snapshot.spellEyeCandy.catalog?.identity !== spellEyeCandy.catalog?.identity ||
            (!spellCatalogFrozenSame &&
              JSON.stringify(this.snapshot.spellEyeCandy.catalog) !== JSON.stringify(spellEyeCandy.catalog)) ||
            (this.snapshot.scriptEpoch === snapshot.scriptEpoch &&
              spellEyeCandy.animationMs < this.snapshot.spellEyeCandy.animationMs))
        )
          throw new Error('Authoritative spell EyeCandy catalog or Animation clock changed')
        const originalField = Object.getOwnPropertyDescriptor(snapshot, 'originalOverlays')
        if (originalField && !Object.hasOwn(originalField, 'value'))
          throw new Error('Original overlays must be own data')
        const originalOverlays = originalField ? readOriginalOverlayPresentation(originalField.value) : undefined
        if (this.snapshot && (this.snapshot.originalOverlays !== undefined) !== (originalOverlays !== undefined))
          throw new Error('Original overlay profile changed')
        if (originalOverlays) {
          const definition = spellEyeCandy?.catalog?.definitions.find(row => row.id === 902)
          if (
            !spellEyeCandy?.catalog ||
            !definition ||
            definition.scalePercent !== 100 ||
            definition.layers.length !== 2 ||
            originalOverlays.epoch !== snapshot.scriptEpoch ||
            originalOverlays.mapId !== snapshot.mapId ||
            originalOverlays.mapEpoch !== snapshot.mapEpoch ||
            originalOverlays.animationMs !== spellEyeCandy.animationMs ||
            originalOverlays.catalogIdentity !== spellEyeCandy.catalog.identity ||
            originalOverlays.lanes.some(lane => {
              const selected =
                lane.namespace === 'damage'
                  ? originalOverlays.damageCatalog?.definitions.find(row => row.id === lane.definitionId)
                  : spellEyeCandy.catalog!.definitions.find(row => row.id === (lane.definitionId ?? 902))
              return (
                !selected ||
                lane.frame >= selected.frameCount ||
                !spellEyeCandy.actors.some(
                  actor => actor.id === lane.actorId && actor.incarnation === lane.actorIncarnation,
                )
              )
            }) ||
            (this.snapshot?.originalOverlays &&
              this.snapshot.scriptEpoch === snapshot.scriptEpoch &&
              originalOverlays.sequence < this.snapshot.originalOverlays.sequence)
          ) {
            throw new Error('Original overlay state differs from its admitted snapshot')
          }
        }
        const positionField = Object.getOwnPropertyDescriptor(snapshot, 'positionPresentation')
        if (positionField && !Object.hasOwn(positionField, 'value'))
          throw new Error('Authoritative position presentation marker must be own data')
        const positionPresentation = positionField ? readPositionPresentationMarker(positionField.value) : undefined
        if (
          this.snapshot &&
          (this.snapshot.positionPresentation !== undefined) !== (positionPresentation !== undefined)
        )
          throw new Error('Authoritative position presentation profile changed')
        if (
          positionPresentation &&
          (positionPresentation.mapEpoch !== snapshot.mapEpoch ||
            positionPresentation.mapId !== snapshot.mapId ||
            (this.snapshot?.positionPresentation &&
              (this.snapshot.positionPresentation.worldId !== positionPresentation.worldId ||
                positionPresentation.positionEpoch < this.snapshot.positionPresentation.positionEpoch)))
        )
          throw new Error('Authoritative position presentation context differs from its snapshot')
        const floatingField = Object.getOwnPropertyDescriptor(snapshot, 'originalFloatingSpeech')
        if (floatingField && !Object.hasOwn(floatingField, 'value'))
          throw new Error('Original floating speech state must be own data')
        const originalFloatingSpeech = floatingField ? readOriginalFloatingSpeechState(floatingField.value) : undefined
        const previousSpeech = this.snapshot?.originalFloatingSpeech
        if (this.snapshot && (previousSpeech !== undefined) !== (originalFloatingSpeech !== undefined))
          throw new Error('Original floating speech profile changed')
        const speechReset =
          !!this.snapshot &&
          (snapshot.scriptEpoch !== this.snapshot.scriptEpoch ||
            snapshot.mapEpoch !== this.snapshot.mapEpoch ||
            snapshot.mapId !== this.snapshot.mapId)
        const rawFloatingFont = isRecord(floatingField?.value) ? floatingField.value.font : undefined
        const floatingFontFrozenSame =
          rawFloatingFont !== undefined &&
          rawFloatingFont !== null &&
          typeof rawFloatingFont === 'object' &&
          Object.isFrozen(rawFloatingFont) &&
          rawFloatingFont === this.lastFrozenRawFloatingFont
        if (
          originalFloatingSpeech &&
          (!isInteger(snapshot.mapEpoch) ||
            snapshot.mapEpoch < 1 ||
            (previousSpeech &&
              ((!floatingFontFrozenSame &&
                JSON.stringify(previousSpeech.font) !== JSON.stringify(originalFloatingSpeech.font)) ||
                (previousSpeech.sessionId !== originalFloatingSpeech.sessionId) !== speechReset)))
        )
          throw new Error('Original floating speech lifetime or font changed')
        if (
          (snapshot.creationRequired !== undefined && typeof snapshot.creationRequired !== 'boolean') ||
          (this.snapshot?.creationRequired !== undefined && snapshot.creationRequired === undefined)
        )
          throw new Error('Invalid authoritative creation phase')
        const managedNpcs = readManagedNpcSnapshot(snapshot.managedNpcs)
        const generatedNpcs = readGeneratedNpcSnapshot(snapshot.generatedNpcs)
        validateGeneratedNpcTimeline(generatedNpcs, this.snapshot?.generatedNpcs)
        const nativeItems = readNativeItemSnapshot(snapshot.nativeItems)
        const pickupField = Object.getOwnPropertyDescriptor(snapshot, 'nativePickupTargets')
        if (pickupField && !Object.hasOwn(pickupField, 'value'))
          throw new Error('Native pickup targets must be own data')
        const nativePickupTargets = readNativePickupTargets(
          pickupField?.value,
          nativeItems,
          snapshot.mapId as string,
          snapshot.mapEpoch as number | undefined,
        )
        if (this.snapshot?.nativePickupTargets !== undefined && nativePickupTargets === undefined)
          throw new Error('Native pickup target profile was omitted')
        validateNativeItemTimeline(
          nativeItems,
          this.snapshot?.nativeItems,
          snapshot.scriptEpoch,
          this.snapshot?.scriptEpoch,
          this.snapshot ? snapshot.revision : undefined,
          this.snapshot?.revision,
        )
        const nativeContainers = readNativeContainerSnapshot(snapshot.nativeContainers)
        validateNativeContainerTimeline(
          nativeContainers,
          this.snapshot?.nativeContainers,
          snapshot.scriptEpoch,
          this.snapshot?.scriptEpoch,
          this.snapshot ? snapshot.revision : undefined,
          this.snapshot?.revision,
        )
        const bloodField = Object.getOwnPropertyDescriptor(snapshot, 'nativeBlood')
        if (bloodField && !Object.hasOwn(bloodField, 'value')) throw new Error('Blood snapshot must be own data')
        const nativeBlood = readNativeBloodSnapshot(bloodField?.value)
        validateNativeBloodTimeline(
          nativeBlood,
          this.snapshot ? readNativeBloodSnapshot(this.snapshot.nativeBlood) : undefined,
          snapshot.scriptEpoch,
          this.snapshot?.scriptEpoch,
          this.snapshot ? snapshot.revision : undefined,
          this.snapshot?.revision,
        )
        if (generatedNpcs.objects.some(row => managedNpcs.objects.some(other => other.id === row.id)))
          throw new Error('Generated NPC also appeared in the static roster')
        const itemLifecycle = readItemLifecycleSnapshot(snapshot.itemLifecycle)
        const otherIds = new Set([
          ...managedNpcs.objects.map(row => row.id),
          ...generatedNpcs.objects.map(row => row.id),
          ...nativeItems.objects.map(row => row.id),
          ...itemLifecycle.objects.map(row => row.id),
        ])
        if (nativeContainers.objects.some(row => otherIds.has(row.id)))
          throw new Error('Native Container also appeared in an item or NPC roster')
        if (
          nativeBlood.objects.some(
            row => otherIds.has(row.id) || nativeContainers.objects.some(other => other.id === row.id),
          )
        )
          throw new Error('Blood also appeared in another authoritative roster')
        const npcs = snapshotNpcs(snapshot.npcs)
        const critterTerrain = readCritterTerrainSnapshot(
          snapshot.critterTerrain,
          publishedCritterTerrainIds({ actors: snapshot.actors, npcs, managedNpcs, generatedNpcs }),
        )
        const travel = readTravelSnapshot(
          snapshot.travel,
          typeof snapshot.mapId === 'string' ? snapshot.mapId : '',
          snapshot.mapEpoch,
        )
        const scriptTargets = readScriptUseTargets(snapshot.scriptTargets)
        const previousEpoch = this.snapshot?.mapEpoch
        if (
          previousEpoch !== undefined &&
          (!isInteger(snapshot.mapEpoch) ||
            snapshot.mapEpoch < previousEpoch ||
            (snapshot.mapEpoch === previousEpoch && snapshot.mapId !== this.snapshot?.mapId))
        )
          throw new Error('Authoritative map timeline regressed')
        const rawTravelMapIds = isRecord(snapshot.travel) ? snapshot.travel.mapIds : undefined
        const travelMapIdsFrozenSame =
          Array.isArray(rawTravelMapIds) &&
          Object.isFrozen(rawTravelMapIds) &&
          rawTravelMapIds === this.lastFrozenRawTravelMapIds
        if (
          this.snapshot?.travel &&
          travel &&
          !travelMapIdsFrozenSame &&
          JSON.stringify(this.snapshot.travel.mapIds) !== JSON.stringify(travel.mapIds)
        )
          throw new Error('Authoritative world registry changed')
        const combat = readCombatSnapshot(snapshot.combat)
        const resourceField = Object.getOwnPropertyDescriptor(snapshot, 'resources')
        if (resourceField && !Object.hasOwn(resourceField, 'value'))
          throw new Error('Canonical resources must be own data')
        const publicIds = new Set<string>([
          ...snapshot.actors.map(row => (isRecord(row) && typeof row.id === 'string' ? row.id : '')),
          ...npcs.map(row => row.id),
          ...managedNpcs.objects.map(row => row.id),
          ...generatedNpcs.objects.map(row => row.id),
          ...(combat?.actors.map(row => row.id) ?? []),
        ])
        const resources = readResourcesSnapshot(resourceField?.value, publicIds)
        validateResourcesTimeline(resources, this.snapshot?.resources)
        if (resources && this.resourceEpoch === resources.epoch)
          validateResourcesTimeline(resources, {
            epoch: this.resourceEpoch,
            clockMs: 0,
            sequence: 0,
            actors: [...this.resourceHistory.values()],
          })
        if (resources && combat)
          for (const actor of combat.actors) {
            const row = resources.actors.find(row => row.id === actor.id)
            if (
              row &&
              (row.hitPoints !== actor.health ||
                row.maxHitPoints !== actor.maxHealth ||
                row.fatiguePoints !== actor.fatigue ||
                row.maxFatigue !== actor.maxFatigue ||
                row.life !== actor.life)
            )
              throw new Error('Combat and canonical resources disagree')
          }
        if (scriptEyeCandy) {
          const publicActors = new Set([
            ...snapshot.actors.map(row => (isRecord(row) ? row.id : undefined)),
            ...npcs.map(row => row.id),
            ...(combat?.actors.map(row => row.id) ?? []),
          ])
          if (scriptEyeCandy.actors.some(row => !publicActors.has(row.id)))
            throw new Error('EyeCandy actor is absent from the public actor projection')
        }
        if (spellEyeCandy?.actors.some(row => !publicIds.has(row.id)))
          throw new Error('Spell EyeCandy actor is absent from the public actor projection')
        if (originalFloatingSpeech?.actors.some(row => !publicIds.has(row.id) || row.mapId !== snapshot.mapId))
          throw new Error('Original floating speech actor is absent from the public map projection')
        const floatingActors = speechReset ? new Map<string, string>() : new Map(this.floatingSpeechActors)
        for (const actor of originalFloatingSpeech?.actors ?? []) {
          const identity = JSON.stringify([actor.allocationId, actor.type, actor.prototypeId, actor.mapId]),
            previous = floatingActors.get(actor.id)
          if (previous !== undefined && previous !== identity)
            throw new Error('Original floating speech actor identity changed within its lifetime')
          floatingActors.set(actor.id, identity)
        }
        if (floatingActors.size > 128) throw new Error('Too many original floating speech actors')
        if (scriptEyeCandy?.catalog && spellEyeCandy?.catalog)
          readEyeCandyPlaybackState({ script: scriptEyeCandy, spell: spellEyeCandy })
        const previousCombat = this.snapshot?.combat
        if (
          previousCombat &&
          snapshot.mapEpoch === previousEpoch &&
          (!combat ||
            combat.epoch < previousCombat.epoch ||
            (combat.epoch === previousCombat.epoch && combat.clockMs < previousCombat.clockMs))
        )
          throw new Error('Authoritative combat timeline regressed')
        const validShortString = (v: unknown, max = 128): v is string =>
          typeof v === 'string' && v.length > 0 && v.length <= max && !/[\x00-\x1f\x7f]/.test(v)
        let actors = snapshot.actors
        for (let index = 0; index < snapshot.actors.length; index++) {
          const actor = snapshot.actors[index]
          if (!isRecord(actor)) throw new Error('Invalid authoritative actor')
          if (actor.playerId !== undefined && !validShortString(actor.playerId, 128))
            throw new Error('Invalid authoritative actor playerId')
          if (actor.displayName !== undefined && !validShortString(actor.displayName, 128))
            throw new Error('Invalid authoritative actor displayName')
          readActorAppearance(actor.appearance)
          const sourcePose = readActorSourcePose(actor)
          if (sourcePose !== undefined) {
            if (actors === snapshot.actors) actors = [...actors]
            actors[index] = { ...actor, sourcePose }
          }
        }
        if (snapshot.players !== undefined) {
          if (!Array.isArray(snapshot.players) || snapshot.players.length > 64)
            throw new Error('Invalid authoritative multiplayer roster')
          for (const p of snapshot.players) {
            if (
              !isRecord(p) ||
              !validShortString(p.playerId, 128) ||
              !validShortString(p.actorId, 128) ||
              !validShortString(p.displayName, 128) ||
              (p.role !== 'owner' && p.role !== 'player' && p.role !== 'observer') ||
              typeof p.connected !== 'boolean' ||
              !validShortString(p.mapId, 256) ||
              !Array.isArray(p.location) ||
              p.location.length !== 2 ||
              !p.location.every(Number.isSafeInteger)
            )
              throw new Error('Invalid authoritative multiplayer player record')
          }
        }
        if (this.snapshot && snapshot.scriptEpoch < this.snapshot.scriptEpoch)
          throw new Error('Authoritative script epoch regressed')
        if (!this.snapshot || snapshot.scriptEpoch > this.snapshot.scriptEpoch) {
          this.presentationQueue.length = 0
          this.presentationSequence = 0
          this.inventoryInvalidation = null
          this.inventoryInvalidationRevision = -1
          this.eyeCandyQueue.length = 0
          this.eyeCandySequence = 0
          this.eyeCandyLast = ''
          this.spellEyeCandyQueue.length = 0
          this.spellEyeCandySequence = 0
          this.spellEyeCandyLast = ''
          this.sharedEyeCandySequence = 0
          this.sharedEyeCandyLast = ''
          this.sharedEyeCandyPending.clear()
          this.eyeCandyRemovalQueue.length = 0
        }
        if (speechReset) this.clearOriginalFloatingSpeech()
        this.floatingSpeechActors = floatingActors
        if (resources) {
          if (this.resourceEpoch !== resources.epoch) this.resourceHistory.clear()
          this.resourceEpoch = resources.epoch
          for (const actor of resources.actors) this.resourceHistory.set(actor.id, actor)
          if (this.resourceHistory.size > 4096) throw new Error('Too many observed canonical resource actors')
        }
        this.lastFrozenRawScriptCatalog =
          rawScriptCatalog && typeof rawScriptCatalog === 'object' && Object.isFrozen(rawScriptCatalog)
            ? rawScriptCatalog
            : null
        this.lastFrozenRawSpellCatalog =
          rawSpellCatalog && typeof rawSpellCatalog === 'object' && Object.isFrozen(rawSpellCatalog)
            ? rawSpellCatalog
            : null
        this.lastFrozenRawFloatingFont =
          rawFloatingFont && typeof rawFloatingFont === 'object' && Object.isFrozen(rawFloatingFont)
            ? rawFloatingFont
            : null
        this.lastFrozenRawTravelMapIds =
          Array.isArray(rawTravelMapIds) && Object.isFrozen(rawTravelMapIds) ? rawTravelMapIds : null
        this.snapshot = {
          ...snapshot,
          ...(movementModes ? { movementModes } : {}),
          actors,
          managedNpcs,
          generatedNpcs,
          critterTerrain,
          nativeItems,
          ...(nativePickupTargets === undefined ? {} : { nativePickupTargets }),
          nativeContainers,
          ...(snapshot.nativeBlood === undefined ? {} : { nativeBlood }),
          itemLifecycle,
          ...(objectLights !== undefined ? { objectLights } : {}),
          ...(scriptEyeCandy ? { scriptEyeCandy } : {}),
          ...(spellEyeCandy ? { spellEyeCandy } : {}),
          ...(originalOverlays ? { originalOverlays } : {}),
          ...(positionPresentation ? { positionPresentation } : {}),
          ...(originalFloatingSpeech ? { originalFloatingSpeech } : {}),
          npcs,
          scriptTargets,
          ...(combat ? { combat } : {}),
          ...(resources ? { resources } : {}),
          ...(travel ? { travel } : {}),
        } as unknown as AuthoritySnapshot
        rendererProfile.flow('end', this.snapshot.scriptEpoch, this.snapshot.revision)
        this.onSnapshot(this.snapshot)
        this.flushScriptedConversations()
        this.flushInventoryInvalidation()
        this.flushTownmap()
        this.flushPresentation()
        this.flushScriptEyeCandy()
        this.flushSpellEyeCandy()
        this.flushOriginalFloatingSpeech()
      } catch (error) {
        this.fail(error instanceof Error ? error : new Error(errorMessage(error)))
      }
    } finally {
      rendererProfile.end(profileSpan)
    }
  }

  private clearOriginalFloatingSpeech(): void {
    this.floatingSpeechQueue.length = 0
    this.floatingSpeechSequence = 0
    this.floatingSpeechRevision = -1
    this.floatingSpeechFingerprints.clear()
    this.floatingSpeechActors.clear()
  }
  receiveScriptedConversation(value: unknown): void {
    if (this.closed) return
    try {
      const event = readScriptedConversationEvent(value)
      if (!this.conversationConnectionId) {
        if (this.scriptedConversationQueue.length >= 4) throw Error('Too many pending private conversations')
        this.scriptedConversationQueue.push(event)
        return
      }
      if (this.conversationConnectionId && event.connectionId !== this.conversationConnectionId) return
      const fingerprint = JSON.stringify(event)
      if (event.sequence === this.scriptedConversationSequence) {
        if (fingerprint !== this.scriptedConversationFingerprint)
          throw Error('Conflicting private conversation sequence')
        return
      }
      if (event.sequence < this.scriptedConversationSequence) return
      this.scriptedConversationSequence = event.sequence
      this.scriptedConversationFingerprint = fingerprint
      if (this.scriptedConversationQueue.length >= 4) throw Error('Too many pending private conversations')
      this.scriptedConversationQueue.push(event)
      this.flushScriptedConversations()
    } catch (error) {
      this.fail(error instanceof Error ? error : new Error(errorMessage(error)))
    }
  }
  private flushScriptedConversations(): void {
    if (this.closed || !this.snapshot || !this.conversationConnectionId || !this.actorId) return
    while (this.scriptedConversationQueue.length) {
      const event = this.scriptedConversationQueue[0]!,
        snapshot = this.snapshot
      if (
        event.connectionId !== this.conversationConnectionId ||
        event.actorId !== this.actorId ||
        event.scriptEpoch < snapshot.scriptEpoch ||
        event.revision < snapshot.mutationRevision ||
        (event.mapEpoch !== undefined && snapshot.mapEpoch !== undefined && event.mapEpoch < snapshot.mapEpoch)
      ) {
        this.scriptedConversationQueue.shift()
        continue
      }
      if (
        event.revision > snapshot.revision ||
        event.scriptEpoch > snapshot.scriptEpoch ||
        (event.mapEpoch !== snapshot.mapEpoch &&
          event.mapEpoch !== undefined &&
          snapshot.mapEpoch !== undefined &&
          event.mapEpoch > snapshot.mapEpoch)
      )
        return
      if (event.mapId !== snapshot.mapId || event.mapEpoch !== snapshot.mapEpoch) {
        this.scriptedConversationQueue.shift()
        continue
      }
      this.scriptedConversationQueue.shift()
      this.onScriptedConversation?.(event)
    }
  }
  /** Receipt time is a local, unpaused wall-presentation clock. Queueing for a
   * snapshot or font must not restart the line's lifetime. It is not wire data. */
  receiveOriginalFloatingSpeech(value: unknown): void {
    if (this.closed) return
    try {
      const receivedAtMs = this.presentationNow(),
        event = readOriginalFloatingSpeechEnvelope(value),
        snapshot = this.snapshot
      if (!Number.isInteger(receivedAtMs) || receivedAtMs < 0 || receivedAtMs > 0xffffffff)
        throw new Error('Original floating speech receipt clock is invalid')
      if (!snapshot?.originalFloatingSpeech || !this.onOriginalFloatingSpeech)
        throw new Error('Original floating speech channel has no admitted source profile')
      if (event.scriptEpoch < snapshot.scriptEpoch || event.mapEpoch < (snapshot.mapEpoch ?? 0)) return
      if (
        event.scriptEpoch !== snapshot.scriptEpoch ||
        event.mapEpoch !== snapshot.mapEpoch ||
        event.mapId !== snapshot.mapId
      )
        throw new Error('Original floating speech arrived before its snapshot context')
      if (event.sessionId !== snapshot.originalFloatingSpeech.sessionId) return
      const lines = event.lines.filter(line => {
        const fingerprint = JSON.stringify(line),
          previous = this.floatingSpeechFingerprints.get(line.sequence)
        if (previous !== undefined && previous !== fingerprint)
          throw new Error('Original floating speech sequence reused')
        if (line.sequence <= this.floatingSpeechSequence) return false
        return true
      })
      if (!lines.length) return
      if (event.revision < this.floatingSpeechRevision) throw new Error('Original floating speech revision regressed')
      if (this.floatingSpeechQueue.reduce((count, row) => count + row.event.lines.length, 0) + lines.length > 256)
        throw new Error('Too many pending original floating speech lines')
      for (const line of lines) this.floatingSpeechFingerprints.set(line.sequence, JSON.stringify(line))
      while (this.floatingSpeechFingerprints.size > 256)
        this.floatingSpeechFingerprints.delete(this.floatingSpeechFingerprints.keys().next().value!)
      this.floatingSpeechSequence = lines.at(-1)!.sequence
      this.floatingSpeechRevision = event.revision
      this.floatingSpeechQueue.push({ event: Object.freeze({ ...event, lines: Object.freeze(lines) }), receivedAtMs })
      this.flushOriginalFloatingSpeech()
    } catch (error) {
      this.fail(error instanceof Error ? error : new Error(errorMessage(error)))
    }
  }
  private flushOriginalFloatingSpeech(): void {
    while (!this.closed && this.snapshot && this.floatingSpeechQueue.length) {
      const { event, receivedAtMs } = this.floatingSpeechQueue[0]!,
        snapshot = this.snapshot
      if (event.revision > snapshot.revision) return
      this.floatingSpeechQueue.shift()
      if (
        event.sessionId !== snapshot.originalFloatingSpeech?.sessionId ||
        event.scriptEpoch !== snapshot.scriptEpoch ||
        event.mapEpoch !== snapshot.mapEpoch ||
        event.mapId !== snapshot.mapId
      )
        continue
      const actors = new Map(snapshot.originalFloatingSpeech.actors.map(actor => [actor.id, actor]))
      const lines = event.lines.filter(line => {
        const current = actors.get(line.actor.id)
        if (!current || current.allocationId !== line.actor.allocationId) {
          if (event.revision === snapshot.revision)
            throw new Error('Original floating speech line lacks its snapshot actor allocation')
          return false // A newer snapshot may have retired this speaker.
        }
        if (event.revision === snapshot.revision && JSON.stringify(current) !== JSON.stringify(line.actor))
          throw new Error('Original floating speech line pose differs from its snapshot')
        return true
      })
      if (lines.length)
        this.onOriginalFloatingSpeech?.(Object.freeze({ ...event, lines: Object.freeze(lines) }), receivedAtMs)
    }
  }

  receiveScriptEyeCandy(value: unknown): void {
    if (this.closed) return
    try {
      const event = readScriptEyeCandyEvent(value),
        snapshot = this.snapshot
      if (!snapshot?.scriptEyeCandy?.catalog || !this.onScriptEyeCandy)
        throw new Error('EyeCandy channel has no admitted source profile')
      if (
        event.epoch < snapshot.scriptEpoch ||
        (event.mapEpoch !== undefined && snapshot.mapEpoch !== undefined && event.mapEpoch < snapshot.mapEpoch)
      )
        return
      if (
        event.epoch !== snapshot.scriptEpoch ||
        event.mapId !== snapshot.mapId ||
        event.mapEpoch !== snapshot.mapEpoch ||
        event.catalogIdentity !== snapshot.scriptEyeCandy.catalog.identity
      )
        throw new Error('EyeCandy event arrived before its snapshot context')
      if (snapshot.spellEyeCandy?.catalog || event.overlaySlots) {
        this.receiveSharedEyeCandy({ namespace: 'script', event })
        return
      }
      if (this.sharedEyeCandySequence || this.sharedEyeCandyPending.size)
        throw new Error('Shared EyeCandy requires authoritative overlay slots')
      if (event.sequence < this.eyeCandySequence) return
      const fingerprint = JSON.stringify(event)
      if (event.sequence === this.eyeCandySequence) {
        if (fingerprint !== this.eyeCandyLast) throw new Error('EyeCandy sequence reused')
        return
      }
      if (this.eyeCandyQueue.length >= 1000) throw new Error('Too many pending EyeCandy events')
      this.eyeCandySequence = event.sequence
      this.eyeCandyLast = fingerprint
      this.eyeCandyQueue.push(event)
      this.flushScriptEyeCandy()
    } catch (error) {
      this.fail(error instanceof Error ? error : new Error(errorMessage(error)))
    }
  }
  private flushScriptEyeCandy(): void {
    this.flushEyeCandy()
  }
  private receiveSharedEyeCandy(action: EyeCandyPlaybackAction): void {
    const { namespace: scope, event } = action
    if (action.namespace !== 'overlay' && !action.event.overlaySlots)
      throw new Error('Shared EyeCandy requires authoritative overlay slots')
    const fingerprint = scope + '\x00' + JSON.stringify(event)
    if (event.sequence < this.sharedEyeCandySequence) return
    if (event.sequence === this.sharedEyeCandySequence) {
      if (fingerprint !== this.sharedEyeCandyLast) throw new Error('Shared EyeCandy sequence reused')
      return
    }
    const previous = this.sharedEyeCandyPending.get(event.sequence)
    if (previous !== undefined) {
      if (previous !== fingerprint) throw new Error('Shared EyeCandy sequence reused')
      return
    }
    if (this.eyeCandyQueue.length + this.spellEyeCandyQueue.length + this.eyeCandyRemovalQueue.length >= 1000)
      throw new Error('Too many pending shared EyeCandy events')
    this.sharedEyeCandyPending.set(event.sequence, fingerprint)
    if (action.namespace === 'overlay') {
      this.eyeCandyRemovalQueue.push(action.event)
      this.eyeCandyRemovalQueue.sort((a, b) => a.sequence - b.sequence)
    } else {
      const queue = action.namespace === 'script' ? this.eyeCandyQueue : this.spellEyeCandyQueue
      queue.push(action.event)
      queue.sort((a, b) => a.sequence - b.sequence)
    }
    this.flushEyeCandy()
  }
  /** Queued snapshots may release both namespaces together. Preserve the
   * authority's one global order across the two socket event names. */
  private flushEyeCandy(): void {
    while (!this.closed && this.snapshot) {
      const heads: EyeCandyPlaybackAction[] = []
      if (this.eyeCandyQueue[0]) heads.push({ namespace: 'script', event: this.eyeCandyQueue[0] })
      if (this.spellEyeCandyQueue[0]) heads.push({ namespace: 'spell', event: this.spellEyeCandyQueue[0] })
      if (this.eyeCandyRemovalQueue[0]) heads.push({ namespace: 'overlay', event: this.eyeCandyRemovalQueue[0] })
      if (!heads.length) return
      const action = heads.sort((a, b) => a.event.sequence - b.event.sequence)[0]!,
        { namespace: scope, event } = action
      if (event.revision > this.snapshot.revision) return
      if (scope === 'overlay') this.eyeCandyRemovalQueue.shift()
      else if (scope === 'script') this.eyeCandyQueue.shift()
      else this.spellEyeCandyQueue.shift()
      this.sharedEyeCandyPending.delete(event.sequence)
      if (
        event.epoch === this.snapshot.scriptEpoch &&
        event.mapId === this.snapshot.mapId &&
        event.mapEpoch === this.snapshot.mapEpoch
      ) {
        if (
          action.namespace === 'overlay' ||
          action.event.overlaySlots ||
          (this.snapshot.scriptEyeCandy?.catalog && this.snapshot.spellEyeCandy?.catalog)
        ) {
          if (action.namespace !== 'overlay' && !action.event.overlaySlots)
            throw new Error('Shared EyeCandy requires authoritative overlay slots')
          if (event.sequence <= this.sharedEyeCandySequence)
            throw new Error('Shared EyeCandy sequence reused or regressed')
          this.sharedEyeCandySequence = event.sequence
          this.sharedEyeCandyLast = scope + '\x00' + JSON.stringify(event)
        }
        if (action.namespace === 'overlay') {
          const state = this.snapshot.scriptEyeCandy?.catalog
            ? this.snapshot.scriptEyeCandy
            : this.snapshot.spellEyeCandy
          if (
            !state?.actors.some(actor => actor.id === event.actorId && actor.incarnation === event.actorIncarnation) ||
            action.event.animationMs > state.animationMs
          )
            throw new Error('Overlay removal actor or clock differs from its snapshot')
          this.onEyeCandyRemoval?.(action.event)
        } else if (action.namespace === 'script') this.onScriptEyeCandy?.(action.event)
        else this.onSpellEyeCandy?.(action.event)
      }
    }
  }

  receiveSpellEyeCandy(value: unknown): void {
    if (this.closed) return
    try {
      const event = readSpellEyeCandyEvent(value),
        snapshot = this.snapshot
      if (!snapshot?.spellEyeCandy?.catalog || !this.onSpellEyeCandy)
        throw new Error('Spell EyeCandy channel has no admitted source profile')
      if (
        event.epoch < snapshot.scriptEpoch ||
        (event.mapEpoch !== undefined && snapshot.mapEpoch !== undefined && event.mapEpoch < snapshot.mapEpoch)
      )
        return
      if (
        event.epoch !== snapshot.scriptEpoch ||
        event.mapId !== snapshot.mapId ||
        event.mapEpoch !== snapshot.mapEpoch ||
        event.catalogIdentity !== snapshot.spellEyeCandy.catalog.identity
      )
        throw new Error('Spell EyeCandy event arrived before its snapshot context')
      if (snapshot.scriptEyeCandy?.catalog || event.overlaySlots) {
        this.receiveSharedEyeCandy({ namespace: 'spell', event })
        return
      }
      if (this.sharedEyeCandySequence || this.sharedEyeCandyPending.size)
        throw new Error('Shared EyeCandy requires authoritative overlay slots')
      if (event.sequence < this.spellEyeCandySequence) return
      const fingerprint = JSON.stringify(event)
      if (event.sequence === this.spellEyeCandySequence) {
        if (fingerprint !== this.spellEyeCandyLast) throw new Error('EyeCandy sequence reused')
        return
      }
      if (this.spellEyeCandyQueue.length >= 1000) throw new Error('Too many pending Spell EyeCandy events')
      this.spellEyeCandySequence = event.sequence
      this.spellEyeCandyLast = fingerprint
      this.spellEyeCandyQueue.push(event)
      this.flushSpellEyeCandy()
    } catch (error) {
      this.fail(error instanceof Error ? error : new Error(errorMessage(error)))
    }
  }
  private flushSpellEyeCandy(): void {
    this.flushEyeCandy()
  }
  receiveEyeCandyRemoval(value: unknown): void {
    if (this.closed) return
    try {
      const event = readEyeCandyRemovalEvent(value),
        snapshot = this.snapshot
      if (
        !snapshot ||
        !this.onEyeCandyRemoval ||
        (!snapshot.scriptEyeCandy?.catalog && !snapshot.spellEyeCandy?.catalog)
      )
        throw new Error('Overlay removal channel has no admitted source profile')
      if (
        event.epoch < snapshot.scriptEpoch ||
        (event.mapEpoch !== undefined && snapshot.mapEpoch !== undefined && event.mapEpoch < snapshot.mapEpoch)
      )
        return
      if (
        event.epoch !== snapshot.scriptEpoch ||
        event.mapId !== snapshot.mapId ||
        event.mapEpoch !== snapshot.mapEpoch
      )
        throw new Error('Overlay removal arrived before its snapshot context')
      if (this.eyeCandySequence || this.spellEyeCandySequence)
        throw new Error('Overlay removals cannot join a legacy unassigned slot stream')
      this.receiveSharedEyeCandy({ namespace: 'overlay', event })
    } catch (error) {
      this.fail(error instanceof Error ? error : new Error(errorMessage(error)))
    }
  }

  receivePosition(value: unknown): void {
    if (this.closed) return
    try {
      const event = readPositionPresentationEvent(value),
        marker = this.snapshot?.positionPresentation
      if (!this.actorId) throw new Error('Position presentation channel has no current owner session')
      if (!marker || !this.onPosition) throw new Error('Position presentation channel has no admitted client profile')
      if (event.worldId !== marker.worldId || event.positionEpoch < marker.positionEpoch) return
      if (event.positionEpoch !== marker.positionEpoch)
        throw new Error('Position presentation session arrived before its snapshot marker')
      this.onPosition(event)
    } catch (error) {
      this.fail(error instanceof Error ? error : new Error(errorMessage(error)))
    }
  }

  acknowledgePosition(value: unknown): void {
    const acknowledgement = readPositionPresentationAcknowledgement(value),
      marker = this.snapshot?.positionPresentation
    if (
      this.closed ||
      !this.actorId ||
      !this.socket?.connected ||
      !marker ||
      !samePositionPresentationSession(acknowledgement, marker)
    )
      throw new Error('Position presentation acknowledgement has no current owner session')
    this.socket.emit('authority:position-ack', acknowledgement)
  }

  receivePresentation(value: unknown): void {
    if (this.closed) return
    try {
      const event = readAuthorityPresentation(value)
      if (!this.snapshot || event.epoch !== this.snapshot.scriptEpoch || event.sequence <= this.presentationSequence)
        return
      if (event.type === 'written' && event.targetId !== this.actorId)
        throw Error('Written presentation belongs to another player')
      this.presentationSequence = event.sequence
      this.presentationQueue.push(event)
      if (this.presentationQueue.length > 64) throw new Error('Too many pending script presentations')
      this.flushPresentation()
    } catch (error) {
      this.fail(error instanceof Error ? error : new Error(errorMessage(error)))
    }
  }

  private flushPresentation(): void {
    while (!this.closed && this.snapshot && this.presentationQueue.length) {
      const next = this.presentationQueue[0]
      if (next.revision > this.snapshot.revision) return
      this.presentationQueue.shift()
      if (
        next.epoch === this.snapshot.scriptEpoch &&
        (next.type !== 'written' ||
          (next.mapId === this.snapshot.mapId && next.mapEpoch === (this.snapshot.mapEpoch ?? 1)))
      )
        this.onPresentation?.(next)
    }
  }

  receiveInventoryInvalidated(value: unknown): void {
    if (this.closed) return
    try {
      const keys = ['version', 'epoch', 'revision']
      if (
        !isRecord(value) ||
        Object.keys(value).length !== keys.length ||
        !keys.every(key => Object.hasOwn(value, key)) ||
        value.version !== AUTHORITY_PROTOCOL_VERSION ||
        !isInteger(value.epoch) ||
        value.epoch < 1 ||
        !isInteger(value.revision) ||
        value.revision < 0
      ) {
        throw new Error('Invalid authoritative inventory invalidation')
      }
      if (
        !this.snapshot ||
        value.epoch !== this.snapshot.scriptEpoch ||
        value.revision <= this.inventoryInvalidationRevision
      )
        return
      this.inventoryInvalidationRevision = value.revision
      // Only the newest invalidation is needed. Defer it until its committed
      // snapshot is accepted, and never retain caller-owned packet objects.
      this.inventoryInvalidation = { version: AUTHORITY_PROTOCOL_VERSION, epoch: value.epoch, revision: value.revision }
      this.flushInventoryInvalidation()
    } catch (error) {
      this.fail(error instanceof Error ? error : new Error(errorMessage(error)))
    }
  }

  private flushInventoryInvalidation(): void {
    const event = this.inventoryInvalidation
    if (this.closed || !this.snapshot || !event || event.revision > this.snapshot.revision) return
    this.inventoryInvalidation = null
    if (event.epoch === this.snapshot.scriptEpoch) this.onInventoryInvalidated?.(event)
  }

  receiveTownmap(value: unknown): void {
    if (this.closed) return
    try {
      const event = readTownmapInvalidation(value)
      if (event.actorId !== this.actorId) throw new Error('Townmap invalidation belongs to another character')
      const previous = this.townmapLast
      if (
        previous &&
        (event.epoch < previous.epoch ||
          (event.epoch === previous.epoch &&
            (event.mapEpoch < previous.mapEpoch ||
              (event.mapEpoch === previous.mapEpoch && event.revision <= previous.revision))))
      )
        return
      this.townmapLast = event
      this.townmapInvalidation = event
      this.flushTownmap()
    } catch (error) {
      this.fail(error instanceof Error ? error : new Error(errorMessage(error)))
    }
  }
  private flushTownmap(): void {
    const event = this.townmapInvalidation,
      frame = this.snapshot
    if (this.closed || !event || !frame) return
    if (event.epoch < frame.scriptEpoch || (frame.mapEpoch !== undefined && event.mapEpoch < frame.mapEpoch)) {
      this.townmapInvalidation = null
      return
    }
    if (
      event.epoch > frame.scriptEpoch ||
      event.revision > frame.revision ||
      (frame.mapEpoch !== undefined && event.mapEpoch > frame.mapEpoch)
    )
      return
    this.townmapInvalidation = null
    if (event.mapId === frame.mapId) this.onTownmap?.(event)
  }

  async move(actorId: string, target: number[], runRequested?: boolean) {
    if (runRequested !== undefined && typeof runRequested !== 'boolean') throw new Error('Run request must be boolean')
    if (runRequested !== undefined && (!this.snapshot || !readSnapshotMovementModes(this.snapshot)))
      throw new Error('Run requests are unavailable in this session')
    return this.command(actorId, 'move', {
      target,
      ...(runRequested === undefined ? {} : { runRequested }),
    }) as Promise<MovementAck>
  }

  async use(actorId: string, targetId: string) {
    return this.command(actorId, 'use', { targetId }) as Promise<MovementAck>
  }

  async inspect(actorId: string, targetId: string) {
    return this.command(actorId, 'inspect', { targetId })
  }

  async examine(actorId: string, targetId: string | null) {
    const scriptEpoch = this.snapshot?.scriptEpoch
    if (!isInteger(scriptEpoch) || scriptEpoch < 1) throw new Error('Examine has no current authoritative script epoch')
    return this.command(actorId, 'examine', { targetId, scriptEpoch })
  }

  async inventory(actorId: string) {
    return this.command(actorId, 'inventory', {})
  }
  async travel(actorId: string, targetId: string, expectedRevision: number) {
    return this.command(actorId, 'travel', { targetId, expectedRevision })
  }
  async combat(actorId: string) {
    return this.command(actorId, 'combat', {})
  }
  private sourceCombatLifetime(actorId: string): { scriptEpoch?: number } {
    return this.snapshot?.actors?.find(actor => actor.id === actorId)?.sourcePose
      ? { scriptEpoch: this.snapshot.scriptEpoch }
      : {}
  }
  async attack(actorId: string, targetId: string, expectedRevision: number) {
    return this.command(actorId, 'attack', { targetId, expectedRevision, ...this.sourceCombatLifetime(actorId) })
  }
  async cancelAttack(actorId: string, expectedRevision: number) {
    return this.command(actorId, 'cancel-attack', { expectedRevision, ...this.sourceCombatLifetime(actorId) })
  }

  async equip(actorId: string, itemId: string, slot: EquipmentSlot, expectedRevision: number) {
    return this.command(actorId, 'equip', { itemId, slot, expectedRevision })
  }
  async unequip(actorId: string, slot: EquipmentSlot, expectedRevision: number) {
    return this.command(actorId, 'unequip', { slot, expectedRevision })
  }
  async combatMode(actorId: string, enabled: boolean, expectedRevision: number) {
    return this.command(actorId, 'combat-mode', { enabled, expectedRevision, ...this.sourceCombatLifetime(actorId) })
  }

  async take(actorId: string, targetId: string, itemId: string, expectedRevision: number) {
    return this.command(actorId, 'take', { targetId, itemId, expectedRevision })
  }

  async takeAll(actorId: string, targetId: string, expectedRevision: number) {
    return this.command(actorId, 'take-all', { targetId, expectedRevision })
  }

  async put(actorId: string, targetId: string, itemId: string, expectedRevision: number) {
    return this.command(actorId, 'put', { targetId, itemId, expectedRevision })
  }

  async pickup(actorId: string, targetId: string, expectedRevision: number) {
    return this.command(actorId, 'pickup', { targetId, expectedRevision })
  }

  async drop(actorId: string, itemId: string, expectedRevision: number, quantity?: number) {
    if (quantity !== undefined && (!Number.isInteger(quantity) || quantity < 1 || quantity > 0x7fffffff))
      throw new Error('Invalid Gold drop amount')
    return this.command(actorId, 'drop', { itemId, expectedRevision, ...(quantity === undefined ? {} : { quantity }) })
  }

  async useItem(actorId: string, itemId: string, targetId: string, expectedRevision: number) {
    const scriptEpoch = this.snapshot?.scriptEpoch
    if (!isInteger(scriptEpoch) || scriptEpoch < 1)
      throw new Error('Item Use has no current authoritative script epoch')
    if (
      typeof itemId !== 'string' ||
      !itemId ||
      itemId.length > 1024 ||
      typeof targetId !== 'string' ||
      !targetId ||
      targetId.length > 1024 ||
      !isInteger(expectedRevision) ||
      expectedRevision < 0
    )
      throw new Error('Invalid held item-use intention')
    return this.command(actorId, 'use-item', { itemId, targetId, expectedRevision, scriptEpoch })
  }

  conversationOwnerIdentity(): string | null {
    return !this.closed && this.socket?.connected ? this.conversationConnectionId : null
  }

  async talk(actorId: string, targetId: string) {
    return this.command(actorId, 'talk', { targetId })
  }

  async reply(actorId: string, targetId: string, conversationId: string, optionId: string, expectedRevision: number) {
    return this.command(actorId, 'reply', { targetId, conversationId, optionId, expectedRevision })
  }

  async closeConversation(actorId: string, targetId: string, conversationId: string) {
    return this.command(actorId, 'close-conversation', { targetId, conversationId })
  }

  async closeMerchant(actorId: string, targetId: string, sessionId: string) {
    return this.command(actorId, 'close-merchant', { targetId, sessionId })
  }

  async buyMerchant(actorId: string, targetId: string, sessionId: string, offerId: string, expectedRevision: number) {
    return this.command(actorId, 'buy-merchant', { targetId, sessionId, offerId, expectedRevision })
  }

  async sellMerchant(actorId: string, targetId: string, sessionId: string, offerId: string, expectedRevision: number) {
    return this.command(actorId, 'sell-merchant', { targetId, sessionId, offerId, expectedRevision })
  }

  async journal(actorId: string) {
    return this.command(actorId, 'journal', {})
  }
  async townmap(actorId: string, townmapId?: number) {
    return this.command(actorId, 'townmap', townmapId === undefined ? {} : { townmapId })
  }
  async companions(actorId: string) {
    return this.command(actorId, 'companions', {})
  }
  async companionOrder(actorId: string, targetId: string, order: CompanionOrder, expectedRevision: number) {
    return this.command(actorId, 'companion-order', { targetId, order, expectedRevision })
  }

  async creation(actorId: string) {
    return this.command(actorId, 'creation', {})
  }
  async previewCharacter(actorId: string, build: CreationBuild) {
    return this.command(actorId, 'preview-character', { build })
  }
  async createCharacter(actorId: string, build: CreationBuild, expectedRevision: number) {
    return this.command(actorId, 'create-character', { build, expectedRevision })
  }

  async character(actorId: string) {
    return this.command(actorId, 'character', {})
  }
  async schematics(actorId: string) {
    return this.command(actorId, 'schematics', {})
  }
  async craft(actorId: string, schematicId: number, expectedRevision: number) {
    const scriptEpoch = this.snapshot?.scriptEpoch
    if (!isInteger(scriptEpoch) || scriptEpoch < 1)
      throw new Error('Crafting has no current authoritative script epoch')
    if (
      !isInteger(schematicId) ||
      schematicId < 2000 ||
      schematicId >= 6000 ||
      !isInteger(expectedRevision) ||
      expectedRevision < 0
    )
      throw new Error('Invalid schematic crafting intention')
    return this.command(actorId, 'craft', { schematicId, expectedRevision, scriptEpoch })
  }

  async buyAttribute(actorId: string, statId: string, expectedRevision: number) {
    return this.command(actorId, 'buy-attribute', { statId, expectedRevision })
  }

  async buySkill(actorId: string, skillId: string, expectedRevision: number) {
    return this.command(actorId, 'buy-skill', { skillId, expectedRevision })
  }
  async learnDiscipline(actorId: string, disciplineId: string, expectedRevision: number) {
    return this.command(actorId, 'learn-discipline', { disciplineId, expectedRevision })
  }

  async save(actorId: string) {
    return this.command(actorId, 'save', {})
  }

  async load(actorId: string) {
    return this.command(actorId, 'load', {})
  }

  async pause(actorId: string) {
    return this.command(actorId, 'pause', {})
  }

  async resume(actorId: string) {
    return this.command(actorId, 'resume', {})
  }

  async command(actorId: string, type: string, intention: Record<string, unknown>): Promise<CommandAck> {
    if (this.closed || !this.socket?.connected) throw new Error('Local server is not connected')
    const id = this.nextId++
    const mapEpoch = this.snapshot?.mapEpoch,
      mapId = this.snapshot?.mapId
    const timeout =
      type === 'save' ||
      type === 'load' ||
      type === 'overland-travel' ||
      type === 'fast-travel' ||
      type === 'stream-sector'
        ? AUTHORITY_CHECKPOINT_TIMEOUT_MS
        : AUTHORITY_COMMAND_TIMEOUT_MS
    const result: unknown = await this.wait(() =>
      this.socket.timeout(timeout).emitWithAck('authority:command', {
        version: AUTHORITY_PROTOCOL_VERSION,
        id,
        actorId,
        type,
        ...intention,
        ...(mapEpoch === undefined ? {} : { mapEpoch }),
      }),
    )
    if (!isRecord(result) || !result.ok) {
      const message = isRecord(result) ? result.message || result.reason : undefined
      const error = Object.assign(new Error(typeof message === 'string' ? message : 'The server rejected the action'), {
        code: isRecord(result) ? result.code : undefined,
      })
      // Only a complete, current trade rejection may attest that rollback
      // preserved this private offer. Transport errors and unverified rejection
      // objects must never revive stock or authorize an automatic retry.
      if (
        (type === 'buy-merchant' || type === 'sell-merchant') &&
        isRecord(result) &&
        result.ok === false &&
        result.version === AUTHORITY_PROTOCOL_VERSION &&
        result.id === id &&
        result.merchantUnchanged === true &&
        isInteger(result.revision) &&
        result.revision >= 0 &&
        (mapEpoch === undefined ||
          (result.mapEpoch === mapEpoch && result.mapId === mapId && this.snapshot?.mapEpoch === mapEpoch))
      ) {
        Object.assign(error, { merchantUnchanged: true, revision: result.revision })
      }
      throw error
    }
    if (result.version !== AUTHORITY_PROTOCOL_VERSION || result.id !== id)
      throw new Error('Local server acknowledged a different command or protocol')
    if (
      mapEpoch !== undefined &&
      (!isInteger(result.mapEpoch) ||
        result.mapEpoch < mapEpoch ||
        !travelMapId(result.mapId) ||
        (result.mapEpoch === mapEpoch && result.mapId !== mapId))
    )
      throw new Error('Local server supplied invalid command map identity')
    if (
      mapEpoch !== undefined &&
      (this.snapshot?.mapEpoch ?? mapEpoch) > mapEpoch &&
      !['travel', 'load', 'move', 'use'].includes(type)
    ) {
      throw Object.assign(new Error('Command response belongs to a departed map'), { code: 'STALE_MAP' })
    }
    return result as unknown as CommandAck
  }

  // Socket.IO acknowledgement timeouts are independent of component teardown.
  // Cancel every outstanding await immediately, including a connection that has
  // not emitted connect/connect_error yet, and consume any late acknowledgement.
  wait<T>(operation: () => Promise<T>): Promise<T> {
    if (this.closed) return Promise.reject(this.closeError)
    return new Promise<T>((resolve, reject) => {
      const pending = { reject }
      this.pending.add(pending)
      try {
        Promise.resolve(operation()).then(
          value => {
            if (!this.pending.delete(pending)) return
            if (this.closed) reject(this.closeError)
            else resolve(value)
          },
          error => {
            if (this.pending.delete(pending)) reject(error)
          },
        )
      } catch (error) {
        this.pending.delete(pending)
        reject(error)
      }
    })
  }

  setNetworkImpairmentPreset(preset: NetworkImpairmentPresetName, seed?: number): boolean {
    const udpSocket = this.socket as unknown as {
      setNetworkImpairmentPreset?: (p: NetworkImpairmentPresetName, s?: number) => void
    } | null
    if (!udpSocket?.setNetworkImpairmentPreset) return false
    udpSocket.setNetworkImpairmentPreset(preset, seed)
    return true
  }

  setNetworkImpairmentConfig(config: NetworkImpairmentConfig): boolean {
    const udpSocket = this.socket as unknown as {
      setNetworkImpairmentConfig?: (c: NetworkImpairmentConfig) => void
    } | null
    if (!udpSocket?.setNetworkImpairmentConfig) return false
    udpSocket.setNetworkImpairmentConfig(config)
    return true
  }

  getNetworkImpairmentStats(): NetworkImpairmentStats | null {
    const udpSocket = this.socket as unknown as {
      getNetworkImpairmentStats?: () => NetworkImpairmentStats
    } | null
    return udpSocket?.getNetworkImpairmentStats ? udpSocket.getNetworkImpairmentStats() : null
  }

  getUdpTransportStats(): UdpTransportStats | null {
    const udpSocket = this.socket as unknown as {
      getStats?: () => UdpTransportStats
    } | null
    return udpSocket?.getStats ? udpSocket.getStats() : null
  }

  fail(error: Error) {
    if (this.closed) return
    this.close(error)
    this.onError(error)
  }

  close(error = new Error('Local authority client closed')) {
    this.scriptedConversationQueue.length = 0
    this.conversationConnectionId = null
    if (this.closed) return
    this.closed = true
    this.presentationQueue.length = 0
    this.eyeCandyQueue.length = 0
    this.eyeCandyLast = ''
    this.spellEyeCandyQueue.length = 0
    this.spellEyeCandyLast = ''
    this.eyeCandyRemovalQueue.length = 0
    this.sharedEyeCandyPending.clear()
    this.sharedEyeCandyLast = ''
    this.clearOriginalFloatingSpeech()
    this.resourceHistory.clear()
    this.resourceEpoch = 0
    this.inventoryInvalidation = null
    this.townmapInvalidation = null
    this.townmapLast = undefined
    this.closeError = error
    for (const pending of this.pending) pending.reject(error)
    this.pending.clear()
    this.socket?.removeAllListeners()
    this.socket?.disconnect()
  }
}
