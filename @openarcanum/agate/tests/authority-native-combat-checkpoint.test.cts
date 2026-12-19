// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents:
          "export {prepareAuthorityResourceNativePcDeathRestore} from './server/authority/AuthorityResources';export {readAuthorityOriginalPcDeathResourceRestore} from './server/authority/AuthorityOriginalSpellWorld';export {readAuthorityServerPcDeathResourceRestore} from './server/authority/AuthorityServer';export {AuthorityServer,createAuthorityServer,readAuthorityServerNativeCombatOwners} from './server/authority/AuthorityServer'\nexport {reviewProjectileAiRegistry} from './server/authority/AuthorityAi'\nexport {default as AuthorityProjectileBirths} from './server/authority/AuthorityProjectileBirths'\nexport {default as AuthorityOriginalSpellWorld,readAuthorityOriginalNativeRegistration} from './server/authority/AuthorityOriginalSpellWorld'\nexport {default as AuthorityOriginalAttackPayload,prepareAuthorityOriginalAttackRegistration} from './server/authority/AuthorityOriginalAttackPayload'",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
      external: ['electron', 'workerpool'],
      loader: { '.glsl': 'text' },
    })
  const m = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(text: string, file: string): void
  }
  m.filename = __filename + '.bundle.cjs'
  m.paths = Module._nodeModulePaths(root)
  m._compile(r.outputFiles[0]!.text, m.filename)
  api = m.exports
})
const actorId = 'Arcanum1-024-fixed/Sector/1314/1409/Npc/C7509037-6022-4F5C-80D9-7E1C40B6E1C0.json'
const options = () => ({
  dataPath: path.resolve(__dirname, '../../../examples/creation-workshop/data'),
  pcMotion: { profile: 'selected-source-pc16086-private-walk-v1' },
  nativeCombat: { profile: 'declared-source-native-combat-v1', actorId },
})
test('native PC occupancy authenticates the Server before optional candidate suppliers', () => {
  let touched = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        touched++
        throw Error('foreign occupancy supplier')
      },
    },
  )
  assert.throws(
    () =>
      api.AuthorityServer.prototype.checkpointLocationBlocked.call(
        Object.create(api.AuthorityServer.prototype),
        0,
        0,
        new Map(),
        {},
        new Map(),
        undefined,
        {},
        supplier,
        new Map(),
        supplier,
        supplier,
      ),
    TypeError,
  )
  assert.equal(touched, 0)
})
test('unstarted native declarations and owned Servers cannot borrow the PC placement policy', () => {
  let touched = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        touched++
        throw Error('foreign PC placement')
      },
    },
  )
  for (const server of [
    api.createAuthorityServer(options()),
    api.createAuthorityServer({ dataPath: options().dataPath }),
  ]) {
    assert.throws(
      () =>
        server.checkpointLocationBlocked(0, 0, new Map(), {}, new Map(), undefined, {}, supplier, new Map(), supplier, {
          poses: new Map(),
          flags: new Map(),
          nativePlayer: supplier,
        }),
      /actual Source player and World/,
    )
  }
  assert.equal(touched, 0)
})
test('ordinary checkpoint occupancy retains blocked terrain and missing tile rejection', () => {
  const server = api.createAuthorityServer({ dataPath: options().dataPath })
  for (const tile of [null, { type: 'Tile', blocked: true }]) {
    const geometry = { getTile: () => tile, entityManager: { entities: new Map() } }
    assert.equal(
      server.checkpointLocationBlocked(1, 1, new Map(), {}, new Map(), undefined, {}, geometry, new Map(), new Map()),
      true,
    )
  }
})
test('native checkpoint owner reads reject forged Server and foreign World before suppliers', () => {
  let touched = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        touched++
        throw Error('foreign native owner supplier')
      },
      ownKeys() {
        touched++
        throw Error('foreign native owner keys')
      },
    },
  )
  for (const server of [{}, Object.create(api.AuthorityServer.prototype), supplier])
    assert.throws(() => api.readAuthorityServerNativeCombatOwners(server, supplier))
  const server = api.createAuthorityServer(options())
  Object.defineProperty(server, 'nativeCombatOwners', {
    value() {
      throw Error('public owner shadow')
    },
  })
  assert.throws(
    () => api.readAuthorityServerNativeCombatOwners(server, supplier),
    /Actual startup Native combat owner required/,
  )
  assert.equal(touched, 0)
})
test('PC death Resource restore requires the actual private Server request before any DATA supplier', () => {
  let touched = 0
  const supplier = new Proxy(
      {},
      {
        get() {
          touched++
          throw Error('supplier getter')
        },
        ownKeys() {
          touched++
          throw Error('supplier keys')
        },
      },
    ),
    server = api.createAuthorityServer(options())
  for (const owner of [{}, Object.create(api.AuthorityServer.prototype), supplier, server])
    assert.throws(() =>
      api.readAuthorityServerPcDeathResourceRestore(
        owner,
        supplier,
        supplier,
        supplier,
        supplier,
        supplier,
        0,
        supplier,
      ),
    )
  for (const world of [{}, Object.create(api.AuthorityOriginalSpellWorld.prototype), supplier])
    assert.throws(() =>
      api.readAuthorityOriginalPcDeathResourceRestore(world, supplier, supplier, supplier, 0, supplier),
    )
  for (const resources of [{}, supplier])
    assert.throws(() => api.prepareAuthorityResourceNativePcDeathRestore(resources, supplier, supplier, 0, supplier))
  assert.equal(touched, 0)
})
test('native startup profile rejects accessors proxies and executable identities without invoking them', () => {
  let touched = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        touched++
        throw Error('native profile supplier')
      },
      ownKeys() {
        touched++
        throw Error('native profile keys')
      },
    },
  )
  const a = options()
  Object.defineProperty(a, 'nativeCombat', {
    get() {
      touched++
      throw Error('option accessor')
    },
  })
  assert.throws(() => api.createAuthorityServer(a), /explicit declaration DATA/)
  assert.throws(() => api.createAuthorityServer({ ...options(), nativeCombat: supplier }), /explicit declaration DATA/)
  const b = options()
  Object.defineProperty(b.nativeCombat, 'actorId', {
    get() {
      touched++
      throw Error('identity accessor')
    },
  })
  assert.throws(() => api.createAuthorityServer(b), /explicit Source PC profile/)
  assert.equal(touched, 0)
})
test('native startup profile requires PC motion and exclusive declared Source ownership', () => {
  const a = options()
  delete (a as any).pcMotion
  assert.throws(() => api.createAuthorityServer(a), /explicit Source PC profile/)
  assert.throws(
    () =>
      api.createAuthorityServer({
        ...options(),
        npcMotion: { profile: 'selected-source-npc17106-private-walk-run-v1' },
      }),
    /one declared Source actor/,
  )
  for (const id of ['', actorId.replace('Sector/', 'Sector/../'), actorId + '\n'])
    assert.throws(
      () =>
        api.createAuthorityServer({
          ...options(),
          nativeCombat: { profile: 'declared-source-native-combat-v1', actorId: id },
        }),
      /one declared Source actor/,
    )
})
test('native startup configuration is detached from caller edits and grants no owner before startup', () => {
  const input = options(),
    server = api.createAuthorityServer(input)
  input.nativeCombat.actorId = 'other'
  input.nativeCombat.profile = 'other'
  assert.deepEqual(server.options.nativeCombat, { profile: 'declared-source-native-combat-v1', actorId })
  assert.equal(Object.isFrozen(server.options.nativeCombat), true)
  assert.throws(
    () => api.readAuthorityServerNativeCombatOwners(server, {}),
    /Actual startup Native combat owner required/,
  )
})
test('AI projectile registry review authenticates actual factory lineage before supplied registry or world access', () => {
  let touched = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        touched++
        throw Error('projectile registry supplier')
      },
      ownKeys() {
        touched++
        throw Error('projectile registry keys')
      },
    },
  )
  for (const owner of [{}, Object.create(api.AuthorityProjectileBirths.prototype), supplier])
    assert.throws(() => api.reviewProjectileAiRegistry(supplier, owner, supplier, supplier, supplier))
  assert.equal(touched, 0)
})
test('retained native registry renewal rejects forged World Payload and generation before suppliers', () => {
  let touched = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        touched++
        throw Error('native registry supplier')
      },
      ownKeys() {
        touched++
        throw Error('native registry keys')
      },
    },
  )
  for (const world of [{}, Object.create(api.AuthorityOriginalSpellWorld.prototype), supplier])
    assert.throws(() => api.readAuthorityOriginalNativeRegistration(world, supplier, supplier, supplier))
  for (const payload of [
    {},
    Object.create(api.AuthorityOriginalAttackPayload.prototype),
    supplier,
    new api.AuthorityOriginalAttackPayload({}),
  ])
    assert.throws(() => api.prepareAuthorityOriginalAttackRegistration(payload, supplier))
  assert.equal(touched, 0)
})

test('ordinary checkpoint occupancy keeps native edge policy unavailable with a foreign PC and candidate poses', () => {
  const server = api.createAuthorityServer({ dataPath: options().dataPath })
  let touched = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        touched++
        throw Error('foreign edge placement supplier')
      },
      ownKeys() {
        touched++
        throw Error('foreign edge placement keys')
      },
    },
  )
  assert.throws(
    () =>
      server.checkpointLocationBlocked(1, 1, new Map(), {}, new Map(), undefined, {}, supplier, new Map(), supplier, {
        poses: supplier,
        flags: supplier,
        nativePlayer: supplier,
      }),
    /actual Source player and World/,
  )
  assert.equal(touched, 0)
})
