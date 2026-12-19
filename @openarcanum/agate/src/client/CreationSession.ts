import {
  readCreationView,
  readCreationBuild,
  readCreationPreview,
  type CreationBuild,
  type CreationChoice,
  type CreationState,
} from './ClientCreationTypes'
import { readCharacterView } from './CharacterSession'
import {
  isRecord,
  isInteger,
  isSupersededRevision,
  errorMessage,
  type RevisionSnapshot,
  type CharacterState,
} from './SessionTypes'
import type { ActorAppearance, InventoryState } from './PrivateInventoryTypes'
interface CreationClient {
  stopped: boolean
  ready: boolean
  player: { id: string }
  creationState: CreationState | null
  characterState: CharacterState | null
  inventoryState?: InventoryState | null
  authorityState: RevisionSnapshot & {
    creationRequired?: boolean
    actors: {
      id: string
      appearance?: ActorAppearance
      lastCommand?: { id: number; type?: string; status: string } | null
    }[]
  }
  authority: {
    nextId: number
    creation(actorId: string): Promise<unknown>
    previewCharacter(actorId: string, build: CreationBuild): Promise<unknown>
    createCharacter(actorId: string, build: CreationBuild, revision: number): Promise<unknown>
  }
  authorityVisualReady?: Promise<unknown>
  events: { emit(name: string, state: CreationState | null): unknown }
  assertAuthorityCommandReady(options?: {
    allowPaused?: boolean
    allowCombatAction?: boolean
    allowUnable?: boolean
    allowCreation?: boolean
    allowCreationRequest?: boolean
  }): void
  getCharacterSession(): { apply(view: unknown, revision: number): unknown }
  readPrivateInventory(value: unknown, revision: number, options?: { receiptOnly: boolean }): InventoryState
  setInventoryState(value: InventoryState): void
  refreshCreatedCharacterPrivateViews(): Promise<void>
}
interface Request {
  epoch: number
  action: 'read' | 'preview' | 'create'
  id?: number
  promise?: Promise<CreationState | null>
}
const failure = (message: string, code = 'CREATION_SUPERSEDED') => Object.assign(new Error(message), { code })
export default class CreationSession {
  private epoch = 0
  private pending: Request | null = null
  constructor(private readonly client: CreationClient) {}
  get busy(): boolean {
    return this.pending !== null
  }
  private set(state: CreationState): void {
    if (this.client.stopped) return
    this.client.creationState = state
    this.client.events.emit('Player:CreationUpdated', state)
  }
  private active(request: Request): void {
    if (this.client.stopped || !this.client.ready || request.epoch !== this.epoch || this.pending !== request)
      throw failure('Character creation request was superseded')
  }
  private response(value: unknown, request: Request): { revision: number; result: unknown } {
    this.active(request)
    if (
      !isRecord(value) ||
      value.status !== 'completed' ||
      !isInteger(value.revision) ||
      value.revision < 0 ||
      (request.action !== 'create' && isSupersededRevision(this.client.authorityState, value.revision))
    )
      throw failure('Character creation response was superseded')
    return { revision: value.revision, result: value.result }
  }
  refresh(): Promise<CreationState | null> {
    if (this.pending?.action === 'read') return this.pending.promise!
    this.client.assertAuthorityCommandReady({
      allowCreation: true,
      allowPaused: true,
      allowCombatAction: true,
      allowUnable: true,
    })
    return this.fetch()
  }
  fetch(): Promise<CreationState | null> {
    if (this.pending) return Promise.reject(failure('A character creation request is already in progress', 'BUSY'))
    const request: Request = { epoch: this.epoch, action: 'read' },
      previous = this.client.creationState
    this.pending = request
    this.set({
      ...(previous || { kind: 'creation', supported: false }),
      status: 'pending',
      message: 'Loading character creation…',
    })
    request.promise = (async () => {
      try {
        const response = this.response(await this.client.authority.creation(this.client.player.id), request)
        const view = readCreationView(response.result)
        if (view.supported && view.required !== !!this.client.authorityState.creationRequired)
          throw failure('Character creation state was superseded')
        this.set({
          ...view,
          status: 'ready',
          revision: response.revision,
          message: view.supported
            ? view.required
              ? 'Choose your character and spend up to five Character Points.'
              : 'Character accepted.'
            : 'Character creation is unavailable in this module.',
        })
        return this.client.creationState
      } catch (error) {
        this.reject(request, error)
        throw error
      } finally {
        if (this.pending === request) this.pending = null
      }
    })()
    return request.promise
  }
  preview(value: CreationBuild): Promise<CreationState | null> {
    return this.command('preview', value)
  }
  create(value: CreationBuild): Promise<CreationState | null> {
    return this.command('create', value)
  }
  private async command(action: 'preview' | 'create', value: CreationBuild): Promise<CreationState | null> {
    this.client.assertAuthorityCommandReady({ allowCreation: true, allowPaused: true, allowUnable: true })
    const build = readCreationBuild(value),
      previous = this.client.creationState
    if (!previous?.supported || !previous.required || !this.client.authorityState.creationRequired)
      throw failure('Character creation is unavailable or already complete', 'CREATION_UNAVAILABLE')
    const choice = previous.choices.find(row => row.race === build.race && row.gender === build.gender)
    if (!choice?.portraits.some(row => row.id === build.portraitId))
      throw failure('Choose an available race, gender and portrait', 'INVALID_CREATION')
    const request: Request = { epoch: this.epoch, action, id: this.client.authority.nextId },
      revision = this.client.authorityState.revision
    this.pending = request
    this.set({
      ...previous,
      status: 'pending',
      preview: undefined,
      message: action === 'preview' ? 'Previewing character…' : 'Creating character…',
    })
    try {
      const response = this.response(
        await (action === 'preview'
          ? this.client.authority.previewCharacter(this.client.player.id, build)
          : this.client.authority.createCharacter(this.client.player.id, build, revision)),
        request,
      )
      if (action === 'preview') {
        const preview = readCreationPreview(response.result, build, previous.choices)
        this.set({
          ...previous,
          status: 'ready',
          revision: response.revision,
          preview,
          message: 'Preview supplied by the local server. Accept to begin the game.',
        })
      } else {
        if (
          response.revision <= revision ||
          !isRecord(response.result) ||
          Object.keys(response.result).length !== 4 ||
          response.result.kind !== 'create-character'
        )
          throw failure('Invalid character creation acknowledgement', 'INVALID_CREATION')
        const creation = readCreationView(response.result.creation),
          character = readCharacterView(response.result.character)
        const inventory = this.client.readPrivateInventory(response.result.inventory, response.revision, {
          receiptOnly: true,
        })
        if (
          !creation.supported ||
          creation.required ||
          !creation.identity ||
          !character.supported ||
          JSON.stringify(character.identity) !== JSON.stringify(creation.identity) ||
          creation.identity.name !== build.name ||
          creation.identity.race !== build.race ||
          creation.identity.gender !== build.gender ||
          creation.identity.portraitId !== build.portraitId
        )
          throw failure('Invalid accepted character identity', 'INVALID_CREATION')
        const deadline = performance.now() + 10000
        while (this.client.authorityState.revision < response.revision) {
          this.active(request)
          if (performance.now() >= deadline) throw failure('Created character snapshot did not arrive')
          await new Promise(resolve => setTimeout(resolve, 10))
        }
        this.active(request)
        if (this.client.authorityState.creationRequired) throw failure('Created character response was superseded')
        const actor = this.client.authorityState.actors.find(actor => actor.id === this.client.player.id)
        const appearance = actor?.appearance
        if (
          appearance?.body !== choice.appearance.body ||
          appearance.gender !== choice.appearance.artGender ||
          appearance.artIdentityVersion !== 1
        )
          throw failure('Snapshot did not confirm the chosen body', 'INVALID_CREATION')
        const summary = actor?.lastCommand
        if (
          !summary ||
          summary.id !== request.id ||
          summary.type !== 'create-character' ||
          summary.status !== 'completed'
        )
          throw failure('Snapshot did not confirm character creation')
        await this.client.authorityVisualReady
        this.active(request)
        if (!isSupersededRevision(this.client.authorityState, response.revision)) {
          this.client.getCharacterSession().apply(character, response.revision)
          if (inventory) this.client.setInventoryState(inventory)
        }
        // The same actor, world and socket continue. Owner capabilities are read
        // anew after the accepted public body and private build are installed.
        await this.client.refreshCreatedCharacterPrivateViews()
        this.active(request)
        this.set({
          ...creation,
          status: 'ready',
          revision: this.client.authorityState.revision,
          message: 'Character accepted.',
        })
      }
      return this.client.creationState
    } catch (error) {
      const code = isRecord(error) ? error.code : undefined
      if (
        action === 'create' &&
        !['INVALID_CREATION', 'CREATION_SUPERSEDED', 'STALE_MAP'].includes(String(code)) &&
        !this.client.stopped &&
        request.epoch === this.epoch &&
        this.pending === request &&
        (await this.recoverAccepted(request, build, choice))
      )
        return this.client.creationState
      this.reject(request, error)
      throw error
    } finally {
      if (this.pending === request) this.pending = null
    }
  }
  /** A timeout is not proof of rollback. Ask once for the accepted identity;
   * never issue the creation mutation a second time. */
  private async recoverAccepted(request: Request, build: CreationBuild, choice: CreationChoice): Promise<boolean> {
    try {
      const raw = await this.client.authority.creation(this.client.player.id)
      this.active(request)
      if (!isRecord(raw) || raw.status !== 'completed' || !isInteger(raw.revision) || raw.revision < 0) return false
      const view = readCreationView(raw.result)
      if (
        !view.supported ||
        view.required ||
        !view.identity ||
        view.identity.name !== build.name ||
        view.identity.race !== build.race ||
        view.identity.gender !== build.gender ||
        view.identity.portraitId !== build.portraitId ||
        view.identity.backgroundId !== build.backgroundId ||
        view.identity.age !== choice.age
      )
        return false
      const deadline = performance.now() + 10000
      while (this.client.authorityState.revision < raw.revision) {
        this.active(request)
        if (performance.now() >= deadline) return false
        await new Promise(resolve => setTimeout(resolve, 10))
      }
      this.active(request)
      const appearance = this.client.authorityState.actors.find(actor => actor.id === this.client.player.id)?.appearance
      if (
        this.client.authorityState.creationRequired !== false ||
        appearance?.body !== choice.appearance.body ||
        appearance.gender !== choice.appearance.artGender ||
        appearance.artIdentityVersion !== 1
      )
        return false
      await this.client.authorityVisualReady
      this.active(request)
      await this.client.refreshCreatedCharacterPrivateViews()
      this.active(request)
      const character = this.client.characterState
      if (
        !character?.supported ||
        character.status !== 'ready' ||
        JSON.stringify(character.identity) !== JSON.stringify(view.identity) ||
        !this.client.inventoryState?.known ||
        this.client.inventoryState.status !== 'ready'
      )
        return false
      this.set({
        ...view,
        status: 'ready',
        revision: this.client.authorityState.revision,
        message: 'Character accepted. The acknowledgement was lost; current character and inventory were reloaded.',
      })
      return true
    } catch {
      return false
    }
  }
  private reject(request: Request, error: unknown): void {
    if (!this.client.stopped && request.epoch === this.epoch && this.pending === request)
      this.set({
        ...(this.client.creationState || { kind: 'creation', supported: false }),
        status: 'rejected',
        message: errorMessage(error),
        preview: undefined,
      })
  }
  invalidate(): void {
    this.epoch++
    this.pending = null
  }
  dispose(): void {
    this.invalidate()
    this.client.creationState = null
  }
}
