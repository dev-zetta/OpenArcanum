// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path'),
  Module = require('node:module') as typeof import('node:module')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents:
          "export {default as Aid,peekAuthorityOriginalRegisteredCurrentAid}from './server/authority/AuthorityOriginalCurrentAid';export * from './server/authority/AuthoritySourceDefenderInputs';export {default as World,readAuthorityOriginalSourceDefenderInputBindings,readAuthorityOriginalSourceDefenderExperience,readAuthorityOriginalSourceDefenderScreenOffset,snapshotAuthorityOriginalSourceNpcExperience,validateAuthorityOriginalSourceNpcExperience}from './server/authority/AuthorityOriginalSpellWorld';export {AuthorityServer,readAuthorityServerSourceDefenderInputBindings}from './server/authority/AuthorityServer'",
        resolveDir: path.resolve('@openarcanum/agate/src'),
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
    _compile(s: string, f: string): void
  }
  m.filename = __filename
  m.paths = module.paths
  m._compile(built.outputFiles[0]!.text, m.filename)
  api = m.exports
})
test('defender inputs establish the genuine World before reading supplied Server, actor, draft or consumer', () => {
  let reads = 0
  const trap = new Proxy(
    {},
    {
      get() {
        reads++
        throw Error('foreign supplier')
      },
    },
  )
  for (const world of [{}, Object.create(api.World.prototype), trap]) {
    assert.throws(() => api.withAuthoritySourceDefenderInputs(world, trap, trap, trap, trap))
    for (const key of [
      'readAuthorityOriginalSourceDefenderInputBindings',
      'readAuthorityOriginalSourceDefenderExperience',
      'readAuthorityOriginalSourceDefenderScreenOffset',
    ])
      assert.throws(() => api[key](world, trap, trap, trap))
  }
  assert.equal(reads, 0)
})
test('defender bindings establish the genuine Server before supplied actor or draft access', () => {
  let reads = 0
  const trap = new Proxy(
    {},
    {
      get() {
        reads++
        throw Error('foreign supplier')
      },
    },
  )
  for (const server of [{}, Object.create(api.AuthorityServer.prototype), trap])
    assert.throws(() => api.readAuthorityServerSourceDefenderInputBindings(server, trap, trap, trap))
  assert.equal(reads, 0)
})

test('the worn armor reader scales magic armor class and normal resistance with the defender aptitude', () => {
  const plain = { sourcePath: 'mundane-armor', complexity: 0 }
  const enchanted = { sourcePath: 'enchanted-armor', complexity: 60 }
  const technological = { sourcePath: 'technological-armor', complexity: -20 }
  const slots = new Map([
    [1000, plain],
    [1006, enchanted],
    [1007, technological],
  ])
  let aptitudeReads = 0
  const read = {
    targetWorn: (slot: number) => slots.get(slot) ?? null,
    intField: (item: typeof plain, field: number) =>
      ({ 0x14f: 7, 0x60: item.complexity, 0x64: 10000, 0x65: 10000, 0x98: 7, 0x99: 31 })[field],
    intArrayField: (_item: typeof plain, field: number, channel: number) => {
      assert.equal(channel, 0)
      return field === 0x9a ? 5 : 12
    },
    aptitude: () => {
      aptitudeReads++
      return 0
    },
  }
  assert.deepEqual(api.readSourceDefenderArmor(read), [
    {
      id: plain.sourcePath,
      slot: 1000,
      armorClass: 7,
      adjustedMagicArmorClass: 31,
      resistance: { adjustment: 5, magicAdjustment: 12 },
    },
    {
      id: enchanted.sourcePath,
      slot: 1006,
      armorClass: 7,
      adjustedMagicArmorClass: 15,
      resistance: { adjustment: 5, magicAdjustment: 6 },
    },
    {
      id: technological.sourcePath,
      slot: 1007,
      armorClass: 7,
      adjustedMagicArmorClass: 16,
      resistance: { adjustment: 5, magicAdjustment: 6 },
    },
  ])
  assert.equal(aptitudeReads, 2)
})
test('defender dispatch retains defining methods across prototype shadows', () => {
  let calls = 0
  const world = Object.create(api.World.prototype),
    server = Object.create(api.AuthorityServer.prototype)
  const methods = ['sourceDefenderInputBindings', 'sourceDefenderExperience', 'sourceDefenderScreenOffset'],
    saved = methods.map(name => api.World.prototype[name]),
    serverRead = api.AuthorityServer.prototype.sourceDefenderInputBindings
  try {
    for (const name of methods)
      api.World.prototype[name] = () => {
        calls++
        return {}
      }
    api.AuthorityServer.prototype.sourceDefenderInputBindings = () => {
      calls++
      return {}
    }
    assert.throws(() => api.withAuthoritySourceDefenderInputs(world, server, {}, {}, () => {}))
    assert.throws(() => api.readAuthorityOriginalSourceDefenderExperience(world, server, {}, {}))
    assert.throws(() => api.readAuthorityOriginalSourceDefenderScreenOffset(world, server, {}, {}))
    assert.throws(() => api.readAuthorityServerSourceDefenderInputBindings(server, world, {}, {}))
  } finally {
    methods.forEach((name, index) => (api.World.prototype[name] = saved[index]))
    api.AuthorityServer.prototype.sourceDefenderInputBindings = serverRead
  }
  assert.equal(calls, 0)
})

test('optional current artwork reads retain their defining owner method and reject forged owners before suppliers', () => {
  let reads = 0
  const trap = new Proxy(
      {},
      {
        get() {
          reads++
          throw Error('foreign supplier')
        },
      },
    ),
    saved = api.Aid.prototype.peekRegisteredCurrentAid
  try {
    api.Aid.prototype.peekRegisteredCurrentAid = () => {
      reads++
      return 123
    }
    for (const owner of [{}, Object.create(api.Aid.prototype), trap])
      assert.throws(() => api.peekAuthorityOriginalRegisteredCurrentAid(owner, trap, trap))
  } finally {
    api.Aid.prototype.peekRegisteredCurrentAid = saved
  }
  assert.equal(reads, 0)
})

test('Source experience snapshots and validation keep genuine World dispatch before supplied DATA', () => {
  let calls = 0
  const trap = new Proxy(
      {},
      {
        get() {
          calls++
          throw Error('foreign supplier')
        },
      },
    ),
    world = Object.create(api.World.prototype),
    methods = ['snapshotNpcExperience', 'validateNpcExperience'],
    saved = methods.map(k => api.World.prototype[k])
  try {
    for (const k of methods)
      api.World.prototype[k] = () => {
        calls++
        return null
      }
    assert.throws(() => api.snapshotAuthorityOriginalSourceNpcExperience(world), TypeError)
    assert.throws(() => api.validateAuthorityOriginalSourceNpcExperience(world, trap), TypeError)
  } finally {
    methods.forEach((k, i) => (api.World.prototype[k] = saved[i]))
  }
  assert.equal(calls, 0)
})
