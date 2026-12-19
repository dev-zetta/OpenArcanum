// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { critterTerrain } =
  require('./fixtures/client-critter-frame.cts') as import('./fixtures/client-critter-frame.cts').ClientCritterFrameFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents:
        "export * from './client/ClientResourcesTypes'; export {default as Client} from './client/network/AuthorityClient'; export {AUTHORITY_PROTOCOL_VERSION} from './shared/AuthorityProtocol'",
      sourcefile: 'canonical-client-resources-tests.ts',
      loader: 'ts',
      resolveDir: path.join(root, '@openarcanum/agate/src'),
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(source: string, filename: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0].text, compiled.filename)
  api = compiled.exports
})
const actor = (changes: Record<string, unknown> = {}) => ({
  id: '0',
  hitPoints: 30,
  maxHitPoints: 30,
  fatiguePoints: 30,
  maxFatigue: 30,
  life: 'conscious',
  profile: 'original-pc64',
  healthSequence: 0,
  fatigueSequence: 0,
  ...changes,
})
const resources = (changes: Record<string, unknown> = {}) => ({
  epoch: 1,
  clockMs: 0,
  sequence: 0,
  actors: [actor()],
  ...changes,
})
function snapshot(revision = 1, reading: unknown = resources(), ids = ['0']): any {
  return {
    version: api.AUTHORITY_PROTOCOL_VERSION,
    revision,
    mutationRevision: revision,
    scriptEpoch: 1,
    scriptObjects: [],
    scriptTargets: [],
    mapId: 'A',
    actors: ids.map(id => ({ id, location: [3, 4] })),
    npcs: [],
    managedNpcs: { version: 1, objects: [] },
    generatedNpcs: { version: 1, templates: [], objects: [] },
    nativeContainers: { version: 1, templates: [], objects: [] },
    nativeItems: { version: 1, templates: [], objects: [] },
    itemLifecycle: { version: 1, objects: [] },
    critterTerrain: critterTerrain(...ids),
    ...(reading === undefined ? {} : { resources: reading }),
  }
}
function client() {
  const errors: Error[] = [],
    seen: unknown[] = []
  const value = new api.Client(
    { protocolVersion: api.AUTHORITY_PROTOCOL_VERSION, url: 'http://127.0.0.1:1', token: 'owned' },
    { onSnapshot: (s: unknown) => seen.push(s), onError: (e: Error) => errors.push(e) },
  )
  return { value, errors, seen }
}
test('canonical readings detach signed native HP/FT without authored clamping', () => {
  const input = resources({
      actors: [
        actor({ hitPoints: -2147483648, maxHitPoints: -1, fatiguePoints: 2147483647, maxFatigue: 0, life: 'dead' }),
      ],
    }),
    read = api.readResourcesSnapshot(input)
  input.actors[0].hitPoints = 1
  assert.deepEqual(
    [read.actors[0].hitPoints, read.actors[0].maxHitPoints, read.actors[0].fatiguePoints, read.actors[0].maxFatigue],
    [-2147483648, -1, 2147483647, 0],
  )
  assert.equal(Object.isFrozen(read) && Object.isFrozen(read.actors) && Object.isFrozen(read.actors[0]), true)
})
test('transport admits the declared Lukan and henchman resource profiles without granting combat or accepting arbitrary profiles', () => {
  const c = client(),
    lukan = actor({
      id: 'lukan',
      profile: 'original-npc84-64',
      hitPoints: 84,
      maxHitPoints: 84,
      fatiguePoints: 64,
      maxFatigue: 64,
    }),
    henchman = actor({
      id: 'henchman',
      profile: 'original-npc85-71',
      hitPoints: 85,
      maxHitPoints: 85,
      fatiguePoints: 71,
      maxFatigue: 71,
    })
  c.value.receiveSnapshot(snapshot(1, resources({ actors: [actor(), lukan, henchman] }), ['0', 'lukan', 'henchman']))
  assert.deepEqual(
    c.errors.map(error => error.message),
    [],
  )
  assert.deepEqual(
    c.value.snapshot.resources.actors.slice(1).map(row => [row.id, row.profile, row.hitPoints, row.fatiguePoints]),
    [
      ['lukan', 'original-npc84-64', 84, 64],
      ['henchman', 'original-npc85-71', 85, 71],
    ],
  )
  assert.equal(c.value.snapshot.combat, undefined)
  assert.throws(
    () => api.readResourcesSnapshot(resources({ actors: [actor({ profile: 'original-npc999-999' })] })),
    /profile/,
  )
  const changed = snapshot(2, resources({ actors: [actor(), { ...lukan, profile: 'original-npc85-71' }, henchman] }), [
    '0',
    'lukan',
    'henchman',
  ])
  c.value.receiveSnapshot(changed)
  assert.equal(c.errors.length, 1)
  assert.match(c.errors[0].message, /profile regressed/)
  c.value.close()
})
test('exact own data, dense rows and closed profile/life reject before getter or coercion', () => {
  let calls = 0
  const row = actor()
  Object.defineProperty(row, 'hitPoints', {
    get() {
      calls++
      throw Error('getter')
    },
  })
  assert.throws(() => api.readResourcesSnapshot(resources({ actors: [row] })), /accessor/)
  const profile = {
    toString() {
      calls++
      return 'original-pc64'
    },
  }
  assert.throws(() => api.readResourcesSnapshot(resources({ actors: [actor({ profile })] })), /profile/)
  const sparse = new Array(1)
  assert.throws(() => api.readResourcesSnapshot(resources({ actors: sparse })), /array|own data/)
  assert.throws(() => api.readResourcesSnapshot({ ...resources(), extra: true }), /exact/)
  assert.throws(() => api.readResourcesSnapshot(resources({ actors: [actor({ life: 'dead' })] })), /life/)
  assert.equal(calls, 0)
})
test('resource rows reject duplicate/nonpublic IDs and impossible sequence bounds', () => {
  assert.throws(() => api.readResourcesSnapshot(resources({ actors: [actor(), actor()] })), /duplicate/)
  assert.throws(() => api.readResourcesSnapshot(resources(), new Set(['another'])), /nonpublic/)
  assert.throws(() => api.readResourcesSnapshot(resources({ actors: [actor({ healthSequence: 1 })] })), /sequence/)
  assert.throws(
    () => api.readResourcesSnapshot(resources({ actors: [actor({ fatiguePoints: 2147483648 })] })),
    /bounds/,
  )
  assert.equal(api.readResourcesSnapshot(resources({ actors: [] })).actors.length, 0)
})
test('normal resource timelines reject regressions but independent restore epochs permit rewind', () => {
  const previous = api.readResourcesSnapshot(
    resources({ clockMs: 80, sequence: 5, actors: [actor({ healthSequence: 4, fatigueSequence: 5 })] }),
  )
  for (const next of [
    resources({ clockMs: 79, sequence: 5 }),
    resources({ clockMs: 80, sequence: 4 }),
    resources({ clockMs: 80, sequence: 5, actors: [actor({ healthSequence: 3, fatigueSequence: 5 })] }),
  ]) {
    assert.throws(() => api.validateResourcesTimeline(api.readResourcesSnapshot(next), previous), /regressed/)
  }
  api.validateResourcesTimeline(api.readResourcesSnapshot(resources({ epoch: 2 })), previous)
  assert.throws(() => api.validateResourcesTimeline(undefined, previous), /omitted/)
})
test('transport accepts legacy omission then admits a frozen visible resource projection', () => {
  const c = client(),
    legacy = snapshot()
  delete legacy.resources
  c.value.receiveSnapshot(legacy)
  c.value.receiveSnapshot(snapshot(2))
  assert.equal(c.errors.length, 0)
  assert.equal(c.seen.length, 2)
  assert.equal(c.value.snapshot.resources.actors[0].hitPoints, 30)
  assert.equal(Object.isFrozen(c.value.snapshot.resources.actors[0]), true)
  c.value.close()
})
test('an admitted resource field cannot disappear even when the script epoch advances', () => {
  const c = client()
  c.value.receiveSnapshot(snapshot())
  const next = snapshot(2)
  delete next.resources
  next.scriptEpoch = 2
  c.value.receiveSnapshot(next)
  assert.equal(c.errors.length, 1)
  assert.match(c.errors[0].message, /omitted/)
  assert.equal(c.value.closed, true)
})
test('travel script epochs do not permit canonical resource clock or sequence rewind', () => {
  const c = client()
  c.value.receiveSnapshot(snapshot(1, resources({ clockMs: 100, sequence: 2, actors: [actor({ healthSequence: 2 })] })))
  const next = snapshot(2)
  next.scriptEpoch = 2
  c.value.receiveSnapshot(next)
  assert.equal(c.errors.length, 1)
  assert.match(c.errors[0].message, /timeline regressed/)
})
test('resource epoch renewal accepts checkpoint rewind without changing source profile rules', () => {
  const c = client()
  c.value.receiveSnapshot(snapshot(1, resources({ clockMs: 100, sequence: 2, actors: [actor({ healthSequence: 2 })] })))
  c.value.receiveSnapshot(snapshot(2, resources({ epoch: 2 })))
  assert.equal(c.errors.length, 0)
  assert.equal(c.value.snapshot.resources.sequence, 0)
  c.value.close()
})
test('temporarily absent public actors retain per-actor monotonic sequence checks', () => {
  const c = client(),
    npc = actor({ id: 'npc', profile: 'original-npc82-68', healthSequence: 3 })
  c.value.receiveSnapshot(snapshot(1, resources({ sequence: 3, actors: [actor(), npc] }), ['0', 'npc']))
  c.value.receiveSnapshot(snapshot(2, resources({ clockMs: 10, sequence: 3 })))
  c.value.receiveSnapshot(
    snapshot(3, resources({ clockMs: 20, sequence: 3, actors: [actor(), { ...npc, healthSequence: 2 }] }), [
      '0',
      'npc',
    ]),
  )
  assert.equal(c.errors.length, 1)
  assert.match(c.errors[0].message, /actor resource sequence/)
})
test('transport rejects a resource-only hidden roster and contradictory combat vitals', () => {
  const hidden = client()
  hidden.value.receiveSnapshot(snapshot(1, resources({ actors: [actor({ id: 'secret' })] })))
  assert.match(hidden.errors[0].message, /nonpublic/)
  const c = client(),
    next = snapshot()
  next.combat = {
    epoch: 1,
    clockMs: 0,
    actors: [
      {
        id: '0',
        health: 29,
        maxHealth: 30,
        fatigue: 30,
        maxFatigue: 30,
        life: 'conscious',
        pose: 'Stand',
        action: null,
      },
    ],
  }
  c.value.receiveSnapshot(next)
  assert.match(c.errors[0].message, /disagree/)
})
test('protocol14 refuses the previous protocol13 before opening a transport', async () => {
  const c = client()
  let opened = 0
  c.value.session.protocolVersion = 13
  c.value.socketFactory = () => {
    opened++
    throw Error('must not connect')
  }
  await assert.rejects(c.value.start(), /Unsupported local server protocol/)
  assert.equal(opened, 0)
  c.value.close()
})

test('Source17139 resource transport accepts only declared79+330+66 profile and preserves public identity timeline rules', () => {
  const id = 'source-gaylin',
    row = actor({
      id,
      profile: 'original-npc79-330-66',
      hitPoints: 85,
      maxHitPoints: 85,
      fatiguePoints: 76,
      maxFatigue: 78,
    }),
    input = resources({ actors: [actor(), row] }),
    read = api.readResourcesSnapshot(input, new Set(['0', id])),
    c = client()
  assert.deepEqual(read.actors[1], row)
  assert.equal(Object.isFrozen(read.actors[1]), true)
  row.hitPoints = 1
  assert.equal(read.actors[1].hitPoints, 85)
  c.value.receiveSnapshot(snapshot(1, resources({ actors: [actor(), { ...row, hitPoints: 85 }] }), ['0', id]))
  assert.equal(c.errors.length, 0)
  assert.equal(c.value.snapshot.combat, undefined)
  assert.throws(() => api.readResourcesSnapshot(input, new Set(['0'])), /nonpublic/)
  assert.throws(
    () => api.readResourcesSnapshot(resources({ actors: [actor({ profile: 'original-npc79-330-67' })] })),
    /profile/,
  )
  c.value.receiveSnapshot(
    snapshot(2, resources({ actors: [actor(), { ...row, profile: 'original-npc85-71' }] }), ['0', id]),
  )
  assert.equal(c.errors.length, 1)
  assert.match(c.errors[0].message, /profile regressed/)
  c.value.close()
})

test('Source17208 declared80+69 resource profile stays detached public data without target or combat permission', () => {
  const row = actor({
      id: 'source-bow',
      profile: 'original-npc80-69',
      hitPoints: 52,
      maxHitPoints: 52,
      fatiguePoints: 44,
      maxFatigue: 48,
    }),
    read = api.readResourcesSnapshot(resources({ actors: [row] }), new Set(['source-bow']))
  assert.deepEqual(read.actors[0], row)
  assert.equal(Object.isFrozen(read.actors[0]), true)
  assert.throws(() => api.readResourcesSnapshot(resources({ actors: [row] }), new Set(['0'])), /nonpublic/)
  const c = client()
  c.value.receiveSnapshot(snapshot(1, resources({ actors: [row] }), ['source-bow']))
  assert.equal(c.errors.length, 0)
  assert.equal(c.value.snapshot.combat, undefined)
  c.value.close()
})

test('Source17092 resource transport preserves the declared77+64 profile and rejects an undeclared or changed identity', () => {
  const id = 'source-mage',
    row = actor({
      id,
      profile: 'original-npc77-64',
      hitPoints: 25,
      maxHitPoints: 25,
      fatiguePoints: 43,
      maxFatigue: 47,
    }),
    input = resources({ actors: [row] }),
    read = api.readResourcesSnapshot(input, new Set([id]))
  assert.deepEqual(read.actors[0], row)
  assert.equal(Object.isFrozen(read.actors[0]), true)
  row.hitPoints = 1
  assert.equal(read.actors[0].hitPoints, 25)
  assert.throws(() => api.readResourcesSnapshot(input, new Set(['0'])), /nonpublic/)
  const c = client()
  c.value.receiveSnapshot(snapshot(1, resources({ actors: [{ ...row, hitPoints: 25 }] }), [id]))
  assert.equal(c.errors.length, 0)
  assert.equal(c.value.snapshot.combat, undefined)
  c.value.receiveSnapshot(snapshot(2, resources({ actors: [{ ...row, profile: 'original-npc80-69' }] }), [id]))
  assert.equal(c.errors.length, 1)
  assert.match(c.errors[0].message, /profile regressed/)
  c.value.close()
})

test('Source17256 Sogg resource transport accepts82+71 and retains public identity and timeline checks', () => {
  const id = 'source-sogg',
    row = actor({
      id,
      profile: 'original-npc82-71',
      hitPoints: 82,
      maxHitPoints: 82,
      fatiguePoints: 71,
      maxFatigue: 71,
    }),
    input = resources({ actors: [row] }),
    read = api.readResourcesSnapshot(input, new Set([id]))
  assert.deepEqual(read.actors[0], row)
  assert.equal(Object.isFrozen(read.actors[0]), true)
  row.hitPoints = 1
  assert.equal(read.actors[0].hitPoints, 82)
  assert.throws(() => api.readResourcesSnapshot(input, new Set(['0'])), /nonpublic/)
  assert.throws(
    () => api.readResourcesSnapshot(resources({ actors: [actor({ profile: 'original-npc82-72' })] })),
    /profile/,
  )
  const c = client()
  c.value.receiveSnapshot(snapshot(1, resources({ actors: [{ ...row, hitPoints: 82 }] }), [id]))
  assert.equal(c.errors.length, 0)
  assert.equal(c.value.snapshot.combat, undefined)
  c.value.receiveSnapshot(snapshot(2, resources({ actors: [{ ...row, profile: 'original-npc82-68' }] }), [id]))
  assert.equal(c.errors.length, 1)
  assert.match(c.errors[0].message, /profile regressed/)
  c.value.close()
})
