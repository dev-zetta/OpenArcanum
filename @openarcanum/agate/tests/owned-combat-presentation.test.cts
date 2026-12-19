// SPDX-License-Identifier: GPL-3.0-or-later
// Render-queue seam tests; no world, gameplay authority, asset substitution or GPU.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const output = await build({
    stdin: {
      contents: `
    export * from './client/OwnedCombatPresentation';
    export { snapshotVisual } from './client/SpriteVisual';
    export {default as Manager} from './shared/entity/Manager';
    export * from './client/ClientCombatTypes';
    export {default as ClientEngine} from './client/ClientEngine';
    export {default as GfxPathBuilder} from './shared/assets/GfxPathBuilder';`,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'owned-combat-presentation-tests.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
    loader: { '.glsl': 'text' },
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = (Module as any)._nodeModulePaths(root)
  ;(compiled as any)._compile(output.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
const visual = (animation = 'Stand', weapon = 'Unarmed') => ({
  type: 'Critter',
  artIdentityVersion: 1,
  race: 'Human',
  gender: 'Male',
  armor: 'Villager',
  shield: 'None',
  weapon,
  animation,
  stage: 'South',
  frame: 0,
  variant: 0,
  rawId: 0x28102000,
})
const actor = (id: string, pose = 'Stand') => ({
  id,
  pose,
  life: pose === 'Death' ? 'dead' : pose === 'Unconscious' ? 'unconscious' : 'conscious',
  health: 20,
  maxHealth: 30,
  fatigue: 40,
  maxFatigue: 40,
  action: null,
})
const selected = (v: any) => ({
  type: v.type,
  race: v.race,
  gender: v.gender,
  armor: v.armor,
  weapon: v.weapon,
  shield: v.shield,
  animation: v.animation,
  stage: v.stage,
  variant: v.variant,
  rawId: v.rawId,
})
const later = () => {
  let resolve!: () => void
  const promise = new Promise<void>(yes => {
    resolve = yes
  })
  return { promise, resolve }
}

test('explicit owned roles select real fist, Stunned and FallDown vocabulary without modifying current selectors', () => {
  const expected = {
    Stand: ['Stand', 'Unarmed'],
    Walk: ['Walk', 'Unarmed'],
    Run: ['Run', 'Unarmed'],
    Attack: ['Attack', 'Default'],
    Hit: ['Stunned', 'Default'],
    Unconscious: ['FallDown', 'Unarmed'],
    Death: ['FallDown', 'Unarmed'],
  }
  for (const [role, [animation, weapon]] of Object.entries(expected)) {
    const input = visual(role),
      before = selected(input),
      result = api.ownedCombatSpriteVisual(input, true)
    assert.equal(result.animation, animation)
    assert.equal(result.weapon, weapon)
    assert.deepEqual(selected(input), before, 'logical component selectors remain unchanged')
    for (const key of ['type', 'race', 'gender', 'armor', 'stage', 'variant', 'rawId'])
      assert.equal(result[key], input[key], 'source body/presentation identity retained: ' + key)
  }
  assert.equal(api.OWNED_COMBAT_PRESENTATION_PROFILE, 'owned-source-combat-presentation-v1')
})

test('equipped Attack retains its weapon and shield while source status normalization remains detached', () => {
  const sword = { ...visual('Attack', 'Sword'), shield: 'Shield' }
  const attack = api.ownedCombatSpriteVisual(sword, true)
  assert.equal(attack.weapon, 'Sword')
  assert.equal(attack.shield, 'Shield')
  for (const [role, animation, weapon] of [
    ['Hit', 'Stunned', 'Default'],
    ['Death', 'FallDown', 'Unarmed'],
  ]) {
    const input = { ...sword, animation: role },
      result = api.ownedCombatSpriteVisual(input, true)
    assert.equal(result.animation, animation)
    assert.equal(result.weapon, weapon)
    assert.equal(result.shield, 'None')
    assert.equal(input.weapon, 'Sword')
    assert.equal(input.shield, 'Shield')
    assert.equal(input.animation, role)
  }
})

test('source-only actors, legacy clips and fixed original resources do not acquire this owned mapping', () => {
  const sourceOnly = visual('Hit'),
    legacy = { ...visual('Hit'), artIdentityVersion: undefined }
  const fixed = { ...visual('Hit'), resourcePath: 'Original/owned/fixed-art' }
  const scenery = { ...visual('Hit'), type: 'Scenery' }
  for (const [input, owned] of [
    [sourceOnly, false],
    [legacy, true],
    [fixed, true],
    [scenery, true],
  ] as [any, boolean][]) {
    assert.equal(api.ownedCombatSpriteVisual(input, owned) === input, true)
    assert.equal(input.animation, 'Hit')
  }
  const bad = { epoch: 1, clockMs: 0, actors: [{ ...actor('0'), pose: 'UnknownRole' }] }
  assert.throws(
    () => api.readCombatSnapshot(bad),
    /invalid combat state/,
    'unknown public poses are rejected, never mapped to Stand',
  )
})

test('real source ART resolver and Gfx path builder agree with all seven explicit owned roles', () => {
  const { resolveOriginalVisualArt } =
    require('@openarcanum/original-formats/art/OriginalVisualArt') as typeof import('@openarcanum/original-formats/art/OriginalVisualArt')
  // Independently authored complete zero-mask fixture; no retail table is embedded.
  const missingArt = Buffer.alloc(332)
  missingArt.writeInt32LE(1)
  const roles = [
    ['Stand', 0, 0],
    ['Walk', 1, 0],
    ['Run', 6, 0],
    ['Attack', 20, 1],
    ['Hit', 23, 1],
    ['Unconscious', 7, 0],
    ['Death', 7, 0],
  ] as const
  for (const [role, animation, weapon] of roles) {
    const request = api.ownedCombatSpriteVisual(visual(role), true)
    const raw = (0x28102000 | (animation << 6) | weapon) >>> 0
    const source = resolveOriginalVisualArt(raw, { mes: new Map(), missingArt })
    assert.equal(api.GfxPathBuilder.build(request), source.resourcePath)
    assert.equal(request.animation, source.visual.animation)
    assert.equal(request.weapon, source.visual.weapon)
    assert.equal(
      source.sourceEntry,
      'art/critter/hmm/hmmv1x' + (weapon ? 'b' : 'a') + String.fromCharCode(97 + animation) + '.ART',
    )
  }
})

function pc() {
  const client = Object.create(api.ClientEngine.prototype),
    requests: any[] = [],
    faults: unknown[] = []
  const value = visual(),
    sprite = {
      loading: false,
      change: async (request: any) => {
        requests.push(selected(request))
      },
    }
  Object.assign(value, { sprite })
  Object.assign(client, {
    player: { id: '0', visual: { classes: { current: value } } },
    stopped: false,
    combatProjection: api.readCombatSnapshot({ epoch: 1, clockMs: 0, actors: [actor('0')] }),
    authorityAppearance: { armor: 'Villager', variant: 0, weapon: 'Unarmed', shield: 'None' },
    authorityCombatIdentity: 'initial',
    updateAuthorityPresentation() {},
    onRuntimeError(error: unknown) {
      faults.push(error)
    },
  })
  return { client, value, sprite, requests, faults }
}

test('actual player render queue uses detached owned poses and restores the baseline after each action', async () => {
  const f = pc()
  for (const role of ['Attack', 'Hit', 'Unconscious', 'Death']) {
    f.client.authorityCombatIdentity = role
    f.client.queueAuthorityAnimation(role)
    await f.client.authorityVisualReady
    assert.equal(f.value.animation, role)
    assert.equal(f.value.weapon, 'Unarmed')
    assert.equal(f.requests.at(-1).animation, role === 'Attack' ? 'Attack' : role === 'Hit' ? 'Stunned' : 'FallDown')
    f.client.authorityCombatIdentity = 'idle-after-' + role
    f.client.queueAuthorityAnimation('Stand')
    await f.client.authorityVisualReady
    assert.equal(f.requests.at(-1).animation, 'Stand')
    assert.equal(f.requests.at(-1).weapon, 'Unarmed')
  }
  f.client.authorityAppearance = { ...f.client.authorityAppearance, weapon: 'Sword' }
  f.client.queueAuthorityAnimation('Attack')
  await f.client.authorityVisualReady
  assert.equal(f.requests.at(-1).weapon, 'Sword')
  assert.deepEqual(f.faults, [])
})

test('actual player render queue retires a pending fist request into the latest idle appearance', async () => {
  const f = pc(),
    gate = later()
  f.sprite.change = async request => {
    f.requests.push(selected(request))
    if (f.requests.length === 1) await gate.promise
  }
  f.client.queueAuthorityAnimation('Attack')
  f.client.authorityCombatIdentity = 'new-idle'
  f.client.queueAuthorityAnimation('Stand')
  gate.resolve()
  await f.client.authorityVisualReady
  assert.deepEqual(
    f.requests.map(r => [r.animation, r.weapon]),
    [
      ['Attack', 'Default'],
      ['Stand', 'Unarmed'],
    ],
  )
  assert.equal(f.value.animation, 'Stand')
  assert.equal(f.value.weapon, 'Unarmed')
  assert.deepEqual(f.faults, [])
})

test('actual NPC render queue scopes owned conversion to matching combat rows and restores source idle selectors', async t => {
  const { EventEmitter } = require('node:events') as typeof import('node:events')
  const id = 'Owned/Sector/0/0/Npc/practice.json',
    client = Object.create(api.ClientEngine.prototype)
  const events = new EventEmitter(),
    raw = {
      Base: { type: 'Npc', prototype: 17102, location: [0, 0], offset: [0, 0], flags: [] },
      Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0 },
      Npc: { flags: [] },
      Visual: { classes: { current: visual() }, render: { flags: [] } },
    }
  const manager = new api.Manager({
    options: { headless: true },
    events,
    assetLoader: {
      async loadJsonFile() {
        return structuredClone(raw)
      },
    },
  })
  await manager.loadPrototype('17102', 'owned-practice-prototype')
  const entity = await manager.newEntity('practice', { Base: { prototype: 17102 } })
  entity.sourcePath = id
  entity.map = { world: { events }, entityManager: manager }
  t.after(() => {
    manager.removeEntity(entity)
    events.removeAllListeners()
  })
  const requests: any[] = [],
    faults: unknown[] = [],
    value = entity.visual.classes.current
  const sprite = {
    loading: false,
    meta: {},
    change: async (request: any) => {
      requests.push(selected(request))
    },
  }
  Object.assign(value, { sprite })
  const poses = new Map([[id, { id, location: [0, 0], movement: null, sourcePose: null }]])
  Object.assign(client, {
    world: { entityManager: manager },
    stopped: false,
    npcVisualEpoch: 1,
    npcDirections: new Map(),
    npcSpriteLoads: new Map(),
    npcEntities: new Map([[id, entity]]),
    npcPoses: poses,
    generatedNpcRoster: new Map(),
    combatProjection: api.readCombatSnapshot({ epoch: 1, clockMs: 0, actors: [actor(id, 'Attack')] }),
    reconcileManagedNpcSprites() {},
    updateNpcPresentation() {},
    trackGeneratedNpcLoad() {},
    onRuntimeError(error: unknown) {
      faults.push(error)
    },
  })
  client.queueNpcAnimation(entity)
  await client.npcSpriteLoads.get(entity)
  assert.equal(requests.at(-1).animation, 'Attack')
  assert.equal(requests.at(-1).weapon, 'Default')
  assert.equal(value.weapon, 'Unarmed')
  assert.equal(value.animation, 'Attack')
  client.combatProjection = api.readCombatSnapshot({ epoch: 1, clockMs: 1, actors: [actor(id)] })
  client.queueNpcAnimation(entity)
  await client.npcSpriteLoads.get(entity)
  assert.equal(requests.at(-1).animation, 'Stand')
  assert.equal(requests.at(-1).weapon, 'Unarmed')
  client.combatProjection = undefined
  client.queueNpcAnimation(entity)
  await client.npcSpriteLoads.get(entity)
  assert.equal(value.weapon, 'Unarmed')
  assert.deepEqual(faults, [])
})

test('genuine Prototype sparse current Visual keeps inherited render fields through the actual NPC queue', async () => {
  const { EventEmitter } = require('node:events') as typeof import('node:events')
  const events = new EventEmitter(),
    id = 'Owned/Sector/0/0/Npc/sparse.json'
  const raw = {
    Base: { type: 'Npc', prototype: 17102, location: [1, 2], offset: [0, 0], flags: [] },
    Critter: { inventory: [], inventoryIndex: 0, inventorySource: 0 },
    Npc: { flags: [] },
    Visual: {
      classes: {
        current: {
          ...visual(),
          start: { category: 'owned-start', version: 1 },
          end: { category: 'owned-end', version: 2 },
        },
      },
      render: { flags: [] },
    },
  }
  const manager = new api.Manager({
    options: { headless: true },
    events,
    assetLoader: {
      async loadJsonFile() {
        return structuredClone(raw)
      },
    },
  })
  await manager.loadPrototype('17102', 'owned-sparse-prototype')
  const entity = await manager.newEntity('sparse', {
    Base: { prototype: 17102 },
    Visual: { classes: { current: { animation: 'Hit' } } },
  })
  entity.map = { world: { events } }
  entity.sourcePath = id
  const current = entity.visual.classes.current,
    prototype = manager.prototypes.get('17102')
  assert.equal(Object.hasOwn(current, 'type'), false)
  assert.equal(Object.hasOwn(current, 'race'), false)
  assert.equal(Object.hasOwn(current, 'armor'), false)
  assert.equal(Object.hasOwn(current, 'weapon'), false)
  assert.equal(current.type, 'Critter')
  assert.equal(current.race, 'Human')
  assert.equal(current.animation, 'Hit')
  const requests: any[] = [],
    faults: unknown[] = []
  const sprite = {
    loading: false,
    meta: {},
    change: async (request: any) => {
      requests.push(request)
    },
  }
  current.sprite = sprite
  const client = Object.create(api.ClientEngine.prototype)
  Object.assign(client, {
    stopped: false,
    npcVisualEpoch: 1,
    npcDirections: new Map(),
    npcSpriteLoads: new Map(),
    npcEntities: new Map([[id, entity]]),
    npcPoses: new Map([[id, { id, location: [1, 2], movement: null, sourcePose: null }]]),
    generatedNpcRoster: new Map(),
    combatProjection: api.readCombatSnapshot({ epoch: 1, clockMs: 0, actors: [actor(id, 'Hit')] }),
    reconcileManagedNpcSprites() {},
    updateNpcPresentation() {},
    trackGeneratedNpcLoad() {},
    onRuntimeError(error: unknown) {
      faults.push(error)
    },
  })
  try {
    client.queueNpcAnimation(entity)
    await client.npcSpriteLoads.get(entity)
    assert.equal(requests.length, 1)
    const request = requests[0]
    assert.equal(api.GfxPathBuilder.build(request), 'Critter/Human/Male/Villager/None/Default/Stunned')
    assert.equal(request.stage, 'South')
    assert.equal(request.variant, 0)
    assert.equal(request.rawId, 0x28102000)
    assert.equal(Object.hasOwn(request, 'sprite'), false, 'bounded render snapshot omits the circular engine reference')
    assert.equal(request.start !== current.start, true)
    assert.equal(request.end !== current.end, true)
    assert.deepEqual(request.start, { category: 'owned-start', version: 1 })
    assert.deepEqual(request.end, { category: 'owned-end', version: 2 })
    request.start.category = 'detached-only'
    request.end.version = 9
    assert.equal(prototype.visual.classes.current.start.category, 'owned-start')
    assert.equal(prototype.visual.classes.current.end.version, 2)
    assert.equal(current.animation, 'Hit')
    assert.equal(current.weapon, 'Unarmed')
    assert.equal(current.shield, 'None')
    assert.equal(prototype.visual.classes.current.animation, 'Stand')
    assert.deepEqual(faults, [])
  } finally {
    manager.removeEntity(entity)
  }
})
