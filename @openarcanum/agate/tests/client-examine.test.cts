// SPDX-License-Identifier: GPL-3.0-or-later
const { AUTHORITY_PROTOCOL_VERSION } =
  require('../src/shared/AuthorityProtocol.ts') as typeof import('../src/shared/AuthorityProtocol')
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..'),
    built = await build({
      stdin: {
        contents: `export * from './client/ClientExamineTypes';
    export {default as Session} from './client/ExamineSession'; export {default as ClientEngine} from './client/ClientEngine'; export {default as AuthorityClient} from './client/network/AuthorityClient';
    export {default as Renderer} from './client/Renderer'; export {default as Manager} from './shared/entity/Manager';`,
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'owned-client-examine.ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
      external: ['electron', 'workerpool'],
      loader: { '.glsl': 'text' },
    })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, file: string): void
  }
  compiled.filename = __filename
  compiled.paths = module.paths
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
const view = (targetId: string | null = 'owned:box', text = 'Owned box') => ({
  kind: 'examine',
  supported: true,
  targetId,
  text: targetId === null ? '' : text,
  defaultAction: 'run',
})
function fixture() {
  const requests: {
      targetId: string | null
      frame: any
      resolve(value: unknown): void
      reject(value: unknown): void
    }[] = [],
    events: any[] = [],
    targets = new Map<string, { available: boolean }>()
  const client: any = {
    ready: true,
    stopped: false,
    world: {},
    player: { id: '0' },
    authorityState: { revision: 5, mutationRevision: 5, mapId: 'Owned', mapEpoch: 1, scriptEpoch: 1 },
    examineState: null,
    events: {
      emit(name: string, value: unknown) {
        events.push([name, value])
      },
    },
    examineReadReady() {
      return this.ready && !this.stopped && !this.busy
    },
    captureExamineTarget(id: string) {
      if (!targets.has(id)) targets.set(id, { available: true })
      const target = targets.get(id)!
      return target.available ? () => target.available && targets.get(id) === target : null
    },
  }
  client.authority = {
    examine(_actor: string, targetId: string | null) {
      return new Promise((resolve, reject) =>
        requests.push({ targetId, frame: { ...client.authorityState }, resolve, reject }),
      )
    },
  }
  const session = new api.Session(client)
  const reply = (index: number, result = view(requests[index]!.targetId), extra: object = {}) => {
    const row = requests[index]!
    row.resolve({
      ok: true,
      version: AUTHORITY_PROTOCOL_VERSION,
      actorId: '0',
      id: index + 1,
      status: 'completed',
      ...row.frame,
      result,
      ...extra,
    })
  }
  return { client, session, requests, events, reply, targets }
}
test('strict private description view preserves empty text and rejects private fields, aliases and accessors', () => {
  assert.equal(api.readExamineView(view('owned:box', '')).text, '')
  for (const row of [
    { ...view(), rawDescription: 5 },
    { ...view(), targetId: '' },
    { ...view(), supported: false },
    { ...view(), defaultAction: 'skip' },
    { ...view(), text: 'bad\0name' },
  ])
    assert.throws(() => api.readExamineView(row), /Examine/)
  const input = view()
  let reads = 0
  Object.defineProperty(input, 'text', {
    get() {
      reads++
      return 'hidden'
    },
  })
  assert.throws(() => api.readExamineView(input), /data fields/)
  assert.equal(reads, 0)
})
test('hover reads dedupe a selected object and publish only its matching owner ACK', async () => {
  const f = fixture(),
    first = f.session.select('owned:box'),
    same = f.session.select('owned:box')
  assert.equal(first === same, true)
  assert.equal(f.requests.length, 1)
  assert.equal(f.client.examineState.text, '')
  f.reply(0)
  await first
  assert.equal(f.client.examineState.text, 'Owned box')
  assert.equal(f.client.examineState.status, 'ready')
})
test('changing selection discards an older reply and clear sends one null selection without leaving text', async () => {
  const f = fixture(),
    a = f.session.select('owned:a'),
    b = f.session.select('owned:b'),
    rejected = assert.rejects(a, /superseded/)
  f.reply(1, view('owned:b', 'Second'))
  await b
  f.reply(0, view('owned:a', 'First'))
  await rejected
  assert.equal(f.client.examineState.text, 'Second')
  const cleared = f.session.select(null)
  assert.equal(f.client.examineState, null)
  f.reply(2, view(null))
  await cleared
  assert.equal(f.requests[2]!.targetId, null)
  assert.equal(f.client.examineState, null)
})
test('SkipDefault keeps authoritative effects outside the client but discloses no invented default label', async () => {
  const f = fixture(),
    pending = f.session.select('owned:box')
  f.reply(0, { ...view('owned:box', ''), defaultAction: 'skip' } as any)
  await pending
  assert.equal(f.client.examineState.text, '')
  assert.equal(f.client.examineState.defaultAction, 'skip')
  assert.match(f.client.examineState.message, /script prevented/)
})
test('map, checkpoint epoch and world replacement expire pending ACKs without automatic hook retry', async () => {
  for (const kind of ['map', 'epoch', 'world'] as const) {
    const f = fixture(),
      pending = f.session.select('owned:box'),
      rejected = assert.rejects(pending, /superseded/)
    if (kind === 'map') {
      f.client.authorityState.mapId = 'Away'
      f.client.authorityState.mapEpoch++
    }
    if (kind === 'epoch') f.client.authorityState.scriptEpoch++
    if (kind === 'world') f.client.world = {}
    f.session.observe()
    f.reply(0)
    await rejected
    assert.equal(f.client.examineState, null)
    assert.equal(f.requests.length, 1)
  }
})
test('failed requests and disposed sessions cannot restore earlier hover content', async () => {
  const f = fixture(),
    pending = f.session.select('owned:box'),
    rejected = assert.rejects(pending, /owned fault/)
  f.requests[0]!.reject(Error('owned fault'))
  await rejected
  assert.equal(f.client.examineState.status, 'rejected')
  const next = f.session.select('owned:box', true),
    expired = assert.rejects(next, /superseded/)
  f.session.dispose()
  f.reply(1)
  await expired
  assert.equal(f.client.examineState, null)
  await assert.rejects(f.session.select('owned:box'), /superseded/)
})
test('actual renderer hover and ClientEngine adapter use canonical source IDs without changing an actor', async () => {
  const f = fixture(),
    client: any = Object.create(api.ClientEngine.prototype),
    source = { id: 'entity-1', sourcePath: 'Owned/Sector/0/0/Container/box.json', base: { type: 'Container' } }
  const { events, ...state } = f.client
  Object.assign(client, state, { gameEngine: { events }, options: { standaloneMode: true } })
  client.getExamineSession = () => f.session
  client.examineReadReady = () => true
  const renderer: any = Object.create(api.Renderer.prototype)
  renderer.gameEngine = {
    events: {
      emit(name: string, value: unknown) {
        assert.equal(name, 'Object:Hover')
        client.onObjectHover(value)
      },
    },
  }
  renderer.onDisplayObjectHover({ data: { data: source } })
  assert.equal(f.requests[0]!.targetId, source.sourcePath)
  f.reply(0, view(source.sourcePath))
  await f.session.select(source.sourcePath)
  renderer.onDisplayObjectHover(null)
  assert.equal(f.requests[1]!.targetId, null)
  f.reply(1, view(null))
  await f.session.select(null)
  assert.deepEqual(source.base, { type: 'Container' })
})
test('actual AuthorityClient method sends a private Examine intention with explicit null selection', async () => {
  const client: any = Object.create(api.AuthorityClient.prototype),
    sent: unknown[] = []
  client.snapshot = { scriptEpoch: 7 }
  client.command = async (...args: unknown[]) => {
    sent.push(args)
    return { ok: true }
  }
  await client.examine('0', 'owned:box')
  await client.examine('0', null)
  assert.deepEqual(sent, [
    ['0', 'examine', { targetId: 'owned:box', scriptEpoch: 7 }],
    ['0', 'examine', { targetId: null, scriptEpoch: 7 }],
  ])
  client.snapshot = null
  await assert.rejects(client.examine('0', 'owned:box'), /no current authoritative script epoch/)
  assert.equal(sent.length, 2)
})

test('an unavailable or replaced selection clears pending and ready descriptions without retrying its hook', async () => {
  for (const pendingReply of [false, true])
    for (const reason of ['off', 'replacement']) {
      const f = fixture(),
        pending = f.session.select('owned:box')
      if (!pendingReply) {
        f.reply(0)
        await pending
        assert.equal(f.client.examineState.text, 'Owned box')
      }
      if (reason === 'off') f.targets.get('owned:box')!.available = false
      else f.targets.set('owned:box', { available: true })
      const rejected = pendingReply ? assert.rejects(pending, /superseded/) : null
      f.session.observe()
      assert.equal(f.client.examineState, null)
      if (pendingReply) {
        f.reply(0)
        await rejected
      }
      assert.equal(f.requests.length, 1, 'availability changes cannot replay a committed Examine')
    }
})

test('late replies and failures review target availability even before the next snapshot observer', async () => {
  for (const fails of [false, true]) {
    const f = fixture(),
      pending = f.session.select('owned:box'),
      rejected = assert.rejects(pending, fails ? /owned failure/ : /superseded/)
    f.targets.get('owned:box')!.available = false
    if (fails) f.requests[0]!.reject(Error('owned failure'))
    else f.reply(0)
    await rejected
    assert.equal(f.client.examineState, null)
    assert.equal(f.requests.length, 1)
    await assert.rejects(f.session.select('owned:box'), /no longer available/)
    assert.equal(f.requests.length, 1, 'unavailable selection is rejected before sending')
    f.targets.get('owned:box')!.available = true
    const explicit = f.session.select('owned:box')
    f.reply(1)
    await explicit
    assert.equal(f.client.examineState.text, 'Owned box', 'a later explicit hover can select the available object')
  }
})

test('actual ClientEngine hover lease expires for hidden, held, moved and pooled allocations', async t => {
  const documents = new Map([
    ['1', { Base: { type: 'Pc', prototype: 1, location: [5, 6], offset: [0, 0], flags: [] } }],
    ['2', { Base: { type: 'Generic', prototype: 2, location: [5, 7], offset: [0, 0], flags: [] } }],
  ])
  const manager = new api.Manager({
    options: { headless: true },
    events: { emit() {} },
    assetLoader: {
      async loadJsonFile(id: string) {
        return structuredClone(documents.get(id))
      },
    },
  })
  for (const id of documents.keys()) await manager.loadPrototype(id, id)
  t.after(() => {
    for (const entity of [...manager.entities.values()]) manager.removeEntity(entity)
  })
  const map = {},
    other = {},
    player = await manager.newEntity('0', { Base: { prototype: 1 } }),
    item = await manager.newEntity('owned-box', { Base: { prototype: 2 } })
  player.sourcePath = 'pc.json'
  player.map = map
  item.sourcePath = 'box.json'
  item.map = map
  item.ground = true
  const client = Object.create(api.ClientEngine.prototype)
  Object.assign(client, { world: { entityManager: manager }, player, map })
  client.examineReadReady = () => true
  const guard = client.captureExamineTarget('box.json')
  assert.equal(guard(), true)
  for (const flag of ['Destroyed', 'DontDraw', 'Inventory', 'Off']) {
    item.base.flags.add(flag)
    assert.equal(guard(), false, flag)
    item.base.flags.remove(flag)
  }
  item.base.flags.add('Off')
  item.scriptOff = false
  assert.equal(guard(), true, 'instance Off override agrees with the server')
  item.scriptOff = true
  assert.equal(guard(), false)
  delete item.scriptOff
  item.base.flags.remove('Off')
  item.map = other
  assert.equal(guard(), false)
  item.map = map
  item.authoritativeItem = true
  item.ground = false
  assert.equal(guard(), false, 'public native item replicas need ground membership')
  item.ground = true
  assert.equal(guard(), true)
  const old = item,
    sourcePath = item.sourcePath
  manager.removeEntity(item)
  const replacement = await manager.newEntity('owned-box', { Base: { prototype: 2 } })
  replacement.sourcePath = sourcePath
  replacement.map = map
  replacement.ground = true
  assert.equal(old === replacement, true, 'exercise genuine pooled reuse')
  assert.equal(guard(), false, 'same pooled object and public ID cannot reuse the old allocation lease')
  assert.equal(client.captureExamineTarget('box.json')(), true)
  assert.equal(client.captureExamineTarget('missing.json'), null)
  const duplicate = await manager.newEntity('duplicate-box', { Base: { prototype: 2 } })
  duplicate.sourcePath = sourcePath
  duplicate.map = map
  assert.equal(client.captureExamineTarget('box.json'), null, 'ambiguous source identity grants no hover')
  const pcGuard = client.captureExamineTarget('0')
  assert.equal(pcGuard(), true)
  client.player = replacement
  assert.equal(pcGuard(), false)
})

const selectedDetails = () => ({
  version: 1,
  objectType: 'container',
  status: 'ready',
  icon: {
    index: 435,
    assetPath: 'asset://Gfx/2D/SelectedIcons/435/Sprite.png',
    imageWidth: 10,
    imageHeight: 10,
    frame: { x: 2, y: 3, width: 6, height: 5 },
  },
  statusText: 'Unlocked',
  health: { current: -20, maximum: 100, text: '-20/100' },
})
test('selected details retain signed HP and a detached exact crop from a local icon supplier', () => {
  const input = { ...view(), details: selectedDetails() },
    parsed = api.readExamineView(input)
  assert.equal(parsed.details.health.current, -20, 'native current HP is not clamped')
  assert.equal(parsed.details.health.text, '-20/100')
  assert.equal(parsed.details.icon.index, 435)
  input.details.icon.frame.x = 4
  input.details.health.current = 12
  assert.equal(parsed.details.icon.frame.x, 2)
  assert.equal(parsed.details.health.current, -20)
  assert.equal(Object.isFrozen(parsed.details.icon.frame), true)
  assert.equal(Object.isFrozen(parsed.details.health), true)
})
test('private detail payload rejects extra fields, external icons, invalid crops and veto disclosure', () => {
  const mutations = [
    (value: any) => {
      value.privateInventory = []
    },
    (value: any) => {
      value.icon.assetPath = 'https://example.com/icon.png'
    },
    (value: any) => {
      value.icon.assetPath = 'asset://Gfx/2D/SelectedIcons/../secrets.png'
    },
    (value: any) => {
      value.icon.assetPath = 'asset://Gfx/2D/SelectedIcons/a(1).png'
    },
    (value: any) => {
      value.icon.frame.width = 9
    },
    (value: any) => {
      value.icon.frame.x = -1
    },
    (value: any) => {
      value.icon.index = 4096
    },
    (value: any) => {
      value.health.current = 2147483648
    },
    (value: any) => {
      value.health.text = '20/100'
    },
    (value: any) => {
      value.objectType = 'npc'
    },
    (value: any) => {
      value.status = 'probably-ready'
    },
    (value: any) => {
      value.icon = null
    },
    (value: any) => {
      value.objectType = 'scenery'
      value.icon = null
    },
    (value: any) => {
      Object.defineProperty(value, 'statusText', {
        get() {
          throw Error('getter was executed')
        },
      })
    },
  ]
  for (const mutate of mutations) {
    const value = selectedDetails()
    mutate(value)
    assert.throws(() => api.readExamineView({ ...view(), details: value }), /selected details/)
  }
  for (const base of [
    { ...view('owned:box', ''), defaultAction: 'skip' },
    { ...view('owned:box', ''), supported: false },
    view(null),
  ])
    assert.throws(() => api.readExamineView({ ...base, details: selectedDetails() }), /permitted current target/)
})
test('owner ACK publishes detailed status once and allocation expiry clears its image and values', async () => {
  const f = fixture(),
    pending = f.session.select('owned:box')
  f.reply(0, { ...view(), details: selectedDetails() } as any)
  await pending
  assert.equal(f.client.examineState.details.statusText, 'Unlocked')
  assert.equal(f.client.examineState.details.icon.frame.width, 6)
  assert.equal(f.client.examineState.details.health.current, -20)
  f.targets.get('owned:box')!.available = false
  f.session.observe()
  assert.equal(f.client.examineState, null)
  assert.equal(f.requests.length, 1)
})
