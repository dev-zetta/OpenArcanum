const { critterTerrain } =
  require('./fixtures/client-critter-frame.cts') as import('./fixtures/client-critter-frame.cjs').ClientCritterFrameFixtures
// SPDX-License-Identifier: GPL-3.0-or-later
const { AUTHORITY_PROTOCOL_VERSION } =
  require('../src/shared/AuthorityProtocol.ts') as typeof import('../src/shared/AuthorityProtocol')
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
let engine
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const output = await build({
    absWorkingDir: root,
    stdin: {
      contents: `
    export * from './client/ClientCreationTypes'; export * from './shared/character/CharacterCreation';
    export {readCharacterView} from './client/CharacterSession'; export {readActorAppearance} from './client/PrivateInventory';
    export {default as CreationSession} from './client/CreationSession'; export {default as ClientEngine} from './client/ClientEngine';
    export {default as AuthorityClient} from './client/network/AuthorityClient';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'creation-client-entry.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    write: false,
    target: 'node24',
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(output.outputFiles[0].text, compiled.filename)
  engine = compiled.exports
})
const allocation = () => ({
  strength: 0,
  dexterity: 0,
  constitution: 0,
  beauty: 0,
  intelligence: 0,
  perception: 0,
  willpower: 0,
  charisma: 0,
})
function rules() {
  const combos = Array.from({ length: 8 }, (_, race) =>
    [1, ...([0, 2, 3, 6].includes(race) ? [0] : [])].map(gender => ({ race, gender })),
  ).flat()
  return engine.parseCreationRules({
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
      body: ['Human', 'Dwarf', 'Elf', 'Elf', 'Gnome', 'Gnome', 'Human', 'HalfOgre'][row.race],
      artGender: row.gender === 0 ? 'Female' : 'Male',
      artIdentityVersion: 1,
    })),
  })
}
const draft = (race = 0, gender = 1) => ({
  name: 'Ada',
  race,
  gender,
  portraitId: `Portrait-${race}-${gender}`,
  backgroundId: 0,
  allocation: allocation(),
})
const view = () => ({
  kind: 'creation',
  supported: true,
  required: true,
  choices: engine.creationChoices(rules()),
  identity: null,
})
function character(build = draft(), changes = {}) {
  const preview = engine.previewCreation(rules(), build)
  return {
    kind: 'character',
    supported: true,
    identity: engine.creationIdentity(rules(), build),
    experiencePoints: 0,
    level: 1,
    unspentPoints: preview.unspentPoints,
    nextLevelExperience: 2100,
    attributes: Object.entries(preview.attributes).map(([id, value]) => ({
      id,
      label: id,
      value,
      maximum: preview.maximums[id],
      pointCost: 1,
      canIncrease: preview.unspentPoints > 0,
    })),
    derived: preview.derived,
    ...changes,
  }
}
const tick = () => new Promise(resolve => setTimeout(resolve, 15))
const deferred = () => {
  let resolve!: (value?: unknown) => void
  const promise = new Promise(yes => {
    resolve = yes
  })
  return { promise, resolve }
}
function fixture() {
  const client = Object.create(engine.ClientEngine.prototype),
    events = new EventEmitter(),
    published = [],
    requests = []
  client.gameEngine = { events }
  events.on('Player:CreationUpdated', value => published.push(value))
  client.ready = true
  client.stopped = false
  client.player = { id: '0' }
  client.authorityState = { revision: 4, mutationRevision: 4, creationRequired: true, actors: [{ id: '0' }] }
  client.creationState = { ...view(), status: 'ready', revision: 4, message: 'Ready' }
  client.authority = {
    nextId: 11,
    creation: async () => ({ status: 'completed', revision: 4, result: view() }),
    previewCharacter: async (id, build) => {
      requests.push(['preview', id, build])
      return { status: 'completed', revision: 4, result: engine.previewCreation(rules(), build) }
    },
    createCharacter: async (id, build, revision) => {
      requests.push(['create', id, build, revision])
      return {
        id: 11,
        status: 'completed',
        revision: 5,
        result: {
          kind: 'create-character',
          creation: { ...view(), required: false, identity: engine.creationIdentity(rules(), build) },
          character: character(build),
          inventory: { kind: 'inventory', ownerId: '16086.json', items: [] },
        },
      }
    },
  }
  client.getCharacterSession = () => ({
    apply: value => {
      client.characterState = value
    },
  })
  client.readPrivateInventory = value => ({ ...value, status: 'ready', known: true, message: 'Ready' })
  client.setInventoryState = value => {
    client.inventoryState = value
  }
  client.refreshCreatedCharacterPrivateViews = async () => {
    requests.push(['refresh'])
  }
  const session = new engine.CreationSession(client)
  client.creationSession = session
  return { client, session, published, requests }
}
const confirm = client => {
  client.authorityState = {
    ...client.authorityState,
    revision: 5,
    mutationRevision: 5,
    creationRequired: false,
    actors: [
      {
        id: '0',
        appearance: { body: 'Human', gender: 'Male', artIdentityVersion: 1 },
        lastCommand: { id: 11, type: 'create-character', status: 'completed' },
      },
    ],
  }
}

test('creation wire views preserve the twelve original gender identities and copy catalog/build/preview data', () => {
  const raw = view(),
    result = engine.readCreationView(raw),
    build = draft(0, 0),
    preview = engine.readCreationPreview(engine.previewCreation(rules(), build), build, result.choices)
  assert.equal(result.choices.length, 12)
  assert.equal(result.choices.find(row => row.race === 0 && row.gender === 0).appearance.artGender, 'Female')
  assert.equal(preview.attributes.strength, 7)
  assert.equal(preview.attributes.constitution, 9)
  raw.choices[0].portraits[0].path = '../escape'
  build.allocation.strength = 5
  assert.match(result.choices[0].portraits[0].path, /^Portraits\//)
  assert.equal(preview.build.allocation.strength, 0)
  assert.deepEqual(engine.readCreationView({ kind: 'creation', supported: false }), {
    kind: 'creation',
    supported: false,
  })
})

test('creation parsing rejects illegal sexes, path traversal, mismatched identities and unknown wire fields', () => {
  for (const change of [
    data => {
      data.choices[0].gender = 2
    },
    data => {
      data.choices[2].gender = 0
    },
    data => {
      data.choices.pop()
    },
    data => {
      data.choices[1] = data.choices[0]
    },
    data => {
      data.choices[0].portraits[0].path = 'Portraits/../secret.png'
    },
    data => {
      data.choices[0].appearance.body = '../Human'
    },
    data => {
      data.choices[0].attributes.strength = 99
    },
    data => {
      data.required = false
    },
    data => {
      data.identity = engine.creationIdentity(rules(), draft())
    },
    data => {
      data.serverRng = 1
    },
  ]) {
    const raw = view()
    change(raw)
    assert.throws(() => engine.readCreationView(raw), /invalid character creation/)
  }
  for (const change of [
    data => {
      data.name = 'bad\nname'
    },
    data => {
      data.backgroundId = 1
    },
    data => {
      data.gender = 0
      data.race = 1
    },
    data => {
      data.allocation.strength = -1
    },
    data => {
      data.allocation.strength = 5
      data.allocation.dexterity = 1
    },
    data => {
      data.allocation.hidden = 0
    },
  ]) {
    const raw = draft()
    change(raw)
    assert.throws(() => engine.readCreationBuild(raw), /invalid character creation/)
  }
})

test('preview cannot substitute a different draft, budget, attributes, portrait or hidden traits', () => {
  const build = draft(),
    choices = view().choices
  for (const change of [
    data => {
      data.build.name = 'Other'
    },
    data => {
      data.unspentPoints = 4
    },
    data => {
      data.attributes.strength++
    },
    data => {
      data.maximums.strength = 21
    },
    data => {
      data.build.portraitId = 'wrong'
    },
    data => {
      data.traits.skills.hidden = 1
    },
    data => {
      data.derived.maxHealth = 999
    },
  ]) {
    const raw = structuredClone(engine.previewCreation(rules(), build))
    change(raw)
    assert.throws(() => engine.readCreationPreview(raw, build, choices), /invalid/)
  }
})

test('created progression validates extraordinary caps only alongside an immutable valid identity', () => {
  const build = draft(7),
    created = character(build)
  const strength = created.attributes.find(row => row.id === 'strength')
  strength.value = 24
  created.derived = engine.deriveCreatedStats(Object.fromEntries(created.attributes.map(row => [row.id, row.value])), 1)
  assert.equal(engine.readCharacterView(created).attributes.find(row => row.id === 'strength').value, 24)
  const neutral = structuredClone(created)
  delete neutral.identity
  assert.throws(() => engine.readCharacterView(neutral), /invalid character progression/)
  created.attributes.find(row => row.id === 'strength').maximum = 23
  assert.throws(() => engine.readCharacterView(created), /invalid character progression/)
})

test('preview remains an owner-private server view and never commits character identity or gameplay', async () => {
  const { client, session, requests } = fixture(),
    build = draft(0, 0)
  const result = await session.preview(build)
  assert.equal(result.preview.attributes.strength, 7)
  assert.equal(result.required, true)
  assert.equal(result.identity, null)
  assert.equal(client.characterState, undefined)
  assert.equal(client.authorityState.creationRequired, true)
  assert.equal(requests.length, 1)
  assert.throws(
    () => client.assertAuthorityCommandReady(),
    error => !!error && typeof error === 'object' && 'code' in error && error.code === 'CREATION_REQUIRED',
  )
  await assert.rejects(
    client.refreshInventory(),
    error => !!error && typeof error === 'object' && 'code' in error && error.code === 'CREATION_REQUIRED',
  )
})

test('creation waits for its matching snapshot and body artwork while preserving the existing client/player', async () => {
  const { client, session, requests } = fixture(),
    graphics = deferred(),
    player = client.player,
    authority = client.authority
  client.authorityVisualReady = graphics.promise
  let finished = false
  const result = session.create(draft()).then(value => {
    finished = true
    return value
  })
  await tick()
  assert.equal(finished, false)
  assert.equal(client.creationState.required, true)
  assert.equal(client.characterState, undefined)
  confirm(client)
  await tick()
  assert.equal(finished, false)
  graphics.resolve()
  const final = await result
  assert.equal(final.required, false)
  assert.equal(final.identity.name, 'Ada')
  assert.equal(client.player, player)
  assert.equal(client.authority, authority)
  assert.equal(requests.filter(row => row[0] === 'create').length, 1)
  assert.deepEqual(requests.at(-1), ['refresh'])
  assert.equal(session.busy, false)
  await assert.rejects(
    session.create(draft()),
    error => !!error && typeof error === 'object' && 'code' in error && error.code === 'CREATION_UNAVAILABLE',
  )
})

test('a newer gameplay mutation during body loading refreshes private views without retrying acceptance', async () => {
  const { client, session, requests } = fixture(),
    graphics = deferred()
  client.authorityVisualReady = graphics.promise
  let receiptApplications = 0,
    currentReads = 0
  client.getCharacterSession = () => ({
    apply: () => {
      receiptApplications++
    },
  })
  client.refreshCreatedCharacterPrivateViews = async () => {
    currentReads++
    client.characterState = {
      ...character(draft(), { experiencePoints: 100 }),
      status: 'ready',
      revision: 6,
      message: 'Current view loaded',
    }
    client.inventoryState = {
      status: 'ready',
      known: true,
      items: [],
      revision: 6,
      message: 'Current inventory loaded',
    }
  }
  const result = session.create(draft())
  confirm(client)
  await tick()
  client.authorityState = { ...client.authorityState, revision: 6, mutationRevision: 6 }
  graphics.resolve()
  assert.equal((await result).identity.name, 'Ada')
  assert.equal(requests.filter(row => row[0] === 'create').length, 1)
  assert.equal(receiptApplications, 0, 'the superseded character ACK is never applied after artwork')
  assert.equal(currentReads, 1)
  assert.equal(client.characterState.experiencePoints, 100)
  assert.equal(client.characterState.revision, 6)
  assert.equal(client.inventoryState.revision, 6)
})

test('stop, load supersession and malformed accepted identities never publish a late accepted character', async () => {
  for (const mode of ['stop', 'restore', 'identity']) {
    const { client, session, published } = fixture(),
      gate = deferred(),
      original = client.authority.createCharacter
    client.authority.createCharacter = async (...args) => {
      await gate.promise
      const reply = await original(...args)
      if (mode === 'identity') reply.result.creation.identity.name = 'Other'
      return reply
    }
    const request = session.create(draft())
    await tick()
    if (mode === 'stop') {
      client.stopped = true
      session.dispose()
    } else if (mode === 'restore') session.invalidate()
    confirm(client)
    gate.resolve()
    await assert.rejects(request)
    assert.equal(
      published.some(row => row.supported && row.required === false),
      false,
    )
    assert.equal(client.characterState, undefined)
  }
})

test('public appearance accepts a complete reviewed body selector and rejects partial or traversing selectors', () => {
  const base = { armor: 'Coat', variant: 0, weapon: 'Unarmed', shield: 'None' }
  assert.deepEqual(engine.readActorAppearance(base), base)
  const body = { ...base, body: 'Human', gender: 'Female', artIdentityVersion: 1 }
  assert.deepEqual(engine.readActorAppearance(body), body)
  for (const change of [
    row => {
      delete row.gender
    },
    row => {
      row.body = '../Human'
    },
    row => {
      row.artIdentityVersion = 2
    },
    row => {
      row.gender = 0
    },
    row => {
      row.portraitId = 'private'
    },
  ]) {
    const raw = { ...body }
    change(raw)
    assert.throws(() => engine.readActorAppearance(raw), /invalid actor appearance/)
  }
})

test('body artwork changes update only the existing instance and include race/gender in asynchronous load identity', async () => {
  const client = Object.create(engine.ClientEngine.prototype),
    loads = [],
    prototype = {
      race: 'Workshop',
      gender: 'Male',
      armor: 'Coat',
      variant: 0,
      weapon: 'Unarmed',
      shield: 'None',
      animation: 'Stand',
    }
  const visual = Object.create(prototype)
  visual.sprite = {
    loading: false,
    async change(source) {
      loads.push([source.race, source.gender, source.animation])
    },
  }
  client.player = { visual: { classes: { current: visual } } }
  client.updateAuthorityPresentation = () => {}
  client.stopped = false
  client.authorityAppearance = {
    armor: 'Coat',
    variant: 0,
    weapon: 'Unarmed',
    shield: 'None',
    body: 'Human',
    gender: 'Female',
    artIdentityVersion: 1,
  }
  client.queueAuthorityAnimation('Stand')
  await client.authorityVisualReady
  client.authorityAppearance = { ...client.authorityAppearance, body: 'HalfOgre', gender: 'Male' }
  client.queueAuthorityAnimation('Stand')
  await client.authorityVisualReady
  assert.deepEqual(loads, [
    ['Human', 'Female', 'Stand'],
    ['HalfOgre', 'Male', 'Stand'],
  ])
  assert.equal(prototype.race, 'Workshop')
  assert.equal(prototype.gender, 'Male')
})

test('a lost creation acknowledgement reads accepted identity once, waits for its body and reloads private views without retrying', async () => {
  const { client, session, requests } = fixture(),
    graphics = deferred(),
    build = draft()
  let reads = 0,
    refreshes = 0
  client.authorityVisualReady = graphics.promise
  client.authority.createCharacter = async () => {
    requests.push(['create'])
    confirm(client)
    throw new Error('Acknowledgement timed out')
  }
  client.authority.creation = async () => {
    reads++
    return {
      status: 'completed',
      revision: 5,
      result: { ...view(), required: false, identity: engine.creationIdentity(rules(), build) },
    }
  }
  client.refreshCreatedCharacterPrivateViews = async () => {
    refreshes++
    client.characterState = { ...character(build), status: 'ready', revision: 5, message: 'Loaded' }
    client.inventoryState = { status: 'ready', known: true, items: [], message: 'Loaded' }
  }
  let finished = false
  const result = session.create(build).then(value => {
    finished = true
    return value
  })
  await tick()
  assert.equal(reads, 1)
  assert.equal(refreshes, 0)
  assert.equal(finished, false)
  assert.equal(session.busy, true)
  graphics.resolve()
  const final = await result
  assert.equal(final.required, false)
  assert.equal(final.identity.name, 'Ada')
  assert.match(final.message, /acknowledgement was lost/)
  assert.equal(reads, 1)
  assert.equal(refreshes, 1)
  assert.equal(requests.filter(row => row[0] === 'create').length, 1)
  assert.equal(session.busy, false)
})

test('lost-acknowledgement recovery does not adopt a different character or an unconfirmed body', async () => {
  for (const mode of ['identity', 'body', 'private-identity']) {
    const { client, session, published } = fixture(),
      build = draft()
    let reads = 0,
      creations = 0
    client.authority.createCharacter = async () => {
      creations++
      confirm(client)
      if (mode === 'body') client.authorityState.actors[0].appearance.body = 'Dwarf'
      throw new Error('Acknowledgement timed out')
    }
    client.authority.creation = async () => {
      reads++
      return {
        status: 'completed',
        revision: 5,
        result: {
          ...view(),
          required: false,
          identity: engine.creationIdentity(rules(), { ...build, name: mode === 'identity' ? 'Other' : build.name }),
        },
      }
    }
    client.refreshCreatedCharacterPrivateViews = async () => {
      client.characterState = {
        ...character({ ...build, name: 'Other' }),
        status: 'ready',
        revision: 5,
        message: 'Loaded',
      }
      client.inventoryState = { status: 'ready', known: true, items: [], message: 'Loaded' }
    }
    await assert.rejects(session.create(build), /Acknowledgement timed out/)
    assert.equal(reads, 1)
    assert.equal(creations, 1)
    assert.equal(
      published.some(row => row.supported && row.required === false),
      false,
    )
  }
})

test('teardown while the independent creation read is pending ignores its late accepted identity', async () => {
  const { client, session, published } = fixture(),
    gate = deferred()
  let reading = false
  client.authority.createCharacter = async () => {
    confirm(client)
    throw new Error('Acknowledgement timed out')
  }
  client.authority.creation = async () => {
    reading = true
    await gate.promise
    return {
      status: 'completed',
      revision: 5,
      result: { ...view(), required: false, identity: engine.creationIdentity(rules(), draft()) },
    }
  }
  const result = session.create(draft())
  await tick()
  assert.equal(reading, true)
  client.stopped = true
  session.dispose()
  gate.resolve()
  await assert.rejects(result)
  assert.equal(
    published.some(row => row.supported && row.required === false),
    false,
  )
  assert.equal(client.characterState, undefined)
})

test('creation opt-in cannot disappear or become malformed in a later snapshot before rendering applies it', () => {
  for (const mode of ['missing', 'malformed']) {
    const errors = [],
      accepted = [],
      client = new engine.AuthorityClient(
        { protocolVersion: AUTHORITY_PROTOCOL_VERSION },
        { onSnapshot: row => accepted.push(row), onError: error => errors.push(error) },
      )
    const first = {
      version: AUTHORITY_PROTOCOL_VERSION,
      critterTerrain: critterTerrain('0'),
      revision: 1,
      mutationRevision: 1,
      mapId: 'Travel camp',
      scriptEpoch: 1,
      scriptObjects: [],
      generatedNpcs: { version: 1, templates: [], objects: [] },
      nativeContainers: { version: 1, templates: [], objects: [] },
      nativeItems: { version: 1, templates: [], objects: [] },
      itemLifecycle: { version: 1, objects: [] },
      managedNpcs: { version: 1, objects: [] },
      npcs: [],
      actors: [{ id: '0' }],
      creationRequired: true,
    }
    client.receiveSnapshot(first)
    assert.equal(accepted.length, 1)
    const next: Omit<typeof first, 'creationRequired'> & { creationRequired?: unknown } = { ...first, revision: 2 }
    if (mode === 'missing') delete next.creationRequired
    else next.creationRequired = 'yes'
    client.receiveSnapshot(next)
    assert.equal(accepted.length, 1)
    assert.equal(client.snapshot, accepted[0])
    assert.match(errors[0].message, /creation phase/)
    const renderer = Object.create(engine.ClientEngine.prototype)
    renderer.authorityState = first
    assert.throws(() => renderer.applyAuthoritySnapshot(next), /creation phase/)
    assert.equal(renderer.authorityState, first)
  }
})
