import { AUTHORITY_PROTOCOL_VERSION } from '../../../@openarcanum/agate/src/shared/AuthorityProtocol'
import {
  creationChoices,
  parseCreationRules,
  previewCreation,
  creationIdentity,
  type CreationBuild,
} from '../../../@openarcanum/agate/src/shared/character/CharacterCreation'
import perceptionManifest from '../../../examples/perception-workshop/module.json'
import type { RenderingTestContext } from '@ember/test-helpers'
import { guiStore, installRuntime, fixtureRequire } from '../../helpers/gui-types'
import { setDesktopBridgeForTesting } from '../../../app/lib/runtime'
import type {
  AGateRuntime,
  DesktopRequire,
  DesktopBridge,
  MerchantState,
  ConversationState,
} from '../../../app/types/runtime'
import type {
  FixtureClient,
  FixtureItem,
  FixtureCharacter,
  FixtureAttribute,
  TargetAction,
  ItemAction,
  ClientAction,
  ArgsAction,
} from '../../helpers/game-client'
import type GuiWidget from '../../../app/pods/components/gui-widget/component'
import type { GuiSprite } from '../../../app/types/widgets'
import { module, test } from 'qunit'
import { setupRenderingTest } from 'ember-qunit'
import { render, click, clearRender, waitUntil, triggerEvent, settled, fillIn } from '@ember/test-helpers'
import { hbs } from 'ember-cli-htmlbars'

module('Integration | Component | game-render', function (hooks) {
  setupRenderingTest(hooks)
  let previousRequireNode: DesktopRequire | undefined
  let previousRuntime: AGateRuntime | undefined
  let testDesktop: DesktopBridge
  let serverStarts: number
  let serverStops: number
  let startedIds: string[]
  let stoppedIds: string[]
  const convertedDataPath = '/fixture/converted'
  const authoredScriptsPath = '/fixture/scripts'
  const authoritySession: import('../../../app/types/runtime').LocalAuthoritySession = {
    url: 'http://127.0.0.1:1234',
    token: 'fixture',
    observerToken: 'fixture-observer',
    protocolVersion: AUTHORITY_PROTOCOL_VERSION,
    pid: 123,
    mapId: 'Bates Mansion Lev 2',
  }

  hooks.beforeEach(function () {
    previousRequireNode = globalThis.requireNode
    previousRuntime = globalThis.AGate
    const baseConfig = globalThis.openArcanumDesktop!.config
    serverStarts = serverStops = 0
    startedIds = []
    stoppedIds = []
    testDesktop = {
      config: {
        ...baseConfig,
        moduleId: undefined,
        moduleManifestPath: undefined,
        authoredGui: undefined,
        developmentMap: authoritySession.mapId,
        dataPath: convertedDataPath,
        scriptsPath: authoredScriptsPath,
        scriptManifestPath: undefined,
      },
      async startLocalServer(id) {
        serverStarts++
        startedIds.push(id)
        return authoritySession
      },
      async stopLocalServer(id) {
        serverStops++
        stoppedIds.push(id)
        return { state: 'stopped', pid: null, mapId: authoritySession.mapId }
      },
    }
    setDesktopBridgeForTesting(testDesktop)
    globalThis.requireNode = fixtureRequire(name => {
      if (name === 'node:fs') return { existsSync: () => false }
      if (name === 'node:path') return { join: (...parts: string[]) => parts.join('/') }
      throw new Error(`The stopped runtime must not load ${name}`)
    })
  })
  hooks.afterEach(function () {
    globalThis.requireNode = previousRequireNode
    globalThis.AGate = previousRuntime
    setDesktopBridgeForTesting(undefined)
    document.querySelector('link[data-arcanum-gui-assets]')?.remove()
  })

  test('missing local data leaves the real runtime stopped and explains prerequisites', async function (this: RenderingTestContext, assert) {
    await render(hbs`<GameRender />`)
    assert.dom('[data-runtime-status="ready"]').exists()
    assert.dom('[data-assets-state]').hasAttribute('data-assets-state', 'missing')
    assert.dom('h1').hasText('OpenArcanum')
    assert.dom('canvas').isNotVisible()
    assert.dom('.app-status').includesText('converted Arcanum data')
    assert.dom('button').hasText('Check data again')
    await click('button')
    assert.dom('.app-status').exists('checking data keeps the existing application responsive')
    assert.strictEqual(globalThis.AGate, previousRuntime, 'missing assets do not instantiate the game engine')
    assert.strictEqual(serverStarts, 0, 'missing assets do not start the server')
  })

  function provideData() {
    const archives = `${convertedDataPath}/archives`
    const files = new Set([
      `${convertedDataPath}/gui/gui-images.css`,
      `${convertedDataPath}/gui/gui-images.json`,
      `${convertedDataPath}/16086.json`,
      `${authoredScriptsPath}/client/gui`,
      archives,
    ])
    globalThis.requireNode = fixtureRequire(name =>
      name === 'node:path'
        ? { join: (...parts: string[]) => parts.join('/') }
        : {
            existsSync: (file: string) => files.has(file),
            statSync: (file: string) => ({ isDirectory: () => file === archives }),
            readdirSync(file: string) {
              if (file !== archives) throw new Error(`Unexpected fixture directory: ${file}`)
              return [`${authoritySession.mapId}.zip`, 'Prototypes.zip', 'Gfx.zip', 'Gfx-tiles.zip']
            },
          },
    )
    const stylesheet: HTMLLinkElement & { ready?: Promise<HTMLLinkElement> } = document.createElement('link')
    stylesheet.href = new URL('/gui-fixture.css', location.href).href
    stylesheet.dataset.arcanumGuiAssets = 'true'
    stylesheet.ready = Promise.resolve(stylesheet)
    document.head.append(stylesheet)
    return stylesheet
  }

  test('an actual start failure reports its error and stops the partially created client', async function (this: RenderingTestContext, assert) {
    const stylesheet = provideData()
    const failure = new Error('Converted map fixture failed')
    let stops = 0
    const engine = {
      client: {
        stop() {
          stops++
        },
      },
      async createClient(
        _canvas: HTMLCanvasElement,
        options: Parameters<import('../../../app/types/runtime').GameEngine['createClient']>[1],
      ) {
        assert.true(options.standaloneMode, 'the renderer leaves legacy simulation systems disabled')
        assert.strictEqual(options.mapId, 'Bates Mansion Lev 2')
        assert.strictEqual(options.authoritySession, authoritySession, 'the replica receives the owned local session')
        assert.false(options.signal.aborted, 'startup can be cancelled when the component is destroyed')
        throw failure
      },
    }
    installRuntime({
      Utils: { loadScripts() {} },
      getAppUrl: () => stylesheet.href,
      createEngine: () => engine,
    })
    const originalError = console.error
    const logged: unknown[][] = []
    console.error = (...args) => logged.push(args)
    try {
      await render(hbs`<GameRender />`)
      assert.dom('[data-action="start-game"]').exists()
      await click('[data-action="start-game"]')
      assert.dom('[data-runtime-state]').hasAttribute('data-runtime-state', 'error')
      assert.dom('[role="alert"]').includesText(failure.message)
      assert.dom('[data-action="start-game"]').isNotDisabled('startup can be retried')
      assert.strictEqual(stops, 1, 'partial client is stopped when startup rejects')
      assert.strictEqual(serverStarts, 1, 'the authority starts before the client')
      assert.strictEqual(serverStops, 1, 'failed client startup reaps its server')
      assert.deepEqual(stoppedIds, startedIds, 'cleanup addresses only the component-owned session')
      assert.deepEqual(logged, [['Game startup failed', failure]], 'the original Error is logged with its stack')
    } finally {
      console.error = originalError
    }
  })

  test('destroying during server startup cancels the owned session and never creates a client', async function (this: RenderingTestContext, assert) {
    const stylesheet = provideData()
    let resolveStart!: (value: typeof authoritySession) => void
    Object.assign(testDesktop, {
      startLocalServer: (id: string) => {
        serverStarts++
        startedIds.push(id)
        return new Promise<typeof authoritySession>(resolve => {
          resolveStart = resolve
        })
      },
    })
    installRuntime({
      Utils: { loadScripts() {} },
      getAppUrl: () => stylesheet.href,
      createEngine() {
        assert.step('created abandoned client')
      },
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    await waitUntil(() => resolveStart)
    await clearRender()
    assert.strictEqual(serverStops, 1, 'teardown cancels a pending host start')
    resolveStart(authoritySession)
    await waitUntil(() => serverStops === 2)
    assert.strictEqual(serverStarts, 1)
    assert.true(typeof startedIds[0] === 'string' && startedIds[0].length > 0)
    assert.deepEqual(stoppedIds, [startedIds[0], startedIds[0]], 'late startup cleanup keeps the old session owner')
    assert.verifySteps([], 'no engine was created after component destruction')
  })

  function provideInteractionClient(use: TargetAction) {
    const stylesheet = provideData()
    const listeners = new Map<string, Set<(value: unknown) => void>>()
    const events = {
      on(name: string, callback: (value: unknown) => void) {
        if (!listeners.has(name)) listeners.set(name, new Set())
        listeners.get(name)!.add(callback)
      },
      off(name: string, callback: (value: unknown) => void) {
        listeners.get(name)?.delete(callback)
      },
      emit(name: string, value: unknown) {
        for (const callback of listeners.get(name) || []) callback(value)
      },
    }
    const client: FixtureClient = {
      events,
      authorityState: {
        doors: [
          { id: 'synthetic/door-a.json', label: 'Door', open: false, locked: false, usable: true },
          {
            id: 'synthetic/door-b.json',
            label: 'Door',
            open: false,
            locked: true,
            usable: false,
            reason: 'This door is locked.',
          },
        ],
      },
      guiManager: { setRootWidget() {}, setMouseSprite() {} },
      emitUI() {},
      stop() {},
      useTarget(targetId) {
        return use(client, targetId)
      },
    }
    installRuntime({
      Utils: { loadScripts() {} },
      getAppUrl: () => stylesheet.href,
      createEngine: () => ({
        client,
        async createClient() {
          return client
        },
      }),
    })
    return { client, listeners }
  }

  test('document unload aborts startup and synchronously stops the client before component teardown', async function (this: RenderingTestContext, assert) {
    const { client } = provideInteractionClient(async () => {})
    const runtime = globalThis.AGate!
    let signal!: AbortSignal
    let stops = 0
    client.stop = () => {
      stops++
      assert.step('stop')
    }
    installRuntime({
      Utils: { loadScripts() {} },
      getAppUrl: runtime.getAppUrl,
      createEngine: () => ({
        client,
        async createClient(
          _canvas: HTMLCanvasElement,
          options: Parameters<import('../../../app/types/runtime').GameEngine['createClient']>[1],
        ) {
          signal = options.signal
          signal.addEventListener('abort', () => assert.step('abort'), { once: true })
          return client
        },
      }),
    })
    await render(hbs`<GameRender />`)
    window.dispatchEvent(new Event('beforeunload'))
    assert.verifySteps([], 'the stopped component owns no unload listener')
    await click('[data-action="start-game"]')
    assert.false(signal.aborted)
    window.dispatchEvent(new Event('beforeunload'))
    assert.true(signal.aborted, 'navigation aborts the component-owned startup signal immediately')
    assert.strictEqual(stops, 1, 'the running client closes before asynchronous component destruction')
    assert.verifySteps(['abort', 'stop'], 'the unload listener aborts and closes synchronously')
    await clearRender()
    assert.verifySteps(['stop'], 'ordinary element teardown still stops the client')
    window.dispatchEvent(new Event('beforeunload'))
    assert.strictEqual(stops, 2, 'destruction removes the unload listener instead of retaining the old client')
    assert.verifySteps([], 'later document unload cannot call the destroyed component')
  })

  test('authored root windows register with the manager under the GameRender host and own their children', async function (this: RenderingTestContext, assert) {
    const fixture = provideInteractionClient(async () => {})
    const runtime = globalThis.AGate!
    const roots: GuiWidget[] = []
    let host: unknown
    const image =
      'data:image/svg+xml;base64,' +
      btoa(
        '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="12"><rect width="16" height="12" fill="brown"/></svg>',
      )
    const artwork: GuiSprite = {
      attachToElement(element) {
        element.css('background-image', `url("${image}")`)
      },
      detachFromElement(element) {
        element.css('background-image', 'none')
      },
      getFrame: () => ({ left: 0, top: 0, width: 16, height: 12 }),
      getLastFrame: () => ({ left: 0, top: 0, width: 16, height: 12 }),
      getFrameCount: () => 1,
      hasFrame: index => index === 0,
    }
    const client = {
      ...fixture.client,
      guiManager: {
        ...fixture.client.guiManager,
        setRootWidget(value: unknown) {
          host = value
        },
        addWidget(widget: GuiWidget) {
          roots.push(widget)
        },
        getSprite(key: string) {
          return key === 'authored-background' ? artwork : undefined
        },
      },
      listenUI() {},
      listenOnceUI() {},
    }
    installRuntime({
      Utils: {
        loadScripts(_path, callback) {
          callback('authored-host', {
            type: 'window',
            sprite: 'authored-background',
            visible: true,
            size: [16, 12],
            components: { label: { type: 'text', value: 'Authored child' } },
          })
        },
      },
      engine: { client },
      getAppUrl: runtime.getAppUrl,
      createEngine: () => ({
        client,
        async createClient() {
          return client
        },
      }),
    })

    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('[data-runtime-state]').hasAttribute('data-runtime-state', 'running')
    assert.dom('#gui .gui-window').exists({ count: 1 })
    assert.dom('#gui .gui-text').hasText('Authored child')
    assert.strictEqual(roots.length, 1, 'only the top-level authored window belongs to the manager')
    const root = roots[0]
    assert.strictEqual(root.parentWidget, host, 'the real GameRender component is the explicit host')
    assert.strictEqual(root.getParent(), undefined, 'a render host is not a GuiWidget parent')
    assert.strictEqual(root.getChildren().size, 1, 'the root owns the nested widget registry')
    const child = root.getChildren().get('label')!
    assert.strictEqual(child.getParent(), root)
    assert.strictEqual(child.widget.parent, root.widget, 'the authored store relationship is preserved')
    assert.true(
      (root.getElement().css('background-image') || '').includes(image),
      'authored artwork attaches after root registration',
    )
    const updated = root.createChild({ id: 'authored-host.label', value: 'Updated authored child' })
    assert.strictEqual(updated, child.widget, 'updating a child reuses the authored store record')
    await settled()
    assert.dom('#gui .gui-text').hasText('Updated authored child', 'native model setters notify the rendered child')
    assert.strictEqual(root.widget.components.length, 1, 'reusing a child does not duplicate the relationship')
  })

  test('door controls send the selected target and display completed server state', async function (this: RenderingTestContext, assert) {
    const commands: unknown[] = []
    provideInteractionClient(async (client, targetId) => {
      commands.push(targetId)
      client.events.emit('Player:InteractionUpdated', { targetId, status: 'pending', message: 'Using door…' })
      client.authorityState.doors = client.authorityState.doors.map(door =>
        door.id === targetId ? { ...door, open: true } : door,
      )
      client.events.emit('World:InteractionsUpdated', client.authorityState.doors)
      client.events.emit('Player:InteractionUpdated', {
        targetId,
        status: 'completed',
        message: 'Door opened.',
        open: true,
      })
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('[data-interaction-panel]').exists()
    assert.dom('[data-interaction-panel]').doesNotIncludeText('synthetic/')
    assert.dom('[data-interaction-panel] label').hasText('Choose a door')
    await click('[data-action="use-door"]')
    assert.deepEqual(commands, ['synthetic/door-a.json'], 'only the selected server target is submitted')
    assert.dom('[role="status"]').hasText('Door opened.')
    assert.dom('[data-interaction-status]').hasAttribute('data-interaction-status', 'completed')
    assert.dom('option:checked').hasText('Door 1 — open')
    assert.dom('[data-action="use-door"]').isNotDisabled()
  })

  test('door status projects later world changes without rewriting completed, pending or rejected manual responses', async function (this: RenderingTestContext, assert) {
    const commands: string[] = []
    const { client } = provideInteractionClient(async (_client, targetId) => {
      commands.push(targetId)
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    const targetId = 'synthetic/door-a.json'
    const closed = Object.freeze({ targetId, status: 'completed', open: false, message: 'Door closed.' })
    const worldDoor = async (open: boolean) => {
      client.authorityState.doors = client.authorityState.doors.map(door =>
        door.id === targetId ? { ...door, open } : door,
      )
      client.events.emit('World:InteractionsUpdated', client.authorityState.doors)
      await settled()
    }
    client.events.emit('Player:InteractionUpdated', closed)
    await settled()
    assert.dom('[data-interaction-status]').hasText('Door closed.')
    await worldDoor(true)
    assert.dom('#door-target option:checked').hasText('Door 1 — open')
    assert
      .dom('[data-interaction-status]')
      .hasText('Door is now open.', 'autonomous opening supersedes the historical status text')
    assert.deepEqual(
      closed,
      { targetId, status: 'completed', open: false, message: 'Door closed.' },
      'the original acknowledgement remains unchanged',
    )
    const opened = Object.freeze({ targetId, status: 'completed', open: true, message: 'Door opened.' })
    client.events.emit('Player:InteractionUpdated', opened)
    await worldDoor(false)
    assert
      .dom('[data-interaction-status]')
      .hasText('Door is now closed.', 'the projection also handles a later closing')
    assert.strictEqual(opened.open, true, 'the completed manual response is not rewritten')
    client.events.emit('Player:InteractionUpdated', { targetId, status: 'pending', open: true, message: 'Using door…' })
    await settled()
    assert.dom('[data-interaction-status]').hasText('Using door…')
    await worldDoor(true)
    assert
      .dom('[data-interaction-status]')
      .hasText('Using door…', 'world changes cannot fabricate completion for a pending request')
    client.events.emit('Player:InteractionUpdated', {
      targetId,
      status: 'rejected',
      open: false,
      message: 'Cannot close a door while its tile is occupied',
    })
    await settled()
    assert.dom('[data-interaction-status]').hasText('Cannot close a door while its tile is occupied')
    await worldDoor(false)
    assert
      .dom('[data-interaction-status]')
      .hasText('Cannot close a door while its tile is occupied', 'rejections retain the actual request explanation')
    assert.deepEqual(commands, [], 'status projection never submits a Use command')
  })

  test('private script messages survive Use completion, escape markup and clear with the script session', async function (this: RenderingTestContext, assert) {
    const text = 'The door script ran. <img src=x onerror=alert(1)>'
    const { client, listeners } = provideInteractionClient(async (replica, targetId) => {
      replica.events.emit('Player:ScriptMessage', { text, targetId, epoch: 1, sequence: 1 })
      replica.events.emit('Player:InteractionUpdated', {
        targetId,
        status: 'completed',
        message: 'The script prevented the default action.',
        open: false,
      })
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('[data-script-message]').doesNotExist('joining does not replay script messages')
    await click('[data-action="use-door"]')
    assert.dom('[data-script-message]').hasText(text)
    assert.dom('[data-script-message] img').doesNotExist('script output is escaped text')
    assert.dom('[data-interaction-status]').hasText('The script prevented the default action.')
    assert.dom('#door-target option:checked').hasText('Door 1 — closed', 'veto keeps the committed door state')
    client.events.emit('Player:InteractionUpdated', {
      targetId: 'synthetic/door-a.json',
      status: 'completed',
      message: 'Door opened.',
      open: true,
    })
    await settled()
    assert.dom('[data-script-message]').hasText(text, 'ordinary action status cannot replace script output')
    client.events.emit('Player:ScriptMessage', null)
    await settled()
    assert.dom('[data-script-message]').doesNotExist('checkpoint epoch reset clears old presentation')
    await clearRender()
    assert.strictEqual(listeners.get('Player:ScriptMessage')?.size, 0, 'teardown removes the script subscription')
    client.events.emit('Player:ScriptMessage', { text: 'Late callback', epoch: 1, sequence: 2 })
    assert.dom('[data-script-message]').doesNotExist('late events cannot resurrect the stopped UI')
  })

  test('locked door rejection remains escaped, visible and recoverable without stopping the map', async function (this: RenderingTestContext, assert) {
    const message = 'Door is locked. <img src=x onerror=alert(1)>'
    const commands: unknown[] = []
    provideInteractionClient(async (client, targetId) => {
      commands.push(targetId)
      client.events.emit('Player:InteractionUpdated', { targetId, status: 'rejected', message })
      throw new Error(message)
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    this.element.querySelector<HTMLSelectElement>('select')!.value = 'synthetic/door-b.json'
    await triggerEvent('select', 'change')
    await click('[data-action="use-door"]')
    assert.deepEqual(commands, ['synthetic/door-b.json'], 'lock decisions remain with the server')
    assert.dom('[role="status"]').hasText(message)
    assert.dom('[role="status"] img').doesNotExist('server messages are rendered as text')
    assert.dom('[data-runtime-state]').hasAttribute('data-runtime-state', 'running')
    assert.dom('[role="alert"]').doesNotExist()
    assert.dom('[data-action="use-door"]').isNotDisabled('the player can choose another interaction')
  })

  test('a reviewed locked door forwards only its target and keeps key authorization with the server', async function (this: RenderingTestContext, assert) {
    const calls: unknown[] = []
    const { client } = provideInteractionClient(async () => {})
    const key = { id: 'private-held-key', slot: 0, label: 'Key', type: 'Key', prototypeId: 900005 }
    client.inventoryState = {
      status: 'ready',
      known: true,
      ownerId: '16086.json',
      items: [key],
      message: 'Inventory ready.',
    }
    client.authorityState.doors[1] = {
      ...client.authorityState.doors[1],
      usable: true,
      reason: 'A held key is required. <img src=x onerror=alert(1)>',
    }
    client.useTarget = async (...args) => {
      calls.push(args)
      const [targetId] = args
      client.authorityState.doors = client.authorityState.doors.map(door =>
        door.id === targetId ? { ...door, open: true } : door,
      )
      client.events.emit('World:InteractionsUpdated', client.authorityState.doors)
      client.events.emit('Player:InteractionUpdated', {
        targetId,
        status: 'completed',
        message: 'Door opened.',
        open: true,
      })
    }
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    this.element.querySelector<HTMLSelectElement>('#door-target')!.value = 'synthetic/door-b.json'
    await triggerEvent('#door-target', 'change')
    assert.dom('[data-action="use-door"]').isNotDisabled()
    assert.dom('[data-interaction-panel]').includesText('A held key is required. <img src=x onerror=alert(1)>')
    assert.dom('[data-interaction-panel] img').doesNotExist()
    await click('[data-action="use-door"]')
    assert.deepEqual(calls, [['synthetic/door-b.json']], 'no key identity or matching decision is sent by the view')
    assert.dom('#door-target option:checked').hasText('Door 2 — open (locked)')
    assert.dom('[data-interaction-status]').hasText('Door opened.')
    assert.dom('[data-inventory-items] li span').hasText('Key', 'the view does not consume a held key')
    assert.deepEqual(client.inventoryState!.items, [key])
    assert.dom('[data-interaction-panel]').doesNotIncludeText(key.id)
  })

  test('pending interaction disables controls and teardown removes subscriptions before late completion', async function (this: RenderingTestContext, assert) {
    let complete!: (value?: unknown) => void
    const { client, listeners } = provideInteractionClient((replica, targetId) => {
      replica.events.emit('Player:InteractionUpdated', {
        targetId,
        status: 'approaching',
        message: 'Approaching door…',
      })
      return new Promise<unknown>(resolve => {
        complete = resolve
      })
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    await click('[data-action="use-door"]')
    assert.dom('[data-action="use-door"]').isDisabled()
    assert.dom('select').isDisabled()
    assert.dom('[role="status"]').hasText('Approaching door…')
    await clearRender()
    assert.strictEqual(listeners.get('Player:InteractionUpdated')!.size, 0)
    assert.strictEqual(listeners.get('World:InteractionsUpdated')!.size, 0)
    client.events.emit('Player:InteractionUpdated', { status: 'completed', message: 'Door opened.' })
    complete()
    assert.dom('[data-interaction-panel]').doesNotExist()
  })

  test('runtime failure removes door subscriptions as the map stops', async function (this: RenderingTestContext, assert) {
    const { client, listeners } = provideInteractionClient(async () => {})
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    client.events.emit('Game:Error', new Error('Server connection lost'))
    await waitUntil(() => !this.element.querySelector('[data-interaction-panel]'))
    assert.strictEqual(listeners.get('Player:InteractionUpdated')!.size, 0)
    assert.strictEqual(listeners.get('World:InteractionsUpdated')!.size, 0)
    assert.dom('[data-runtime-state]').hasAttribute('data-runtime-state', 'error')
  })

  function provideCheckpointClient(actions: { save?: ClientAction; load?: ClientAction } = {}) {
    const fixture = provideInteractionClient(async () => {})
    fixture.client.authorityState.checkpoint = { supported: true, busy: false }
    fixture.client.saveCheckpoint = () => actions.save?.(fixture.client)
    fixture.client.loadCheckpoint = () => actions.load?.(fixture.client)
    return fixture
  }

  test('checkpoint controls send explicit save and load intentions without startup or optimistic world changes', async function (this: RenderingTestContext, assert) {
    const calls: unknown[] = []
    const savedAt = '2026-10-12T12:00:00.000Z'
    const { client } = provideCheckpointClient({
      async save() {
        calls.push('save')
        return { kind: 'save', savedAt }
      },
      async load() {
        calls.push('load')
        return { kind: 'load', savedAt }
      },
    })
    const originalDoors = JSON.stringify(client.authorityState.doors)
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.deepEqual(calls, [], 'starting never auto-saves or auto-loads')
    assert.dom('[data-checkpoint-panel]').includesText('Loading restores this local development session.')
    assert.dom('[data-action="save-checkpoint"]').hasText('Save checkpoint')
    assert.dom('[data-action="load-checkpoint"]').hasText('Load checkpoint')
    await click('[data-action="save-checkpoint"]')
    assert.deepEqual(calls, ['save'])
    assert.dom('[data-checkpoint-status]').hasText('Checkpoint saved.')
    await click('[data-action="load-checkpoint"]')
    assert.deepEqual(calls, ['save', 'load'])
    assert.dom('[data-checkpoint-status]').hasText('Checkpoint loaded.')
    assert.strictEqual(
      JSON.stringify(client.authorityState.doors),
      originalDoors,
      'controls never rewrite server door state',
    )
    assert.dom('[data-checkpoint-panel]').doesNotIncludeText('synthetic/')
    assert.dom('[data-action="save-checkpoint"]').isNotDisabled()
    assert.dom('[data-action="load-checkpoint"]').isNotDisabled()
  })

  test('checkpoint rejection is escaped and recoverable while the local map keeps running', async function (this: RenderingTestContext, assert) {
    const message = 'No saved checkpoint. <img src=x onerror=alert(1)>'
    provideCheckpointClient({
      async load() {
        throw new Error(message)
      },
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    await click('[data-action="load-checkpoint"]')
    assert.dom('[data-checkpoint-status]').hasText(message)
    assert.dom('[data-checkpoint-status]').hasAttribute('data-checkpoint-status', 'rejected')
    assert.dom('[data-checkpoint-status] img').doesNotExist()
    assert.dom('[role="alert"]').doesNotExist()
    assert.dom('[data-runtime-state]').hasAttribute('data-runtime-state', 'running')
    assert.dom('[data-action="save-checkpoint"]').isNotDisabled()
    assert.dom('[data-action="load-checkpoint"]').isNotDisabled()
  })

  test('pending checkpoint disables conflicting controls and teardown removes its listener before a late result', async function (this: RenderingTestContext, assert) {
    let complete!: (value?: unknown) => void
    const calls: unknown[] = []
    const { client, listeners } = provideCheckpointClient({
      save() {
        calls.push('save')
        return new Promise<unknown>(resolve => {
          complete = resolve
        })
      },
      async load() {
        calls.push('load')
      },
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    await click('[data-action="save-checkpoint"]')
    assert.dom('[data-checkpoint-panel]').hasAttribute('aria-busy', 'true')
    assert.dom('[data-checkpoint-status]').hasText('Saving checkpoint…')
    assert.dom('[data-action="save-checkpoint"]').isDisabled()
    assert.dom('[data-action="load-checkpoint"]').isDisabled()
    assert.dom('[data-action="use-door"]').isDisabled()
    assert.dom('select').isDisabled()
    assert.deepEqual(calls, ['save'])
    await clearRender()
    assert.strictEqual(listeners.get('Player:CheckpointUpdated')!.size, 0)
    client.events.emit('Player:CheckpointUpdated', {
      action: 'save',
      status: 'completed',
      message: 'Checkpoint saved.',
    })
    complete({ kind: 'save', savedAt: '2026-10-12T12:00:00.000Z' })
    assert.dom('[data-checkpoint-panel]').doesNotExist()
  })

  test('runtime failure removes the checkpoint subscription as the map stops', async function (this: RenderingTestContext, assert) {
    const { client, listeners } = provideCheckpointClient()
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    client.events.emit('Game:Error', new Error('Server connection lost'))
    await waitUntil(() => !this.element.querySelector('[data-checkpoint-panel]'))
    assert.strictEqual(listeners.get('Player:CheckpointUpdated')!.size, 0)
    assert.dom('[data-runtime-state]').hasAttribute('data-runtime-state', 'error')
  })

  function provideContainerClient(use: TargetAction) {
    const fixture = provideInteractionClient(use)
    fixture.client.authorityState.containers = [
      {
        id: 'synthetic/container-a.json',
        kind: 'container',
        label: 'Container',
        locked: false,
        usable: true,
        items: [{ label: 'Never display a public row' }],
      },
      {
        id: 'synthetic/container-b.json',
        kind: 'container',
        label: 'Container',
        locked: true,
        usable: false,
        reason: 'This container is locked.',
      },
    ]
    fixture.client.authorityState.checkpoint = { supported: true, busy: false }
    return fixture
  }

  function provideWorkshop(assert: Assert) {
    const fixture = provideContainerClient(async (client, targetId) => {
      client.events.emit('Player:InteractionUpdated', {
        targetId,
        kind: 'container',
        status: 'completed',
        message: 'Container inspected.',
        inspected: true,
        items: [{ id: 'owned-workshop-token', slot: 0, label: 'Item', type: 'Generic', prototypeId: 900003 }],
      })
    })
    document.querySelector('link[data-arcanum-gui-assets]')?.remove()
    const mapId = 'Inventory workshop'
    const files = [
      '16086.json',
      `${mapId}/Map.json`,
      `${mapId}/Sector/0/0/Sector.json`,
      'Prototypes/Pc/900001.json',
      'Prototypes/Container/900002.json',
      'Prototypes/Generic/900003.json',
      'Prototypes/Portal/900004.json',
      `${mapId}/Sector/0/0/Container/owned-workshop-box.json`,
      `${mapId}/Sector/0/0/Generic/owned-workshop-token.json`,
      `${mapId}/Sector/0/0/Portal/owned-workshop-door.json`,
      'Gfx/2D/Tile/tiles.json',
      'Gfx/2D/Tile/tiles.png',
      'archives/Prototypes.zip',
      `archives/${mapId}.zip`,
      'archives/Gfx.zip',
    ]
    for (const base of ['Gfx/2D/Container/Workshop/Box', 'Gfx/2D/Portal/Door/Workshop/0']) {
      files.push(`${base}/Meta.json`, `${base}/0/North/Stage.json`, `${base}/0/North/Sprite.png`)
    }
    for (const animation of ['Stand', 'Walk']) {
      const base = `Gfx/2D/Critter/Workshop/Male/Coat/None/Unarmed/${animation}`
      files.push(`${base}/Meta.json`, `${base}/0/South/Stage.json`, `${base}/0/South/Sprite.png`)
    }
    const manifest = {
      format: 'openarcanum-owned-module',
      version: 1,
      id: 'inventory-workshop',
      mapId,
      data: 'data',
      files,
    }
    const available = new Set(['/owned/module.json', ...files.map(name => `/owned/data/${name}`)])
    const configuration = {
      moduleId: 'inventory-workshop',
      developmentMap: mapId,
      authoredGui: false,
      dataPath: '/owned/data',
      moduleManifestPath: '/owned/module.json',
      scriptsPath: '/missing/retail-scripts',
    }
    Object.assign(testDesktop, { config: configuration })
    globalThis.requireNode = fixtureRequire(name =>
      name === 'node:path'
        ? { join: (...parts: string[]) => parts.join('/') }
        : {
            existsSync: (file: string) => available.has(file),
            readFileSync: () => JSON.stringify(manifest),
          },
    )
    fixture.client.guiManager.setMouseSprite = () => assert.step('legacy cursor requested')
    installRuntime({
      Utils: {
        loadScripts() {
          assert.step('legacy scripts requested')
        },
      },
      getAppUrl() {
        assert.step('legacy stylesheet requested')
        throw new Error('No retail stylesheet is available')
      },
      createEngine: () => ({
        client: fixture.client,
        async createClient(
          _canvas: HTMLCanvasElement,
          options: Parameters<import('../../../app/types/runtime').GameEngine['createClient']>[1],
        ) {
          assert.strictEqual(options.mapId, mapId)
          assert.strictEqual(options.moduleId, 'inventory-workshop')
          assert.false(options.authoredGui)
          return fixture.client
        },
      }),
    })
    return { ...fixture, available, manifest }
  }

  test('owned workshop starts and inspects without retail data, authored widgets, styles or scripts', async function (this: RenderingTestContext, assert) {
    provideWorkshop(assert)
    guiStore(this.owner).query = () => {
      assert.step('legacy widget query requested')
      throw new Error('No authored widgets are available')
    }
    await render(hbs`<GameRender />`)
    assert.dom('h1').hasText('Inventory workshop')
    assert.dom('.app-status').includesText('All artwork and data are included.')
    assert.dom('.app-status').doesNotIncludeText('DAT')
    assert.dom('.app-status').doesNotIncludeText('Local data directory')
    assert.dom('[data-action="start-game"]').hasText('Start inventory workshop')
    await click('[data-action="start-game"]')
    assert.dom('[data-runtime-state]').hasAttribute('data-runtime-state', 'running')
    assert.strictEqual(serverStarts, 1)
    assert.strictEqual(document.querySelector('link[data-arcanum-gui-assets]'), null)
    assert.dom('#gui .gui-widget').doesNotExist()
    assert.dom('[data-container-panel]').exists()
    await click('[data-action="inspect-container"]')
    assert.dom('[data-container-items] li').hasText('Item')
    assert.dom('[data-container-items] button').doesNotExist('taking requires verified actor inventory')
    assert.verifySteps([], 'no legacy GUI path ran')
  })

  test('missing owned artwork blocks workshop startup without asking for retail assets', async function (this: RenderingTestContext, assert) {
    const { available } = provideWorkshop(assert)
    available.delete('/owned/data/Gfx/2D/Tile/tiles.png')
    await render(hbs`<GameRender />`)
    assert.dom('h1').hasText('Inventory workshop')
    assert.dom('[data-action="start-game"]').doesNotExist()
    assert.dom('.app-status').includesText('tiles.png')
    assert.dom('.app-status').doesNotIncludeText('Provide your own converted Arcanum data')
    assert.strictEqual(serverStarts, 0)
    assert.verifySteps([])
  })

  test('unknown module configuration cannot start the local server or load authored scripts', async function (this: RenderingTestContext, assert) {
    Object.assign(testDesktop, { config: { moduleId: 'unknown-module' } })
    globalThis.requireNode = fixtureRequire(() => assert.step('unexpected runtime access'))
    await render(hbs`<GameRender />`)
    assert.dom('.app-status').includesText('Unknown bundled module: unknown-module.')
    assert.dom('[data-action="start-game"]').doesNotExist()
    assert.strictEqual(serverStarts, 0)
    assert.verifySteps([])
  })

  test('container controls show only completed owner contents, escaped labels and quantity', async function (this: RenderingTestContext, assert) {
    const commands: unknown[] = []
    const label = 'Weapon <img src=x onerror=alert(1)>'
    provideContainerClient(async (client, targetId) => {
      commands.push(targetId)
      client.events.emit('Player:InteractionUpdated', {
        targetId,
        kind: 'container',
        status: 'completed',
        message: 'Container inspected.',
        inspected: true,
        items: [{ id: 'private-item-a', slot: 0, label, type: 'Weapon', prototypeId: 2001, quantity: 2 }],
      })
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('[data-container-panel]').exists()
    assert.dom('[data-container-panel] label').hasText('Choose a container or corpse')
    assert.dom('[data-container-panel]').doesNotIncludeText('Never display a public row')
    assert.dom('[data-container-items]').doesNotExist('contents are not inferred from public descriptors')
    await click('[data-action="inspect-container"]')
    assert.deepEqual(commands, ['synthetic/container-a.json'])
    assert.dom('[data-container-status]').hasAttribute('data-container-status', 'completed')
    assert.dom('[data-container-items] li').hasText(`${label} × 2`)
    assert.dom('[data-container-items] img').doesNotExist()
    assert.dom('[data-container-panel]').doesNotIncludeText('private-item-a')
    assert.dom('[data-container-panel]').doesNotIncludeText('2001')
    assert.dom('[data-container-panel]').doesNotIncludeText('synthetic/')
    assert.dom('[data-action="use-door"]').isNotDisabled('door controls remain usable after inspection')
    assert.dom('[data-action="save-checkpoint"]').isNotDisabled()
  })

  test('changing container selection and a locked rejection clear prior private contents', async function (this: RenderingTestContext, assert) {
    const { client } = provideContainerClient(async (replica, targetId) => {
      if (targetId.endsWith('container-b.json')) throw new Error('Container is locked.')
      replica.events.emit('Player:InteractionUpdated', {
        targetId,
        kind: 'container',
        status: 'completed',
        message: 'Container inspected.',
        inspected: true,
        items: [{ label: 'Weapon', quantity: 1 }],
      })
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    await click('[data-action="inspect-container"]')
    assert.dom('[data-container-items] li').hasText('Weapon')
    this.element.querySelector<HTMLSelectElement>('#container-target')!.value = 'synthetic/container-b.json'
    await triggerEvent('#container-target', 'change')
    assert.dom('[data-container-items]').doesNotExist()
    await click('[data-action="inspect-container"]')
    assert.dom('[data-container-status]').hasText('Container is locked.')
    assert.dom('[data-container-items]').doesNotExist()
    assert.dom('[data-runtime-state]').hasAttribute('data-runtime-state', 'running')
    assert.dom('[role="alert"]').doesNotExist()
    client.events.emit('Player:InteractionUpdated', null)
    assert.dom('[data-container-items]').doesNotExist()
  })

  test('verified empty inspection has explicit empty feedback without item action controls', async function (this: RenderingTestContext, assert) {
    provideContainerClient(async (client, targetId) => {
      client.events.emit('Player:InteractionUpdated', {
        targetId,
        kind: 'container',
        status: 'completed',
        message: 'This container is empty.',
        inspected: true,
        items: [],
      })
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    await click('[data-action="inspect-container"]')
    assert.dom('[data-container-items]').hasText('This inventory is empty.')
    assert.dom('[data-container-items] button').doesNotExist()
    assert.dom('[data-container-items] li').doesNotExist()
  })

  test('pending container approach guards other controls and teardown discards late contents', async function (this: RenderingTestContext, assert) {
    let complete!: (value?: unknown) => void
    const { client, listeners } = provideContainerClient((replica, targetId) => {
      replica.events.emit('Player:InteractionUpdated', {
        targetId,
        kind: 'container',
        status: 'approaching',
        message: 'Approaching container…',
      })
      return new Promise<unknown>(resolve => {
        complete = resolve
      })
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    await click('[data-action="inspect-container"]')
    assert.dom('[data-container-status]').hasText('Approaching container…')
    assert.dom('[data-container-items]').doesNotExist()
    assert.dom('[data-action="inspect-container"]').isDisabled()
    assert.dom('#container-target').isDisabled()
    assert.dom('[data-action="use-door"]').isDisabled()
    assert.dom('[data-action="save-checkpoint"]').isDisabled()
    assert.dom('[data-action="load-checkpoint"]').isDisabled()
    await clearRender()
    assert.strictEqual(listeners.get('World:ContainersUpdated')!.size, 0)
    assert.strictEqual(listeners.get('Player:InteractionUpdated')!.size, 0)
    client.events.emit('Player:InteractionUpdated', {
      kind: 'container',
      status: 'completed',
      inspected: true,
      items: [{ label: 'Late contents' }],
    })
    complete()
    assert.dom('[data-container-panel]').doesNotExist()
  })

  function provideInventoryClient(
    take: ItemAction,
    {
      known = true,
      items = [],
      canPut = false,
      put = async () => {},
    }: { known?: boolean; items?: Partial<FixtureItem>[]; canPut?: boolean; put?: ItemAction } = {},
  ) {
    const item = { id: 'private-item-a', slot: 0, label: 'Item', type: 'Generic', prototypeId: 900003 }
    const fixture = provideContainerClient(async (client, targetId) => {
      client.events.emit('Player:InteractionUpdated', {
        targetId,
        kind: 'container',
        status: 'completed',
        message: 'Container inspected.',
        inspected: true,
        revision: 5,
        canTake: known,
        canPut,
        items: [item, { id: 'private-weapon', slot: 1, label: 'Weapon', type: 'Weapon', prototypeId: 2001 }],
      })
    })
    fixture.client.inventoryState = {
      status: known ? 'ready' : 'unavailable',
      known,
      ownerId: '16086.json',
      items,
      message: known ? 'Inventory ready.' : 'Original actor inventory has not been recovered.',
    }
    fixture.client.authorityState.pause = { supported: true, paused: false }
    fixture.client.takeItem = (targetId, itemId) => take(fixture.client, targetId, itemId)
    fixture.client.putItem = (targetId, itemId) => put(fixture.client, targetId, itemId)
    return { ...fixture, item }
  }

  test('newspaper Read uses its private self capability without a target-picker selection', async function (this: RenderingTestContext, assert) {
    const paper: FixtureItem = {
      id: 'owned-newspaper',
      slot: 0,
      label: 'Workshop newspaper',
      type: 'Written',
      prototypeId: 14084,
      use: { profile: 'original-newspaper-use-v1', targetIds: ['0'] },
    }
    const { client } = provideInventoryClient(
      async () => {
        assert.ok(false, 'reading does not take an item')
      },
      { items: [paper] },
    )
    client.inventoryState!.useTargets = [
      { id: '0', label: 'You' },
      { id: 'other', label: 'Other target' },
    ]
    const calls: unknown[] = []
    client.useInventoryItem = async (itemId, targetId) => {
      calls.push([itemId, targetId])
    }
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('[data-action="read-inventory-item"]').hasText('Read')
    assert.dom('[data-action="use-inventory-item"]').doesNotExist()
    await click('[data-action="read-inventory-item"]')
    assert.deepEqual(calls, [[paper.id, '0']])
    client.events.emit('Player:InventoryUpdated', { ...client.inventoryState, items: [{ ...paper, use: undefined }] })
    await settled()
    assert.dom('[data-action="read-inventory-item"]').doesNotExist('Written type alone grants no Read capability')
  })

  test('technical manual Read targets the owner and technical expertise follows private updates', async function (this: RenderingTestContext, assert) {
    const manual: FixtureItem = {
      id: 'owned-manual',
      slot: 0,
      label: 'Owned technical manual',
      type: 'Generic',
      prototypeId: 15208,
      use: { profile: 'original-manual-use-v1', targetIds: ['0'] },
    }
    const { client } = provideInventoryClient(
      async () => {
        assert.ok(false, 'reading does not take an item')
      },
      { items: [manual] },
    )
    client.inventoryState!.useTargets = [
      { id: '0', label: 'You' },
      { id: 'other', label: 'Other target' },
    ]
    client.inventoryState!.expertise = { profile: 'original-expertise-v1', values: [0, 8, 0, 0, 0, 0, 0, 0] }
    const calls: unknown[] = []
    client.useInventoryItem = async (itemId, targetId) => {
      calls.push([itemId, targetId])
    }
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('[data-action="read-inventory-item"]').hasText('Read')
    assert.dom('[data-action="use-inventory-item"]').doesNotExist()
    assert.dom('[data-technical-expertise] dt').exists({ count: 8 })
    assert.dom('[data-expertise-id="1"]').hasText('8')
    assert.dom('[data-technical-expertise]').includesText('Chemistry')
    await click('[data-action="read-inventory-item"]')
    assert.deepEqual(calls, [[manual.id, '0']])
    client.events.emit('Player:InventoryUpdated', {
      ...client.inventoryState,
      items: [],
      expertise: { profile: 'original-expertise-v1', values: [0, 0, 0, 0, 0, 0, 0, 0] },
    })
    await settled()
    assert.dom('[data-expertise-id="1"]').hasText('0')
    assert.dom('[data-action="read-inventory-item"]').doesNotExist()
  })

  function schematicState(
    ready = true,
  ): import('../../../@openarcanum/agate/src/client/ClientSchematicTypes').SchematicState {
    return {
      status: 'ready',
      message: 'Schematics loaded.',
      revision: 5,
      view: {
        kind: 'schematics',
        supported: true,
        rows: [
          {
            id: 2000,
            label: 'Healing Salve',
            description: 'Combine these herbs.',
            kind: 'learned',
            discipline: 0,
            degree: 1,
            supported: true,
            canCraft: ready,
            ...(ready ? {} : { reason: 'Missing herbs.' }),
            components: [10, 6].map((requiredExpertise, i) => ({
              label: 'Herb ' + i,
              hasItem: ready,
              discipline: 0,
              requiredExpertise,
              expertise: 10,
              hasExpertise: true,
            })),
            product: 'Healing Salve',
            quantity: 5,
          },
        ],
      },
    }
  }
  test('schematics pane groups recipes and Combine waits for private readiness after the command', async function (this: RenderingTestContext, assert) {
    const { client } = provideInventoryClient(async () => {}),
      calls: number[] = []
    let finish!: () => void
    client.schematicState = schematicState()
    client.refreshSchematics = async () => {}
    client.craftSchematic = id => {
      calls.push(id)
      return new Promise<void>(resolve => {
        finish = () => {
          client.events.emit('Player:SchematicsUpdated', schematicState(false))
          resolve()
        }
      })
    }
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    await click('[data-schematic-discipline] summary')
    assert.dom('[data-schematic-discipline] summary').hasText('Herbology')
    assert.dom('[data-schematic-id="2000"]').includesText('Herb 0 · In inventory · Herbology expertise 10 / 10')
    assert.dom('[data-schematic-id="2000"]').includesText('Creates Healing Salve × 5')
    const recipe = document.querySelector<HTMLElement>('[data-schematic-id="2000"]')!,
      title = recipe.querySelector('h4')!,
      description = recipe.querySelector('p')!,
      components = recipe.querySelector('ul')!
    assert.true(
      description.getBoundingClientRect().top >= title.getBoundingClientRect().bottom - 1,
      'description follows the title vertically',
    )
    assert.true(
      components.getBoundingClientRect().top >= description.getBoundingClientRect().bottom - 1,
      'requirements follow the description vertically',
    )
    assert.true(recipe.scrollWidth <= recipe.clientWidth + 1, 'recipe stays within the narrow inventory pane')
    assert.true(description.scrollWidth <= description.clientWidth + 1, 'description wraps without horizontal overflow')
    assert.dom('[data-action="combine-schematic"]').isNotDisabled()
    await click('[data-action="combine-schematic"]')
    assert.deepEqual(calls, [2000])
    assert.dom('[data-action="combine-schematic"]').isDisabled()
    assert.dom('[data-action="refresh-schematics"]').isDisabled()
    finish()
    await settled()
    assert.dom('[data-schematic-reason]').hasText('Missing herbs.')
    assert.dom('[data-action="combine-schematic"]').isDisabled()
  })
  test('paused players can refresh schematics but cannot Combine or use stale readiness', async function (this: RenderingTestContext, assert) {
    const { client } = provideInventoryClient(async () => {})
    let reads = 0
    client.schematicState = schematicState()
    client.refreshSchematics = async () => {
      reads++
      client.events.emit('Player:SchematicsUpdated', schematicState())
    }
    client.craftSchematic = async () => {
      assert.ok(false, 'paused Combine must not reach the engine')
    }
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    client.events.emit('Player:PauseUpdated', { supported: true, paused: true, status: 'completed', message: 'Paused' })
    await settled()
    assert.dom('[data-action="refresh-schematics"]').isNotDisabled()
    await click('[data-action="refresh-schematics"]')
    assert.strictEqual(reads, 1)
    assert.dom('[data-action="combine-schematic"]').isDisabled()
    client.events.emit('Player:SchematicsUpdated', {
      status: 'stale',
      view: null,
      message: 'Refresh after inventory changed.',
    })
    await settled()
    assert.dom('[data-action="combine-schematic"]').doesNotExist()
  })
  test('found schematic Learn targets the owner and only the private capability supplies the action', async function (this: RenderingTestContext, assert) {
    const item: FixtureItem = {
      id: 'owned-schematic',
      slot: 0,
      label: 'Found schematic',
      type: 'Written',
      prototypeId: 14093,
      use: { profile: 'original-schematic-use-v1', targetIds: ['0'] },
    }
    const { client } = provideInventoryClient(async () => {}, { items: [item] }),
      calls: unknown[] = []
    client.inventoryState!.useTargets = [{ id: '0', label: 'You' }]
    client.useInventoryItem = async (...args) => {
      calls.push(args)
    }
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('[data-action="read-inventory-item"]').hasText('Learn')
    await click('[data-action="read-inventory-item"]')
    assert.deepEqual(calls, [[item.id, '0']])
    client.events.emit('Player:InventoryUpdated', { ...client.inventoryState, items: [{ ...item, use: undefined }] })
    await settled()
    assert.dom('[data-action="read-inventory-item"]').doesNotExist()
  })

  function providePutClient(put: ItemAction, take: ItemAction = async () => {}) {
    const ownedItem = {
      id: 'private-owned-item',
      slot: 0,
      label: 'Item <img src=x onerror=alert(1)>',
      type: 'Generic',
      prototypeId: 900003,
    }
    const weapon = { id: 'private-owned-weapon', slot: 1, label: 'Weapon', type: 'Weapon', prototypeId: 2001 }
    const fixture = provideInventoryClient(take, { items: [ownedItem, weapon], canPut: true, put })
    fixture.client.useTarget = async targetId => {
      fixture.client.events.emit('Player:InteractionUpdated', {
        targetId,
        kind: 'container',
        status: 'completed',
        message: 'Container inspected.',
        inspected: true,
        revision: 5,
        canTake: true,
        canPut: true,
        items: [],
      })
    }
    return { ...fixture, ownedItem, weapon }
  }

  test('inventory quantities follow private updates without exposing IDs or granting Gold transfer controls', async function (this: RenderingTestContext, assert) {
    const label = 'Workshop Gold <img src=x onerror=alert(1)>'
    const gold = { id: 'private-gold-pile', slot: 0, label, type: 'Gold', prototypeId: 9076, quantity: 37 }
    const { client } = provideInventoryClient(async () => {}, {
      items: [
        gold,
        { id: 'ordinary-item', slot: 1, label: 'Token', type: 'Generic', prototypeId: 900003 },
        { id: 'single-pile', slot: 2, label: 'Single Gold', type: 'Gold', prototypeId: 9076, quantity: 1 },
      ],
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('[data-inventory-items] li:first-child span').hasText(`${label} × 37`)
    assert
      .dom('[data-inventory-items] li:nth-child(2) span')
      .hasText('Token', 'an absent quantity has no inferred balance')
    assert.dom('[data-inventory-items] li:nth-child(3) span').hasText('Single Gold', 'one item needs no multiplier')
    assert.dom('[data-inventory-items] img').doesNotExist('private labels remain escaped')
    assert.dom('[data-inventory-items]').doesNotIncludeText('private-gold-pile')
    assert.dom('[data-inventory-items]').doesNotIncludeText('9076')
    assert.dom('[data-action="put-item"]').doesNotExist('quantity display grants no ordinary Gold transfer capability')
    assert.dom('[data-action="drop-item"]').doesNotExist()
    for (const quantity of [25, 4]) {
      client.events.emit('Player:InventoryUpdated', {
        status: 'ready',
        known: true,
        ownerId: '16086.json',
        items: [{ ...gold, quantity }],
        message: 'Inventory ready.',
      })
      await settled()
      assert
        .dom('[data-inventory-items] li span')
        .hasText(`${label} × ${quantity}`, 'the committed private quantity replaces the old value')
    }
  })

  test('private ammunition shows all subtype names and zero one counts without granting item actions', async function (this: RenderingTestContext, assert) {
    const label = 'Supply <img src=x onerror=alert(1)>',
      names = ['Arrows', 'Bullets', 'Power cells', 'Fuel'],
      rows = names.map((_, type) => ({
        id: 'private-ammo-' + type,
        slot: type,
        label: type === 0 ? label : 'Supply',
        type: 'Ammo',
        prototypeId: 7058 + type,
        quantity: type === 0 ? 0 : type === 1 ? 1 : 34,
        ammunition: { profile: 'original-ammunition-v1' as const, type: type as 0 | 1 | 2 | 3 },
      })),
      { client } = provideInventoryClient(
        async () => {
          assert.ok(false, 'readonly Ammo must not Take')
        },
        {
          items: rows,
          canPut: true,
          put: async () => {
            assert.ok(false, 'readonly Ammo must not Put')
          },
        },
      )
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('[data-inventory-items] li:first-child span').hasText(label + ' × 0')
    assert.dom('[data-inventory-items] li:nth-child(2) span').hasText('Supply × 1')
    for (let index = 0; index < 4; index++)
      assert
        .dom('[data-inventory-items] li:nth-child(' + (index + 1) + ') [data-item-ammunition]')
        .hasText('— ' + names[index])
    assert.dom('[data-inventory-items] img').doesNotExist()
    assert.dom('[data-inventory-items]').doesNotIncludeText('private-ammo-0')
    assert.dom('[data-inventory-items]').doesNotIncludeText('7058')
    for (const action of ['drop-item', 'put-item', 'use-inventory-item', 'equip-item'])
      assert.dom('[data-inventory-items] [data-action="' + action + '"]').doesNotExist()
    const update = {
      ...rows[0],
      quantity: 1,
      ammunition: { profile: 'original-ammunition-v1' as const, type: 0 as 0 | 1 | 2 | 3 },
    }
    client.events.emit('Player:InventoryUpdated', {
      status: 'ready',
      known: true,
      ownerId: '16086.json',
      items: [update],
      message: 'Ammo updated.',
    })
    update.ammunition.type = 3
    await settled()
    assert.dom('[data-inventory-items] li span').hasText(label + ' × 1')
    assert
      .dom('[data-inventory-items] [data-item-ammunition]')
      .hasText('— Arrows', 'the event is a detached subtype snapshot')
    client.events.emit('Player:InventoryUpdated', {
      status: 'ready',
      known: true,
      ownerId: '16086.json',
      items: [{ ...rows[3], quantity: 0 }],
      message: 'Ammo updated.',
    })
    await settled()
    assert.dom('[data-inventory-items] li span').hasText('Supply × 0')
    assert.dom('[data-inventory-items] [data-item-ammunition]').hasText('— Fuel')
  })

  test('private container ammunition is visible but never offers Take or Take All', async function (this: RenderingTestContext, assert) {
    const row = {
        id: 'stored-ammo',
        slot: 0,
        label: 'Stored arrows',
        type: 'Ammo',
        prototypeId: 7058,
        quantity: 1,
        ammunition: { profile: 'original-ammunition-v1' as const, type: 0 as const },
      },
      { client } = provideInventoryClient(async () => {
        assert.ok(false, 'no Ammo transfer without a separate capability')
      })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    client.events.emit('Player:InteractionUpdated', {
      targetId: 'synthetic/container-a.json',
      kind: 'container',
      status: 'completed',
      message: 'Container inspected.',
      inspected: true,
      revision: 5,
      canTake: true,
      canPut: true,
      items: [row],
    })
    await settled()
    assert.dom('[data-container-items] li span').hasText('Stored arrows × 1')
    assert.dom('[data-container-items] [data-item-ammunition]').hasText('— Arrows')
    assert.dom('[data-action="take-item"]').doesNotExist()
    assert.dom('[data-action="take-all-items"]').doesNotExist()
  })
  function provideTakeAllClient(
    takeAll: TargetAction,
    {
      known = true,
      contents = [
        { id: 'private-batch-a', slot: 3, label: 'Item A', type: 'Generic', prototypeId: 900003 },
        { id: 'private-batch-b', slot: 7, label: 'Item B', type: 'Generic', prototypeId: 900003 },
      ],
      items = [],
    }: { known?: boolean; contents?: FixtureItem[]; items?: Partial<FixtureItem>[] } = {},
  ) {
    const individualCalls: { targetId: string; itemId: string }[] = []
    const fixture = provideInventoryClient(
      async (_client, targetId, itemId) => {
        individualCalls.push({ targetId, itemId })
      },
      { known, items },
    )
    fixture.client.useTarget = async targetId => {
      fixture.client.events.emit('Player:InteractionUpdated', {
        targetId,
        kind: 'container',
        status: 'completed',
        message: 'Container inspected.',
        inspected: true,
        revision: 5,
        canTake: known,
        canPut: known,
        items: contents,
      })
    }
    fixture.client.takeAllItems = targetId => takeAll(fixture.client, targetId)
    return { ...fixture, contents, individualCalls }
  }

  function provideGroundClient({
    pickup = async () => {},
    drop = async () => {},
    known = true,
    items = [],
    groundItems = [
      {
        id: 'visible-workshop-pebble',
        kind: 'ground',
        label: 'Workshop pebble',
        type: 'Generic',
        prototypeId: 900007,
        location: [4, 7],
      },
    ],
  }: {
    pickup?: TargetAction
    drop?: (client: FixtureClient, itemId: string, quantity?: number) => unknown
    known?: boolean
    items?: Partial<FixtureItem>[]
    groundItems?: FixtureItem[]
  } = {}) {
    const fixture = provideInventoryClient(async () => {}, { known, items })
    fixture.client.authorityState.groundItems = groundItems
    fixture.client.pickupGroundItem = targetId => pickup(fixture.client, targetId)
    fixture.client.dropItem = (itemId, quantity) => drop(fixture.client, itemId, quantity)
    return { ...fixture, groundItems }
  }

  test('Ground Pickup and Drop wait for public floor and private inventory events', async function (this: RenderingTestContext, assert) {
    let completePickup!: (value?: unknown) => void, completeDrop!: (value?: unknown) => void
    const calls: unknown[] = []
    const {
      client,
      groundItems: [pebble],
    } = provideGroundClient({
      pickup(replica, targetId) {
        calls.push({ action: 'pickup', targetId })
        return new Promise<unknown>(resolve => {
          completePickup = () => {
            replica.events.emit('World:GroundItemsUpdated', [])
            replica.events.emit('Player:InventoryUpdated', {
              status: 'ready',
              known: true,
              ownerId: '16086.json',
              items: [
                { id: pebble.id, slot: 0, label: pebble.label, type: 'Generic', prototypeId: 900007, canDrop: true },
              ],
              message: 'Item picked up.',
            })
            replica.events.emit('Player:GroundUpdated', {
              action: 'pickup',
              status: 'completed',
              message: 'Item picked up.',
            })
            resolve(undefined)
          }
        })
      },
      drop(replica, itemId) {
        calls.push({ action: 'drop', itemId })
        return new Promise<unknown>(resolve => {
          completeDrop = () => {
            replica.events.emit('World:GroundItemsUpdated', [{ ...pebble, location: [4, 6] }])
            replica.events.emit('Player:InventoryUpdated', {
              status: 'ready',
              known: true,
              ownerId: '16086.json',
              items: [],
              message: 'Your inventory is empty.',
            })
            replica.events.emit('Player:GroundUpdated', {
              action: 'drop',
              status: 'completed',
              message: 'Item dropped.',
            })
            resolve(undefined)
          }
        })
      },
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('[data-ground-panel]').exists()
    assert.dom('#ground-target option:checked').hasText('Workshop pebble 1')
    assert.dom('[data-ground-panel]').doesNotIncludeText(pebble.id)
    await click('[data-action="pickup-ground-item"]')
    assert.deepEqual(calls, [{ action: 'pickup', targetId: pebble.id }])
    client.events.emit('Player:InteractionUpdated', {
      kind: 'ground',
      targetId: pebble.id,
      status: 'pending',
      message: 'Approaching item…',
    })
    assert.dom('#door-target').hasValue('synthetic/door-a.json', 'a ground approach does not select a door')
    assert.dom('[data-ground-panel]').hasAttribute('aria-busy', 'true')
    assert.dom('#ground-target').isDisabled()
    assert.dom('[data-action="pickup-ground-item"]').isDisabled()
    assert.dom('[data-action="inspect-container"]').isDisabled()
    assert.dom('[data-action="use-door"]').isDisabled()
    assert.dom('[data-action="save-checkpoint"]').isDisabled()
    assert.dom('[data-action="toggle-pause"]').isDisabled()
    assert.dom('#ground-target option').exists({ count: 1 }, 'the public item stays until the host removes it')
    assert.dom('[data-inventory-items]').hasText('Your inventory is empty.')
    completePickup()
    await waitUntil(() => this.element.querySelector('[data-action="drop-item"]'))
    assert.dom('[data-ground-empty]').exists()
    assert.dom('[data-inventory-items] li span').hasText('Workshop pebble')
    assert.dom('[data-action="drop-item"]').hasAttribute('aria-label', 'Drop Workshop pebble')
    await click('[data-action="drop-item"]')
    assert.deepEqual(calls, [
      { action: 'pickup', targetId: pebble.id },
      { action: 'drop', itemId: pebble.id },
    ])
    assert.dom('[data-action="drop-item"]').isDisabled()
    assert
      .dom('[data-inventory-items] li span')
      .hasText('Workshop pebble', 'Drop does not remove a private row optimistically')
    assert.dom('[data-ground-empty]').exists()
    completeDrop()
    await waitUntil(() => !this.element.querySelector('[data-action="drop-item"]'))
    assert.dom('[data-inventory-items]').hasText('Your inventory is empty.')
    assert.dom('#ground-target option:checked').hasText('Workshop pebble 1')
    assert.dom('[data-ground-status]').hasText('Item dropped.')
    assert.dom('[data-action="pickup-ground-item"]').isNotDisabled()
  })

  test('Drop requires an explicit Generic capability and escapes private labels', async function (this: RenderingTestContext, assert) {
    const label = 'Pebble <img src=x onerror="alert(1)"> & "stone"'
    provideGroundClient({
      groundItems: [],
      items: [
        { id: 'eligible-pebble', slot: 0, label, type: 'Generic', prototypeId: 900007, canDrop: true },
        { id: 'ordinary-item', slot: 1, label: 'Item', type: 'Generic', prototypeId: 900003 },
        { id: 'unsupported-key', slot: 2, label: 'Key', type: 'Key', prototypeId: 900005, canDrop: true },
      ],
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('[data-action="drop-item"]').exists({ count: 1 }, 'type alone never grants authored Drop behavior')
    assert.dom('[data-action="drop-item"]').hasAttribute('data-item-id', 'eligible-pebble')
    assert.dom('[data-action="drop-item"]').hasAttribute('aria-label', `Drop ${label}`)
    assert.dom('[data-action="drop-item"]').doesNotHaveAttribute('onerror')
    assert.dom('[data-inventory-items] li:first-child span').hasText(label)
    assert.dom('[data-inventory-items] img').doesNotExist()
    assert.dom('[data-action="put-item"]').doesNotExist('Drop does not require selecting or inspecting a container')
  })

  test('native Food interaction targets initialize the real pickup UI without entering the legacy ground roster', async function (this: RenderingTestContext, assert) {
    const label = 'Healing <potion> & source',
      food: FixtureItem = {
        id: 'native/private-source-potion.json',
        label,
        type: 'Food',
        prototypeId: 10094,
        kind: 'ground',
        location: [4, 7],
      }
    const calls: string[] = []
    let complete!: (value?: unknown) => void
    const { client } = provideGroundClient({
      groundItems: [],
      pickup: async (_replica, id) => {
        calls.push(id)
        return new Promise(resolve => {
          complete = resolve
        })
      },
    })
    client.getGroundInteractionTargets = () => [food]
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('#ground-target option').exists({ count: 1 })
    assert.dom('#ground-target option:checked').hasText(`${label} 1`)
    assert.dom('[data-ground-panel] img').doesNotExist()
    assert.dom('[data-ground-panel]').doesNotIncludeText(food.id)
    assert.deepEqual(
      client.authorityState.groundItems,
      [],
      'interaction metadata did not become a legacy render roster',
    )
    await click('[data-action="pickup-ground-item"]')
    assert.deepEqual(calls, [food.id])
    assert.dom('[data-inventory-items]').hasText('Your inventory is empty.', 'no optimistic ownership')
    client.events.emit('World:GroundItemsUpdated', [])
    client.events.emit('Player:InventoryUpdated', {
      status: 'ready',
      known: true,
      ownerId: '16086.json',
      items: [{ id: food.id, slot: 3, label, type: 'Food', prototypeId: 10094, canDrop: true }],
      message: 'Item picked up.',
    })
    complete()
    await settled()
    assert.dom('[data-action="drop-item"]').exists({ count: 1 })
    assert.dom('[data-action="drop-item"]').hasAttribute('data-item-id', food.id)
    assert.dom('[data-action="use-inventory-item"]').doesNotExist('Food and pickup do not manufacture Use capability')
  })

  test('Food Drop requires its own explicit private capability and waits for the authority', async function (this: RenderingTestContext, assert) {
    const calls: string[] = [],
      label = 'Potion <label> & drop'
    let complete!: (value?: unknown) => void
    const { client } = provideGroundClient({
      groundItems: [],
      items: [
        { id: 'drop-food', slot: 0, label, type: 'Food', prototypeId: 10094, canDrop: true },
        { id: 'no-drop-food', slot: 1, label: 'Unsupported Food', type: 'Food', prototypeId: 10094 },
      ],
      drop: async (_replica, id) => {
        calls.push(id)
        return new Promise(resolve => {
          complete = resolve
        })
      },
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('[data-action="drop-item"]').exists({ count: 1 })
    assert.dom('[data-action="drop-item"]').hasAttribute('data-item-id', 'drop-food')
    await click('[data-action="drop-item"]')
    assert.deepEqual(calls, ['drop-food'])
    assert.dom('[data-inventory-items] li').exists({ count: 2 })
    assert.dom('[data-action="drop-item"]').isDisabled()
    client.events.emit('Player:InventoryUpdated', {
      status: 'ready',
      known: true,
      ownerId: '16086.json',
      items: [{ id: 'no-drop-food', slot: 1, label: 'Unsupported Food', type: 'Food', prototypeId: 10094 }],
      message: 'Item dropped.',
    })
    complete()
    await settled()
    assert.dom('[data-action="drop-item"]').doesNotExist()
  })

  test('Gold Drop requires its private capability and waits for committed new-pile events', async function (this: RenderingTestContext, assert) {
    const calls: string[] = [],
      label = 'Gold <label> & source'
    let complete!: (value?: unknown) => void
    const { client } = provideGroundClient({
      groundItems: [],
      items: [
        { id: 'held-gold', slot: 0, label, type: 'Gold', prototypeId: 9076, quantity: 23, weight: 0, canDrop: true },
        {
          id: 'no-cap-gold',
          slot: 1,
          label: 'Unannounced Gold',
          type: 'Gold',
          prototypeId: 9076,
          quantity: 8,
          weight: 0,
        },
      ],
      drop: async (_replica, id) => {
        calls.push(id)
        return new Promise(resolve => {
          complete = resolve
        })
      },
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('[data-action="drop-item"]').exists({ count: 1 })
    assert.dom('[data-action="drop-item"]').hasAttribute('data-item-id', 'held-gold')
    assert.dom('[data-inventory-items] li:first-child span').hasText(`${label} × 23`)
    assert.dom('[data-action="put-item"]').doesNotExist('Gold Drop grants no container transfer')
    assert.dom('[data-gold-drop-amount]').exists({ count: 1 })
    assert.dom('[data-gold-drop-amount]').hasValue('23')
    assert.dom('[data-action="drop-gold-amount"]').isNotDisabled('the separate whole Drop remains available')
    await click('[data-action="drop-item"]')
    assert.deepEqual(calls, ['held-gold'])
    assert.dom('[data-action="drop-item"]').isDisabled()
    assert.dom('[data-inventory-items] li').exists({ count: 2 })
    client.events.emit('World:GroundItemsUpdated', [
      { id: 'new-ground-gold', kind: 'ground', label, type: 'Gold', prototypeId: 9076, location: [4, 7] },
    ])
    client.events.emit('Player:InventoryUpdated', {
      status: 'ready',
      known: true,
      ownerId: '16086.json',
      items: [
        {
          id: 'no-cap-gold',
          slot: 0,
          label: 'Unannounced Gold',
          type: 'Gold',
          prototypeId: 9076,
          quantity: 8,
          weight: 0,
        },
      ],
      message: 'Item dropped.',
    })
    complete()
    await settled()
    assert.dom('[data-action="drop-item"]').doesNotExist()
    assert.dom('#ground-target option:checked').hasText(`${label} 1`)
    assert.dom('[data-ground-panel]').doesNotIncludeText('new-ground-gold')
    assert.dom('[data-ground-panel] img').doesNotExist()
  })

  test('Gold amount controls reject invalid fractions and wait for the exact partial Drop outcome', async function (this: RenderingTestContext, assert) {
    const calls: unknown[] = []
    let complete!: (value?: unknown) => void
    const gold = {
      id: 'held-gold',
      slot: 0,
      label: 'Gold',
      type: 'Gold',
      prototypeId: 9076,
      quantity: 23,
      weight: 0,
      canDrop: true,
    }
    const { client } = provideGroundClient({
      groundItems: [],
      items: [gold],
      drop: async (_replica, id, quantity) => {
        calls.push({ id, quantity })
        return new Promise(resolve => {
          complete = resolve
        })
      },
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('[data-gold-drop-amount]').hasAttribute('min', '1')
    assert.dom('[data-gold-drop-amount]').hasAttribute('max', '23')
    for (const amount of ['', '0', '24', '1.5']) {
      await fillIn('[data-gold-drop-amount]', amount)
      assert.dom('[data-action="drop-gold-amount"]').isDisabled()
    }
    assert.deepEqual(calls, [])
    await fillIn('[data-gold-drop-amount]', '7')
    await click('[data-action="drop-gold-amount"]')
    assert.deepEqual(calls, [{ id: 'held-gold', quantity: 7 }])
    assert.dom('[data-gold-drop-amount]').isDisabled()
    assert.dom('[data-inventory-items] li span').hasText('Gold × 23', 'no optimistic debit')
    client.events.emit('Player:InventoryUpdated', {
      status: 'ready',
      known: true,
      ownerId: '16086.json',
      items: [{ ...gold, quantity: 16 }],
      message: 'Item dropped.',
    })
    complete()
    await settled()
    assert.dom('[data-inventory-items] li span').hasText('Gold × 16')
    assert.dom('[data-action="drop-item"]').isDisabled('private ownership alone does not complete the ground action')
    client.events.emit('Player:GroundUpdated', { action: 'drop', status: 'completed', message: 'Item dropped.' })
    await settled()
    assert.dom('[data-action="drop-item"]').isNotDisabled('whole Drop remains a separate action')
  })

  test('Ground rejection is escaped and preserves verified floor and inventory rows', async function (this: RenderingTestContext, assert) {
    const message = 'Item moved. <img src=x onerror=alert(1)>'
    provideGroundClient({
      pickup: async () => {
        throw new Error(message)
      },
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    await click('[data-action="pickup-ground-item"]')
    assert.dom('[data-ground-status]').hasText(message)
    assert.dom('[data-ground-status] img').doesNotExist()
    assert.dom('#ground-target option').exists({ count: 1 })
    assert.dom('[data-inventory-items]').hasText('Your inventory is empty.')
    assert.dom('[data-action="pickup-ground-item"]').isNotDisabled()
    assert.dom('[data-runtime-state]').hasAttribute('data-runtime-state', 'running')
  })

  test('pause, checkpoint and unknown ownership disable Ground commands and teardown ignores late events', async function (this: RenderingTestContext, assert) {
    let finish!: (value?: unknown) => void
    const { client, listeners, groundItems } = provideGroundClient({
      pickup: () =>
        new Promise<unknown>(resolve => {
          finish = resolve
        }),
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    client.events.emit('Player:PauseUpdated', {
      supported: true,
      paused: true,
      status: 'completed',
      message: 'Paused.',
    })
    await waitUntil(() => this.element.querySelector<HTMLButtonElement>('[data-action="pickup-ground-item"]')!.disabled)
    assert.dom('[data-action="pickup-ground-item"]').isDisabled()
    client.events.emit('Player:PauseUpdated', {
      supported: true,
      paused: false,
      status: 'completed',
      message: 'Running.',
    })
    client.events.emit('Player:CheckpointUpdated', { status: 'pending', message: 'Loading checkpoint…' })
    await waitUntil(() => this.element.querySelector<HTMLButtonElement>('[data-action="pickup-ground-item"]')!.disabled)
    assert.dom('[data-action="pickup-ground-item"]').isDisabled()
    client.events.emit('Player:CheckpointUpdated', { status: 'completed', message: 'Checkpoint loaded.' })
    client.events.emit('Player:InventoryUpdated', {
      status: 'unavailable',
      known: false,
      items: [],
      message: 'Inventory unavailable.',
    })
    await waitUntil(() => !this.element.querySelector('[data-inventory-items]'))
    assert.dom('[data-action="pickup-ground-item"]').isDisabled()
    assert.dom('[data-action="drop-item"]').doesNotExist()
    client.events.emit('Player:InventoryUpdated', {
      status: 'ready',
      known: true,
      ownerId: '16086.json',
      items: [],
      message: 'Inventory ready.',
    })
    await waitUntil(
      () => !this.element.querySelector<HTMLButtonElement>('[data-action="pickup-ground-item"]')!.disabled,
    )
    await click('[data-action="pickup-ground-item"]')
    await clearRender()
    assert.strictEqual(listeners.get('World:GroundItemsUpdated')!.size, 0)
    assert.strictEqual(listeners.get('Player:GroundUpdated')!.size, 0)
    client.events.emit('World:GroundItemsUpdated', groundItems)
    client.events.emit('Player:GroundUpdated', { status: 'completed', message: 'Late pickup.' })
    finish()
    assert.dom('[data-ground-panel]').doesNotExist()
    assert.dom('[data-inventory-panel]').doesNotExist()
  })

  test('Take submits the inspected Generic item and waits for private owner updates', async function (this: RenderingTestContext, assert) {
    let complete!: (value?: unknown) => void
    const calls: unknown[] = []
    const { client, item } = provideInventoryClient((replica, targetId, itemId) => {
      calls.push({ targetId, itemId })
      return new Promise<unknown>(resolve => {
        complete = () => {
          replica.events.emit('Player:InteractionUpdated', {
            targetId,
            kind: 'container',
            status: 'completed',
            message: 'Item taken.',
            inspected: true,
            revision: 6,
            canTake: true,
            items: [],
          })
          replica.events.emit('Player:InventoryUpdated', {
            status: 'ready',
            known: true,
            ownerId: '16086.json',
            items: [{ ...item, label: 'Item <img src=x onerror=alert(1)>' }],
            message: 'Inventory ready.',
          })
          resolve(undefined)
        }
      })
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('[data-inventory-panel]').exists()
    assert.dom('[data-inventory-items]').hasText('Your inventory is empty.')
    assert.dom('[data-inventory-panel]').doesNotIncludeText('16086.json')
    await click('[data-action="inspect-container"]')
    assert.dom('[data-action="take-item"]').exists({ count: 1 }, 'equipment is outside the supported Take subset')
    await click('[data-action="take-item"]')
    assert.deepEqual(calls, [{ targetId: 'synthetic/container-a.json', itemId: item.id }])
    assert.dom('[data-container-panel]').hasAttribute('aria-busy', 'true')
    assert.dom('[data-action="take-item"]').isDisabled()
    assert.dom('[data-action="inspect-container"]').isDisabled()
    assert.dom('[data-action="use-door"]').isDisabled()
    assert.dom('[data-action="save-checkpoint"]').isDisabled()
    assert.dom('[data-action="load-checkpoint"]').isDisabled()
    assert.dom('[data-action="toggle-pause"]').isDisabled()
    assert.dom('[data-inventory-items]').hasText('Your inventory is empty.', 'ownership is not changed optimistically')
    assert.dom('[data-container-items] li').exists({ count: 2 })
    assert.strictEqual(client.inventoryState!.items.length, 0, 'the view never mutates the client inventory')
    complete()
    await waitUntil(() => !this.element.querySelector('[data-action="take-item"]'))
    assert.dom('[data-container-items]').hasText('This inventory is empty.')
    assert.dom('[data-inventory-items] li').hasText('Item <img src=x onerror=alert(1)>')
    assert.dom('[data-inventory-items] img').doesNotExist()
    assert.dom('[data-inventory-panel]').doesNotIncludeText('private-item-a')
    assert.dom('[data-action="save-checkpoint"]').isNotDisabled()
  })

  test('standalone Key Take and Put submit private item identities and wait for server owner events', async function (this: RenderingTestContext, assert) {
    let completeTake!: (value?: unknown) => void, completePut!: (value?: unknown) => void
    const calls: unknown[] = []
    const key = { id: 'private-standalone-key', slot: 3, label: 'Key', type: 'Key', prototypeId: 900005 }
    const ownedKey = { ...key, slot: 0 }
    const { client } = provideInventoryClient(
      (replica, targetId, itemId) => {
        calls.push({ kind: 'take', targetId, itemId })
        return new Promise<unknown>(resolve => {
          completeTake = () => {
            replica.events.emit('Player:InteractionUpdated', {
              targetId,
              kind: 'container',
              status: 'completed',
              message: 'Item taken.',
              inspected: true,
              revision: 6,
              canTake: true,
              canPut: true,
              items: [],
            })
            replica.events.emit('Player:InventoryUpdated', {
              status: 'ready',
              known: true,
              ownerId: '16086.json',
              items: [ownedKey],
              message: 'Inventory ready.',
            })
            resolve(undefined)
          }
        })
      },
      {
        canPut: true,
        put(replica, targetId, itemId) {
          calls.push({ kind: 'put', targetId, itemId })
          return new Promise<unknown>(resolve => {
            completePut = () => {
              replica.events.emit('Player:InteractionUpdated', {
                targetId,
                kind: 'container',
                status: 'completed',
                message: 'Item put in container.',
                inspected: true,
                revision: 7,
                canTake: true,
                canPut: true,
                items: [{ ...key, slot: 0 }],
              })
              replica.events.emit('Player:InventoryUpdated', {
                status: 'ready',
                known: true,
                ownerId: '16086.json',
                items: [],
                message: 'Inventory ready.',
              })
              resolve(undefined)
            }
          })
        },
      },
    )
    client.useTarget = async targetId => {
      client.events.emit('Player:InteractionUpdated', {
        targetId,
        kind: 'container',
        status: 'completed',
        message: 'Container inspected.',
        inspected: true,
        revision: 5,
        canTake: true,
        canPut: true,
        items: [key],
      })
    }
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    await click('[data-action="inspect-container"]')
    assert.dom('[data-container-items] li span').hasText('Key')
    assert.dom('[data-action="take-item"]').hasAttribute('data-item-id', key.id)
    await click('[data-action="take-item"]')
    assert.deepEqual(calls, [{ kind: 'take', targetId: 'synthetic/container-a.json', itemId: key.id }])
    assert.dom('[data-inventory-items]').hasText('Your inventory is empty.')
    assert.dom('[data-container-items] li span').hasText('Key', 'the source remains visible while the host decides')
    assert.dom('[data-action="take-item"]').isDisabled()
    completeTake()
    await waitUntil(() => this.element.querySelector('[data-action="put-item"]'))
    assert.dom('[data-inventory-items] li span').hasText('Key')
    assert.dom('[data-action="put-item"]').hasAttribute('aria-label', 'Put Key in selected container')
    await click('[data-action="put-item"]')
    assert.deepEqual(calls, [
      { kind: 'take', targetId: 'synthetic/container-a.json', itemId: key.id },
      { kind: 'put', targetId: 'synthetic/container-a.json', itemId: key.id },
    ])
    assert.dom('[data-inventory-items] li span').hasText('Key', 'putting does not change ownership optimistically')
    assert.dom('[data-container-items]').hasText('This inventory is empty.')
    completePut()
    await waitUntil(() => !this.element.querySelector('[data-action="put-item"]'))
    assert.dom('[data-inventory-items]').hasText('Your inventory is empty.')
    assert.dom('[data-container-items] li span').hasText('Key')
    assert.dom('[data-action="take-item"]').exists()
    assert.dom('[data-container-panel]').doesNotIncludeText(key.id)
    assert.dom('[data-inventory-panel]').doesNotIncludeText('900005')
    assert.deepEqual(client.inventoryState!.items, [], 'the component never edits the client inventory itself')
  })

  test('a locked container uses private server access and clears its inspection after a held key is put away', async function (this: RenderingTestContext, assert) {
    const calls: unknown[] = []
    const target = 'synthetic/container-b.json'
    const key = { id: 'private-lock-key', slot: 0, label: 'Key', type: 'Key', prototypeId: 900005 }
    const prize = {
      id: 'private-locked-prize',
      slot: 3,
      label: 'Workshop keepsake',
      type: 'Generic',
      prototypeId: 900006,
    }
    const message = 'Container is locked; hold a matching key. <img src=x onerror=alert(1)>'
    let held = true
    const { client } = provideInventoryClient(
      async (_replica, targetId, itemId) => {
        calls.push({ kind: 'take', targetId, itemId })
        throw new Error(message)
      },
      {
        items: [key],
        canPut: true,
        put: async (replica, targetId, itemId) => {
          calls.push({ kind: 'put', targetId, itemId })
          held = false
          replica.events.emit('Player:InteractionUpdated', {
            targetId,
            kind: 'container',
            status: 'completed',
            message: 'Item put in container.',
            inspected: true,
            revision: 6,
            canTake: true,
            canPut: true,
            items: [prize, { ...key, slot: 0 }],
          })
          replica.events.emit('Player:InventoryUpdated', {
            status: 'ready',
            known: true,
            ownerId: '16086.json',
            items: [],
            message: 'Your inventory is empty.',
          })
        },
      },
    )
    client.authorityState.containers![1] = {
      ...client.authorityState.containers![1],
      usable: true,
      reason: 'A matching held key is required.',
    }
    client.useTarget = async (...args) => {
      calls.push({ kind: 'use', args })
      if (!held) throw new Error(message)
      client.events.emit('Player:InteractionUpdated', {
        targetId: args[0],
        kind: 'container',
        status: 'completed',
        message: 'Container inspected.',
        inspected: true,
        revision: 5,
        canTake: true,
        canPut: true,
        items: [prize],
      })
    }
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    this.element.querySelector<HTMLSelectElement>('#container-target')!.value = target
    await triggerEvent('#container-target', 'change')
    await click('[data-action="inspect-container"]')
    assert.deepEqual(
      calls,
      [{ kind: 'use', args: [target] }],
      'the view submits only the target, without a key decision',
    )
    assert.dom('#container-target option:checked').hasText('Container 2 (locked)')
    assert.dom('[data-container-items] li span').hasText(prize.label)
    assert.dom('[data-container-panel]').includesText('A matching held key is required.')
    assert.dom('[data-inventory-items] li span').hasText('Key')
    await click('[data-action="put-item"]')
    assert.dom('[data-inventory-items]').hasText('Your inventory is empty.')
    assert
      .dom('#container-target option:checked')
      .hasText('Container 2 (locked)', 'access never clears the public lock')
    assert.dom('[data-container-items] li').exists({ count: 2 })
    await click('[data-action="take-item"][data-item-id="private-locked-prize"]')
    assert.deepEqual(
      calls,
      [
        { kind: 'use', args: [target] },
        { kind: 'put', targetId: target, itemId: key.id },
        { kind: 'take', targetId: target, itemId: prize.id },
      ],
      'each new transfer remains a server request after access changes',
    )
    assert.dom('[data-container-status]').hasText(message)
    assert.dom('[data-container-status] img').doesNotExist()
    assert.dom('[data-container-items]').doesNotExist('denial clears previously authorized private rows')
    assert.dom('[data-action="take-all-items"]').doesNotExist()
    assert.dom('[data-inventory-items]').hasText('Your inventory is empty.')
    assert.dom('[data-action="inspect-container"]').isNotDisabled('the player can retry after recovering a key')
    assert.dom('[data-runtime-state]').hasAttribute('data-runtime-state', 'running')
  })

  test('Take rejection clears stale container contents and preserves a verified actor inventory', async function (this: RenderingTestContext, assert) {
    const message = 'Item changed. <img src=x onerror=alert(1)>'
    provideInventoryClient(
      async () => {
        throw new Error(message)
      },
      {
        items: [{ id: 'owned-safe-item', slot: 0, label: 'Existing item', type: 'Generic', prototypeId: 900003 }],
      },
    )
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    await click('[data-action="inspect-container"]')
    await click('[data-action="take-item"]')
    assert.dom('[data-container-items]').doesNotExist()
    assert.dom('[data-container-status]').hasText(message)
    assert.dom('[data-container-status] img').doesNotExist()
    assert.dom('[data-inventory-items] li').hasText('Existing item')
    assert.dom('[data-action="inspect-container"]').isNotDisabled()
    assert.dom('[data-runtime-state]').hasAttribute('data-runtime-state', 'running')
  })

  test('paused, checkpoint and inventory requests disable Take without changing owner lists', async function (this: RenderingTestContext, assert) {
    const { client } = provideInventoryClient(async () => assert.step('unexpected take'))
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    await click('[data-action="inspect-container"]')
    client.events.emit('Player:PauseUpdated', {
      supported: true,
      paused: true,
      status: 'completed',
      message: 'Local game paused.',
    })
    await waitUntil(() => this.element.querySelector<HTMLButtonElement>('[data-action="take-item"]')!.disabled)
    assert.dom('[data-action="take-item"]').isDisabled()
    client.events.emit('Player:PauseUpdated', {
      supported: true,
      paused: false,
      status: 'completed',
      message: 'Local game running.',
    })
    await waitUntil(() => !this.element.querySelector<HTMLButtonElement>('[data-action="take-item"]')!.disabled)
    client.events.emit('Player:CheckpointUpdated', { status: 'pending', message: 'Saving checkpoint…' })
    await waitUntil(() => this.element.querySelector<HTMLButtonElement>('[data-action="take-item"]')!.disabled)
    assert.dom('[data-action="take-item"]').isDisabled()
    client.events.emit('Player:CheckpointUpdated', { status: 'completed', message: 'Checkpoint saved.' })
    client.events.emit('Player:InventoryUpdated', {
      status: 'pending',
      known: false,
      items: [],
      message: 'Refreshing inventory…',
    })
    await waitUntil(() => this.element.querySelector('[data-inventory-status]')!.textContent!.includes('Refreshing'))
    assert.dom('[data-action="take-item"]').isDisabled()
    assert.dom('[data-action="toggle-pause"]').isDisabled()
    assert.dom('[data-action="save-checkpoint"]').isDisabled()
    assert.dom('[data-inventory-items]').doesNotExist()
    assert.verifySteps([])
  })

  test('unknown original actor inventory is never displayed as empty or offered Take', async function (this: RenderingTestContext, assert) {
    const { client } = provideInventoryClient(async () => assert.step('unexpected take'), {
      known: false,
      items: [{ label: 'Unverified private row' }],
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('[data-inventory-status]').hasText('Original actor inventory has not been recovered.')
    assert.dom('[data-inventory-items]').doesNotExist()
    assert.dom('[data-inventory-panel]').doesNotIncludeText('empty')
    assert.dom('[data-inventory-panel]').doesNotIncludeText('Unverified private row')
    await click('[data-action="inspect-container"]')
    assert.dom('[data-action="take-item"]').doesNotExist()
    assert.dom('[data-action="take-all-items"]').doesNotExist()
    assert.dom('[data-action="put-item"]').doesNotExist()
    client.events.emit('Player:InteractionUpdated', {
      targetId: 'synthetic/container-a.json',
      kind: 'container',
      status: 'completed',
      inspected: true,
      canTake: true,
      canPut: true,
      items: [{ id: 'item', type: 'Generic', label: 'Item' }],
    })
    await waitUntil(() => this.element.querySelector('[data-action="take-item"]'))
    assert.dom('[data-action="take-item"]').isDisabled('a stale capability cannot bypass unknown actor inventory')
    assert.dom('[data-action="take-all-items"]').doesNotExist('unknown actor ownership cannot authorize a batch')
    assert.dom('[data-action="put-item"]').doesNotExist('a stale capability cannot display unverified inventory')
    assert.verifySteps([])
  })

  test('load invalidation clears private owner views until replacement inventory arrives', async function (this: RenderingTestContext, assert) {
    let complete!: (value?: unknown) => void
    const { client } = provideInventoryClient(async () => {}, {
      items: [{ label: 'Previous item', type: 'Generic', id: 'previous', slot: 0, prototypeId: 900003 }],
      canPut: true,
    })
    client.loadCheckpoint = () => {
      client.events.emit('Player:InteractionUpdated', null)
      client.events.emit('Player:InventoryUpdated', {
        status: 'pending',
        known: false,
        items: [],
        message: 'Refreshing inventory…',
      })
      return new Promise<unknown>(resolve => {
        complete = () => {
          client.events.emit('Player:InventoryUpdated', {
            status: 'ready',
            known: true,
            ownerId: '16086.json',
            items: [],
            message: 'Inventory ready.',
          })
          resolve({ savedAt: '2026-10-12T12:00:00.000Z' })
        }
      })
    }
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    await click('[data-action="inspect-container"]')
    assert.dom('[data-action="put-item"]').exists()
    await click('[data-action="load-checkpoint"]')
    assert.dom('[data-container-items]').doesNotExist()
    assert.dom('[data-inventory-items]').doesNotExist()
    assert.dom('[data-inventory-panel]').doesNotIncludeText('Previous item')
    assert.dom('[data-action="put-item"]').doesNotExist()
    assert.dom('[data-action="inspect-container"]').isDisabled()
    complete()
    await waitUntil(() => this.element.querySelector('[data-inventory-items]'))
    assert.dom('[data-inventory-items]').hasText('Your inventory is empty.')
    assert.dom('[data-checkpoint-status]').hasText('Checkpoint loaded.')
    assert.dom('[data-container-items]').doesNotExist('load never restores a stale inspection')
  })

  test('private descriptive inventory names and Put accessibility labels render as escaped text', async function (this: RenderingTestContext, assert) {
    const { ownedItem } = providePutClient(async () => {})
    ownedItem.label = 'Workshop <img src=x onerror="alert(1)"> "token" & <svg onload="alert(2)">'
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('[data-inventory-items] li:first-child span').hasText(ownedItem.label)
    assert.dom('[data-inventory-items] img').doesNotExist()
    assert.dom('[data-inventory-items] svg').doesNotExist()
    assert.dom('[data-inventory-panel]').doesNotIncludeText(ownedItem.id)
    assert.dom('[data-inventory-panel]').doesNotIncludeText('900003')
    await click('[data-action="inspect-container"]')
    assert.dom('[data-action="put-item"]').hasAttribute('aria-label', `Put ${ownedItem.label} in selected container`)
    assert.dom('[data-action="put-item"]').doesNotHaveAttribute('onerror')
    assert.dom('[data-action="put-item"]').doesNotHaveAttribute('onload')
    assert.dom('[data-inventory-items] li:first-child span').hasText(ownedItem.label)
    assert.dom('[data-inventory-items] img').doesNotExist()
    assert.dom('[data-inventory-items] svg').doesNotExist()
  })

  test('Put waits for private owner updates and permits retaking the returned item', async function (this: RenderingTestContext, assert) {
    let complete!: (value?: unknown) => void
    const calls: unknown[] = []
    const { client, ownedItem, weapon } = providePutClient(
      (replica, targetId, itemId) => {
        calls.push({ kind: 'put', targetId, itemId })
        return new Promise<unknown>(resolve => {
          complete = () => {
            replica.events.emit('Player:InteractionUpdated', {
              targetId,
              kind: 'container',
              status: 'completed',
              message: 'Item put in container.',
              inspected: true,
              revision: 6,
              canTake: true,
              canPut: true,
              items: [ownedItem],
            })
            replica.events.emit('Player:InventoryUpdated', {
              status: 'ready',
              known: true,
              ownerId: '16086.json',
              items: [weapon],
              message: 'Inventory ready.',
            })
            resolve(undefined)
          }
        })
      },
      async (replica, targetId, itemId) => {
        calls.push({ kind: 'take', targetId, itemId })
        replica.events.emit('Player:InteractionUpdated', {
          targetId,
          kind: 'container',
          status: 'completed',
          message: 'Item taken.',
          inspected: true,
          revision: 7,
          canTake: true,
          canPut: true,
          items: [],
        })
        replica.events.emit('Player:InventoryUpdated', {
          status: 'ready',
          known: true,
          ownerId: '16086.json',
          items: [ownedItem, weapon],
          message: 'Inventory ready.',
        })
      },
    )
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('[data-action="put-item"]').doesNotExist('a selected but uninspected container grants no capability')
    await click('[data-action="inspect-container"]')
    assert.dom('[data-action="put-item"]').exists({ count: 1 }, 'equipment cannot be put by this subset')
    assert.dom('[data-action="put-item"]').hasAttribute('data-item-id', ownedItem.id)
    assert.dom('[data-action="put-item"]').hasAttribute('aria-label', `Put ${ownedItem.label} in selected container`)
    assert.dom('[data-inventory-items] img').doesNotExist()
    await click('[data-action="put-item"]')
    assert.deepEqual(calls, [{ kind: 'put', targetId: 'synthetic/container-a.json', itemId: ownedItem.id }])
    assert.dom('[data-inventory-panel]').hasAttribute('aria-busy', 'true')
    assert.dom('[data-container-panel]').hasAttribute('aria-busy', 'true')
    assert.dom('[data-action="put-item"]').isDisabled()
    assert.dom('[data-action="inspect-container"]').isDisabled()
    assert.dom('#container-target').isDisabled()
    assert.dom('[data-action="save-checkpoint"]').isDisabled()
    assert.dom('[data-action="load-checkpoint"]').isDisabled()
    assert.dom('[data-action="toggle-pause"]').isDisabled()
    assert.dom('[data-action="use-door"]').isDisabled()
    assert.dom('[data-inventory-items] li').exists({ count: 2 }, 'private rows do not change before the response')
    assert.dom('[data-container-items]').hasText('This inventory is empty.')
    assert.strictEqual(client.inventoryState!.items.length, 2, 'the view never rewrites the client owner list')
    complete()
    await waitUntil(() => !this.element.querySelector('[data-action="put-item"]'))
    assert.dom('[data-inventory-items] li').hasText('Weapon')
    assert.dom('[data-container-items] li span').hasText(ownedItem.label)
    assert.dom('[data-action="take-item"]').hasAttribute('data-item-id', ownedItem.id)
    await click('[data-action="take-item"]')
    assert.deepEqual(calls, [
      { kind: 'put', targetId: 'synthetic/container-a.json', itemId: ownedItem.id },
      { kind: 'take', targetId: 'synthetic/container-a.json', itemId: ownedItem.id },
    ])
    assert.dom('[data-container-items]').hasText('This inventory is empty.')
    assert.dom('[data-inventory-items] li').exists({ count: 2 })
    assert.dom('[data-action="put-item"]').isNotDisabled('the fresh returned inspection supports another Put')
    assert.dom('[data-inventory-panel]').doesNotIncludeText(ownedItem.id)
  })

  test('Put rejection clears the stale inspection and preserves verified actor rows', async function (this: RenderingTestContext, assert) {
    const message = 'Container changed. <img src=x onerror=alert(1)>'
    const { ownedItem } = providePutClient(async () => {
      throw new Error(message)
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    await click('[data-action="inspect-container"]')
    await click('[data-action="put-item"]')
    assert.dom('[data-container-status]').hasText(message)
    assert.dom('[data-container-status] img').doesNotExist()
    assert.dom('[data-container-items]').doesNotExist()
    assert.dom('[data-action="put-item"]').doesNotExist('rejected contents cannot authorize another transfer')
    assert.dom('[data-inventory-items] li:first-child span').hasText(ownedItem.label)
    assert.dom('[data-inventory-items] li').exists({ count: 2 })
    assert.dom('[data-action="inspect-container"]').isNotDisabled()
    assert.dom('[data-runtime-state]').hasAttribute('data-runtime-state', 'running')
    await click('[data-action="inspect-container"]')
    assert.dom('[data-action="put-item"]').isNotDisabled('a fresh inspection can recover from rejection')
  })

  test('Put requires a fresh completed inspection of the selected container', async function (this: RenderingTestContext, assert) {
    const { client } = providePutClient(async () => assert.step('unexpected put'))
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    await click('[data-action="inspect-container"]')
    assert.dom('[data-action="put-item"]').isNotDisabled()
    client.events.emit('Player:InteractionUpdated', {
      targetId: 'synthetic/container-a.json',
      kind: 'container',
      status: 'completed',
      inspected: true,
      revision: 5,
      canTake: false,
      canPut: false,
      items: [],
      message: 'Inspect again.',
    })
    await waitUntil(() => !this.element.querySelector('[data-action="put-item"]'))
    assert.dom('[data-action="put-item"]').doesNotExist('an expired capability cannot authorize Put')
    client.events.emit('Player:InteractionUpdated', {
      targetId: 'synthetic/container-a.json',
      kind: 'container',
      status: 'approaching',
      inspected: true,
      canPut: true,
      items: [],
      message: 'Approaching container…',
    })
    await waitUntil(() => this.element.querySelector('[data-container-status]')!.textContent!.includes('Approaching'))
    assert.dom('[data-action="put-item"]').doesNotExist('approach state cannot reuse a prior capability')
    client.events.emit('Player:InteractionUpdated', {
      targetId: 'synthetic/container-a.json',
      kind: 'container',
      status: 'completed',
      inspected: true,
      revision: 6,
      canTake: true,
      canPut: true,
      items: [],
      message: 'Container inspected.',
    })
    await waitUntil(() => this.element.querySelector('[data-action="put-item"]'))
    this.element.querySelector<HTMLSelectElement>('#container-target')!.value = 'synthetic/container-b.json'
    await triggerEvent('#container-target', 'change')
    assert.dom('[data-action="put-item"]').doesNotExist('selection changes discard the inspected target')
    assert.dom('[data-container-items]').doesNotExist()
    assert.verifySteps([])
  })

  test('pause, checkpoint and unknown inventory guard Put without changing ownership', async function (this: RenderingTestContext, assert) {
    const { client } = providePutClient(async () => assert.step('unexpected put'))
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    await click('[data-action="inspect-container"]')
    client.events.emit('Player:PauseUpdated', {
      supported: true,
      paused: true,
      status: 'completed',
      message: 'Local game paused.',
    })
    await waitUntil(() => this.element.querySelector<HTMLButtonElement>('[data-action="put-item"]')!.disabled)
    assert.dom('[data-action="put-item"]').isDisabled()
    client.events.emit('Player:PauseUpdated', {
      supported: true,
      paused: false,
      status: 'completed',
      message: 'Local game running.',
    })
    await waitUntil(() => !this.element.querySelector<HTMLButtonElement>('[data-action="put-item"]')!.disabled)
    client.events.emit('Player:CheckpointUpdated', { status: 'pending', message: 'Loading checkpoint…' })
    await waitUntil(() => this.element.querySelector<HTMLButtonElement>('[data-action="put-item"]')!.disabled)
    assert.dom('[data-action="put-item"]').isDisabled()
    assert.dom('[data-inventory-items] li').exists({ count: 2 })
    client.events.emit('Player:CheckpointUpdated', { status: 'completed', message: 'Checkpoint loaded.' })
    client.events.emit('Player:InventoryUpdated', {
      status: 'pending',
      known: true,
      items: client.inventoryState!.items,
      message: 'Refreshing inventory…',
    })
    await waitUntil(() => !this.element.querySelector('[data-action="put-item"]'))
    assert.dom('[data-action="put-item"]').doesNotExist('a pending read cannot authorize a transfer')
    assert.dom('[data-action="inspect-container"]').isDisabled()
    client.events.emit('Player:InventoryUpdated', {
      status: 'unavailable',
      known: false,
      items: client.inventoryState!.items,
      message: 'Actor inventory is unknown.',
    })
    await waitUntil(() => !this.element.querySelector('[data-inventory-items]'))
    assert.dom('[data-action="put-item"]').doesNotExist()
    assert.dom('[data-inventory-items]').doesNotExist('unverified rows remain private and unavailable')
    assert.dom('[data-inventory-status]').hasText('Actor inventory is unknown.')
    assert.verifySteps([])
  })

  test('teardown removes private subscriptions before a late Put response', async function (this: RenderingTestContext, assert) {
    let complete!: (value?: unknown) => void
    const { client, listeners, ownedItem } = providePutClient(
      () =>
        new Promise<unknown>(resolve => {
          complete = resolve
        }),
    )
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    await click('[data-action="inspect-container"]')
    await click('[data-action="put-item"]')
    await clearRender()
    assert.strictEqual(listeners.get('Player:InventoryUpdated')!.size, 0)
    assert.strictEqual(listeners.get('Player:InteractionUpdated')!.size, 0)
    client.events.emit('Player:InteractionUpdated', {
      targetId: 'synthetic/container-a.json',
      kind: 'container',
      status: 'completed',
      inspected: true,
      canPut: true,
      canTake: true,
      items: [ownedItem],
    })
    client.events.emit('Player:InventoryUpdated', { status: 'ready', known: true, items: [] })
    complete()
    assert.dom('[data-inventory-panel]').doesNotExist()
    assert.dom('[data-container-panel]').doesNotExist()
    assert.dom('[data-action="put-item"]').doesNotExist()
  })

  test('Take All submits one container batch and waits for both private owner updates', async function (this: RenderingTestContext, assert) {
    let complete!: (value?: unknown) => void
    const calls: unknown[] = []
    const { client, contents, individualCalls } = provideTakeAllClient((replica, targetId) => {
      calls.push(targetId)
      return new Promise<unknown>(resolve => {
        complete = () => {
          replica.events.emit('Player:InteractionUpdated', {
            targetId,
            kind: 'container',
            status: 'completed',
            message: 'All items taken.',
            inspected: true,
            revision: 6,
            canTake: true,
            canPut: true,
            items: [],
          })
          replica.events.emit('Player:InventoryUpdated', {
            status: 'ready',
            known: true,
            ownerId: '16086.json',
            items: contents.map((item, slot) => ({ ...item, slot })),
            message: 'Inventory ready.',
          })
          resolve(undefined)
        }
      })
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('[data-action="take-all-items"]').doesNotExist('public selection alone grants no batch capability')
    await click('[data-action="inspect-container"]')
    assert.dom('[data-action="take-all-items"]').hasText('Take All')
    assert.dom('[data-action="take-item"]').exists({ count: 2 })
    await click('[data-action="take-all-items"]')
    assert.deepEqual(calls, ['synthetic/container-a.json'], 'one intention identifies only the inspected container')
    assert.deepEqual(individualCalls, [], 'the view does not loop over individual Take commands')
    assert.dom('[data-action="take-all-items"]').isDisabled()
    assert.dom('[data-action="take-item"]').isDisabled()
    assert.dom('[data-container-panel]').hasAttribute('aria-busy', 'true')
    assert.dom('[data-inventory-panel]').hasAttribute('aria-busy', 'true')
    assert.dom('[data-action="inspect-container"]').isDisabled()
    assert.dom('#container-target').isDisabled()
    assert.dom('[data-action="use-door"]').isDisabled()
    assert.dom('[data-action="save-checkpoint"]').isDisabled()
    assert.dom('[data-action="load-checkpoint"]').isDisabled()
    assert.dom('[data-action="toggle-pause"]').isDisabled()
    assert.dom('[data-container-items] li').exists({ count: 2 }, 'rows stay in the source until the response')
    assert.dom('[data-inventory-items]').hasText('Your inventory is empty.')
    assert.strictEqual(client.inventoryState!.items.length, 0, 'the view does not grant ownership optimistically')
    complete()
    await waitUntil(() => !this.element.querySelector('[data-action="take-all-items"]'))
    assert.dom('[data-container-items]').hasText('This inventory is empty.')
    assert.dom('[data-inventory-items] li').exists({ count: 2 })
    assert.dom('[data-inventory-items] li:nth-child(1) span').hasText('Item A')
    assert.dom('[data-inventory-items] li:nth-child(2) span').hasText('Item B')
    assert.dom('[data-action="put-item"]').exists({ count: 2 }, 'both refreshed private inventory rows can be returned')
    assert.dom('[data-action="save-checkpoint"]').isNotDisabled()
  })

  test('Take All includes a standalone Key beside a simple item without selecting keys locally', async function (this: RenderingTestContext, assert) {
    const calls: unknown[] = []
    const contents = [
      { id: 'private-key-batch-item', slot: 3, label: 'Item', type: 'Generic', prototypeId: 900003 },
      { id: 'private-key-batch-key', slot: 8, label: 'Key', type: 'Key', prototypeId: 900005 },
    ]
    const { individualCalls } = provideTakeAllClient(
      async (client, targetId) => {
        calls.push(targetId)
        client.events.emit('Player:InteractionUpdated', {
          targetId,
          kind: 'container',
          status: 'completed',
          message: 'All items taken.',
          inspected: true,
          revision: 6,
          canTake: true,
          canPut: true,
          items: [],
        })
        client.events.emit('Player:InventoryUpdated', {
          status: 'ready',
          known: true,
          ownerId: '16086.json',
          items: contents.map((item, slot) => ({ ...item, slot })),
          message: 'Inventory ready.',
        })
      },
      { contents },
    )
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    await click('[data-action="inspect-container"]')
    assert.dom('[data-action="take-item"]').exists({ count: 2 })
    await click('[data-action="take-all-items"]')
    assert.deepEqual(calls, ['synthetic/container-a.json'])
    assert.deepEqual(individualCalls, [], 'the server chooses the complete source set')
    assert.dom('[data-container-items]').hasText('This inventory is empty.')
    assert.dom('[data-inventory-items] li:nth-child(1) span').hasText('Item')
    assert.dom('[data-inventory-items] li:nth-child(2) span').hasText('Key')
    assert.dom('[data-action="put-item"]').exists({ count: 2 })
  })

  test('Take All rejection reports the whole mixed batch without taking a supported subset', async function (this: RenderingTestContext, assert) {
    const message = 'Batch contains an unsupported item. <img src=x onerror=alert(1)>'
    const calls: unknown[] = []
    const { individualCalls } = provideTakeAllClient(
      async (_client, targetId) => {
        calls.push(targetId)
        throw new Error(message)
      },
      {
        contents: [
          { id: 'batch-generic', slot: 0, label: 'Item', type: 'Generic', prototypeId: 900003 },
          { id: 'batch-key', slot: 1, label: 'Key', type: 'Key', prototypeId: 900005 },
          { id: 'batch-armor', slot: 2, label: 'Unadmitted armor', type: 'Armor', prototypeId: 900013 },
        ],
        items: [{ id: 'existing-safe', slot: 0, label: 'Existing item', type: 'Generic', prototypeId: 900003 }],
      },
    )
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    await click('[data-action="inspect-container"]')
    assert.dom('[data-action="take-all-items"]').isNotDisabled('the server evaluates the whole batch')
    assert
      .dom('[data-action="take-item"]')
      .exists({ count: 2 }, 'simple items and keys are offered, while unadmitted armor is unsupported')
    await click('[data-action="take-all-items"]')
    assert.deepEqual(calls, ['synthetic/container-a.json'])
    assert.deepEqual(individualCalls, [], 'unsupported contents do not trigger a silent subset')
    assert.dom('[data-container-status]').hasText(message)
    assert.dom('[data-container-status] img').doesNotExist()
    assert.dom('[data-container-items]').doesNotExist('the stale inspection is cleared after rejection')
    assert.dom('[data-action="take-all-items"]').doesNotExist()
    assert.dom('[data-inventory-items] li span').hasText('Existing item')
    assert.dom('[data-inventory-items] li').exists({ count: 1 })
    assert.dom('[data-action="inspect-container"]').isNotDisabled()
    assert.dom('[data-runtime-state]').hasAttribute('data-runtime-state', 'running')
  })

  test('Take All is unavailable for stale, incomplete, empty or unknown private state', async function (this: RenderingTestContext, assert) {
    const { client, contents, individualCalls } = provideTakeAllClient(async () => assert.step('unexpected batch'))
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    await click('[data-action="inspect-container"]')
    assert.dom('[data-action="take-all-items"]').isNotDisabled()
    client.events.emit('Player:InteractionUpdated', {
      targetId: 'synthetic/container-a.json',
      kind: 'container',
      status: 'completed',
      inspected: true,
      revision: 5,
      canTake: false,
      items: contents,
      message: 'Inspect again.',
    })
    await waitUntil(() => !this.element.querySelector('[data-action="take-all-items"]'))
    assert.dom('[data-action="take-all-items"]').doesNotExist('expired private capability is unavailable')
    client.events.emit('Player:InteractionUpdated', {
      targetId: 'synthetic/container-a.json',
      kind: 'container',
      status: 'approaching',
      inspected: true,
      canTake: true,
      items: contents,
      message: 'Approaching container…',
    })
    await waitUntil(() => this.element.querySelector('[data-container-status]')!.textContent!.includes('Approaching'))
    assert.dom('[data-action="take-all-items"]').doesNotExist('approach state cannot reuse prior contents')
    client.events.emit('Player:InteractionUpdated', {
      targetId: 'synthetic/container-a.json',
      kind: 'container',
      status: 'completed',
      inspected: true,
      revision: 6,
      canTake: true,
      items: [],
      message: 'This container is empty.',
    })
    await waitUntil(() => !this.element.querySelector('[data-container-items] li'))
    assert.dom('[data-action="take-all-items"]').doesNotExist('empty batches have no action')
    client.events.emit('Player:InventoryUpdated', {
      status: 'unavailable',
      known: false,
      items: [],
      message: 'Actor inventory is unknown.',
    })
    client.events.emit('Player:InteractionUpdated', {
      targetId: 'synthetic/container-a.json',
      kind: 'container',
      status: 'completed',
      inspected: true,
      revision: 7,
      canTake: true,
      items: contents,
      message: 'Container inspected.',
    })
    await waitUntil(() => this.element.querySelector('[data-container-items] li'))
    assert.dom('[data-action="take-all-items"]').doesNotExist('unknown actor ownership overrides a stale capability')
    assert.dom('[data-inventory-items]').doesNotExist()
    assert.deepEqual(individualCalls, [])
    assert.verifySteps([])
  })

  test('pause, checkpoint and inventory reads guard Take All', async function (this: RenderingTestContext, assert) {
    const { client } = provideTakeAllClient(async () => assert.step('unexpected batch'))
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    await click('[data-action="inspect-container"]')
    client.events.emit('Player:PauseUpdated', {
      supported: true,
      paused: true,
      status: 'completed',
      message: 'Local game paused.',
    })
    await waitUntil(() => this.element.querySelector<HTMLButtonElement>('[data-action="take-all-items"]')!.disabled)
    assert.dom('[data-action="take-all-items"]').isDisabled()
    client.events.emit('Player:PauseUpdated', {
      supported: true,
      paused: false,
      status: 'completed',
      message: 'Local game running.',
    })
    await waitUntil(() => !this.element.querySelector<HTMLButtonElement>('[data-action="take-all-items"]')!.disabled)
    client.events.emit('Player:CheckpointUpdated', { status: 'pending', message: 'Saving checkpoint…' })
    await waitUntil(() => this.element.querySelector<HTMLButtonElement>('[data-action="take-all-items"]')!.disabled)
    assert.dom('[data-action="take-all-items"]').isDisabled()
    client.events.emit('Player:CheckpointUpdated', { status: 'completed', message: 'Checkpoint saved.' })
    client.events.emit('Player:InventoryUpdated', {
      status: 'pending',
      known: true,
      items: [],
      message: 'Refreshing inventory…',
    })
    await waitUntil(() => !this.element.querySelector('[data-action="take-all-items"]'))
    assert.dom('[data-action="take-all-items"]').doesNotExist('pending inventory is not ready for a batch')
    assert.verifySteps([])
  })

  test('teardown removes private subscriptions before a late Take All response', async function (this: RenderingTestContext, assert) {
    let complete!: (value?: unknown) => void
    const { client, listeners, contents } = provideTakeAllClient(
      () =>
        new Promise<unknown>(resolve => {
          complete = resolve
        }),
    )
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    await click('[data-action="inspect-container"]')
    await click('[data-action="take-all-items"]')
    await clearRender()
    assert.strictEqual(listeners.get('Player:InventoryUpdated')!.size, 0)
    assert.strictEqual(listeners.get('Player:InteractionUpdated')!.size, 0)
    client.events.emit('Player:InteractionUpdated', {
      targetId: 'synthetic/container-a.json',
      kind: 'container',
      status: 'completed',
      inspected: true,
      canTake: true,
      items: [],
    })
    client.events.emit('Player:InventoryUpdated', { status: 'ready', known: true, items: contents })
    complete()
    assert.dom('[data-inventory-panel]').doesNotExist()
    assert.dom('[data-container-panel]').doesNotExist()
    assert.dom('[data-action="take-all-items"]').doesNotExist()
  })

  test('teardown removes inventory subscriptions and ignores a late Take result', async function (this: RenderingTestContext, assert) {
    let complete!: (value?: unknown) => void
    const { client, listeners } = provideInventoryClient(
      () =>
        new Promise<unknown>(resolve => {
          complete = resolve
        }),
    )
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    await click('[data-action="inspect-container"]')
    await click('[data-action="take-item"]')
    await clearRender()
    assert.strictEqual(listeners.get('Player:InventoryUpdated')!.size, 0)
    assert.strictEqual(listeners.get('Player:InteractionUpdated')!.size, 0)
    client.events.emit('Player:InventoryUpdated', { status: 'ready', known: true, items: [{ label: 'Late item' }] })
    client.events.emit('Player:InteractionUpdated', { kind: 'container', inspected: true, items: [] })
    complete()
    assert.dom('[data-inventory-panel]').doesNotExist()
    assert.dom('[data-container-panel]').doesNotExist()
  })

  test('runtime failure removes the inventory subscription as the map stops', async function (this: RenderingTestContext, assert) {
    const { client, listeners } = provideInventoryClient(async () => {})
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    client.events.emit('Game:Error', new Error('Server connection lost'))
    await waitUntil(() => !this.element.querySelector('[data-inventory-panel]'))
    assert.strictEqual(listeners.get('Player:InventoryUpdated')!.size, 0)
    assert.dom('[data-runtime-state]').hasAttribute('data-runtime-state', 'error')
  })

  function provideConversationClient({
    begin = async () => {},
    reply = async () => {},
    refresh = async () => {},
    close,
    conversation = { status: 'closed', message: 'Choose a character to talk.' },
    journal = { status: 'ready', message: 'Journal ready.', entries: [] },
    known = true,
  }: {
    begin?: TargetAction
    reply?: TargetAction
    refresh?: ClientAction
    close?: ClientAction
    conversation?: FixtureClient['conversationState'] & Partial<Pick<ConversationState, 'conversationId' | 'nodeId'>>
    journal?: FixtureClient['journalState']
    known?: boolean
  } = {}) {
    const fixture = provideGroundClient({ known })
    const target = {
      id: 'synthetic/workshop-guide.json',
      kind: 'conversation',
      label: 'Workshop guide',
      location: [9, 8],
      text: 'Never display public dialogue text',
      options: [{ id: 'untrusted', text: 'Never display public options' }],
    }
    fixture.client.authorityState.conversationTargets = [target]
    fixture.client.conversationState = conversation
    fixture.client.journalState = journal
    fixture.client.beginConversation = targetId => begin(fixture.client, targetId)
    fixture.client.replyConversation = optionId => reply(fixture.client, optionId)
    fixture.client.refreshJournal = () => refresh(fixture.client)
    fixture.client.closeConversation = () =>
      close
        ? close(fixture.client)
        : fixture.client.events.emit('Player:ConversationUpdated', {
            status: 'closed',
            message: 'Conversation closed.',
          })
    return { ...fixture, target }
  }

  function merchantView(): Extract<MerchantState, { status: 'ready' }> {
    return {
      status: 'ready',
      targetId: 'synthetic/merchant.json',
      sessionId: `${'a'.repeat(32)}:1`,
      stockId: 'private-merchant-stock',
      speaker: 'Merchant <em>owned</em>',
      revision: 5,
      message: 'Browse current stock.',
      merchantGold: 1143,
      items: [
        {
          id: 'private-merchant-food',
          type: 'Food',
          prototypeId: 10080,
          label: 'Food <img src=x onerror=alert(1)>',
          inventoryLocation: 20,
          footprint: { columns: 2, rows: 2 },
          identified: true,
          inventoryArt: {
            rawId: 0x60001000,
            sourceEntry: 'private-source-inventory.art',
            sha256: 'b'.repeat(64),
            rotation: 0,
            frame: 0,
            width: 49,
            height: 33,
          },
        },
        {
          id: 'private-merchant-ammo',
          type: 'Ammo',
          prototypeId: 7058,
          label: 'Owned arrows',
          inventoryLocation: 4,
          footprint: { columns: 1, rows: 1 },
          identified: true,
          quantity: 20,
          inventoryArt: {
            rawId: 0x60001001,
            sourceEntry: 'private-source-arrows.art',
            sha256: 'c'.repeat(64),
            rotation: 0,
            frame: 0,
            width: 32,
            height: 32,
          },
        },
      ],
    }
  }

  function provideMerchantClient({
    merchant = merchantView(),
    close,
    buy,
    sell,
  }: {
    merchant?: MerchantState | null
    close?: ClientAction
    buy?: TargetAction
    sell?: TargetAction
  } = {}) {
    const fixture = provideConversationClient()
    const client = Object.assign(fixture.client, {
      merchantState: merchant,
      closeMerchant: () =>
        close
          ? close(fixture.client)
          : fixture.client.events.emit('Player:MerchantUpdated', {
              status: 'closed',
              message: 'Merchant closed.',
              items: [],
            }),
      buyMerchant: (offerId: string) => (buy ? buy(fixture.client, offerId) : Promise.resolve()),
      sellMerchant: (offerId: string) => (sell ? sell(fixture.client, offerId) : Promise.resolve()),
    })
    return { ...fixture, client }
  }

  test('merchant browsing renders only private ordered stock and Gold, escapes labels and offers no purchase or drag controls', async function (this: RenderingTestContext, assert) {
    const { client } = provideMerchantClient({ merchant: null })
    Object.assign(client.authorityState, {
      merchant: {
        speaker: 'Never display public merchant text',
        merchantGold: 900001,
        items: [{ label: 'Never display public merchant stock' }],
      },
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('[data-merchant-panel]').doesNotExist('public metadata cannot open a private merchant panel')
    const view = merchantView()
    client.merchantState = view
    client.events.emit('Player:MerchantUpdated', view)
    await settled()
    assert.dom('[data-merchant-content]').isFocused('private shop content receives keyboard focus in the scroll stack')
    assert.dom('[data-merchant-panel]').includesText('Merchant <em>owned</em>')
    assert.dom('[data-merchant-gold]').hasText('1143')
    assert.dom('[data-merchant-items] tbody tr').exists({ count: 2 })
    assert
      .dom('[data-merchant-items] tbody tr:first-child th')
      .hasText('Food <img src=x onerror=alert(1)>', 'source order is preserved rather than sorting inventory locations')
    assert
      .dom('[data-merchant-items] tbody tr:first-child td:nth-of-type(2)')
      .hasText('1', 'an ordinary object occupies one source row')
    assert.dom('[data-merchant-items] tbody tr:first-child td:nth-of-type(3)').hasText('2 × 2')
    assert.dom('[data-merchant-items] tbody tr:first-child td:nth-of-type(4)').hasText('20')
    assert.dom('[data-merchant-items] tbody tr:last-child th').hasText('Owned arrows')
    assert
      .dom('[data-merchant-items] tbody tr:last-child td:nth-of-type(2)')
      .hasText('20', 'intrinsic stack quantity comes from the private view')
    assert
      .dom(
        '[data-merchant-panel] img, [data-merchant-panel] em, [data-merchant-panel] input, [data-merchant-panel] select, [data-merchant-panel] [draggable]',
      )
      .doesNotExist()
    assert.dom('[data-merchant-panel] button').exists({ count: 1 }, 'Close is the only merchant action')
    assert.dom('[data-merchant-panel] [data-action="close-merchant"]').isNotDisabled()
    for (const hidden of [
      'Never display public',
      'private-merchant-stock',
      'private-merchant-food',
      'private-source-inventory.art',
      '10080',
      '900001',
      view.sessionId,
    ]) {
      assert
        .dom('[data-merchant-panel]')
        .doesNotIncludeText(hidden, 'capabilities and source proof metadata are not rendered as labels')
    }
    client.events.emit('Player:MerchantUpdated', { ...view, merchantGold: 0 })
    await settled()
    assert.dom('[data-merchant-gold]').hasText('0', 'zero Gold is displayed without inventing a fallback balance')
  })

  test('stale merchant stock clears immediately and Close remains available while paused, then waits for private confirmation', async function (this: RenderingTestContext, assert) {
    let finish!: () => void,
      calls = 0
    const { client } = provideMerchantClient({
      close(replica) {
        calls++
        return new Promise<void>(resolve => {
          finish = () => {
            replica.events.emit('Player:MerchantUpdated', { status: 'closed', message: 'Merchant closed.', items: [] })
            resolve()
          }
        })
      },
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('[data-merchant-items]').exists()
    assert.dom('[data-merchant-gold]').hasText('1143')
    const view = merchantView()
    client.events.emit('Player:MerchantUpdated', {
      status: 'stale',
      targetId: view.targetId,
      sessionId: view.sessionId,
      message: 'World changed. Close this merchant.',
      items: [],
    })
    client.events.emit('Player:PauseUpdated', {
      status: 'ready',
      supported: true,
      paused: true,
      message: 'Game paused.',
    })
    await settled()
    assert
      .dom('[data-merchant-content], [data-merchant-items], [data-merchant-gold]')
      .doesNotExist('stale rows, artwork facts and balance leave the panel together')
    assert.dom('[data-merchant-status]').hasText('World changed. Close this merchant.')
    assert.dom('[data-action="begin-conversation"]').isDisabled()
    assert.dom('[data-action="close-merchant"]').isNotDisabled('closure is available even while the world is paused')
    await click('[data-action="close-merchant"]')
    assert.strictEqual(calls, 1)
    assert.dom('[data-merchant-panel]').hasAttribute('aria-busy', 'true')
    assert.dom('[data-merchant-status]').hasText('Closing merchant…')
    assert.dom('[data-action="close-merchant"]').isDisabled('the same lease cannot be closed concurrently')
    assert.dom('[data-action="save-checkpoint"]').isDisabled()
    finish()
    await waitUntil(
      () => this.element.querySelector('[data-merchant-status]')?.textContent?.trim() === 'Merchant closed.',
    )
    assert.dom('[data-action="close-merchant"]').doesNotExist()
    assert.dom('[data-merchant-content]').doesNotExist()
    assert.strictEqual(calls, 1)
  })

  test('uncertain merchant closure never retries and teardown removes its listener before late private events or completion', async function (this: RenderingTestContext, assert) {
    let fail!: (reason: unknown) => void,
      calls = 0
    const { client, listeners } = provideMerchantClient({
      close() {
        calls++
        return new Promise<void>((_resolve, reject) => {
          fail = reject
        })
      },
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    await click('[data-action="close-merchant"]')
    fail(new Error('Merchant ACK timed out'))
    await waitUntil(() =>
      this.element.querySelector('[data-merchant-status]')?.textContent?.includes('Merchant ACK timed out'),
    )
    assert.strictEqual(calls, 1, 'a possibly committed close is never retried automatically')
    assert.dom('[data-merchant-status]').hasAttribute('data-merchant-status', 'rejected')
    assert.dom('[data-merchant-items], [data-merchant-gold]').doesNotExist()
    assert.dom('[data-action="close-merchant"]').isNotDisabled('a manual close remains possible')
    await click('[data-action="close-merchant"]')
    assert.strictEqual(calls, 2)
    await clearRender()
    assert.strictEqual(listeners.get('Player:MerchantUpdated')!.size, 0)
    client.events.emit('Player:MerchantUpdated', merchantView())
    fail(new Error('Late merchant ACK'))
    await Promise.resolve()
    assert.dom('[data-merchant-panel]').doesNotExist()
  })

  test('runtime failure removes merchant subscriptions and its private stock as the map stops', async function (this: RenderingTestContext, assert) {
    const { client, listeners } = provideMerchantClient()
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('[data-merchant-items]').exists()
    client.events.emit('Game:Error', new Error('Merchant server disconnected'))
    await waitUntil(() => !this.element.querySelector('[data-merchant-panel]'))
    assert.strictEqual(listeners.get('Player:MerchantUpdated')!.size, 0)
    assert.dom('[data-runtime-state]').hasAttribute('data-runtime-state', 'error')
  })

  function merchantOfferView(): Extract<MerchantState, { status: 'ready' }> {
    return {
      ...merchantView(),
      pcGold: 400,
      offers: [{ offerId: 'd'.repeat(32), itemId: 'private-merchant-food', price: 24 }],
    }
  }

  test('merchant purchase controls display only private offers and wallet without inventing prices for other stock', async function (this: RenderingTestContext, assert) {
    const { client } = provideMerchantClient({ merchant: merchantOfferView() })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('[data-merchant-wallet]').hasText('400')
    assert.dom('[data-merchant-items] tbody tr:first-child [data-merchant-price]').hasText('24')
    assert.dom('[data-merchant-items] tbody tr:last-child [data-merchant-price]').hasText('—')
    assert.dom('[data-action="buy-merchant"]').exists({ count: 1 })
    assert.dom('[data-action="buy-merchant"]').isNotDisabled()
    assert.dom('[data-action="buy-merchant"]').hasAttribute('aria-label', 'Buy Food <img src=x onerror=alert(1)>')
    assert
      .dom('[data-merchant-panel]')
      .doesNotIncludeText('d'.repeat(32), 'opaque offers are never shown as prices or labels')
    assert
      .dom('[data-merchant-panel] img, [data-merchant-panel] [draggable], [data-merchant-panel] input')
      .doesNotExist()
    client.events.emit('Player:MerchantUpdated', { ...merchantOfferView(), pcGold: 0 })
    await settled()
    assert.dom('[data-merchant-wallet]').hasText('0')
    client.events.emit('Player:MerchantUpdated', merchantView())
    await settled()
    assert
      .dom('[data-action="buy-merchant"], [data-merchant-wallet], [data-merchant-price]')
      .doesNotExist('legacy private browse pages remain read only')
  })

  test('Buy submits the offered opaque ID once and waits for replacement private stock and balances', async function (this: RenderingTestContext, assert) {
    let finish!: () => void
    const calls: string[] = []
    provideMerchantClient({
      merchant: merchantOfferView(),
      buy(replica, offerId) {
        calls.push(offerId)
        return new Promise<void>(resolve => {
          finish = () => {
            const view = merchantOfferView()
            replica.events.emit('Player:MerchantUpdated', {
              ...view,
              sessionId: `${'a'.repeat(32)}:2`,
              offers: [],
              items: view.items.filter(item => item.id !== 'private-merchant-food'),
              pcGold: 376,
              merchantGold: 1167,
              message: 'Purchase complete.',
            })
            resolve()
          }
        })
      },
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    await click('[data-action="buy-merchant"]')
    assert.deepEqual(calls, ['d'.repeat(32)])
    assert.dom('[data-merchant-panel]').hasAttribute('aria-busy', 'true')
    assert.dom('[data-merchant-status]').hasText('Buying item…')
    assert
      .dom('[data-merchant-items], [data-merchant-wallet], [data-merchant-gold], [data-action="buy-merchant"]')
      .doesNotExist('pending submission cannot display speculative goods or balances')
    assert.dom('[data-action="close-merchant"]').isDisabled()
    assert.dom('[data-action="save-checkpoint"]').isDisabled()
    finish()
    await waitUntil(
      () => this.element.querySelector('[data-merchant-status]')?.textContent?.trim() === 'Purchase complete.',
    )
    assert.dom('[data-merchant-wallet]').hasText('376')
    assert.dom('[data-merchant-gold]').hasText('1167')
    assert.dom('[data-merchant-items] tbody tr').exists({ count: 1 })
    assert.dom('[data-action="buy-merchant"]').doesNotExist()
    assert.dom('[data-action="close-merchant"]').isNotDisabled()
    assert.strictEqual(calls.length, 1)
  })

  test('a confirmed purchase rejection retains the valid private offer while pause prevents buying and still permits Close', async function (this: RenderingTestContext, assert) {
    let calls = 0
    const { client } = provideMerchantClient({
      merchant: merchantOfferView(),
      buy(replica) {
        calls++
        replica.events.emit('Player:MerchantUpdated', {
          ...merchantOfferView(),
          message: 'Not enough room <em>owned</em>.',
        })
        return Promise.reject(new Error('Not enough room <em>owned</em>.'))
      },
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    await click('[data-action="buy-merchant"]')
    await waitUntil(() =>
      this.element.querySelector('[data-merchant-status]')?.textContent?.includes('Not enough room'),
    )
    assert.dom('[data-merchant-status]').hasText('Not enough room <em>owned</em>.')
    assert.dom('[data-merchant-panel] em').doesNotExist()
    assert.dom('[data-merchant-wallet]').hasText('400')
    assert.dom('[data-merchant-items] tbody tr').exists({ count: 2 })
    assert.dom('[data-action="buy-merchant"]').isNotDisabled()
    assert.strictEqual(calls, 1)
    client.events.emit('Player:PauseUpdated', {
      status: 'ready',
      supported: true,
      paused: true,
      message: 'Game paused.',
    })
    await settled()
    assert.dom('[data-action="buy-merchant"]').isDisabled()
    assert.dom('[data-action="close-merchant"]').isNotDisabled()
    client.events.emit('Player:PauseUpdated', {
      status: 'ready',
      supported: true,
      paused: false,
      message: 'Game resumed.',
    })
    await settled()
    await click('[data-action="buy-merchant"]')
    assert.strictEqual(calls, 2, 'a new attempt requires another deliberate click')
  })

  test('an uncertain Buy clears offers and teardown ignores a late successful private purchase without resubmitting', async function (this: RenderingTestContext, assert) {
    let fail!: (reason: unknown) => void,
      calls = 0
    const { client, listeners } = provideMerchantClient({
      merchant: merchantOfferView(),
      buy() {
        calls++
        return new Promise<void>((_resolve, reject) => {
          fail = reject
        })
      },
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    await click('[data-action="buy-merchant"]')
    fail(new Error('Purchase ACK timed out'))
    await waitUntil(() =>
      this.element.querySelector('[data-merchant-status]')?.textContent?.includes('Purchase ACK timed out'),
    )
    assert.strictEqual(calls, 1)
    assert
      .dom('[data-action="buy-merchant"], [data-merchant-items], [data-merchant-wallet], [data-merchant-gold]')
      .doesNotExist()
    assert.dom('[data-action="close-merchant"]').isNotDisabled()
    await clearRender()
    assert.strictEqual(listeners.get('Player:MerchantUpdated')!.size, 0)
    client.events.emit('Player:MerchantUpdated', merchantOfferView())
    await settled()
    assert.dom('[data-merchant-panel]').doesNotExist()
    assert.strictEqual(calls, 1)
  })

  function merchantSaleView(): Extract<MerchantState, { status: 'ready' }> {
    const stock = merchantOfferView()
    return {
      ...stock,
      merchantGold: 0,
      pcItems: [
        { ...stock.items[0]!, id: 'private-pc-food', label: 'Your food <em>owned</em>' },
        { ...stock.items[1]!, id: 'private-pc-arrows', label: 'Your arrows' },
      ],
      sellOffers: [{ offerId: 'e'.repeat(32), itemId: 'private-pc-food', price: 0 }],
    }
  }

  test('merchant selling displays separate private PC rows and a valid zero-Gold offer without inventing other permissions', async function (this: RenderingTestContext, assert) {
    const { client } = provideMerchantClient({ merchant: null })
    Object.assign(client.authorityState, {
      merchant: { pcItems: [{ label: 'Never display public PC rows' }], sellOffers: [{ price: 900001 }] },
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('[data-merchant-panel]').doesNotExist()
    client.events.emit('Player:MerchantUpdated', merchantSaleView())
    await settled()
    assert.dom('[data-merchant-items] tbody tr').exists({ count: 2 })
    assert.dom('[data-merchant-pc-items] tbody tr').exists({ count: 2 })
    assert.dom('[data-merchant-pc-items] caption').hasText('Your items')
    assert.dom('[data-merchant-pc-items] tbody tr:first-child th').hasText('Your food <em>owned</em>')
    assert.dom('[data-merchant-pc-items] tbody tr:first-child [data-merchant-sale-price]').hasText('0')
    assert.dom('[data-merchant-pc-items] tbody tr:last-child [data-merchant-sale-price]').hasText('—')
    assert.dom('[data-action="sell-merchant"]').exists({ count: 1 })
    assert.dom('[data-action="sell-merchant"]').isNotDisabled()
    assert.dom('[data-action="sell-merchant"]').hasAttribute('aria-label', 'Sell Your food <em>owned</em>')
    assert.dom('[data-merchant-gold]').hasText('0')
    assert.dom('[data-merchant-wallet]').hasText('400')
    assert.dom('[data-merchant-items]').doesNotIncludeText('Your food')
    assert.dom('[data-merchant-pc-items]').doesNotIncludeText('Owned arrows')
    assert.dom('[data-merchant-panel]').doesNotIncludeText('Never display public PC rows')
    assert.dom('[data-merchant-panel]').doesNotIncludeText('e'.repeat(32))
    assert
      .dom('[data-merchant-panel] em, [data-merchant-panel] [draggable], [data-merchant-panel] input')
      .doesNotExist()
    client.events.emit('Player:MerchantUpdated', merchantOfferView())
    await settled()
    assert
      .dom('[data-merchant-pc-items], [data-action="sell-merchant"]')
      .doesNotExist('buy-only pages do not imply sale authority')
  })

  test('zero-price Sell submits only the opaque offer and waits for replacement owner and stock rows', async function (this: RenderingTestContext, assert) {
    let finish!: () => void
    const calls: string[] = []
    provideMerchantClient({
      merchant: merchantSaleView(),
      sell(replica, offerId) {
        calls.push(offerId)
        return new Promise<void>(resolve => {
          finish = () => {
            const view = merchantSaleView(),
              sold = { ...view.pcItems![0]!, inventoryLocation: 40 }
            replica.events.emit('Player:MerchantUpdated', {
              ...view,
              sessionId: `${'a'.repeat(32)}:2`,
              items: [...view.items, sold],
              pcItems: view.pcItems!.slice(1),
              sellOffers: [],
              offers: [],
              message: 'Sale complete.',
            })
            resolve()
          }
        })
      },
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    await click('[data-action="sell-merchant"]')
    assert.deepEqual(calls, ['e'.repeat(32)])
    assert.dom('[data-merchant-panel]').hasAttribute('aria-busy', 'true')
    assert.dom('[data-merchant-status]').hasText('Selling item…')
    assert
      .dom(
        '[data-merchant-items], [data-merchant-pc-items], [data-merchant-wallet], [data-merchant-gold], [data-action="buy-merchant"], [data-action="sell-merchant"]',
      )
      .doesNotExist()
    assert.dom('[data-action="close-merchant"]').isDisabled()
    assert.dom('[data-action="save-checkpoint"]').isDisabled()
    finish()
    await waitUntil(
      () => this.element.querySelector('[data-merchant-status]')?.textContent?.trim() === 'Sale complete.',
    )
    assert.dom('[data-merchant-items] tbody tr').exists({ count: 3 })
    assert.dom('[data-merchant-items] tbody tr:last-child th').hasText('Your food <em>owned</em>')
    assert.dom('[data-merchant-pc-items] tbody tr').exists({ count: 1 })
    assert.dom('[data-merchant-pc-items]').doesNotIncludeText('Your food')
    assert.dom('[data-merchant-wallet]').hasText('400')
    assert.dom('[data-merchant-gold]').hasText('0')
    assert.dom('[data-action="sell-merchant"]').doesNotExist()
    assert.dom('[data-action="close-merchant"]').isNotDisabled()
    assert.strictEqual(calls.length, 1)
  })

  test('confirmed sale rejection retains both private lists while pause prevents Buy and Sell but allows Close', async function (this: RenderingTestContext, assert) {
    let calls = 0
    const { client } = provideMerchantClient({
      merchant: merchantSaleView(),
      sell(replica) {
        calls++
        replica.events.emit('Player:MerchantUpdated', {
          ...merchantSaleView(),
          message: 'Sale refused <em>owned</em>.',
        })
        return Promise.reject(new Error('Sale refused <em>owned</em>.'))
      },
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    await click('[data-action="sell-merchant"]')
    await waitUntil(() => this.element.querySelector('[data-merchant-status]')?.textContent?.includes('Sale refused'))
    assert.dom('[data-merchant-status]').hasText('Sale refused <em>owned</em>.')
    assert.dom('[data-merchant-panel] em').doesNotExist()
    assert.dom('[data-merchant-items] tbody tr').exists({ count: 2 })
    assert.dom('[data-merchant-pc-items] tbody tr').exists({ count: 2 })
    assert.dom('[data-merchant-sale-price]').exists({ count: 2 })
    assert.strictEqual(calls, 1)
    client.events.emit('Player:PauseUpdated', {
      status: 'ready',
      supported: true,
      paused: true,
      message: 'Game paused.',
    })
    await settled()
    assert.dom('[data-action="sell-merchant"]').isDisabled()
    assert.dom('[data-action="buy-merchant"]').isDisabled()
    assert.dom('[data-action="close-merchant"]').isNotDisabled()
    client.events.emit('Player:PauseUpdated', {
      status: 'ready',
      supported: true,
      paused: false,
      message: 'Game resumed.',
    })
    await settled()
    await click('[data-action="sell-merchant"]')
    assert.strictEqual(calls, 2, 'retry requires another deliberate click')
  })

  test('uncertain zero-price Sell clears both private sides and teardown ignores late sale events without retrying', async function (this: RenderingTestContext, assert) {
    let fail!: (reason: unknown) => void,
      calls = 0
    const { client, listeners } = provideMerchantClient({
      merchant: merchantSaleView(),
      sell() {
        calls++
        return new Promise<void>((_resolve, reject) => {
          fail = reject
        })
      },
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    await click('[data-action="sell-merchant"]')
    fail(new Error('Sale ACK timed out'))
    await waitUntil(() =>
      this.element.querySelector('[data-merchant-status]')?.textContent?.includes('Sale ACK timed out'),
    )
    assert.strictEqual(calls, 1)
    assert
      .dom(
        '[data-action="buy-merchant"], [data-action="sell-merchant"], [data-merchant-items], [data-merchant-pc-items], [data-merchant-wallet], [data-merchant-gold]',
      )
      .doesNotExist()
    assert.dom('[data-action="close-merchant"]').isNotDisabled()
    await clearRender()
    assert.strictEqual(listeners.get('Player:MerchantUpdated')!.size, 0)
    client.events.emit('Player:MerchantUpdated', merchantSaleView())
    await settled()
    assert.dom('[data-merchant-panel]').doesNotExist()
    assert.strictEqual(calls, 1)
  })

  test('Close waits for its private confirmation, disables duplicate actions and preserves journal progress', async function (this: RenderingTestContext, assert) {
    let finish!: () => void,
      calls = 0
    provideConversationClient({
      conversation: {
        status: 'ready',
        targetId: 'synthetic/workshop-guide.json',
        speaker: 'Guide',
        text: 'Owned private line.',
        message: 'Choose a reply.',
        options: [{ id: 'leave', text: 'Goodbye.' }],
      },
      journal: {
        status: 'ready',
        message: 'Journal ready.',
        entries: [{ id: 'owned-progress', title: 'Owned quest', text: 'Owned progress', status: 'active' }],
      },
      close(replica) {
        calls++
        return new Promise<void>(resolve => {
          finish = () => {
            replica.events.emit('Player:ConversationUpdated', { status: 'closed', message: 'Conversation closed.' })
            resolve()
          }
        })
      },
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    await click('[data-action="close-conversation"]')
    assert.strictEqual(calls, 1)
    assert.dom('[data-conversation-status]').hasText('Closing conversation…')
    assert.dom('[data-action="close-conversation"]').isDisabled()
    assert.dom('[data-action="reply-conversation"]').doesNotExist()
    assert.dom('[data-action="save-checkpoint"]').isDisabled()
    assert.dom('[data-quest-id="owned-progress"]').hasAttribute('data-quest-status', 'active')
    finish()
    await waitUntil(
      () => this.element.querySelector('[data-conversation-status]')?.textContent?.trim() === 'Conversation closed.',
    )
    assert.dom('[data-conversation-content]').doesNotExist()
    assert.dom('[data-action="close-conversation"]').doesNotExist()
    assert.dom('[data-quest-id="owned-progress"]').hasAttribute('data-quest-status', 'active')
  })

  test('stale conversation Close remains available, rejects uncertainty and ignores late teardown results', async function (this: RenderingTestContext, assert) {
    let fail!: (reason: unknown) => void
    const { client, listeners } = provideConversationClient({
      conversation: {
        status: 'stale',
        targetId: 'synthetic/workshop-guide.json',
        speaker: 'Guide',
        message: 'Replies are stale.',
        options: [],
      },
      close: () =>
        new Promise<void>((_resolve, reject) => {
          fail = reject
        }),
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('[data-conversation-content]').doesNotExist()
    assert.dom('[data-action="close-conversation"]').isNotDisabled()
    await click('[data-action="close-conversation"]')
    fail(new Error('Close ACK timed out'))
    await waitUntil(() =>
      this.element.querySelector('[data-conversation-status]')?.textContent?.includes('Close ACK timed out'),
    )
    assert.dom('[data-action="reply-conversation"]').doesNotExist()
    assert.dom('[data-action="close-conversation"]').isNotDisabled()
    await click('[data-action="close-conversation"]')
    await clearRender()
    assert.strictEqual(listeners.get('Player:ConversationUpdated')!.size, 0)
    client.events.emit('Player:ConversationUpdated', { status: 'closed', message: 'Late close' })
    fail(new Error('Late Close ACK'))
    await Promise.resolve()
    assert.dom('[data-conversation-panel]').doesNotExist()
  })

  test('Conversation and Journal use private events without optimistic quest progress or public choices', async function (this: RenderingTestContext, assert) {
    const calls: unknown[] = []
    let finishBegin!: (value?: unknown) => void, finishReply!: (value?: unknown) => void
    const { client, target } = provideConversationClient({
      begin(replica, targetId) {
        calls.push({ action: 'begin', targetId })
        return new Promise<unknown>(resolve => {
          finishBegin = () => {
            replica.events.emit('Player:ConversationUpdated', {
              status: 'ready',
              targetId,
              speaker: 'Workshop guide',
              text: 'Would you look for the workshop pebble?',
              message: 'Choose a reply.',
              revision: 5,
              options: [
                { id: 'accept', text: 'I will look for it.' },
                { id: 'leave', text: 'Goodbye.' },
              ],
            })
            resolve(undefined)
          }
        })
      },
      reply(replica, optionId) {
        calls.push({ action: 'reply', optionId })
        return new Promise<unknown>(resolve => {
          finishReply = () => {
            replica.events.emit('Player:ConversationUpdated', {
              status: 'ready',
              targetId: target.id,
              speaker: 'Workshop guide',
              text: 'Bring the pebble here.',
              message: 'Choose a reply.',
              revision: 6,
              options: [{ id: 'leave', text: 'Goodbye.' }],
            })
            replica.events.emit('Player:JournalUpdated', {
              status: 'ready',
              message: 'Journal updated.',
              entries: [
                {
                  id: 'a-closer-look',
                  title: 'A closer look',
                  status: 'active',
                  text: 'Show the workshop pebble to the guide.',
                },
              ],
            })
            resolve(undefined)
          }
        })
      },
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.deepEqual(calls, [], 'startup renders existing private state without starting a conversation')
    assert.dom('[data-conversation-panel]').doesNotIncludeText('Never display public')
    assert.dom('[data-action="reply-conversation"]').doesNotExist()
    assert.dom('[data-journal-entries]').includesText('No journal entries yet.')
    await click('[data-action="begin-conversation"]')
    assert.deepEqual(
      calls,
      [{ action: 'begin', targetId: target.id }],
      'only the selected public target reaches the client method',
    )
    assert.dom('[data-conversation-status]').hasText('Approaching character…')
    assert.dom('[data-action="use-door"]').isDisabled()
    assert.dom('[data-action="save-checkpoint"]').isDisabled()
    assert.dom('[data-action="toggle-pause"]').isDisabled()
    assert.dom('[data-action="pickup-ground-item"]').isDisabled()
    assert.dom('[data-action="refresh-journal"]').isDisabled()
    finishBegin()
    await waitUntil(() => this.element.querySelector('[data-action="reply-conversation"]'))
    assert.dom('[data-conversation-text]').hasText('Would you look for the workshop pebble?')
    assert
      .dom('[data-conversation-content]')
      .isFocused('private dialogue receives keyboard focus inside the scroll stack')
    assert.dom('[data-action="reply-conversation"]').exists({ count: 2 })
    assert.dom('[data-action="save-checkpoint"]').isNotDisabled('an idle open page does not trap unrelated controls')
    await click('[data-option-id="accept"]')
    assert.deepEqual(
      calls[1],
      { action: 'reply', optionId: 'accept' },
      'UI forwards only the server-provided option identifier',
    )
    assert
      .dom('[data-journal-entries]')
      .includesText('No journal entries yet.', 'clicking a reply does not create quest progress')
    assert.dom('[data-action="reply-conversation"]').doesNotExist('pending replies cannot be submitted again')
    finishReply()
    await waitUntil(() => this.element.querySelector('[data-quest-id="a-closer-look"]'))
    assert.dom('[data-quest-id="a-closer-look"]').hasAttribute('data-quest-status', 'active')
    assert.dom('[data-conversation-text]').hasText('Bring the pebble here.')
    assert.dom('[data-action="reply-conversation"]').exists({ count: 1 })
    client.events.emit('Player:InventoryUpdated', {
      status: 'ready',
      known: true,
      items: [{ id: 'held-pebble', type: 'Generic', label: 'Pebble' }],
    })
    assert.dom('[data-option-id="show"]').doesNotExist('held inventory cannot invent an unoffered reply')
    await click('[data-action="close-conversation"]')
    assert.dom('[data-conversation-content]').doesNotExist()
    assert.dom('[data-conversation-status]').hasText('Conversation closed.')
    assert
      .dom('[data-quest-id="a-closer-look"]')
      .hasAttribute('data-quest-status', 'active', 'local close does not reset persistent progress')
  })

  test('dialogue, choices and journal are escaped plain text in one right interaction stack', async function (this: RenderingTestContext, assert) {
    const markup = '<img src=x onerror=alert(1)>'
    const calls: unknown[] = []
    provideConversationClient({
      conversation: {
        status: 'ready',
        targetId: 'synthetic/workshop-guide.json',
        speaker: `Guide ${markup}`,
        text: `Private line ${markup}`,
        message: 'Choose a reply.',
        options: [{ id: 'leave', text: `Reply ${markup}` }],
      },
      journal: {
        status: 'ready',
        message: `Private journal ${markup}`,
        entries: [{ id: 'a-closer-look', title: `Quest ${markup}`, status: 'completed', text: `Finished ${markup}` }],
      },
      reply: async (_replica, optionId) => {
        calls.push(optionId)
        throw new Error(`Reply rejected ${markup}`)
      },
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('[data-conversation-panel]').includesText(`Guide ${markup}`)
    assert.dom('[data-conversation-text]').hasText(`Private line ${markup}`)
    assert.dom('[data-option-id="leave"]').hasText(`Reply ${markup}`)
    assert.dom('[data-journal-panel]').includesText(`Quest ${markup}`)
    assert.dom('[data-journal-panel]').includesText(`Finished ${markup}`)
    assert.dom('[data-conversation-panel] img, [data-journal-panel] img').doesNotExist()
    for (const selector of [
      '[data-interaction-panel]',
      '[data-container-panel]',
      '[data-conversation-panel]',
      '[data-journal-panel]',
    ]) {
      assert
        .dom(`[data-interaction-stack] ${selector}`)
        .exists('each right panel participates in the same scroll region')
      assert.strictEqual(getComputedStyle(this.element.querySelector(selector)!).position, 'static')
    }
    assert.dom('[data-inventory-panel] [data-conversation-panel]').doesNotExist()
    assert.strictEqual(getComputedStyle(this.element.querySelector('[data-interaction-stack]')!).overflowY, 'auto')
    await click('[data-option-id="leave"]')
    assert.deepEqual(calls, ['leave'])
    assert.dom('[data-conversation-status]').hasText(`Reply rejected ${markup}`)
    assert.dom('[data-action="reply-conversation"]').doesNotExist('rejected choices cannot be reused')
    assert.dom('[data-quest-id="a-closer-look"]').hasAttribute('data-quest-status', 'completed')
    assert.dom('[role="alert"]').doesNotExist()
  })

  test('paused dialogue stays readable while idle journal reads remain available and stale choices disappear', async function (this: RenderingTestContext, assert) {
    let finishJournal!: (value?: unknown) => void
    const calls: unknown[] = []
    const { client } = provideConversationClient({
      conversation: {
        status: 'ready',
        targetId: 'synthetic/workshop-guide.json',
        speaker: 'Guide',
        text: 'Bring the pebble.',
        message: 'Choose a reply.',
        options: [{ id: 'show', text: 'Here it is.' }],
      },
      refresh() {
        calls.push('journal')
        return new Promise<unknown>(resolve => {
          finishJournal = resolve
        })
      },
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    client.events.emit('Player:PauseUpdated', {
      supported: true,
      paused: true,
      moving: false,
      status: 'completed',
      message: 'Paused.',
    })
    await waitUntil(() => this.element.querySelector<HTMLButtonElement>('[data-option-id="show"]')!.disabled)
    assert.dom('[data-conversation-text]').hasText('Bring the pebble.')
    assert.dom('[data-action="begin-conversation"]').isDisabled()
    assert.dom('[data-option-id="show"]').isDisabled()
    assert.dom('[data-action="refresh-journal"]').isNotDisabled()
    await click('[data-action="refresh-journal"]')
    assert.deepEqual(calls, ['journal'])
    assert.dom('[data-journal-status]').hasText('Refreshing journal…')
    assert.dom('[data-action="refresh-journal"]').isDisabled()
    assert.dom('[data-action="toggle-pause"]').isDisabled()
    assert.dom('[data-action="save-checkpoint"]').isDisabled()
    client.events.emit('Player:ConversationUpdated', { status: 'stale', message: 'World changed; talk again.' })
    client.events.emit('Player:JournalUpdated', { status: 'ready', message: 'Journal ready.', entries: [] })
    finishJournal()
    await waitUntil(() => !this.element.querySelector<HTMLButtonElement>('[data-action="refresh-journal"]')!.disabled)
    assert.dom('[data-action="reply-conversation"]').doesNotExist()
    assert.dom('[data-conversation-status]').hasText('World changed; talk again.')
    assert.dom('[data-action="toggle-pause"]').isNotDisabled()
  })

  test('journal rejection preserves verified entries and needs no known actor inventory', async function (this: RenderingTestContext, assert) {
    const message = 'Journal unavailable <img src=x onerror=alert(1)>'
    const calls: unknown[] = []
    provideConversationClient({
      known: false,
      journal: {
        status: 'ready',
        message: 'Journal ready.',
        entries: [{ id: 'a-closer-look', title: 'A closer look', status: 'active', text: 'Find the pebble.' }],
      },
      refresh: async () => {
        calls.push('journal')
        throw new Error(message)
      },
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('[data-action="refresh-journal"]').isNotDisabled()
    await click('[data-action="refresh-journal"]')
    assert.deepEqual(calls, ['journal'])
    assert.dom('[data-journal-status]').hasText(message)
    assert.dom('[data-journal-status] img').doesNotExist()
    assert.dom('[data-quest-id="a-closer-look"]').hasAttribute('data-quest-status', 'active')
    assert.dom('[data-action="refresh-journal"]').isNotDisabled()
  })

  test('conversation teardown discards late private events and completion', async function (this: RenderingTestContext, assert) {
    let finish!: (value?: unknown) => void
    const { client, listeners } = provideConversationClient({
      begin: () =>
        new Promise<unknown>(resolve => {
          finish = resolve
        }),
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    await click('[data-action="begin-conversation"]')
    await clearRender()
    for (const name of ['World:ConversationTargetsUpdated', 'Player:ConversationUpdated', 'Player:JournalUpdated']) {
      assert.strictEqual(listeners.get(name)!.size, 0)
    }
    client.events.emit('Player:ConversationUpdated', {
      status: 'ready',
      text: 'Late dialogue',
      options: [{ id: 'accept', text: 'Late choice' }],
    })
    client.events.emit('Player:JournalUpdated', { status: 'ready', entries: [{ title: 'Late quest' }] })
    finish()
    assert.dom('[data-conversation-panel], [data-journal-panel]').doesNotExist()
  })

  test('runtime failure removes conversation and journal listeners as the map stops', async function (this: RenderingTestContext, assert) {
    const { client, listeners } = provideConversationClient()
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    client.events.emit('Game:Error', new Error('Dialogue server disconnected'))
    await waitUntil(() => !this.element.querySelector('[data-conversation-panel]'))
    for (const name of ['World:ConversationTargetsUpdated', 'Player:ConversationUpdated', 'Player:JournalUpdated']) {
      assert.strictEqual(listeners.get(name)!.size, 0)
    }
    assert.dom('[data-runtime-state]').hasAttribute('data-runtime-state', 'error')
  })

  function provideCharacterClient({
    refresh = async () => {},
    supported = true,
    known = true,
    state = { experiencePoints: 0, level: 1, unspentPoints: 5, nextLevelExperience: 2100 },
  }: {
    refresh?: ArgsAction
    supported?: boolean
    known?: boolean
    state?: Partial<FixtureCharacter>
  } = {}) {
    const fixture = provideConversationClient({ known })
    fixture.client.characterState = {
      status: supported ? 'ready' : 'unavailable',
      supported,
      ...state,
      message: supported ? 'Character loaded.' : 'Character progression is unavailable for this actor.',
    }
    fixture.client.refreshCharacter = (...args) => refresh(fixture.client, args)
    return fixture
  }

  test('Character renders private server values and refreshes without inferring quest XP or spending points', async function (this: RenderingTestContext, assert) {
    let finish!: (value?: unknown) => void
    const calls: unknown[] = []
    const { client } = provideCharacterClient({
      refresh(replica, args) {
        calls.push(args)
        return new Promise<unknown>(resolve => {
          finish = () => {
            replica.events.emit('Player:CharacterUpdated', {
              status: 'ready',
              supported: true,
              experiencePoints: 2100,
              level: 2,
              unspentPoints: 6,
              nextLevelExperience: 4600,
              message: 'Character loaded.',
            })
            resolve(undefined)
          }
        })
      },
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.deepEqual(calls, [], 'the component renders startup state without issuing another private read')
    assert.dom('[data-inventory-panel] [data-character-panel]').exists('Character shares the existing left scroll card')
    assert.dom('[data-interaction-stack] [data-character-panel]').doesNotExist()
    assert.dom('[data-character-experience]').hasText('0')
    assert.dom('[data-character-level]').hasText('1')
    assert.dom('[data-character-points]').hasText('5')
    assert.dom('[data-character-next-level]').hasText('2100')
    assert.dom('[data-character-panel]').includesText('Spending character points is in development.')
    assert.dom('[data-action="spend-character-point"]').doesNotExist()
    client.events.emit('Player:JournalUpdated', {
      status: 'ready',
      message: 'Journal loaded.',
      entries: [{ id: 'a-closer-look', title: 'A closer look', status: 'completed', text: 'You showed the pebble.' }],
    })
    assert.dom('[data-character-experience]').hasText('0', 'a journal completion cannot award XP in presentation')
    await click('[data-action="refresh-character"]')
    assert.deepEqual(calls, [[]], 'the read supplies no client-authored XP, level or point values')
    assert.dom('[data-character-status]').hasText('Refreshing character…')
    assert.dom('[data-character-values]').doesNotExist('pending reads never display speculative progress')
    assert.dom('[data-action="refresh-character"]').isDisabled()
    assert.dom('[data-action="refresh-journal"]').isDisabled()
    assert.dom('[data-action="begin-conversation"]').isDisabled()
    assert.dom('[data-action="pickup-ground-item"]').isDisabled()
    assert.dom('[data-action="save-checkpoint"]').isDisabled()
    assert.dom('[data-action="toggle-pause"]').isDisabled()
    finish()
    await waitUntil(() => this.element.querySelector('[data-character-experience]'))
    assert.dom('[data-character-experience]').hasText('2100')
    assert.dom('[data-character-level]').hasText('2')
    assert.dom('[data-character-points]').hasText('6')
    assert.dom('[data-character-next-level]').hasText('4600')
    assert.dom('[data-action="refresh-character"]').isNotDisabled()
    client.events.emit('Player:CharacterUpdated', {
      status: 'ready',
      supported: true,
      experiencePoints: 1300000,
      level: 50,
      unspentPoints: 7,
      nextLevelExperience: null,
      message: 'Character loaded.',
    })
    await waitUntil(() => this.element.querySelector('[data-character-level]')!.textContent! === '50')
    assert
      .dom('[data-character-experience]')
      .hasText('1300000', 'presentation displays validated server values without calculating a level curve')
    assert.dom('[data-character-level]').hasText('50')
    assert.dom('[data-character-next-level]').hasText('Maximum level')
  })

  test('unsupported character progression never turns known inventory or omitted stats into default values', async function (this: RenderingTestContext, assert) {
    provideCharacterClient({ supported: false, state: { experiencePoints: 0, level: 1, unspentPoints: 5 } })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('[data-character-status]').hasText('Character progression is unavailable for this actor.')
    assert.dom('[data-character-status]').hasAttribute('data-character-status', 'unavailable')
    assert.dom('[data-character-values]').doesNotExist('supported:false hides even accidentally present numeric fields')
    assert.dom('[data-character-panel]').doesNotIncludeText('Banked character points')
    assert.dom('[data-action="refresh-character"]').isNotDisabled()
    assert.dom('[data-inventory-items]').includesText('Your inventory is empty.')
  })

  test('character reads work while paused with unknown inventory and wait for movement or checkpoint completion', async function (this: RenderingTestContext, assert) {
    const calls: unknown[] = []
    const { client } = provideCharacterClient({
      known: false,
      refresh: async replica => {
        calls.push('character')
        replica.events.emit('Player:CharacterUpdated', {
          status: 'ready',
          supported: true,
          experiencePoints: 0,
          level: 1,
          unspentPoints: 5,
          nextLevelExperience: 2100,
          message: 'Character loaded.',
        })
      },
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    client.events.emit('Player:PauseUpdated', {
      supported: true,
      paused: true,
      moving: false,
      status: 'completed',
      message: 'Paused.',
    })
    await waitUntil(() => this.element.querySelector('[data-paused="true"]'))
    assert.dom('[data-action="refresh-character"]').isNotDisabled()
    await click('[data-action="refresh-character"]')
    assert.deepEqual(calls, ['character'])
    client.events.emit('Player:PauseUpdated', {
      supported: true,
      paused: false,
      moving: true,
      status: 'completed',
      message: 'Moving.',
    })
    await waitUntil(() => this.element.querySelector<HTMLButtonElement>('[data-action="refresh-character"]')!.disabled)
    assert.dom('[data-action="refresh-character"]').isDisabled()
    client.events.emit('Player:PauseUpdated', {
      supported: true,
      paused: false,
      moving: false,
      status: 'completed',
      message: 'Running.',
    })
    client.events.emit('Player:CheckpointUpdated', { status: 'pending', message: 'Loading checkpoint…' })
    assert.dom('[data-action="refresh-character"]').isDisabled()
    client.events.emit('Player:CharacterUpdated', {
      status: 'stale',
      supported: true,
      message: 'Refresh character after loading.',
    })
    await waitUntil(() => !this.element.querySelector('[data-character-values]'))
    assert.dom('[data-character-values]').doesNotExist()
    client.events.emit('Player:CheckpointUpdated', { status: 'completed', message: 'Checkpoint loaded.' })
    await waitUntil(() => !this.element.querySelector<HTMLButtonElement>('[data-action="refresh-character"]')!.disabled)
    assert.dom('[data-action="refresh-character"]').isNotDisabled()
  })

  test('character rejection is escaped and recoverable without inventing progress', async function (this: RenderingTestContext, assert) {
    const message = 'Character read failed <img src=x onerror=alert(1)>'
    const { client } = provideCharacterClient({
      refresh: async () => {
        throw new Error(message)
      },
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    await click('[data-action="refresh-character"]')
    assert.dom('[data-character-status]').hasText(message)
    assert.dom('[data-character-status]').hasAttribute('data-character-status', 'rejected')
    assert.dom('[data-character-status] img').doesNotExist()
    assert.dom('[data-character-values]').doesNotExist()
    assert.dom('[data-action="refresh-character"]').isNotDisabled()
    assert.dom('[role="alert"]').doesNotExist()
    client.events.emit('Player:CharacterUpdated', {
      status: 'ready',
      supported: true,
      experiencePoints: 0,
      level: 1,
      unspentPoints: 5,
      nextLevelExperience: 2100,
      message: 'Character loaded.',
    })
    await waitUntil(() => this.element.querySelector('[data-character-experience]'))
    assert.dom('[data-character-experience]').hasText('0')
    assert.dom('[data-character-points]').hasText('5')
  })

  test('character teardown removes its listener before late private values arrive', async function (this: RenderingTestContext, assert) {
    let finish!: (value?: unknown) => void
    const { client, listeners } = provideCharacterClient({
      refresh: () =>
        new Promise<unknown>(resolve => {
          finish = resolve
        }),
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    await click('[data-action="refresh-character"]')
    await clearRender()
    assert.strictEqual(listeners.get('Player:CharacterUpdated')!.size, 0)
    client.events.emit('Player:CharacterUpdated', {
      status: 'ready',
      supported: true,
      experiencePoints: 2100,
      level: 2,
      unspentPoints: 6,
    })
    finish()
    assert.dom('[data-character-panel]').doesNotExist()
  })

  test('runtime failure removes the character subscription', async function (this: RenderingTestContext, assert) {
    const { client, listeners } = provideCharacterClient()
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    client.events.emit('Game:Error', new Error('Character authority disconnected'))
    await waitUntil(() => !this.element.querySelector('[data-character-panel]'))
    assert.strictEqual(listeners.get('Player:CharacterUpdated')!.size, 0)
    assert.dom('[data-runtime-state]').hasAttribute('data-runtime-state', 'error')
  })

  const baseAttributeIds = [
    'strength',
    'dexterity',
    'constitution',
    'beauty',
    'intelligence',
    'perception',
    'willpower',
    'charisma',
  ]
  const attributeRows = () =>
    baseAttributeIds.map(id => ({
      id,
      label: id[0].toUpperCase() + id.slice(1),
      value: 8,
      maximum: 20,
      pointCost: 1,
      canIncrease: true,
    }))
  const derivedPreview = () => ({
    maxHealth: 30,
    maxFatigue: 30,
    carryWeight: 4000,
    damageBonus: -1,
    armorClassAdjustment: -2,
    speed: 8,
    healRate: 3,
    poisonRecovery: 8,
    reactionModifier: -7,
    maxFollowers: 2,
  })
  function provideAttributeClient({
    purchase = async () => {},
    attributes = attributeRows(),
    unspentPoints = 5,
  }: {
    purchase?: ArgsAction
    attributes?: FixtureAttribute[]
    unspentPoints?: number
  } = {}) {
    const fixture = provideCharacterClient({
      state: {
        experiencePoints: 0,
        level: 1,
        unspentPoints,
        nextLevelExperience: 2100,
        attributes,
        derived: derivedPreview(),
      },
    })
    fixture.client.spendCharacterPoint = (...args) => purchase(fixture.client, args)
    return fixture
  }

  test('attribute purchase forwards only a server stat ID and waits for private balances, values and preview', async function (this: RenderingTestContext, assert) {
    const calls: unknown[] = []
    let finish!: (value?: unknown) => void
    provideAttributeClient({
      purchase(replica, args) {
        calls.push(args)
        return new Promise<unknown>(resolve => {
          finish = () => {
            replica.events.emit('Player:CharacterUpdated', {
              ...replica.characterState,
              status: 'ready',
              unspentPoints: 4,
              attributes: attributeRows().map(row => (row.id === 'strength' ? { ...row, value: 9 } : row)),
              derived: { ...derivedPreview(), maxHealth: 32 },
              message: 'Attribute increased.',
            })
            resolve(undefined)
          }
        })
      },
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('[data-action="increase-attribute"]').exists({ count: 8 })
    assert.dom('[data-attribute-id="strength"] [data-attribute-value]').hasText('8')
    assert.dom('[data-character-points]').hasText('5')
    assert.dom('[data-stat-id="strength"]').hasAttribute('aria-label', 'Increase Strength')
    await click('[data-stat-id="strength"]')
    assert.deepEqual(calls, [['strength']], 'value, point cost and balance remain server-owned')
    assert.dom('[data-character-status]').hasText('Increasing attribute…')
    assert.dom('[data-character-values]').doesNotExist('the view never spends a point or raises a stat optimistically')
    assert.dom('[data-action="increase-attribute"]').doesNotExist('a pending purchase cannot be repeated')
    assert.dom('[data-action="refresh-character"]').isDisabled()
    assert.dom('[data-action="begin-conversation"]').isDisabled()
    assert.dom('[data-action="pickup-ground-item"]').isDisabled()
    assert.dom('[data-action="save-checkpoint"]').isDisabled()
    assert.dom('[data-action="toggle-pause"]').isDisabled()
    finish()
    await waitUntil(() => this.element.querySelector('[data-attribute-value]'))
    assert.dom('[data-attribute-id="strength"] [data-attribute-value]').hasText('9')
    assert.dom('[data-attribute-id="dexterity"] [data-attribute-value]').hasText('8')
    assert.dom('[data-character-points]').hasText('4')
    assert.dom('[data-derived-stat="maxHealth"]').hasText('32')
    assert.dom('[data-action="increase-attribute"]').exists({ count: 8 })
  })

  test('attribute availability and escaped cap or point reasons come from the private server view', async function (this: RenderingTestContext, assert) {
    const reason = 'Not enough Character Points. <img src=x onerror=alert(1)>'
    provideAttributeClient({
      unspentPoints: 0,
      attributes: attributeRows().map(row =>
        row.id === 'strength'
          ? { ...row, value: 20, canIncrease: false, reason: 'Attribute is at its maximum.' }
          : { ...row, canIncrease: false, reason, label: `Dexterity <img src=x onerror=alert(1)>` },
      ),
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('[data-stat-id="strength"]').isDisabled()
    assert.dom('[data-stat-id="dexterity"]').isDisabled()
    assert.dom('[data-attribute-id="strength"]').includesText('Attribute is at its maximum.')
    assert.dom('[data-attribute-id="dexterity"] [data-attribute-reason]').hasText(reason)
    assert
      .dom('[data-stat-id="dexterity"]')
      .hasAttribute('aria-label', 'Increase Dexterity <img src=x onerror=alert(1)>')
    assert.dom('[data-character-attributes] img').doesNotExist()
    assert.dom('[data-character-points]').hasText('0')
    assert.dom('[data-action="respec-attributes"]').doesNotExist()
  })

  test('attribute purchases stop while paused but the folded preview and private refresh remain available', async function (this: RenderingTestContext, assert) {
    const { client } = provideAttributeClient()
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.false(this.element.querySelector<HTMLDetailsElement>('[data-character-derived]')!.open)
    assert.dom('[data-character-derived]').includesText('Carry capacity (stone)')
    assert
      .dom('[data-character-derived]')
      .includesText(
        'Combat, movement and fatigue effects are in development. Carrying capacity is enforced for supported inventory transfers.',
      )
    assert.dom('[data-character-derived] [data-derived-stat]').exists({ count: 10 })
    client.events.emit('Player:PauseUpdated', {
      supported: true,
      paused: true,
      moving: false,
      status: 'completed',
      message: 'Paused.',
    })
    await waitUntil(() => this.element.querySelector<HTMLButtonElement>('[data-stat-id="strength"]')!.disabled)
    assert.dom('[data-stat-id="strength"]').isDisabled()
    assert.dom('[data-action="refresh-character"]').isNotDisabled()
    client.events.emit('Player:PauseUpdated', {
      supported: true,
      paused: false,
      moving: false,
      status: 'completed',
      message: 'Running.',
    })
    await waitUntil(() => !this.element.querySelector<HTMLButtonElement>('[data-stat-id="strength"]')!.disabled)
    client.events.emit('Player:CheckpointUpdated', { status: 'pending', message: 'Loading…' })
    await waitUntil(() => this.element.querySelector<HTMLButtonElement>('[data-stat-id="strength"]')!.disabled)
    assert.dom('[data-stat-id="strength"]').isDisabled()
  })

  test('attribute purchase rejection is escaped and never invents a point refund or stat change', async function (this: RenderingTestContext, assert) {
    const message = 'Attribute purchase rejected <img src=x onerror=alert(1)>'
    const { client } = provideAttributeClient({
      purchase: async () => {
        throw new Error(message)
      },
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    await click('[data-stat-id="strength"]')
    assert.dom('[data-character-status]').hasText(message)
    assert.dom('[data-character-status] img').doesNotExist()
    assert.dom('[data-character-values]').doesNotExist()
    assert.dom('[data-action="refresh-character"]').isNotDisabled()
    client.events.emit('Player:CharacterUpdated', {
      ...client.characterState,
      status: 'ready',
      message: 'Character loaded.',
    })
    await waitUntil(() => this.element.querySelector('[data-character-points]'))
    assert.dom('[data-character-points]').hasText('5')
    assert.dom('[data-attribute-id="strength"] [data-attribute-value]').hasText('8')
    assert.dom('[role="alert"]').doesNotExist()
  })

  test('teardown discards late attribute purchase values and point balances', async function (this: RenderingTestContext, assert) {
    let finish!: (value?: unknown) => void
    const { client, listeners } = provideAttributeClient({
      purchase: () =>
        new Promise<unknown>(resolve => {
          finish = resolve
        }),
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    await click('[data-stat-id="strength"]')
    await clearRender()
    assert.strictEqual(listeners.get('Player:CharacterUpdated')!.size, 0)
    client.events.emit('Player:CharacterUpdated', {
      ...client.characterState,
      status: 'ready',
      unspentPoints: 4,
      attributes: attributeRows().map(row => ({ ...row, value: 9 })),
    })
    finish()
    assert.dom('[data-character-panel]').doesNotExist()
  })

  test('an uncertain purchase keeps the verified recovery view when the client rejects the original acknowledgement', async function (this: RenderingTestContext, assert) {
    provideAttributeClient({
      purchase: async replica => {
        replica.events.emit('Player:CharacterUpdated', {
          ...replica.characterState,
          status: 'ready',
          unspentPoints: 4,
          attributes: attributeRows().map(row => (row.id === 'strength' ? { ...row, value: 9 } : row)),
          derived: { ...derivedPreview(), maxHealth: 32 },
          message: 'Character verified after an uncertain purchase.',
        })
        throw new Error('Original purchase acknowledgement timed out')
      },
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    await click('[data-stat-id="strength"]')
    assert.dom('[data-character-status]').hasAttribute('data-character-status', 'ready')
    assert.dom('[data-character-status]').hasText('Character verified after an uncertain purchase.')
    assert.dom('[data-character-points]').hasText('4')
    assert.dom('[data-attribute-id="strength"] [data-attribute-value]').hasText('9')
    assert.dom('[data-action="refresh-character"]').isNotDisabled()
  })

  const skillIds = [
    'bow',
    'dodge',
    'melee',
    'throwing',
    'backstab',
    'pick-pocket',
    'prowling',
    'spot-trap',
    'gambling',
    'haggle',
    'heal',
    'persuasion',
    'repair',
    'firearms',
    'pick-locks',
    'disarm-traps',
  ] as const
  function skillView(): NonNullable<FixtureCharacter['skills']> {
    return {
      profile: 'original-skill-points-v1',
      technologyPoints: 0,
      rows: skillIds.map((id, index) => ({
        id,
        index,
        label: id === 'melee' ? 'Melee' : id,
        group: index >= 12 ? ('tech' as const) : ('basic' as const),
        points: 0,
        value: 0,
        keyStat: 'dexterity' as const,
        keyStatValue: 8,
        maximum: 20 as const,
        pointCost: 1 as const,
        canIncrease: true,
      })),
    }
  }
  function provideSkillClient(purchase: ArgsAction = async () => {}) {
    const fixture = provideAttributeClient()
    fixture.client.characterState!.skills = skillView()
    fixture.client.spendSkillPoint = (...args) => purchase(fixture.client, args)
    return fixture
  }

  function disciplineView(): NonNullable<FixtureCharacter['disciplines']> {
    return {
      profile: 'original-technical-disciplines-v1',
      rows: (
        [
          'herbology',
          'chemistry',
          'electrical',
          'explosives',
          'gunsmithy',
          'mechanical',
          'smithy',
          'therapeutics',
        ] as const
      ).map((id, nativeId) => ({
        id,
        label: id,
        nativeId,
        degree: 0,
        nextIntelligence: 5,
        pointCost: 1,
        canIncrease: true,
      })),
    }
  }
  test('technical learning shows eight private degrees and waits for the acknowledged CP and expertise update', async function (this: RenderingTestContext, assert) {
    const { client } = provideSkillClient(),
      calls: string[] = []
    let finish!: () => void
    client.characterState!.disciplines = disciplineView()
    client.learnDiscipline = id => {
      calls.push(id)
      return new Promise<void>(resolve => {
        finish = () => {
          const original = disciplineView(),
            disciplines = {
              ...original,
              rows: original.rows.map(row => (row.id === id ? { ...row, degree: 1, nextIntelligence: 8 } : row)),
            }
          client.events.emit('Player:CharacterUpdated', {
            ...client.characterState,
            disciplines,
            unspentPoints: 4,
            skills: { ...skillView(), technologyPoints: 1 },
            message: 'Chemistry learned.',
          })
          resolve()
        }
      })
    }
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('[data-discipline-id]').exists({ count: 8 })
    assert.dom('[data-discipline-id="chemistry"] [data-discipline-degree]').hasText('0')
    await click('[data-discipline-id="chemistry"] [data-action="learn-discipline"]')
    assert.deepEqual(calls, ['chemistry'])
    assert.dom('[data-character-status]').hasText('Learning discipline…')
    assert.dom('[data-character-disciplines]').doesNotExist()
    finish()
    await waitUntil(() => !!this.element.querySelector('[data-character-disciplines]'))
    assert.dom('[data-character-points]').hasText('4')
    assert.dom('[data-discipline-id="chemistry"] [data-discipline-degree]').hasText('1')
    assert.dom('[data-character-status]').hasText('Chemistry learned.')
  })
  test('technical learning obeys server gates and hides stale private degrees', async function (this: RenderingTestContext, assert) {
    const { client } = provideSkillClient(),
      original = disciplineView()
    let calls = 0
    client.characterState!.disciplines = {
      ...original,
      rows: original.rows.map(row => ({
        ...row,
        degree: 2,
        nextIntelligence: 11,
        canIncrease: false,
        reason: 'Intelligence is too low for the next degree.',
      })),
    }
    client.learnDiscipline = () => {
      calls++
    }
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('[data-discipline-id="chemistry"] [data-action="learn-discipline"]').isDisabled()
    assert.dom('[data-discipline-id="chemistry"]').includesText('Intelligence 11')
    client.events.emit('Player:CharacterUpdated', {
      ...client.characterState,
      status: 'stale',
      supported: false,
      message: 'Refresh progression.',
    })
    await waitUntil(() => !this.element.querySelector('[data-character-disciplines]'))
    assert.equal(calls, 0)
  })

  test('skill purchases show sixteen private ranks and wait for the server without predicting CP or effective values', async function (this: RenderingTestContext, assert) {
    const calls: unknown[] = []
    let finish!: () => void
    provideSkillClient((replica, args) => {
      calls.push(args)
      return new Promise<void>(resolve => {
        finish = () => {
          const original = skillView(),
            skills = {
              ...original,
              rows: original.rows.map(row => (row.id === 'melee' ? { ...row, points: 1, value: 4 } : row)),
            }
          replica.events.emit('Player:CharacterUpdated', {
            ...replica.characterState,
            skills,
            unspentPoints: 4,
            message: 'Melee increased.',
          })
          resolve()
        }
      })
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('[data-action="increase-skill"]').exists({ count: 16 })
    assert.dom('[data-character-skill-id="melee"] [data-skill-points]').hasText('0')
    assert.dom('[data-character-skill-id="firearms"]').hasAttribute('data-skill-group', 'tech')
    assert.dom('[data-character-technology-points]').hasText('0')
    await click('[data-skill-id="melee"]')
    assert.deepEqual(calls, [['melee']], 'only a canonical skill ID reaches the client')
    assert.dom('[data-character-status]').hasText('Increasing skill…')
    assert.dom('[data-character-values]').doesNotExist()
    assert.dom('[data-action="increase-skill"]').doesNotExist()
    assert.dom('[data-action="increase-attribute"]').doesNotExist()
    assert.dom('[data-action="save-checkpoint"]').isDisabled()
    finish()
    await waitUntil(() => !!this.element.querySelector('[data-skill-value]'))
    assert.dom('[data-character-points]').hasText('4')
    assert.dom('[data-character-skill-id="melee"] [data-skill-points]').hasText('1')
    assert.dom('[data-character-skill-id="melee"] [data-skill-value]').hasText('4')
    assert.dom('[data-attribute-id="strength"] [data-attribute-value]').hasText('8')
    assert.deepEqual(calls, [['melee']], 'completion never resubmits the intention')
  })

  test('skills remain absent without an opted profile and server cap reasons are escaped and disabled', async function (this: RenderingTestContext, assert) {
    const { client } = provideAttributeClient()
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('[data-character-skills]').doesNotExist()
    const reason = 'Raise Dexterity first. <img src=x onerror=alert(1)>'
    const original = skillView(),
      skills = {
        ...original,
        rows: original.rows.map(row =>
          row.id === 'melee' ? { ...row, label: 'Melee <marker>', canIncrease: false, reason } : row,
        ),
      }
    client.events.emit('Player:CharacterUpdated', { ...client.characterState, skills })
    await waitUntil(() => !!this.element.querySelector('[data-character-skills]'))
    assert.dom('[data-skill-id="melee"]').isDisabled()
    assert.dom('[data-character-skill-id="melee"] [data-skill-reason]').hasText(reason)
    assert.dom('[data-character-skills] img').doesNotExist()
    client.events.emit('Player:PauseUpdated', {
      supported: true,
      paused: true,
      moving: false,
      status: 'completed',
      message: 'Paused.',
    })
    await waitUntil(() => !!this.element.querySelector<HTMLButtonElement>('[data-skill-id="bow"]')?.disabled)
    assert.dom('[data-skill-id="bow"]').isDisabled()
    assert.dom('[data-action="refresh-character"]').isNotDisabled()
  })

  test('a lost skill acknowledgement preserves the verified recovery view and late results cannot revive a stopped panel', async function (this: RenderingTestContext, assert) {
    const { client } = provideSkillClient(async replica => {
      const original = skillView(),
        skills = {
          ...original,
          rows: original.rows.map(row => (row.id === 'melee' ? { ...row, points: 1, value: 4 } : row)),
        }
      replica.events.emit('Player:CharacterUpdated', {
        ...replica.characterState,
        skills,
        unspentPoints: 4,
        message: 'Current skills reloaded.',
      })
      throw new Error('Purchase acknowledgement timed out')
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    await click('[data-skill-id="melee"]')
    assert.dom('[data-character-status]').hasAttribute('data-character-status', 'ready')
    assert.dom('[data-character-status]').hasText('Current skills reloaded.')
    assert.dom('[data-character-points]').hasText('4')
    await clearRender()
    client.events.emit('Player:CharacterUpdated', { ...client.characterState, skills: skillView(), unspentPoints: 5 })
    assert.dom('[data-character-panel]').doesNotExist()
  })

  function providePauseClient(action: (client: FixtureClient, paused: boolean) => unknown) {
    const fixture = provideContainerClient(async () => {})
    fixture.client.authorityState.pause = { supported: true, paused: false }
    fixture.client.setPaused = paused => action(fixture.client, paused)
    fixture.client.saveCheckpoint = async () => ({ kind: 'save', savedAt: '2026-10-12T12:00:00.000Z' })
    return fixture
  }

  test('pause controls wait for server state and permit an idle checkpoint while paused', async function (this: RenderingTestContext, assert) {
    let complete!: (value?: unknown) => void
    const calls: unknown[] = []
    const { client } = providePauseClient((replica, paused) => {
      calls.push(paused)
      return new Promise<unknown>(resolve => {
        complete = () => {
          replica.authorityState.pause!.paused = paused
          replica.events.emit('Player:PauseUpdated', {
            supported: true,
            paused,
            moving: false,
            status: 'completed',
            message: paused ? 'Local game paused.' : 'Local game running.',
          })
          resolve({ kind: paused ? 'pause' : 'resume', paused })
        }
      })
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('[data-pause-panel]').exists()
    assert.dom('[data-action="toggle-pause"]').hasText('Pause')
    assert.dom('[data-action="toggle-pause"]').hasAttribute('aria-pressed', 'false')
    await click('[data-action="toggle-pause"]')
    assert.deepEqual(calls, [true])
    assert.false(client.authorityState.pause!.paused, 'the button does not modify the server snapshot')
    assert.dom('[data-pause-status]').hasText('Pausing local game…')
    assert.dom('[data-action="toggle-pause"]').isDisabled()
    assert.dom('[data-action="toggle-pause"]').hasAttribute('aria-pressed', 'false')
    assert.dom('[data-action="save-checkpoint"]').isDisabled()
    assert.dom('[data-action="use-door"]').isDisabled()
    complete()
    await waitUntil(() =>
      this.element.querySelector('[data-pause-status]')!.textContent!.includes('Local game paused.'),
    )
    assert.dom('[data-action="toggle-pause"]').hasText('Resume')
    assert.dom('[data-action="toggle-pause"]').hasAttribute('aria-pressed', 'true')
    assert.dom('[data-action="toggle-pause"]').isNotDisabled()
    assert.dom('[data-action="use-door"]').isDisabled()
    assert.dom('#door-target').isDisabled()
    assert.dom('[data-action="inspect-container"]').isDisabled()
    assert.dom('#container-target').isDisabled()
    assert.dom('[data-action="save-checkpoint"]').isNotDisabled()
    await click('[data-action="save-checkpoint"]')
    assert.dom('[data-checkpoint-status]').hasText('Checkpoint saved.')
    assert.dom('[data-action="toggle-pause"]').isNotDisabled()
    await click('[data-action="toggle-pause"]')
    assert.deepEqual(calls, [true, false])
    complete()
    await waitUntil(() => this.element.querySelector('[data-action="toggle-pause"]')!.textContent! === 'Pause')
    assert.dom('[data-action="use-door"]').isNotDisabled()
    assert.dom('[data-action="inspect-container"]').isNotDisabled()
  })

  test('pause and resume stay available during an approach without enabling conflicting checkpoints', async function (this: RenderingTestContext, assert) {
    const calls: unknown[] = []
    const { client } = providePauseClient(async (replica, paused) => {
      calls.push(paused)
      replica.events.emit('Player:PauseUpdated', {
        supported: true,
        paused,
        moving: true,
        status: 'completed',
        message: paused ? 'Local game paused.' : 'Local game running.',
      })
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    client.events.emit('Player:InteractionUpdated', {
      targetId: 'synthetic/door-a.json',
      status: 'approaching',
      message: 'Approaching door…',
    })
    await waitUntil(() => this.element.querySelector<HTMLButtonElement>('[data-action="use-door"]')!.disabled)
    assert.dom('[data-action="toggle-pause"]').isNotDisabled()
    await click('[data-action="toggle-pause"]')
    assert.dom('[data-action="toggle-pause"]').hasText('Resume')
    assert.dom('[data-action="toggle-pause"]').isNotDisabled('the approach must not trap the game in pause')
    assert.dom('[data-action="save-checkpoint"]').isDisabled()
    assert.dom('[data-action="load-checkpoint"]').isDisabled()
    assert.dom('[data-interaction-status]').hasText('Approaching door…')
    await click('[data-action="toggle-pause"]')
    assert.deepEqual(calls, [true, false])
    assert.dom('[data-action="toggle-pause"]').hasText('Pause')
    assert.dom('[data-action="use-door"]').isDisabled('the original approach remains pending after resume')
  })

  test('pause rejection is escaped and recoverable without changing paused presentation', async function (this: RenderingTestContext, assert) {
    const message = 'Pause unavailable. <img src=x onerror=alert(1)>'
    providePauseClient(async () => {
      throw new Error(message)
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    await click('[data-action="toggle-pause"]')
    assert.dom('[data-pause-status]').hasText(message)
    assert.dom('[data-pause-status]').hasAttribute('data-pause-status', 'rejected')
    assert.dom('[data-pause-status] img').doesNotExist()
    assert.dom('[data-action="toggle-pause"]').hasAttribute('aria-pressed', 'false')
    assert.dom('[data-action="toggle-pause"]').isNotDisabled()
    assert.dom('[data-action="use-door"]').isNotDisabled()
    assert.dom('[data-runtime-state]').hasAttribute('data-runtime-state', 'running')
  })

  test('pause capability is explicit and pending checkpoints exclude pause actions', async function (this: RenderingTestContext, assert) {
    const { client } = providePauseClient(async () => assert.step('pause command'))
    client.authorityState.pause!.supported = false
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('[data-pause-panel]').doesNotExist()
    client.events.emit('Player:PauseUpdated', {
      supported: true,
      paused: false,
      status: 'idle',
      message: 'Local game running.',
    })
    client.events.emit('Player:CheckpointUpdated', { status: 'pending', message: 'Saving checkpoint…' })
    await waitUntil(() => this.element.querySelector('[data-action="toggle-pause"]'))
    assert.dom('[data-action="toggle-pause"]').isDisabled()
    assert.verifySteps([])
  })

  test('teardown removes pause listeners before late completion', async function (this: RenderingTestContext, assert) {
    let complete!: (value?: unknown) => void
    const { client, listeners } = providePauseClient(
      () =>
        new Promise<unknown>(resolve => {
          complete = resolve
        }),
    )
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    await click('[data-action="toggle-pause"]')
    await clearRender()
    assert.strictEqual(listeners.get('Player:PauseUpdated')!.size, 0)
    client.events.emit('Player:PauseUpdated', {
      supported: true,
      paused: true,
      status: 'completed',
      message: 'Late pause',
    })
    complete({ kind: 'pause', paused: true })
    assert.dom('[data-pause-panel]').doesNotExist()
  })

  test('runtime failure removes the pause listener as the map stops', async function (this: RenderingTestContext, assert) {
    const { client, listeners } = providePauseClient(async () => {})
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    client.events.emit('Game:Error', new Error('Server connection lost'))
    await waitUntil(() => !this.element.querySelector('[data-pause-panel]'))
    assert.strictEqual(listeners.get('Player:PauseUpdated')!.size, 0)
    assert.dom('[data-runtime-state]').hasAttribute('data-runtime-state', 'error')
  })

  test('inventory shows only supported private stone weights and hides stale or unsupported capacity', async function (this: RenderingTestContext, assert) {
    const item = { id: 'held-token', label: 'Token', type: 'Generic', weight: 600 }
    const { client } = provideInventoryClient(async () => {}, { items: [item] })
    client.inventoryState!.carrying = { supported: true, weight: 600, capacity: 4000, encumbrance: 'light' }
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('[data-carried-weight]').hasText('600')
    assert.dom('[data-carry-capacity]').hasText('4000')
    assert.dom('[data-encumbrance]').hasText('light')
    assert.dom('[data-item-weight]').includesText('600 stone')
    assert.dom('[data-carrying-state]').includesText('Movement and fatigue effects are in development.')
    client.events.emit('Player:InventoryUpdated', {
      ...client.inventoryState,
      status: 'pending',
      known: false,
      items: [],
    })
    await waitUntil(() => !this.element.querySelector('[data-carrying-state]'))
    assert.dom('[data-item-weight]').doesNotExist('pending ownership cannot retain old row weights')
    client.events.emit('Player:InventoryUpdated', { ...client.inventoryState, carrying: { supported: false } })
    await waitUntil(() => this.element.querySelector('[data-carrying-unavailable]'))
    assert
      .dom('[data-carrying-state], [data-item-weight]')
      .doesNotExist('unsupported views never imply a valid capacity or display weight')
  })

  test('Strength purchase changes carried capacity only when the committed private inventory event arrives', async function (this: RenderingTestContext, assert) {
    let finish!: () => void
    const item = { id: 'held-token', label: 'Token', type: 'Generic', weight: 600 }
    const { client } = provideAttributeClient({
      purchase(replica) {
        return new Promise<void>(resolve => {
          finish = () => {
            replica.events.emit('Player:CharacterUpdated', {
              ...replica.characterState,
              status: 'ready',
              attributes: attributeRows().map(row => (row.id === 'strength' ? { ...row, value: 9 } : row)),
              unspentPoints: 4,
              derived: { ...derivedPreview(), carryWeight: 4500 },
              message: 'Strength increased.',
            })
            replica.events.emit('Player:InventoryUpdated', {
              ...replica.inventoryState,
              carrying: { supported: true, weight: 600, capacity: 4500, encumbrance: 'none' },
            })
            resolve()
          }
        })
      },
    })
    client.inventoryState = {
      status: 'ready',
      known: true,
      ownerId: '16086.json',
      items: [item],
      message: 'Inventory ready.',
      carrying: { supported: true, weight: 600, capacity: 4000, encumbrance: 'light' },
    }
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    await click('[data-stat-id="strength"]')
    assert.dom('[data-carry-capacity]').hasText('4000', 'the view never computes a proposed Strength capacity')
    assert.dom('[data-carried-weight]').hasText('600')
    finish()
    await waitUntil(() => this.element.querySelector('[data-carry-capacity]')?.textContent === '4500')
    assert.dom('[data-carry-capacity]').hasText('4500')
    assert.dom('[data-encumbrance]').hasText('none')
    assert.dom('[data-carried-weight]').hasText('600')
    assert.dom('[data-derived-stat="carryWeight"]').hasText('4500')
  })

  test('an overweight transfer explains the rejection without changing the private inventory or carried weight', async function (this: RenderingTestContext, assert) {
    const message = 'That item is too heavy to carry.'
    const item = { id: 'held-token', label: 'Held token', type: 'Generic', weight: 600 }
    const { client } = provideInventoryClient(
      async () => {
        throw Object.assign(new Error(message), { code: 'TOO_HEAVY' })
      },
      { items: [item] },
    )
    client.inventoryState!.carrying = { supported: true, weight: 600, capacity: 4000, encumbrance: 'light' }
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    await click('[data-action="inspect-container"]')
    await click('[data-action="take-item"]')
    assert.dom('[data-container-status]').hasAttribute('data-container-status', 'rejected')
    assert.dom('[data-container-status]').hasText(message)
    assert.dom('[data-inventory-items] li').exists({ count: 1 })
    assert.dom('[data-inventory-items] li span').hasText('Held token')
    assert.dom('[data-carried-weight]').hasText('600')
    assert.dom('[data-carry-capacity]').hasText('4000')
    assert.deepEqual(client.inventoryState!.items, [item])
  })

  function companionView(order: 'follow' | 'wait' | 'patrol' = 'patrol') {
    return {
      status: 'ready' as const,
      revision: 1,
      message: 'Choose an order for your companion.',
      companions: [
        {
          id: 'owned/Npc/patroller.json',
          ownerId: '0',
          label: 'Workshop patroller',
          order,
          actions: (['follow', 'wait', 'patrol'] as const).map(value => ({
            order: value,
            available: value !== order,
            reason: value === order ? 'This order is already active' : null,
          })),
        },
      ],
    }
  }

  test('companion controls display owned labels and wait for private order acknowledgement', async function (this: RenderingTestContext, assert) {
    const { client } = provideInteractionClient(async () => {})
    client.companionState = companionView()
    client.refreshCompanions = async () => {}
    let release!: () => void
    client.orderCompanion = async (id, order) => {
      assert.deepEqual([id, order], ['owned/Npc/patroller.json', 'follow'])
      await new Promise<void>(resolve => {
        release = resolve
      })
      client.companionState = companionView('follow')
      client.events.emit('Player:CompanionsUpdated', client.companionState)
    }
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('[data-companion-panel] select').hasText('Workshop patroller')
    assert.dom('[data-companion-panel]').doesNotIncludeText('owned/Npc/patroller.json')
    assert.dom('[data-companion-order]').hasText('Patrolling')
    assert.dom('[data-order="patrol"]').isDisabled()
    const clicked = click('[data-order="follow"]')
    await waitUntil(() => !!release)
    assert.dom('[data-companion-order]').hasText('Patrolling', 'there is no optimistic change of order')
    assert.dom('[data-order="wait"]').isDisabled()
    assert.dom('[data-action="use-door"]').isDisabled('an in-flight companion action blocks conflicting controls')
    release()
    await clicked
    assert.dom('[data-companion-order]').hasText('Following you')
    assert.dom('[data-order="follow"]').isDisabled()
    assert.dom('[data-order="wait"]').isNotDisabled()
  })

  test('stale companion capabilities require refresh and unavailable orders retain server reasons', async function (this: RenderingTestContext, assert) {
    const { client } = provideInteractionClient(async () => {})
    client.companionState = {
      ...companionView(),
      status: 'stale',
      message: 'Refresh companions before giving another order.',
    }
    client.orderCompanion = async () => {
      assert.ok(false, 'stale capabilities never send an order')
    }
    client.refreshCompanions = async () => {
      client.companionState = companionView()
      client.companionState.companions[0]!.actions = client.companionState.companions[0]!.actions.map(value => ({
        ...value,
        available: false,
        reason: 'Move closer to give an order',
      }))
      client.events.emit('Player:CompanionsUpdated', client.companionState)
    }
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('[data-order="follow"]').isDisabled()
    assert.dom('[data-action="refresh-companions"]').isNotDisabled()
    await click('[data-action="refresh-companions"]')
    assert.dom('[data-companion-status]').hasAttribute('data-companion-status', 'ready')
    assert.dom('[data-order="follow"]').isDisabled()
    assert.dom('[data-order="follow"]').hasAttribute('title', 'Move closer to give an order')
  })

  test('companion listener and late order completion cannot revive a destroyed game panel', async function (this: RenderingTestContext, assert) {
    const { client, listeners } = provideInteractionClient(async () => {})
    client.companionState = companionView()
    client.refreshCompanions = async () => {}
    let release!: () => void
    client.orderCompanion = () =>
      new Promise<void>(resolve => {
        release = resolve
      })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    const callback = [...listeners.get('Player:CompanionsUpdated')!][0]!
    const clicked = click('[data-order="wait"]')
    await waitUntil(() => !!release)
    await clearRender()
    assert.strictEqual(listeners.get('Player:CompanionsUpdated')!.size, 0)
    callback(companionView('wait'))
    release()
    await clicked
    await settled()
    assert.dom('[data-companion-panel]').doesNotExist()
  })

  test('perception workshop starts the selected owned map without inventory or retail GUI dependencies', async function (this: RenderingTestContext, assert) {
    const { client } = provideInteractionClient(async () => {})
    document.querySelector('link[data-arcanum-gui-assets]')?.remove()
    const config = {
      moduleId: 'perception-workshop' as const,
      developmentMap: 'Perception workshop',
      authoredGui: false,
      dataPath: '/perception/data',
      moduleManifestPath: '/perception/module.json',
      scriptsPath: '/unrelated/retail',
    }
    Object.assign(testDesktop, { config })
    const available = new Set([
      '/perception/module.json',
      ...perceptionManifest.files.map(name => `/perception/data/${name}`),
    ])
    globalThis.requireNode = fixtureRequire(name =>
      name === 'node:path'
        ? { join: (...parts: string[]) => parts.join('/') }
        : {
            existsSync: (file: string) => available.has(file),
            readFileSync: () => JSON.stringify(perceptionManifest),
          },
    )
    guiStore(this.owner).query = () => {
      throw new Error('The perception room has no retail widgets')
    }
    installRuntime({
      Utils: { loadScripts() {} },
      createEngine: () => ({
        client,
        async createClient(
          _canvas: HTMLCanvasElement,
          options: Parameters<import('../../../app/types/runtime').GameEngine['createClient']>[1],
        ) {
          assert.strictEqual(options.moduleId, 'perception-workshop')
          assert.strictEqual(options.mapId, 'Perception workshop')
          assert.false(options.authoredGui)
          return client
        },
      }),
    })
    await render(hbs`<GameRender />`)
    assert.dom('h1').hasText('Perception workshop')
    assert.dom('.app-status').includesText('sentinel remembers your last visible position')
    assert.dom('[data-action="start-game"]').hasText('Start perception workshop')
    await click('[data-action="start-game"]')
    assert.dom('[data-runtime-state]').hasAttribute('data-runtime-state', 'running')
    assert.strictEqual(document.querySelector('link[data-arcanum-gui-assets]'), null)
  })

  function equipmentFixtureView(worn = false, combatMode = false): import('../../../app/types/runtime').EquipmentView {
    const names = ['helmet', 'ring1', 'ring2', 'medallion', 'weapon', 'shield', 'torso', 'gauntlets', 'boots'] as const
    return {
      supported: true,
      combatMode,
      armorClass: 0,
      slots: names.map((slot, index) => ({
        slot,
        location: 1000 + index,
        itemId: worn && slot === 'weapon' ? 'owned-axe' : null,
      })),
      ...(worn
        ? {
            weapon: {
              itemId: 'owned-axe',
              subtype: 'Axe',
              minStrength: 12,
              effectiveMinStrength: 12,
              effectiveStrength: 8,
              strengthPenalty: 20,
              twoHanded: true,
              fixedHandedness: true,
              damage: [5, 10] as const,
              fatigue: [2, 5] as const,
              speedFactor: 8,
            },
          }
        : {}),
    }
  }

  test('equipment controls display nine original slots and wait for validated worn and stance views', async function (this: RenderingTestContext, assert) {
    const axe: FixtureItem = {
      id: 'owned-axe',
      label: 'Workshop axe <img src=x>',
      type: 'Weapon',
      slot: 0,
      prototypeId: 900011,
      equipSlots: ['weapon'],
    }
    const { client } = provideInventoryClient(async () => {}, { items: [axe] })
    client.inventoryState!.equipment = equipmentFixtureView()
    let finishEquip!: () => void
    const calls: unknown[][] = []
    client.equipInventoryItem = (id, slot) => {
      calls.push(['equip', id, slot])
      return new Promise<void>(resolve => {
        finishEquip = resolve
      })
    }
    client.unequipInventorySlot = async slot => {
      calls.push(['unequip', slot])
    }
    client.setCombatMode = async enabled => {
      calls.push(['combat-mode', enabled])
      client.inventoryState!.equipment = equipmentFixtureView(true, enabled)
      client.events.emit('Player:InventoryUpdated', client.inventoryState)
    }
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('[data-equipment-slot]').exists({ count: 9 })
    assert.dom('[data-equipment-slot="weapon"]').hasAttribute('data-equipment-location', '1004')
    assert.dom('[data-equipment-slot="torso"]').hasAttribute('data-equipment-location', '1006')
    assert.dom('[data-equipped-weapon]').doesNotExist()
    assert.dom('[data-action="equip-item"]').isNotDisabled('low Strength never disables equipping')
    assert.dom('[data-inventory-items] img').doesNotExist('equipment labels remain escaped')
    const clicking = click('[data-action="equip-item"]')
    await waitUntil(() => !!finishEquip)
    assert.dom('[data-action="equip-item"]').isDisabled()
    assert.dom('[data-action="toggle-combat-mode"]').isDisabled()
    assert.dom('[data-equipment-slot="weapon"]').includesText('Empty', 'the component never equips optimistically')
    client.inventoryState!.items = [{ ...axe, equippedSlot: 'weapon' }]
    client.inventoryState!.equipment = equipmentFixtureView(true)
    client.events.emit('Player:InventoryUpdated', client.inventoryState)
    finishEquip()
    await clicking
    await settled()
    assert.dom('[data-action="equip-item"]').doesNotExist()
    assert.dom('[data-action="unequip-slot"][data-slot="weapon"]').exists()
    assert.dom('[data-equipment-strength-penalty]').hasText('20')
    assert.dom('[data-equipment-slot="weapon"]').includesText(axe.label)
    await click('[data-action="toggle-combat-mode"]')
    assert.dom('[data-action="toggle-combat-mode"]').hasAttribute('data-combat-mode', 'drawn').hasText('Stow weapons')
    await click('[data-action="unequip-slot"][data-slot="weapon"]')
    assert.deepEqual(calls, [
      ['equip', axe.id, undefined],
      ['combat-mode', true],
      ['unequip', 'weapon'],
    ])
  })

  test('equipment metadata enables Weapon and Armor transfers while worn items cannot be put away', async function (this: RenderingTestContext, assert) {
    const armor: FixtureItem = {
      id: 'owned-armor',
      label: 'Leather',
      type: 'Armor',
      slot: 0,
      prototypeId: 900013,
      equipSlots: ['torso'],
      equippedSlot: 'torso',
    }
    const { client } = provideInventoryClient(async () => {}, { items: [armor], canPut: true })
    client.useTarget = async targetId =>
      client.events.emit('Player:InteractionUpdated', {
        targetId,
        kind: 'container',
        status: 'completed',
        inspected: true,
        revision: 5,
        canTake: true,
        canPut: true,
        message: 'Inspected.',
        items: [
          { id: 'known-weapon', label: 'Sword', type: 'Weapon', slot: 0, prototypeId: 900011, equipSlots: ['weapon'] },
          { id: 'unknown-weapon', label: 'Unknown weapon', type: 'Weapon', slot: 1, prototypeId: 2011 },
        ],
      })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    await click('[data-action="inspect-container"]')
    assert.dom('[data-action="take-item"][data-item-id="known-weapon"]').exists()
    assert.dom('[data-action="take-item"][data-item-id="unknown-weapon"]').doesNotExist()
    assert.dom('[data-action="put-item"][data-item-id="owned-armor"]').doesNotExist()
    client.inventoryState!.items = [{ ...armor, equippedSlot: undefined }]
    client.events.emit('Player:InventoryUpdated', client.inventoryState)
    await settled()
    assert.dom('[data-action="put-item"][data-item-id="owned-armor"]').exists()
  })

  test('late equipment completion cannot recreate a destroyed inventory panel', async function (this: RenderingTestContext, assert) {
    const { client, listeners } = provideInventoryClient(async () => {}, {
      items: [{ id: 'owned-axe', label: 'Axe', type: 'Weapon', equipSlots: ['weapon'] }],
    })
    client.inventoryState!.equipment = equipmentFixtureView()
    let release!: () => void
    client.equipInventoryItem = () =>
      new Promise<void>(resolve => {
        release = resolve
      })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    const callback = [...listeners.get('Player:InventoryUpdated')!][0]!,
      clicking = click('[data-action="equip-item"]')
    await waitUntil(() => !!release)
    await clearRender()
    assert.strictEqual(listeners.get('Player:InventoryUpdated')!.size, 0)
    callback(client.inventoryState)
    release()
    await clicking
    await settled()
    assert.dom('[data-equipment-panel]').doesNotExist()
  })

  function provideCombatClient() {
    const fixture = providePauseClient(async () => {})
    const actor = {
      id: '0',
      life: 'conscious' as const,
      health: 25,
      maxHealth: 25,
      fatigue: 40,
      maxFatigue: 40,
      pose: 'Stand' as const,
      action: null,
    }
    fixture.client.combatState = {
      kind: 'combat',
      supported: true,
      actorId: '0',
      busy: false,
      canCancel: false,
      outcome: 'ongoing',
      actor,
      targets: [{ id: 'owned-opponent', label: 'Partner <img src=x>', attackable: true }],
      status: 'ready',
      revision: 4,
      message: 'Choose a nearby opponent to attack.',
    }
    fixture.client.authorityState.combat = { epoch: 1, clockMs: 0, actors: [actor, { ...actor, id: 'owned-opponent' }] }
    fixture.client.loadCheckpoint = async () => {}
    fixture.client.refreshCombat = async () => {}
    return fixture
  }

  test('original combat controls use private vitals and phases without an owned timed action', async function (this: RenderingTestContext, assert) {
    const { client } = provideCombatClient(),
      calls: string[] = []
    delete client.authorityState.combat
    const native: import('../../../app/types/runtime').CombatState = {
      kind: 'combat',
      supported: true,
      backend: 'source-native',
      actorId: '0',
      phase: 'idle',
      busy: false,
      canCancel: false,
      outcome: 'ongoing',
      actor: { id: '0', life: 'conscious', health: 30, maxHealth: 30, fatigue: 30, maxFatigue: 30 },
      targets: [
        {
          id: 'original-opponent',
          label: 'Original opponent',
          attackable: true,
          vitals: { life: 'conscious', health: 55, maxHealth: 58, fatigue: 50, maxFatigue: 50 },
        },
      ],
      status: 'ready',
      revision: 4,
      message: 'Choose a nearby opponent.',
    }
    client.combatState = native
    client.attackTarget = async target => {
      calls.push(target)
      client.combatState = {
        ...native,
        phase: 'attacking',
        busy: true,
        canCancel: true,
        targets: native.targets.map(row => ({ ...row, attackable: false })),
      }
      client.events.emit('Player:CombatUpdated', client.combatState)
    }
    client.cancelAttack = async () => {
      calls.push('cancel')
      client.combatState = native
      client.events.emit('Player:CombatUpdated', native)
    }
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('[data-combat-health]').hasText('30')
    assert.dom('[data-combat-target-health]').hasText('55')
    assert.dom('[data-action="attack-target"]').isNotDisabled()
    await click('[data-action="attack-target"]')
    assert.deepEqual(calls, ['original-opponent'])
    assert.dom('[data-action="attack-target"]').isDisabled()
    assert.dom('[data-action="cancel-attack"]').isNotDisabled()
    assert
      .dom('[data-action="use-door"]')
      .isDisabled('the original phase gates ordinary gameplay without a fabricated action clock')
    await click('[data-action="cancel-attack"]')
    assert.deepEqual(calls, ['original-opponent', 'cancel'])
    assert.dom('[data-action="attack-target"]').isNotDisabled()
  })

  test('combat controls wait for validated owner views and keep checkpoint and pause available during an attack', async function (this: RenderingTestContext, assert) {
    const { client } = provideCombatClient(),
      calls: string[] = []
    let finish!: () => void
    client.attackTarget = targetId => {
      calls.push(targetId)
      return new Promise<void>(resolve => {
        finish = resolve
      })
    }
    client.cancelAttack = async () => {
      calls.push('cancel')
    }
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('[data-combat-health]').hasText('25')
    assert.dom('[data-combat-fatigue]').hasText('40')
    assert.dom('#combat-target').includesText('Partner <img src=x>')
    assert.dom('[data-combat-panel] img').doesNotExist('target labels are escaped')
    assert.dom('[data-action="cancel-attack"]').isDisabled()
    const clicking = click('[data-action="attack-target"]')
    await waitUntil(() => !!finish)
    assert.deepEqual(calls, ['owned-opponent'])
    assert.dom('[data-action="attack-target"]').isDisabled()
    assert.dom('[data-combat-health]').hasText('25', 'requesting an attack never predicts damage')
    if (!client.combatState?.supported || client.combatState.backend === 'source-native')
      throw new Error('Expected supported fixture')
    client.combatState = {
      ...client.combatState,
      busy: true,
      canCancel: true,
      actor: {
        ...client.combatState.actor,
        pose: 'Attack',
        action: {
          id: 1,
          targetId: 'owned-opponent',
          startedAtMs: 0,
          impactAtMs: 1000,
          endsAtMs: 2000,
          resolved: false,
        },
      },
    }
    client.events.emit('Player:CombatUpdated', client.combatState)
    finish()
    await clicking
    await settled()
    assert.dom('[data-action="attack-target"]').isDisabled('an active attack gates another intention')
    assert.dom('[data-action="cancel-attack"]').isNotDisabled()
    assert.dom('[data-action="save-checkpoint"]').isNotDisabled('mid-attack state is saveable')
    assert.dom('[data-action="load-checkpoint"]').isNotDisabled()
    assert.dom('[data-action="toggle-pause"]').isNotDisabled()
    assert.dom('[data-action="use-door"]').isDisabled('ordinary gameplay is gated')
    await click('[data-action="cancel-attack"]')
    assert.deepEqual(calls, ['owned-opponent', 'cancel'])
  })

  test('unconscious and dead combat views preserve recovery and checkpoint controls while disabling gameplay', async function (this: RenderingTestContext, assert) {
    const { client } = provideCombatClient()
    let loads = 0
    client.loadCheckpoint = async () => {
      loads++
    }
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    if (!client.combatState?.supported || client.combatState.backend === 'source-native')
      throw new Error('Expected supported fixture')
    client.combatState = {
      ...client.combatState,
      outcome: 'defeat',
      actor: { ...client.combatState.actor, life: 'unconscious', pose: 'Unconscious', fatigue: -2 },
    }
    client.events.emit('Player:CombatUpdated', client.combatState)
    await settled()
    assert.dom('[data-player-defeated="unconscious"]').includesText('Wait for fatigue recovery')
    assert.dom('[data-combat-fatigue]').hasText('-2')
    assert.dom('[data-action="attack-target"]').isDisabled()
    assert.dom('[data-action="use-door"]').isDisabled()
    assert.dom('[data-action="toggle-pause"]').isNotDisabled()
    assert.dom('[data-action="load-combat-checkpoint"]').isNotDisabled()
    client.combatState = {
      ...client.combatState,
      actor: { ...client.combatState.actor, life: 'dead', pose: 'Death', health: -4 },
    }
    client.events.emit('Player:CombatUpdated', client.combatState)
    await settled()
    assert.dom('[data-player-defeated="dead"]').includesText('You have died')
    assert.dom('[data-combat-health]').hasText('-4')
    await click('[data-action="load-combat-checkpoint"]')
    assert.strictEqual(loads, 1)
  })

  test('combat teardown removes owner subscriptions and ignores a late command completion', async function (this: RenderingTestContext, assert) {
    const { client, listeners } = provideCombatClient()
    let finish!: () => void
    client.attackTarget = () =>
      new Promise<void>(resolve => {
        finish = resolve
      })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    const callback = [...listeners.get('Player:CombatUpdated')!][0]!,
      clicking = click('[data-action="attack-target"]')
    await waitUntil(() => !!finish)
    await clearRender()
    assert.strictEqual(listeners.get('Player:CombatUpdated')!.size, 0)
    callback(client.combatState)
    finish()
    await clicking
    await settled()
    assert.dom('[data-combat-panel]').doesNotExist()
  })
  function provideTravelClient() {
    const fixture = providePauseClient(async () => {})
    fixture.client.travelState = {
      status: 'ready',
      mapId: 'Travel camp',
      mapEpoch: 1,
      mapIds: ['Travel camp', 'Travel expedition'],
      targets: [
        {
          id: 'travel:camp-to-expedition',
          label: 'Travel <img src=x> to expedition',
          location: [11, 5],
          destinationMapId: 'Travel expedition',
        },
      ],
      message: 'Exploring Travel camp.',
    }
    return fixture
  }

  test('travel controls display validated exits and wait for destination readiness without predicting a map change', async function (this: RenderingTestContext, assert) {
    const { client } = provideTravelClient(),
      calls: string[] = []
    let finish!: () => void
    client.travelToExit = targetId => {
      calls.push(targetId)
      return new Promise<void>(resolve => {
        finish = resolve
      })
    }
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('[data-travel-panel]').hasAttribute('data-map-id', 'Travel camp').hasAttribute('data-map-epoch', '1')
    assert.dom('#travel-target').includesText('Travel <img src=x> to expedition')
    assert.dom('[data-travel-panel] img').doesNotExist('route labels are escaped')
    const clicking = click('[data-action="travel-to-exit"]')
    await waitUntil(() => !!finish)
    assert.deepEqual(calls, ['travel:camp-to-expedition'])
    assert.dom('[data-current-map]').hasText('Travel camp', 'the interface does not optimistically change maps')
    assert.dom('[data-action="travel-to-exit"]').isDisabled()
    assert.dom('[data-action="save-checkpoint"]').isDisabled()
    assert.dom('[data-action="toggle-pause"]').isDisabled()
    client.travelState = {
      ...client.travelState!,
      mapId: 'Travel expedition',
      mapEpoch: 2,
      status: 'loading',
      message: 'Loading Travel expedition…',
      targets: [],
    }
    client.events.emit('World:TravelUpdated', client.travelState)
    await settled()
    assert.dom('[data-map-loading]').hasText('Loading Travel expedition…')
    assert.dom('[data-action="use-door"]').isDisabled()
    client.travelState = {
      ...client.travelState,
      status: 'ready',
      message: 'Exploring Travel expedition.',
      targets: [
        { id: 'travel:expedition-to-camp', label: 'Return to camp', location: [1, 5], destinationMapId: 'Travel camp' },
      ],
    }
    client.events.emit('World:TravelUpdated', client.travelState)
    finish()
    await clicking
    await settled()
    assert.dom('[data-map-loading]').doesNotExist()
    assert
      .dom('[data-travel-panel]')
      .hasAttribute('data-map-id', 'Travel expedition')
      .hasAttribute('data-map-epoch', '2')
    assert.dom('#travel-target').hasValue('travel:expedition-to-camp')
    assert.dom('[data-action="travel-to-exit"]').isNotDisabled()
    assert.dom('[data-action="save-checkpoint"]').isNotDisabled()
    assert.dom('[data-action="toggle-pause"]').isNotDisabled()
  })

  test('a rejected travel intention keeps the current map and displays its escaped error', async function (this: RenderingTestContext, assert) {
    const { client } = provideTravelClient()
    const message = 'No path <img src=x>'
    client.travelToExit = async () => {
      throw new Error(message)
    }
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    await click('[data-action="travel-to-exit"]')
    assert.dom('[data-travel-status]').hasAttribute('data-travel-status', 'rejected').hasText(message)
    assert.dom('[data-travel-panel] img').doesNotExist()
    assert.dom('[data-current-map]').hasText('Travel camp')
    assert
      .dom('[data-action="travel-to-exit"]')
      .isNotDisabled('a recoverable rejection permits another explicit intention')
  })

  test('travel teardown removes map subscriptions and ignores a late destination event and completion', async function (this: RenderingTestContext, assert) {
    const { client, listeners } = provideTravelClient()
    let finish!: () => void
    client.travelToExit = () =>
      new Promise<void>(resolve => {
        finish = resolve
      })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    const callback = [...listeners.get('World:TravelUpdated')!][0]!,
      clicking = click('[data-action="travel-to-exit"]')
    await waitUntil(() => !!finish)
    await clearRender()
    assert.strictEqual(listeners.get('World:TravelUpdated')!.size, 0)
    callback({ ...client.travelState, mapId: 'Travel expedition', mapEpoch: 2, status: 'ready' })
    finish()
    await clicking
    await settled()
    assert.dom('[data-travel-panel]').doesNotExist()
    assert.dom('[data-map-loading]').doesNotExist()
  })
  test('map reset clears pending scripted and door interaction views before enabling destination checkpoint controls', async function (this: RenderingTestContext, assert) {
    const { client } = provideTravelClient()
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    for (const kind of ['script', 'door', 'container']) {
      client.events.emit('Player:InteractionUpdated', {
        kind,
        targetId: 'source/old-object.json',
        status: 'pending',
        message: 'Old object is still being used.',
      })
      await settled()
      assert.dom('[data-action="save-checkpoint"]').isDisabled(`${kind} approach initially blocks checkpoint input`)
      client.events.emit('World:TravelUpdated', {
        ...client.travelState,
        status: 'loading',
        message: 'Loading the destination…',
      })
      client.events.emit('Player:InteractionUpdated', null)
      client.events.emit('World:InteractionsUpdated', [
        { id: 'destination/door.json', label: 'Destination door', open: false, locked: false, usable: true },
      ])
      client.events.emit('World:ContainersUpdated', [
        { id: 'destination/container.json', label: 'Destination container', locked: false, usable: true },
      ])
      client.events.emit('World:TravelUpdated', {
        ...client.travelState,
        status: 'ready',
        mapId: 'Travel expedition',
        mapEpoch: 2,
        message: 'Exploring Travel expedition.',
      })
      await settled()
      assert
        .dom('[data-action="save-checkpoint"]')
        .isNotDisabled(`${kind} source capability cannot keep destination checkpoints busy`)
      assert.dom('[data-action="load-checkpoint"]').isNotDisabled()
      assert.dom('[data-action="use-door"]').hasText('Use selected door')
      assert.dom('#door-target').hasValue('destination/door.json')
      assert.dom('[data-interaction-panel]').doesNotIncludeText('Old object')
      assert.dom('[data-container-panel]').doesNotIncludeText('Old object')
      assert.dom('[data-map-loading]').doesNotExist()
    }
  })

  test('ground and conversation interaction replacements clear a previous door approach', async function (this: RenderingTestContext, assert) {
    const { client } = provideTravelClient()
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    for (const kind of ['ground', 'conversation']) {
      client.events.emit('Player:InteractionUpdated', {
        kind: 'door',
        targetId: 'synthetic/door-a.json',
        status: 'pending',
        message: 'Old door approach',
      })
      await settled()
      assert.dom('[data-action="save-checkpoint"]').isDisabled()
      client.events.emit('Player:InteractionUpdated', {
        kind,
        targetId: `destination/${kind}.json`,
        status: 'completed',
        message: 'Reached current target.',
      })
      await settled()
      assert.dom('[data-action="save-checkpoint"]').isNotDisabled(`${kind} replacement clears the old door busy flag`)
      assert.dom('[data-interaction-panel]').doesNotIncludeText('Old door')
      assert.dom('[data-action="use-door"]').hasText('Use selected door')
    }
  })
  function provideCreationClient() {
    const fixture = providePauseClient(async () => {}),
      combos = Array.from({ length: 8 }, (_, race) =>
        [1, ...([0, 2, 3, 6].includes(race) ? [0] : [])].map(gender => ({ race, gender })),
      ).flat()
    const rules = parseCreationRules({
      format: 'openarcanum-character-creation',
      version: 1,
      actorId: '16086.json',
      portraits: combos.map(row => ({
        ...row,
        id: `Portrait-${row.race}-${row.gender}`,
        label: 'Owned portrait',
        path: `Portraits/Portrait-${row.race}-${row.gender}.png`,
      })),
      appearances: combos.map(row => ({
        ...row,
        body: 'Human',
        artGender: row.gender === 0 ? 'Female' : 'Male',
        artIdentityVersion: 1,
      })),
    })!
    const runtime = globalThis.AGate!,
      getAppUrl = runtime.getAppUrl.bind(runtime)
    const portraitImage =
      'data:image/svg+xml;base64,' +
      btoa(
        '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="88"><rect width="64" height="88" fill="#946b42"/><circle cx="32" cy="25" r="15" fill="#e3ba83"/></svg>',
      )
    runtime.getAppUrl = path => (path.startsWith('Portraits/') ? portraitImage : getAppUrl(path))
    fixture.client.authorityState.creationRequired = true
    fixture.client.creationState = {
      kind: 'creation',
      supported: true,
      required: true,
      choices: creationChoices(rules),
      identity: null,
      status: 'ready',
      revision: 1,
      message: 'Choose your character.',
    }
    fixture.client.previewCharacter = async build => {
      fixture.client.creationState = {
        ...fixture.client.creationState!,
        preview: previewCreation(rules, build),
        status: 'ready',
        message: 'Server preview ready.',
      }
      fixture.client.events.emit('Player:CreationUpdated', fixture.client.creationState)
    }
    fixture.client.createCharacter = async build => {
      fixture.client.authorityState.creationRequired = false
      fixture.client.creationState = {
        kind: 'creation',
        supported: true,
        required: false,
        choices: creationChoices(rules),
        identity: creationIdentity(rules, build),
        status: 'ready',
        message: 'Character accepted.',
      }
      fixture.client.events.emit('Player:CreationUpdated', fixture.client.creationState)
    }
    return { ...fixture, rules }
  }

  test('creation offers twelve actual catalog identities, refunds draft points and invalidates an old server preview', async function (this: RenderingTestContext, assert) {
    const { client } = provideCreationClient(),
      calls: CreationBuild[] = [],
      original = client.previewCharacter!
    client.previewCharacter = async build => {
      calls.push(structuredClone(build))
      await original(build)
    }
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('[data-creation-panel]').exists()
    assert.dom('#creation-choice option').exists({ count: 12 })
    assert.dom('[data-action="use-door"]').doesNotExist('gameplay stays behind creation')
    assert.dom('[data-action="preview-character"]').isDisabled('a real name is required')
    assert.dom('[data-action="create-character"]').isDisabled('acceptance requires a server preview')
    await fillIn('#creation-name', 'Ada')
    this.element.querySelector<HTMLSelectElement>('#creation-choice')!.value = '0:0'
    await triggerEvent('#creation-choice', 'change')
    assert.dom('#creation-portrait').hasValue('Portrait-0-0')
    assert.dom('[data-creation-stat="strength"]').includesText('Base 7')
    await click('[data-action="creation-increase"][data-stat-id="strength"]')
    assert.dom('[data-creation-points]').hasText('4')
    await click('[data-action="creation-decrease"][data-stat-id="strength"]')
    assert.dom('[data-creation-points]').hasText('5')
    assert
      .dom('[data-action="creation-decrease"][data-stat-id="strength"]')
      .isDisabled('race penalties cannot be refunded')
    await click('[data-action="creation-increase"][data-stat-id="constitution"]')
    await click('[data-action="preview-character"]')
    assert.strictEqual(calls[0]!.gender, 0)
    assert.strictEqual(calls[0]!.backgroundId, 0)
    assert.strictEqual(calls[0]!.allocation.constitution, 1)
    assert.dom('[data-creation-stat="constitution"] [data-creation-effective]').hasText('10')
    assert.dom('[data-action="create-character"]').isNotDisabled()
    await fillIn('#creation-name', 'Grace')
    assert.dom('[data-creation-preview]').doesNotExist('changing the name invalidates the old preview')
    assert.dom('[data-action="create-character"]').isDisabled()
    this.element.querySelector<HTMLSelectElement>('#creation-choice')!.value = '7:1'
    await triggerEvent('#creation-choice', 'change')
    assert.dom('[data-creation-points]').hasText('5')
    assert.dom('#creation-portrait').hasValue('Portrait-7-1')
    assert.dom('[data-creation-stat="strength"]').includesText('Base 12')
    await waitUntil(() => this.element.querySelector<HTMLImageElement>('[data-creation-portrait]')!.naturalWidth === 64)
    assert.strictEqual(
      this.element.querySelector<HTMLImageElement>('[data-creation-portrait]')!.naturalHeight,
      88,
      'portrait uses a real decoded image fixture',
    )
    this.element.querySelector<HTMLSelectElement>('#creation-choice')!.value = '6:0'
    await triggerEvent('#creation-choice', 'change')
    await click('[data-action="preview-character"]')
    await click('[data-creation-traits] summary')
    assert.dom('[data-creation-skill="melee"]').hasText('2')
    assert.dom('[data-creation-skill="dodge"]').hasText('2')
    this.element.querySelector<HTMLSelectElement>('#creation-choice')!.value = '5:1'
    await triggerEvent('#creation-choice', 'change')
    await click('[data-action="preview-character"]')
    assert.dom('[data-creation-trait="criticalHitChance"]').hasText('5')
    assert.dom('[data-creation-skill="prowling"]').hasText('2')
    assert
      .dom('[data-creation-skill="melee"]')
      .doesNotExist('new server preview replaces the previous race skill modifiers')
    this.element.querySelector<HTMLSelectElement>('#creation-choice')!.value = '4:1'
    await triggerEvent('#creation-choice', 'change')
    await click('[data-action="preview-character"]')
    assert.dom('[data-creation-trait="badReactionAdjustment"]').hasText('10')
    assert.dom('[data-creation-skill="haggle"]').hasText('2')
  })

  test('source Food Take and Put require an independent private capability and wait for both owner views', async function (this: RenderingTestContext, assert) {
    const stored: FixtureItem = {
      id: 'source-food-transfer',
      slot: 6,
      label: 'Potion <img src=x>',
      type: 'Food',
      prototypeId: 10125,
      weight: 2,
      transfer: { profile: 'original-potion-transfer-v1' },
    }
    const held: FixtureItem = { ...stored, slot: 0, use: { profile: 'original-potion-use-v1' }, canDrop: true }
    let takeDone!: () => void, putDone!: () => void
    const calls: unknown[] = []
    const { client } = provideInventoryClient(
      (replica, targetId, itemId) => {
        calls.push(['take', targetId, itemId])
        return new Promise<void>(resolve => {
          takeDone = () => {
            replica.inventoryState = {
              status: 'ready',
              known: true,
              ownerId: '16086.json',
              items: [held],
              message: 'Taken.',
              useTargets: [{ id: '0', label: 'You' }],
            }
            replica.events.emit('Player:InventoryUpdated', replica.inventoryState)
            replica.events.emit('Player:InteractionUpdated', {
              targetId,
              kind: 'container',
              status: 'completed',
              inspected: true,
              canTake: true,
              canPut: true,
              items: [],
              message: 'Taken.',
            })
            resolve()
          }
        })
      },
      {
        canPut: true,
        put(replica, targetId, itemId) {
          calls.push(['put', targetId, itemId])
          return new Promise<void>(resolve => {
            putDone = () => {
              replica.inventoryState = {
                status: 'ready',
                known: true,
                ownerId: '16086.json',
                items: [],
                message: 'Stored.',
              }
              replica.events.emit('Player:InventoryUpdated', replica.inventoryState)
              replica.events.emit('Player:InteractionUpdated', {
                targetId,
                kind: 'container',
                status: 'completed',
                inspected: true,
                canTake: true,
                canPut: true,
                items: [{ ...stored, slot: 0 }],
                message: 'Stored.',
              })
              resolve()
            }
          })
        },
      },
    )
    client.useTarget = async targetId => {
      client.events.emit('Player:InteractionUpdated', {
        targetId,
        kind: 'container',
        status: 'completed',
        inspected: true,
        canTake: true,
        canPut: true,
        items: [stored],
        message: 'Source container.',
      })
    }
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    await click('[data-action="inspect-container"]')
    assert.dom('[data-action="take-item"]').exists({ count: 1 })
    assert.dom('[data-action="take-all-items"]').doesNotExist('Food batch operation has no admitted service')
    assert.dom('[data-container-items] img').doesNotExist()
    const taking = click('[data-action="take-item"]')
    await waitUntil(() => !!takeDone)
    assert.dom('[data-container-items]').includesText(stored.label)
    assert
      .dom('[data-inventory-items]')
      .hasText('Your inventory is empty.', 'Take does not predict consumption of the source')
    takeDone()
    await taking
    await settled()
    assert.dom('[data-action="put-item"]').hasAttribute('data-item-id', stored.id)
    assert.dom('[data-action="drop-item"]').exists()
    assert.dom('[data-action="use-inventory-item"]').exists()
    const putting = click('[data-action="put-item"]')
    await waitUntil(() => !!putDone)
    assert.dom('[data-inventory-items]').includesText(stored.label, 'Put waits for the owner ACK')
    assert.dom('[data-container-items]').hasText('This inventory is empty.')
    putDone()
    await putting
    await settled()
    assert.deepEqual(calls, [
      ['take', 'synthetic/container-a.json', stored.id],
      ['put', 'synthetic/container-a.json', stored.id],
    ])
    assert.dom('[data-inventory-items]').hasText('Your inventory is empty.')
    assert.dom('[data-action="take-item"]').exists()
    assert.dom('[data-action="take-all-items"]').doesNotExist()
    assert.dom('[data-action="use-inventory-item"]').doesNotExist()
    assert.dom('[data-action="drop-item"]').doesNotExist()
  })

  test('Food type or Use alone never offers container transfer and private capability snapshots do not alias', async function (this: RenderingTestContext, assert) {
    const admitted: FixtureItem = {
      id: 'admitted-food',
      slot: 5,
      label: 'Admitted potion',
      type: 'Food',
      transfer: { profile: 'original-potion-transfer-v1' },
    }
    const unsupported: FixtureItem = {
      id: 'other-food',
      slot: 7,
      label: 'Other food',
      type: 'Food',
      use: { profile: 'original-potion-use-v1' },
      canDrop: true,
    }
    const generic: FixtureItem = { id: 'ordinary-transfer', slot: 8, label: 'Token', type: 'Generic' }
    const { client } = provideInventoryClient(
      async () => {
        assert.ok(false, 'no unrequested transfer')
      },
      { items: [unsupported], canPut: true },
    )
    const contents = [admitted, { ...unsupported, use: undefined, canDrop: undefined }, generic]
    const view = {
      targetId: 'synthetic/container-a.json',
      kind: 'container',
      status: 'completed',
      inspected: true,
      canTake: true,
      canPut: true,
      items: contents,
      message: 'Source rows.',
    }
    client.useTarget = async () => {
      client.events.emit('Player:InteractionUpdated', view)
    }
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    await click('[data-action="inspect-container"]')
    assert.dom('[data-action="take-item"]').exists({ count: 2 })
    assert.dom('[data-action="take-item"][data-item-id="other-food"]').doesNotExist()
    assert.dom('[data-action="put-item"]').doesNotExist('Use and Drop are independent from transfer')
    assert.dom('[data-action="take-all-items"]').doesNotExist()
    Object.assign(admitted.transfer!, { profile: 'withdrawn' })
    await settled()
    assert
      .dom('[data-action="take-item"][data-item-id="admitted-food"]')
      .exists('source mutation alone does not change the accepted snapshot')
    client.events.emit('Player:InteractionUpdated', view)
    await settled()
    assert
      .dom('[data-action="take-item"][data-item-id="admitted-food"]')
      .doesNotExist('a new private view revokes the old capability')
    assert.dom('[data-action="take-item"][data-item-id="ordinary-transfer"]').exists()
    assert.dom('[data-action="take-all-items"]').doesNotExist('any Food blocks a mixed batch')
  })

  test('a late Food transfer failure from an old script epoch cannot replace a new private container view', async function (this: RenderingTestContext, assert) {
    const food: FixtureItem = {
      id: 'source-food',
      label: 'Potion',
      type: 'Food',
      transfer: { profile: 'original-potion-transfer-v1' },
    }
    let fail!: (error: Error) => void
    const { client } = provideInventoryClient(
      () =>
        new Promise<void>((_resolve, reject) => {
          fail = reject
        }),
    )
    client.authorityState.scriptEpoch = 1
    client.useTarget = async targetId =>
      client.events.emit('Player:InteractionUpdated', {
        targetId,
        kind: 'container',
        status: 'completed',
        inspected: true,
        canTake: true,
        canPut: true,
        items: [food],
        message: 'Old epoch.',
      })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    await click('[data-action="inspect-container"]')
    const taking = click('[data-action="take-item"]')
    await waitUntil(() => !!fail)
    client.authorityState.scriptEpoch = 2
    client.events.emit('Player:InteractionUpdated', {
      targetId: 'synthetic/container-a.json',
      kind: 'container',
      status: 'completed',
      inspected: true,
      canTake: true,
      canPut: true,
      items: [food],
      message: 'New epoch contents.',
    })
    fail(Error('Old transfer failed'))
    await taking
    await settled()
    assert.dom('[data-container-status]').hasText('New epoch contents.')
    assert.dom('[data-action="take-item"]').isNotDisabled()
  })

  test('held Use requires an explicit target and capability and waits for authoritative inventory updates', async function (this: RenderingTestContext, assert) {
    const potion: FixtureItem = {
      id: 'held-potion',
      label: 'Potion <img src=x>',
      type: 'Food',
      use: { profile: 'original-potion-use-v1' },
    }
    const unsupported: FixtureItem = { id: 'other-food', label: 'Other food', type: 'Food' }
    const { client } = provideInventoryClient(async () => {}, { items: [potion, unsupported] })
    client.inventoryState!.useTargets = [
      { id: '0', label: 'You' },
      { id: 'npc', label: 'Unconscious <img src=x> friend' },
    ]
    let release!: () => void
    const calls: string[][] = []
    client.useInventoryItem = (itemId, targetId) => {
      calls.push([itemId, targetId])
      return new Promise<void>(resolve => {
        release = resolve
      })
    }
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('[data-action="use-inventory-item"]').exists({ count: 1 }).isDisabled('no implicit self target')
    assert.dom('[data-inventory-items] img').doesNotExist()
    assert.dom('#item-use-target option').exists({ count: 3 })
    const target = document.querySelector<HTMLSelectElement>('#item-use-target')!
    target.value = 'npc'
    await triggerEvent(target, 'change')
    assert.dom('[data-action="use-inventory-item"]').isNotDisabled()
    const clicking = click('[data-action="use-inventory-item"]')
    await waitUntil(() => !!release)
    assert.deepEqual(calls, [['held-potion', 'npc']])
    assert.dom('[data-action="use-inventory-item"]').isDisabled()
    assert.dom('#item-use-target').isDisabled()
    assert.dom('[data-inventory-items]').includesText('Potion <img src=x>', 'click does not optimistically consume')
    client.inventoryState!.items = [unsupported]
    client.events.emit('Player:InventoryUpdated', client.inventoryState)
    release()
    await clicking
    await settled()
    assert.dom('[data-action="use-inventory-item"]').doesNotExist()
    assert.dom('[data-inventory-items]').includesText('Other food')
  })

  test('held Use preserves full-skip inventory and renders escaped server errors without retry', async function (this: RenderingTestContext, assert) {
    const potion: FixtureItem = {
      id: 'held-potion',
      label: 'Potion',
      type: 'Food',
      use: { profile: 'original-potion-use-v1' },
    }
    const { client } = provideInventoryClient(async () => {}, { items: [potion] })
    client.inventoryState!.useTargets = [{ id: '0', label: 'You at full health' }]
    let calls = 0
    client.useInventoryItem = async () => {
      calls++
      throw Error('Unsupported effect <img src=x>')
    }
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    const target = document.querySelector<HTMLSelectElement>('#item-use-target')!
    target.value = '0'
    await triggerEvent(target, 'change')
    await click('[data-action="use-inventory-item"]')
    assert.strictEqual(calls, 1)
    assert.dom('[data-inventory-items]').includesText('Potion')
    assert.dom('[data-inventory-status]').hasText('Unsupported effect <img src=x>')
    assert.dom('[data-inventory-panel] img').doesNotExist()
    assert.dom('[data-action="use-inventory-item"]').isNotDisabled()
  })

  test('held Use copies mutable target views and clears a removed selection without retargeting', async function (this: RenderingTestContext, assert) {
    const potion: FixtureItem = {
      id: 'held-potion',
      label: 'Potion',
      type: 'Food',
      use: { profile: 'original-potion-use-v1' },
    }
    const { client } = provideInventoryClient(async () => {}, { items: [potion] })
    client.inventoryState!.useTargets = [
      { id: '0', label: 'You' },
      { id: 'npc', label: 'Friend' },
    ]
    client.useInventoryItem = async () => {
      assert.ok(false, 'removed target cannot send an intention')
    }
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    const target = document.querySelector<HTMLSelectElement>('#item-use-target')!
    target.value = 'npc'
    await triggerEvent(target, 'change')
    const source = client.inventoryState!.useTargets as { id: string; label: string }[]
    source[1]!.label = 'Renamed friend'
    await settled()
    assert.dom('#item-use-target').includesText('Friend', 'source mutation alone does not rewrite the rendered view')
    client.events.emit('Player:InventoryUpdated', client.inventoryState)
    await settled()
    assert.dom('#item-use-target').includesText('Renamed friend')
    client.inventoryState!.useTargets = [{ id: '0', label: 'You' }]
    client.events.emit('Player:InventoryUpdated', client.inventoryState)
    await settled()
    assert.strictEqual(target.value, '')
    assert.dom('[data-action="use-inventory-item"]').isDisabled('a removed target never becomes an implicit self use')
  })

  test('held Use teardown removes inventory listener and ignores late action failure', async function (this: RenderingTestContext, assert) {
    const potion: FixtureItem = {
      id: 'held-potion',
      label: 'Potion',
      type: 'Food',
      use: { profile: 'original-potion-use-v1' },
    }
    const { client, listeners } = provideInventoryClient(async () => {}, { items: [potion] })
    client.inventoryState!.useTargets = [{ id: 'npc', label: 'Friend' }]
    let reject!: (error: Error) => void
    client.useInventoryItem = () =>
      new Promise<void>((_resolve, no) => {
        reject = no
      })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    const target = document.querySelector<HTMLSelectElement>('#item-use-target')!
    target.value = 'npc'
    await triggerEvent(target, 'change')
    const clicking = click('[data-action="use-inventory-item"]')
    await waitUntil(() => !!reject)
    await clearRender()
    assert.strictEqual(listeners.get('Player:InventoryUpdated')!.size, 0)
    reject(Error('late item failure'))
    await clicking
    await settled()
    assert.dom('[data-inventory-panel]').doesNotExist()
  })

  test('item-spell Use restricts each row to its private target subset while potion targets remain unchanged', async function (this: RenderingTestContext, assert) {
    const potion: FixtureItem = {
      id: 'potion',
      label: 'Potion',
      type: 'Food',
      use: { profile: 'original-potion-use-v1' },
    }
    const salve: FixtureItem = {
      id: 'item-spell',
      label: 'Salve <img src=x>',
      type: 'Food',
      use: { profile: 'original-item-spell-use-v1', targetIds: ['npc'] },
    }
    const empty: FixtureItem = {
      id: 'unavailable-spell',
      label: 'No current targets',
      type: 'Food',
      use: { profile: 'original-item-spell-use-v1', targetIds: [] },
    }
    const ordinary: FixtureItem = { id: 'same-food', label: 'Food without Use', type: 'Food', prototypeId: 10079 }
    const { client } = provideInventoryClient(async () => {}, { items: [potion, salve, empty, ordinary] })
    client.inventoryState!.useTargets = [
      { id: '0', label: 'You at full health' },
      { id: 'npc', label: 'Wounded <friend>' },
    ]
    let release!: () => void
    const calls: string[][] = []
    client.useInventoryItem = (itemId, targetId) => {
      calls.push([itemId, targetId])
      return new Promise<void>(resolve => {
        release = resolve
      })
    }
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('[data-action="use-inventory-item"]').exists({ count: 3 })
    for (const id of ['potion', 'item-spell', 'unavailable-spell']) {
      assert.dom(`[data-action="use-inventory-item"][data-item-id="${id}"]`).isDisabled('no implicit target')
    }
    assert.dom('[data-action="use-inventory-item"][data-item-id="same-food"]').doesNotExist()
    const target = document.querySelector<HTMLSelectElement>('#item-use-target')!
    target.value = '0'
    await triggerEvent(target, 'change')
    assert.dom('[data-action="use-inventory-item"][data-item-id="potion"]').isNotDisabled()
    assert.dom('[data-action="use-inventory-item"][data-item-id="item-spell"]').isDisabled()
    target.value = 'npc'
    await triggerEvent(target, 'change')
    assert.dom('[data-action="use-inventory-item"][data-item-id="potion"]').isNotDisabled()
    assert.dom('[data-action="use-inventory-item"][data-item-id="item-spell"]').isNotDisabled()
    assert.dom('[data-action="use-inventory-item"][data-item-id="unavailable-spell"]').isDisabled()
    assert.dom('[data-inventory-items] img').doesNotExist()
    assert.dom('#item-use-target').includesText('Wounded <friend>')
    const clicking = click('[data-action="use-inventory-item"][data-item-id="item-spell"]')
    await waitUntil(() => !!release)
    assert.deepEqual(calls, [['item-spell', 'npc']])
    assert.dom('#item-use-target').isDisabled()
    assert.dom('[data-inventory-items]').includesText('Salve <img src=x>', 'no optimistic consumption')
    client.inventoryState!.items = [potion, empty, ordinary]
    client.events.emit('Player:InventoryUpdated', client.inventoryState)
    release()
    await clicking
    await settled()
    assert.dom('[data-action="use-inventory-item"][data-item-id="item-spell"]').doesNotExist()
    assert.dom('[data-action="use-inventory-item"][data-item-id="potion"]').isNotDisabled()
  })

  test('a selected item-spell target survives pending private refresh but only fresh row permission enables Use', async function (this: RenderingTestContext, assert) {
    const salve: FixtureItem = {
      id: 'refresh-salve',
      label: 'Healing Salve',
      type: 'Food',
      use: { profile: 'original-item-spell-use-v1', targetIds: ['0'] },
    }
    const { client } = provideInventoryClient(async () => {}, { items: [salve] })
    Object.assign(client.authorityState, { mapId: 'same-map', mapEpoch: 1, scriptEpoch: 2 })
    client.inventoryState!.useTargets = [{ id: '0', label: 'You' }]
    const ready = structuredClone(client.inventoryState!),
      calls: unknown[] = []
    client.useInventoryItem = async (...args) => {
      calls.push(args)
    }
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    const target = document.querySelector<HTMLSelectElement>('#item-use-target')!
    target.value = '0'
    await triggerEvent(target, 'change')
    assert.dom('[data-action="use-inventory-item"]').isNotDisabled()
    for (const message of ['An owned item changed. Refreshing inventory…', 'Refreshing inventory…']) {
      client.events.emit('Player:InventoryUpdated', { status: 'pending', known: false, items: [], message })
      await settled()
      assert
        .dom('[data-action="use-inventory-item"]')
        .doesNotExist('the remembered target never authorizes stale inventory')
    }
    client.events.emit('Player:InventoryUpdated', ready)
    await settled()
    assert.strictEqual(
      document.querySelector<HTMLSelectElement>('#item-use-target')!.value,
      '0',
      'fresh same-world permission retains the actual user choice',
    )
    assert
      .dom('[data-action="use-inventory-item"]')
      .isNotDisabled('the new authoritative row independently permits this target')
    client.events.emit('Player:InventoryUpdated', {
      ...ready,
      items: [{ ...salve, use: { profile: 'original-item-spell-use-v1', targetIds: [] } }],
    })
    await settled()
    assert.strictEqual(document.querySelector<HTMLSelectElement>('#item-use-target')!.value, '0')
    assert
      .dom('[data-action="use-inventory-item"]')
      .isDisabled('retained global selection cannot bypass the fresh private target subset')
    assert.deepEqual(calls, [], 'refreshes never invoke Use or select a fallback target')
  })

  test('removed targets, terminal views and world or owner changes clear an item-use choice across refresh', async function (this: RenderingTestContext, assert) {
    const salve: FixtureItem = {
      id: 'selection-salve',
      label: 'Healing Salve',
      type: 'Food',
      use: { profile: 'original-item-spell-use-v1', targetIds: ['0'] },
    }
    const { client, listeners } = provideInventoryClient(async () => {}, { items: [salve] })
    Object.assign(client.authorityState, { mapId: 'same-map', mapEpoch: 1, scriptEpoch: 2 })
    client.inventoryState!.useTargets = [{ id: '0', label: 'You' }]
    const ready = structuredClone(client.inventoryState!),
      calls: unknown[] = []
    client.useInventoryItem = async (...args) => {
      calls.push(args)
    }
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    const choose = async () => {
      client.events.emit('Player:InventoryUpdated', ready)
      await settled()
      const e = document.querySelector<HTMLSelectElement>('#item-use-target')!
      e.value = '0'
      await triggerEvent(e, 'change')
    }
    const assertCleared = async (message: string) => {
      client.events.emit('Player:InventoryUpdated', ready)
      await settled()
      assert.strictEqual(document.querySelector<HTMLSelectElement>('#item-use-target')!.value, '', message)
      assert.dom('[data-action="use-inventory-item"]').isDisabled()
    }
    await choose()
    client.events.emit('Player:InventoryUpdated', { status: 'pending', known: false, items: [], message: 'Refreshing' })
    client.events.emit('Player:InventoryUpdated', { ...ready, useTargets: [] })
    await settled()
    await assertCleared('confirmed target removal revokes the choice')
    for (const terminal of [
      { status: 'closed', known: false },
      { status: 'rejected', known: false },
      { status: 'ready', known: false },
      null,
    ]) {
      await choose()
      client.events.emit(
        'Player:InventoryUpdated',
        terminal && { ...ready, ...terminal, items: [], message: 'Terminal view' },
      )
      await settled()
      await assertCleared('terminal or unsupported data clears the choice')
    }
    for (const field of ['mapId', 'mapEpoch', 'scriptEpoch'] as const) {
      await choose()
      if (field === 'mapId') client.authorityState.mapId = 'other-map'
      else client.authorityState[field] = (client.authorityState[field] || 0) + 1
      client.events.emit('Player:InventoryUpdated', {
        status: 'pending',
        known: false,
        items: [],
        message: 'New world',
      })
      await settled()
      await assertCleared(field + ' change cannot restore a previous-world target')
    }
    await choose()
    client.events.emit('Player:InventoryUpdated', { ...ready, ownerId: 'different-owner' })
    await settled()
    await assertCleared('a different private owner clears the choice')
    await choose()
    const authority = client.authorityState
    Reflect.deleteProperty(client, 'authorityState')
    client.events.emit('Player:InventoryUpdated', {
      status: 'pending',
      known: false,
      items: [],
      message: 'Authority unavailable',
    })
    await settled()
    client.authorityState = authority
    await assertCleared('an absent authority context cannot preserve a selection')
    await clearRender()
    assert.strictEqual(listeners.get('Player:InventoryUpdated')!.size, 0)
    client.events.emit('Player:InventoryUpdated', ready)
    await settled()
    assert
      .dom('[data-action="use-inventory-item"]')
      .doesNotExist('session teardown cannot replay a target into the destroyed view')
    assert.deepEqual(calls, [], 'all invalidation paths remain read-only')
  })

  test('item-spell target arrays are copied per view and a fresh subset revokes Use without selecting another target', async function (this: RenderingTestContext, assert) {
    const targetIds = ['npc'],
      salve: FixtureItem = {
        id: 'item-spell',
        label: 'Salve',
        type: 'Food',
        use: { profile: 'original-item-spell-use-v1', targetIds },
      }
    const { client } = provideInventoryClient(async () => {}, { items: [salve] })
    client.inventoryState!.useTargets = [
      { id: '0', label: 'You' },
      { id: 'npc', label: 'Friend' },
    ]
    let calls = 0
    client.useInventoryItem = async () => {
      calls++
    }
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    const target = document.querySelector<HTMLSelectElement>('#item-use-target')!
    target.value = 'npc'
    await triggerEvent(target, 'change')
    assert.dom('[data-action="use-inventory-item"]').isNotDisabled()
    targetIds[0] = '0'
    await settled()
    assert
      .dom('[data-action="use-inventory-item"]')
      .isNotDisabled('source mutation alone does not change the captured view')
    client.events.emit('Player:InventoryUpdated', client.inventoryState)
    await settled()
    assert.strictEqual(target.value, 'npc', 'a global target remains selected while this row loses permission')
    assert.dom('[data-action="use-inventory-item"]').isDisabled()
    const disabledUse = document.querySelector<HTMLButtonElement>('[data-action="use-inventory-item"]')!
    disabledUse.disabled = false
    await triggerEvent(disabledUse, 'click')
    await settled()
    assert.strictEqual(calls, 0, 'the handler checks the same per-item permission even if the DOM is enabled')
    target.value = '0'
    await triggerEvent(target, 'change')
    assert.dom('[data-action="use-inventory-item"]').isNotDisabled()
  })

  test('creation locks pending controls and waits for accepted server identity before exposing gameplay', async function (this: RenderingTestContext, assert) {
    const { client } = provideCreationClient()
    let finish!: () => void
    let accepted: CreationBuild | undefined
    const original = client.createCharacter!
    client.createCharacter = build => {
      accepted = structuredClone(build)
      return new Promise<void>(resolve => {
        finish = () => {
          Promise.resolve(original(build)).then(() => resolve())
        }
      })
    }
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    await fillIn('#creation-name', 'Ada <img src=x>')
    for (let i = 0; i < 5; i++) await click('[data-action="creation-increase"][data-stat-id="strength"]')
    assert.dom('[data-creation-points]').hasText('0')
    assert.dom('[data-action="creation-increase"]').isDisabled()
    await click('[data-action="preview-character"]')
    const clicking = click('[data-action="create-character"]')
    await waitUntil(() => !!finish)
    assert.strictEqual(accepted!.allocation.strength, 5)
    assert.dom('#creation-name').isDisabled()
    assert.dom('#creation-choice').isDisabled()
    assert.dom('[data-action="create-character"]').isDisabled()
    assert.dom('[data-creation-panel]').exists('a click cannot locally finalize identity')
    assert.dom('[data-action="use-door"]').doesNotExist()
    assert.dom('[data-action="load-creation-checkpoint"]').isDisabled()
    finish()
    await clicking
    await settled()
    assert.dom('[data-creation-panel]').doesNotExist()
    assert.dom('[data-action="use-door"]').exists()
  })

  test('a rejected acceptance keeps the draft editable and displays escaped server errors', async function (this: RenderingTestContext, assert) {
    const { client } = provideCreationClient()
    client.createCharacter = async () => {
      throw new Error('Rejected <img src=x> draft')
    }
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    await fillIn('#creation-name', 'Ada')
    await click('[data-action="preview-character"]')
    await click('[data-action="create-character"]')
    assert
      .dom('[data-creation-status]')
      .hasAttribute('data-creation-status', 'rejected')
      .hasText('Rejected <img src=x> draft')
    assert.dom('[data-creation-panel] img:not([data-creation-portrait])').doesNotExist()
    assert.dom('#creation-name').isNotDisabled()
    assert.dom('[data-action="create-character"]').isDisabled('refresh the server preview after rejection')
    assert.dom('[data-action="use-door"]').doesNotExist()
  })

  test('canonical resource readings render without combat permission and expire on teardown', async function (this: RenderingTestContext, assert) {
    const { client, listeners } = provideInteractionClient(async () => {})
    client.player = { id: '0' }
    client.authorityState.conversationTargets = [{ id: 'npc', label: 'Patient <img src=x>' }]
    client.resourceState = {
      epoch: 1,
      clockMs: 0,
      sequence: 0,
      actors: [
        {
          id: '0',
          hitPoints: 80,
          maxHitPoints: 100,
          fatiguePoints: 30,
          maxFatigue: 40,
          life: 'conscious',
          profile: 'original-pc64',
          healthSequence: 0,
          fatigueSequence: 0,
        },
        {
          id: 'npc',
          hitPoints: 55,
          maxHitPoints: 58,
          fatiguePoints: 50,
          maxFatigue: 50,
          life: 'conscious',
          profile: 'original-npc82-68',
          healthSequence: 0,
          fatigueSequence: 0,
        },
      ],
    }
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('[data-resources-panel]').exists()
    assert.dom('[data-combat-panel]').doesNotExist()
    assert.dom('[data-resource-health]').hasText('80')
    assert.dom('[data-resource-max-health]').hasText('100')
    assert.dom('[data-resource-other-health]').hasText('55')
    assert.dom('[data-resources-panel] img').doesNotExist()
    assert.dom('[data-resource-other-id="npc"]').includesText('Patient <img src=x>')
    assert.dom('[data-action="attack-target"]').doesNotExist('resource visibility grants no combat action')
    const updated = {
      ...client.resourceState,
      sequence: 1,
      actors: client.resourceState.actors.map(row =>
        row.id === 'npc' ? { ...row, hitPoints: 58, healthSequence: 1 } : row,
      ),
    }
    client.events.emit('Player:ResourcesUpdated', updated)
    await settled()
    assert.dom('[data-resource-other-health]').hasText('58')
    const callback = [...listeners.get('Player:ResourcesUpdated')!][0]!
    await clearRender()
    assert.strictEqual(listeners.get('Player:ResourcesUpdated')!.size, 0)
    callback(updated)
    await settled()
    assert.dom('[data-resources-panel]').doesNotExist()
  })

  test('creation allows loading a saved identity and removes all listeners on teardown', async function (this: RenderingTestContext, assert) {
    const { client, listeners, rules } = provideCreationClient()
    let loads = 0
    client.loadCheckpoint = async () => {
      loads++
      client.authorityState.creationRequired = false
      const build: CreationBuild = {
        name: 'Saved Ada',
        race: 0,
        gender: 0,
        portraitId: 'Portrait-0-0',
        backgroundId: 0,
        allocation: {
          strength: 0,
          dexterity: 0,
          constitution: 0,
          beauty: 0,
          intelligence: 0,
          perception: 0,
          willpower: 0,
          charisma: 0,
        },
      }
      client.creationState = {
        kind: 'creation',
        supported: true,
        required: false,
        choices: creationChoices(rules),
        identity: creationIdentity(rules, build),
        status: 'ready',
        message: 'Loaded character.',
      }
      client.events.emit('Player:CreationUpdated', client.creationState)
      return { savedAt: '2026-10-14T12:00:00Z' }
    }
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('[data-action="load-creation-checkpoint"]').isNotDisabled()
    await click('[data-action="load-creation-checkpoint"]')
    assert.strictEqual(loads, 1)
    assert.dom('[data-creation-panel]').doesNotExist()
    const callback = [...listeners.get('Player:CreationUpdated')!][0]!
    await clearRender()
    assert.strictEqual(listeners.get('Player:CreationUpdated')!.size, 0)
    callback({ ...client.creationState, required: true, identity: null })
    await settled()
    assert.dom('[data-creation-panel]').doesNotExist()
  })

  test('movement preference is hidden for legacy sessions and never invents an unavailable Run action', async function (this: RenderingTestContext, assert) {
    provideInteractionClient(async () => {})
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('[data-movement-mode-panel]').doesNotExist()
    assert.dom('[data-runtime-state]').hasAttribute('data-runtime-state', 'running')
  })

  test('real movement selector updates subsequent-Move preference and keeps active or paused controls disabled', async function (this: RenderingTestContext, assert) {
    const { client, listeners } = provideInteractionClient(async () => {}),
      calls: string[] = []
    const selected = Object.assign(client, {
      movementModeState: { modes: ['walk', 'run'] as const, selected: 'walk' as 'walk' | 'run' },
      setMovementMode(mode: 'walk' | 'run') {
        calls.push(mode)
        this.movementModeState = { modes: ['walk', 'run'], selected: mode }
        client.events.emit('Player:MovementModeUpdated', this.movementModeState)
      },
    })
    client.authorityState.pause = { supported: true, paused: false, moving: false }
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('#movement-mode').isNotDisabled().hasValue('walk')
    assert.deepEqual(calls, [], 'start never changes request preference')
    const choice = this.element.querySelector<HTMLSelectElement>('#movement-mode')!
    assert.strictEqual(
      choice.closest('[data-pause-panel]') !== null,
      true,
      'movement choice belongs to the visible interactive Local game panel',
    )
    assert.strictEqual(
      getComputedStyle(choice).pointerEvents,
      'auto',
      'the real choice must accept native pointer input rather than inherit the canvas wrapper refusal',
    )
    choice.value = 'run'
    await triggerEvent(choice, 'change')
    assert.deepEqual(calls, ['run'])
    assert.strictEqual(selected.movementModeState.selected, 'run')
    client.events.emit('Player:PauseUpdated', { supported: true, paused: false, moving: true, status: 'idle' })
    await settled()
    assert.dom('#movement-mode').isDisabled()
    choice.disabled = false
    choice.value = 'walk'
    await triggerEvent(choice, 'change')
    assert.deepEqual(calls, ['run'], 'handler retains moving guard after DOM tampering')
    choice.disabled = true
    client.events.emit('Player:PauseUpdated', { supported: true, paused: true, moving: false, status: 'idle' })
    await settled()
    assert.dom('#movement-mode').isDisabled()
    choice.disabled = false
    await triggerEvent(choice, 'change')
    assert.deepEqual(calls, ['run'], 'paused state cannot change preference')
    choice.disabled = true
    client.events.emit('Player:PauseUpdated', { supported: true, paused: false, moving: false, status: 'idle' })
    await settled()
    assert.dom('#movement-mode').isNotDisabled()
    choice.value = 'walk'
    await triggerEvent(choice, 'change')
    assert.deepEqual(calls, ['run', 'walk'])
    assert.dom('#movement-mode').hasValue('walk')
    client.events.emit('Player:PauseUpdated', { supported: false, paused: false, moving: false, status: 'idle' })
    await settled()
    assert.dom('#movement-mode').isNotDisabled('Run capability remains usable when a host disables Pause')
    assert.dom('[data-action="toggle-pause"]').doesNotExist('Run capability does not invent a Pause capability')
    const callback = [...listeners.get('Player:MovementModeUpdated')!][0]!
    await clearRender()
    assert.strictEqual(listeners.get('Player:MovementModeUpdated')!.size, 0)
    callback({ modes: ['walk', 'run'], selected: 'run' })
    await settled()
    assert.dom('[data-movement-mode-panel]').doesNotExist()
  })

  test('action panels collapse without commands and restore mounted selection details and keyboard disclosure', async function (this: RenderingTestContext, assert) {
    const calls: string[] = []
    const { client } = provideMerchantClient({
      merchant: null,
      close: async () => {
        calls.push('close-merchant')
      },
    })
    client.useTarget = async () => {
      calls.push('use')
    }
    client.refreshJournal = async () => {
      calls.push('journal')
    }
    client.saveCheckpoint = async () => {
      calls.push('save')
    }
    const authority = client.authorityState,
      sourceDoors = JSON.stringify(authority.doors)
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    const stack = this.element.querySelector<HTMLElement>('[data-interaction-stack]')!
    const button = this.element.querySelector<HTMLButtonElement>('[data-action="toggle-interaction-panels"]')!
    const selection = this.element.querySelector<HTMLSelectElement>('#door-target')!
    const details = this.element.querySelector<HTMLDetailsElement>('[data-journal-entries]')!
    selection.value = 'synthetic/door-b.json'
    await triggerEvent(selection, 'change')
    details.open = true
    stack.scrollTop = 20
    const scrollTop = stack.scrollTop
    assert
      .dom(button)
      .hasText('Hide panels')
      .hasAttribute('aria-expanded', 'true')
      .isNotDisabled('a null initial merchant is not an open private interaction')
    assert.strictEqual(button.type, 'button')
    assert.strictEqual(button.tabIndex, 0)
    assert.strictEqual(
      button.getAttribute('aria-controls'),
      stack.id,
      'the native disclosure identifies its actual mounted region',
    )
    button.focus()
    assert.dom(button).isFocused('keyboard focus can reach the native button')
    await click(button)
    assert.dom(button).hasText('Show panels').hasAttribute('aria-expanded', 'false')
    assert.true(stack.hidden)
    assert.strictEqual(getComputedStyle(stack).display, 'none')
    assert.strictEqual(
      stack.getClientRects().length,
      0,
      'the hidden stack cannot intercept the world through a remaining box',
    )
    selection.focus()
    assert.false(document.activeElement === selection, 'a hidden panel control is not keyboard focusable')
    assert.true(
      this.element.querySelector('#door-target') === selection,
      'collapse retains the same DOM rather than rebuilding the private view',
    )
    assert.dom('[data-pause-panel]').isVisible()
    assert.dom('[data-checkpoint-panel]').isVisible()
    assert.dom('[data-inventory-panel]').isVisible()
    assert.true(client.authorityState === authority)
    assert.strictEqual(JSON.stringify(authority.doors), sourceDoors)
    assert.deepEqual(calls, [], 'collapse makes no command, Close, refresh or checkpoint request')
    await click(button)
    assert.dom(button).hasText('Hide panels').hasAttribute('aria-expanded', 'true')
    assert.false(stack.hidden)
    assert.strictEqual(getComputedStyle(stack).overflowY, 'auto')
    assert.true(this.element.querySelector('[data-journal-entries]') === details)
    assert.true(details.open, 'expanded details survive the presentation change')
    assert.strictEqual(selection.value, 'synthetic/door-b.json')
    assert.strictEqual(stack.scrollTop, scrollTop)
    assert.deepEqual(calls, [], 'restoring panels does not refetch or replay their selected actions')
    await click(button)
    client.events.emit('Game:Error', new Error('Owned restart boundary'))
    await settled()
    assert.dom('[data-action="toggle-interaction-panels"]').doesNotExist()
    await click('[data-action="start-game"]')
    assert.dom('[data-action="toggle-interaction-panels"]').hasAttribute('aria-expanded', 'true')
    assert.false(
      this.element.querySelector<HTMLElement>('[data-interaction-stack]')!.hidden,
      'a new start resets the presentation preference',
    )
    assert.strictEqual(serverStarts, 2, 'only the deliberate restart creates another session')
  })

  test('collapsed action panels receive current world updates while pause and movement capability guards remain independent', async function (this: RenderingTestContext, assert) {
    const calls: string[] = []
    const { client } = providePauseClient((replica, paused) => {
      calls.push(paused ? 'pause' : 'resume')
      replica.events.emit('Player:PauseUpdated', {
        supported: true,
        paused,
        moving: true,
        status: 'completed',
        message: paused ? 'Paused.' : 'Running.',
      })
    })
    Object.assign(client, {
      movementModeState: { modes: ['walk', 'run'] as const, selected: 'walk' as 'walk' | 'run' },
      setMovementMode() {
        calls.push('mode')
      },
    })
    client.authorityState.checkpoint = { supported: false, busy: false }
    client.useTarget = async () => {
      calls.push('use')
    }
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    const stack = this.element.querySelector<HTMLElement>('[data-interaction-stack]')!
    const button = this.element.querySelector<HTMLButtonElement>('[data-action="toggle-interaction-panels"]')!
    client.events.emit('Player:PauseUpdated', {
      supported: true,
      paused: false,
      moving: true,
      status: 'completed',
      message: 'Walking.',
    })
    await settled()
    assert.dom('#movement-mode').isDisabled()
    assert.dom(button).isNotDisabled('hiding presentation is available during an accepted route')
    await click(button)
    assert.true(stack.hidden)
    assert.dom('[data-action="toggle-pause"]').isVisible().isNotDisabled()
    client.authorityState.doors = client.authorityState.doors.map(row => ({ ...row, open: true }))
    client.events.emit('World:InteractionsUpdated', client.authorityState.doors)
    client.events.emit(
      'World:ContainersUpdated',
      client.authorityState.containers!.map(row => ({ ...row, label: 'Updated container' })),
    )
    await settled()
    assert.true(stack.hidden, 'ordinary world updates do not undo the deliberate presentation choice')
    await click('[data-action="toggle-pause"]')
    assert.dom('[data-action="toggle-pause"]').hasText('Resume').hasAttribute('aria-pressed', 'true').isNotDisabled()
    assert.dom(button).isNotDisabled('Pause does not trap the presentation disclosure')
    await click(button)
    assert.false(stack.hidden)
    assert.dom('#door-target option:checked').includesText('open')
    assert.dom('#container-target option:checked').includesText('Updated container')
    assert.dom('#movement-mode').isDisabled('showing a panel does not grant mid-route or paused preference changes')
    assert
      .dom('[data-action="save-checkpoint"], [data-action="load-checkpoint"]')
      .doesNotExist('a disclosure cannot invent a Source-style absent capability')
    await click('[data-action="toggle-pause"]')
    assert.deepEqual(calls, ['pause', 'resume'], 'only the explicit Pause/Resume buttons submit requests')
    client.events.emit('Player:PauseUpdated', {
      supported: false,
      paused: false,
      moving: false,
      status: 'completed',
      message: 'Pause unavailable.',
    })
    await settled()
    assert.dom('[data-action="toggle-pause"]').doesNotExist()
    assert.dom('#movement-mode').isNotDisabled()
    await click(button)
    await click(button)
    assert.deepEqual(calls, ['pause', 'resume'])
    assert.dom('[data-action="toggle-pause"]').doesNotExist()
  })

  test('private pages and rejected merchant Close pin action panels with focus and recovery controls retained', async function (this: RenderingTestContext, assert) {
    let conversationCloses = 0,
      merchantCloses = 0,
      loads = 0
    const { client } = provideMerchantClient({
      merchant: { status: 'closed', items: [], message: 'No private shop.' },
      close: async () => {
        merchantCloses++
        throw new Error('Private Close was not confirmed')
      },
    })
    client.closeConversation = async () => {
      conversationCloses++
      client.events.emit('Player:ConversationUpdated', { status: 'closed', message: 'Conversation closed.' })
    }
    client.loadCheckpoint = async () => {
      loads++
    }
    client.combatState = {
      kind: 'combat',
      supported: true,
      actorId: '0',
      busy: false,
      canCancel: false,
      outcome: 'ongoing',
      actor: {
        id: '0',
        life: 'conscious',
        health: 25,
        maxHealth: 25,
        fatigue: 40,
        maxFatigue: 40,
        pose: 'Stand',
        action: null,
      },
      targets: [],
      status: 'ready',
      revision: 1,
      message: 'Healthy.',
    }
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    const stack = this.element.querySelector<HTMLElement>('[data-interaction-stack]')!
    const button = this.element.querySelector<HTMLButtonElement>('[data-action="toggle-interaction-panels"]')!
    assert.dom(button).isNotDisabled('a confirmed closed merchant does not permanently pin ordinary panels')
    await click(button)
    assert.true(stack.hidden)
    client.events.emit('Player:ConversationUpdated', {
      status: 'ready',
      targetId: 'synthetic/workshop-guide.json',
      speaker: 'Guide',
      text: 'Private line.',
      message: 'Choose a reply.',
      options: [{ id: 'leave', text: 'Goodbye.' }],
    })
    await settled()
    assert.false(stack.hidden)
    assert.dom(button).isDisabled().hasAttribute('aria-expanded', 'true')
    assert
      .dom('[data-conversation-content]')
      .isFocused('the existing private-page focus runs after the pinned stack becomes visible')
    assert.dom('[data-action="close-conversation"]').isNotDisabled()
    assert.strictEqual(conversationCloses, 0)
    await click('[data-action="close-conversation"]')
    assert.strictEqual(conversationCloses, 1)
    assert.true(stack.hidden, 'closing the interaction restores the earlier user preference without another request')
    client.events.emit('Player:MerchantUpdated', merchantView())
    await settled()
    assert.false(stack.hidden)
    assert.dom('[data-merchant-content]').isFocused()
    assert.dom(button).isDisabled()
    assert.strictEqual(merchantCloses, 0, 'showing a private merchant never submits Close')
    await click('[data-action="close-merchant"]')
    assert
      .dom('[data-merchant-status]')
      .hasAttribute('data-merchant-status', 'rejected')
      .includesText('Private Close was not confirmed')
    assert.false(stack.hidden, 'an unconfirmed private Close leaves its capability and recovery UI visible')
    assert.dom('[data-action="close-merchant"]').isNotDisabled()
    assert.dom(button).isDisabled()
    button.disabled = false
    await triggerEvent(button, 'click')
    await settled()
    assert.false(stack.hidden, 'the presentation handler cannot bypass a critical pin through DOM tampering')
    button.disabled = true
    assert.strictEqual(merchantCloses, 1, 'the disclosure never retries the uncertain Close')
    client.events.emit('Player:MerchantUpdated', { status: 'closed', items: [], message: 'Private closure confirmed.' })
    await settled()
    assert.true(stack.hidden)
    assert.dom(button).isNotDisabled()
    if (!client.combatState?.supported || client.combatState.backend === 'source-native')
      throw new Error('Expected supported owned combat view')
    client.combatState = {
      ...client.combatState,
      outcome: 'defeat',
      actor: { ...client.combatState.actor, life: 'unconscious', pose: 'Unconscious', fatigue: -2 },
    }
    client.events.emit('Player:CombatUpdated', client.combatState)
    await settled()
    assert.false(stack.hidden)
    assert.dom(button).isDisabled()
    assert.dom('[data-player-defeated="unconscious"]').isVisible()
    assert.dom('[data-action="load-combat-checkpoint"]').isNotDisabled()
    assert.strictEqual(loads, 0, 'keeping recovery visible does not load a checkpoint')
  })

  test('panel disclosure preserves creation loading Townmap and runtime-error barriers', async function (this: RenderingTestContext, assert) {
    const { client } = provideCreationClient(),
      townmapCalls: boolean[] = []
    Object.assign(client, {
      setTownmapOpen(open: boolean) {
        townmapCalls.push(open)
        client.events.emit(
          'Player:TownmapUpdated',
          open ? { open: true, status: 'ready', message: 'Owned map.', view: null } : null,
        )
        return Promise.resolve()
      },
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('[data-creation-panel]').isVisible()
    assert.dom('[data-action="toggle-interaction-panels"]').doesNotExist()
    assert.strictEqual(getComputedStyle(this.element.querySelector('.creation-overlay')!).pointerEvents, 'auto')
    assert.dom('[data-action="use-door"]').doesNotExist('no disclosure exposes gameplay before character acceptance')
    await fillIn('#creation-name', 'HUD explorer')
    await click('[data-action="preview-character"]')
    await click('[data-action="create-character"]')
    const stack = this.element.querySelector<HTMLElement>('[data-interaction-stack]')!
    const button = this.element.querySelector<HTMLButtonElement>('[data-action="toggle-interaction-panels"]')!
    await click(button)
    assert.true(stack.hidden)
    await click('[data-action="open-townmap"]')
    const townmap = this.element.querySelector<HTMLElement>('.gui-townmap')!
    assert.dom(townmap).isVisible()
    assert.strictEqual(getComputedStyle(townmap).pointerEvents, 'auto')
    assert.true(
      Number(getComputedStyle(townmap).zIndex) > Number(getComputedStyle(button).zIndex),
      'the existing Townmap remains above the disclosure',
    )
    assert.true(stack.hidden)
    assert.deepEqual(townmapCalls, [true])
    await click('[data-action="close-townmap"]')
    assert.deepEqual(townmapCalls, [true, false])
    client.travelState = {
      status: 'loading',
      mapId: 'Owned next map',
      mapEpoch: 2,
      mapIds: ['Owned next map'],
      targets: [],
      message: 'Loading owned map…',
    }
    client.events.emit('World:TravelUpdated', client.travelState)
    await settled()
    const loading = this.element.querySelector<HTMLElement>('[data-map-loading]')!
    assert.dom(loading).isVisible()
    assert.strictEqual(getComputedStyle(loading).pointerEvents, 'auto')
    assert.true(Number(getComputedStyle(loading).zIndex) > Number(getComputedStyle(button).zIndex))
    assert.dom(button).isDisabled()
    assert.true(stack.hidden, 'hiding panels does not hide or weaken the loading barrier')
    client.travelState = { ...client.travelState, status: 'ready', message: 'Ready.' }
    client.events.emit('World:TravelUpdated', client.travelState)
    await settled()
    assert.dom('[data-map-loading]').doesNotExist()
    assert.dom(button).isNotDisabled()
    await click(button)
    assert.false(stack.hidden)
    client.events.emit('Game:Error', new Error('Owned stopped session'))
    await settled()
    assert.dom('[role="alert"]').includesText('Owned stopped session')
    assert.dom('[data-action="toggle-interaction-panels"]').doesNotExist()
    assert.dom('[data-runtime-state]').hasAttribute('data-runtime-state', 'error')
  })
  test('native Written Drop requires its separate private profile and waits for actual inventory events without quantity controls', async function (this: RenderingTestContext, assert) {
    const written: FixtureItem = {
      id: 'native-written',
      slot: 0,
      label: 'Letter <img src=x>',
      type: 'Written',
      prototypeId: 11001,
      canDrop: true,
      transfer: { profile: 'original-item-transfer-v1' },
    }
    const unadmitted: FixtureItem = {
      id: 'unadmitted-written',
      slot: 1,
      label: 'Other letter',
      type: 'Written',
      prototypeId: 11001,
      canDrop: true,
    }
    let complete!: () => void
    const calls: unknown[] = []
    const { client } = provideGroundClient({
      groundItems: [],
      items: [written, unadmitted],
      drop(_replica, itemId, quantity) {
        calls.push([itemId, quantity])
        return new Promise<void>(resolve => {
          complete = resolve
        })
      },
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    assert.dom('[data-action="drop-item"]').exists({ count: 1 })
    assert.dom('[data-action="drop-item"]').hasAttribute('data-item-id', written.id)
    assert.dom('[data-action="drop-item"]').hasAttribute('aria-label', `Drop ${written.label}`)
    assert.dom('[data-gold-drop-amount]').doesNotExist('ordinary native items remain whole-item requests')
    assert.dom('[data-inventory-items] img').doesNotExist('private source labels remain escaped')
    const dropping = click('[data-action="drop-item"]')
    await waitUntil(() => !!complete)
    assert
      .dom('[data-inventory-items]')
      .includesText(written.label, 'Drop does not predict source destruction or placement')
    assert.dom('[data-action="drop-item"]').isDisabled()
    assert.deepEqual(calls, [[written.id, undefined]])
    client.events.emit('Player:InventoryUpdated', {
      status: 'ready',
      known: true,
      ownerId: '16086.json',
      items: [unadmitted],
      message: 'Dropped into a native pile.',
    })
    complete()
    await dropping
    await settled()
    assert.dom('[data-action="drop-item"]').doesNotExist()
    assert.dom('[data-inventory-items]').doesNotIncludeText(written.label)
  })

  test('native Generic and Written private profiles permit individual Take while suppressing mixed Take All', async function (this: RenderingTestContext, assert) {
    const generic: FixtureItem = {
      id: 'native-generic',
      slot: 4,
      label: 'Native token',
      type: 'Generic',
      prototypeId: 900003,
      transfer: { profile: 'original-item-transfer-v1' },
    }
    const written: FixtureItem = {
      id: 'native-written',
      slot: 5,
      label: 'Native letter',
      type: 'Written',
      prototypeId: 11001,
      transfer: { profile: 'original-item-transfer-v1' },
    }
    const unadmitted: FixtureItem = {
      id: 'plain-written',
      slot: 6,
      label: 'Unadmitted letter',
      type: 'Written',
      prototypeId: 11001,
    }
    const legacy: FixtureItem = {
      id: 'legacy-token',
      slot: 7,
      label: 'Legacy token',
      type: 'Generic',
      prototypeId: 900003,
    }
    const { client, individualCalls } = provideTakeAllClient(async () => assert.ok(false, 'no native batch command'), {
      contents: [generic, written, unadmitted, legacy],
    })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    await click('[data-action="inspect-container"]')
    assert.dom('[data-action="take-item"]').exists({ count: 3 })
    assert.dom('[data-action="take-item"][data-item-id="plain-written"]').doesNotExist()
    assert.dom('[data-action="take-all-items"]').doesNotExist('the Generic profile also forbids batch dispatch')
    await click('[data-action="take-item"][data-item-id="native-written"]')
    assert.deepEqual(individualCalls, [{ targetId: 'synthetic/container-a.json', itemId: written.id }])
    client.events.emit('Player:InteractionUpdated', {
      targetId: 'synthetic/container-a.json',
      kind: 'container',
      status: 'completed',
      inspected: true,
      revision: 5,
      canTake: true,
      canPut: true,
      items: [generic, legacy],
      message: 'Still contains native Generic.',
    })
    await settled()
    assert.dom('[data-action="take-all-items"]').doesNotExist('Generic alone still keeps native transfers individual')
    client.events.emit('Player:InteractionUpdated', {
      targetId: 'synthetic/container-a.json',
      kind: 'container',
      status: 'completed',
      inspected: true,
      revision: 5,
      canTake: true,
      canPut: true,
      items: [legacy],
      message: 'Legacy rows.',
    })
    await settled()
    assert.dom('[data-action="take-all-items"]').exists('unprofiled legacy Generic keeps its old batch control')
  })

  test('readonly companion refresh leaves native Pause available while a pending companion order still disables it', async function (this: RenderingTestContext, assert) {
    const pauses: boolean[] = []
    const { client } = providePauseClient(async (replica, paused) => {
      pauses.push(paused)
      replica.authorityState.pause!.paused = paused
      replica.events.emit('Player:PauseUpdated', {
        supported: true,
        paused,
        moving: false,
        status: 'completed',
        message: paused ? 'Paused.' : 'Running.',
      })
    })
    client.companionState = companionView()
    let releaseRead!: () => void, releaseOrder!: () => void
    client.refreshCompanions = async () => {
      client.companionState = {
        ...companionView(),
        status: 'pending',
        pendingAction: 'read',
        message: 'Refreshing companions…',
      }
      client.events.emit('Player:CompanionsUpdated', client.companionState)
      await new Promise<void>(resolve => {
        releaseRead = resolve
      })
      client.companionState = companionView()
      client.events.emit('Player:CompanionsUpdated', client.companionState)
    }
    client.orderCompanion = async () => {
      client.companionState = {
        ...companionView(),
        status: 'pending',
        pendingAction: 'order',
        message: 'Giving companion order…',
      }
      client.events.emit('Player:CompanionsUpdated', client.companionState)
      await new Promise<void>(resolve => {
        releaseOrder = resolve
      })
      client.companionState = companionView('follow')
      client.events.emit('Player:CompanionsUpdated', client.companionState)
    }
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    const reading = click('[data-action="refresh-companions"]')
    await waitUntil(() => !!releaseRead)
    assert.dom('[data-companion-status]').hasAttribute('data-companion-status', 'pending')
    assert.dom('[data-action="toggle-pause"]').isNotDisabled('the real component distinguishes a readonly request')
    await click('[data-action="toggle-pause"]')
    assert.deepEqual(pauses, [true])
    releaseRead()
    await reading
    client.authorityState.pause!.paused = false
    client.events.emit('Player:PauseUpdated', {
      supported: true,
      paused: false,
      moving: false,
      status: 'completed',
      message: 'Running.',
    })
    await settled()
    const ordering = click('[data-order="follow"]')
    await waitUntil(() => !!releaseOrder)
    assert.dom('[data-action="toggle-pause"]').isDisabled('a mutating order retains the barrier')
    assert.deepEqual(pauses, [true])
    releaseOrder()
    await ordering
    assert.dom('[data-action="toggle-pause"]').isNotDisabled()
  })

  test('confirmed conversation Close clears its command pending state while a readonly companion projection remains pending', async function (this: RenderingTestContext, assert) {
    const { client } = provideConversationClient({
      conversation: {
        status: 'ready',
        targetId: 'synthetic/workshop-guide.json',
        conversationId: 'private-ack',
        nodeId: 'ack',
        revision: 1,
        speaker: 'Guide',
        text: 'Acknowledged.',
        options: [{ id: 'acknowledge', text: 'Thank you.' }],
        message: 'Confirmed page.',
      },
      close: async replica => {
        replica.conversationState = { status: 'closed', options: [], message: 'Conversation closed.' }
        replica.events.emit('Player:ConversationUpdated', replica.conversationState)
        replica.companionState = {
          ...companionView(),
          status: 'pending',
          pendingAction: 'read',
          message: 'Refreshing companions…',
        }
        replica.events.emit('Player:CompanionsUpdated', replica.companionState)
      },
    })
    client.authorityState.pause = { supported: true, paused: false }
    client.companionState = companionView()
    client.refreshCompanions = async () => {}
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    await click('[data-action="close-conversation"]')
    assert.dom('[data-conversation-status]').hasAttribute('data-conversation-status', 'closed')
    assert.dom('[data-companion-status]').hasAttribute('data-companion-status', 'pending')
    assert.dom('[data-action="toggle-pause"]').isNotDisabled('no completed conversation command lock remains')
    client.companionState = { ...companionView(), status: 'rejected', message: 'Optional refresh failed.' }
    client.events.emit('Player:CompanionsUpdated', client.companionState)
    await settled()
    assert.dom('[data-conversation-status]').hasAttribute('data-conversation-status', 'closed')
    assert.dom('[data-conversation-status]').doesNotIncludeText('Optional refresh failed')
  })

  test('a late manual companion refresh failure cannot replace a current projection after its world epoch changes', async function (this: RenderingTestContext, assert) {
    const { client } = providePauseClient(async () => {})
    client.authorityState.scriptEpoch = 7
    client.companionState = companionView()
    let rejectRead!: (error: unknown) => void
    client.refreshCompanions = () =>
      new Promise((_yes, no) => {
        rejectRead = no
      })
    await render(hbs`<GameRender />`)
    await click('[data-action="start-game"]')
    const reading = click('[data-action="refresh-companions"]')
    await waitUntil(() => !!rejectRead)
    client.authorityState.scriptEpoch = 8
    client.companionState = { ...companionView('wait'), message: 'New world companions.' }
    client.events.emit('Player:CompanionsUpdated', client.companionState)
    rejectRead(new Error('old-world refresh failure'))
    await reading
    assert.dom('[data-companion-status]').hasAttribute('data-companion-status', 'ready')
    assert.dom('[data-companion-status]').doesNotIncludeText('old-world refresh failure')
    assert.dom('[data-companion-order]').hasText('Waiting here')
  })
})
