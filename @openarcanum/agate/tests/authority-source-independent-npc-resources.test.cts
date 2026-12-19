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
          "export {default as Npc,isAuthoritySourceNpcResourceCoordinator,assertAuthoritySourceNpcResourceCoordinator,healAuthoritySourceNpcResourceHp} from './server/authority/AuthoritySourceNpcResources';export {AuthorityServer as Server,readAuthoritySourceNpcResourceOwners} from './server/authority/AuthorityServer';export {default as Resources,bindAuthorityResourceOriginalNpcFatigueCoordinator} from './server/authority/AuthorityResources'",
        resolveDir: path.resolve(__dirname, '../src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
      external: ['electron', 'workerpool'],
      loader: { '.glsl': 'text' },
    })
  const m = new Module(__filename + '.bundle.cjs', module) as any
  m.filename = __filename + '.bundle.cjs'
  m.paths = module.paths
  m._compile(built.outputFiles[0].text, m.filename)
  api = m.exports
})
function fixture() {
  let calls = 0
  const trap = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier')
      },
      getPrototypeOf() {
        calls++
        throw Error('prototype')
      },
      getOwnPropertyDescriptor() {
        calls++
        throw Error('descriptor')
      },
    },
  )
  return {
    trap,
    calls: () => calls,
    server: Object.create(api.Server.prototype),
    npc: Object.create(api.Npc.prototype),
    resources: Object.create(api.Resources.prototype),
  }
}
test('independent NPC constructor authenticates the Server before World actor or source suppliers', () => {
  const f = fixture()
  assert.throws(() => new api.Npc(f.server, f.trap, f.trap), TypeError)
  assert.equal(f.calls(), 0)
})
test('independent NPC resource methods reject copied coordinators before supplied events and drafts', () => {
  const f = fixture()
  for (const method of ['initialize', 'assertBinding', 'healHp', 'recoverFatigue', 'recoverResting', 'dispose'])
    assert.throws(() => api.Npc.prototype[method].call(f.npc, f.trap, f.trap, f.trap))
  assert.equal(f.calls(), 0)
})
test('copied and Proxy resource coordinators cannot grant HP mutation or binding', () => {
  const f = fixture()
  for (const v of [f.npc, f.trap, {}, null]) {
    assert.equal(api.isAuthoritySourceNpcResourceCoordinator(v), false)
    assert.throws(() => api.assertAuthoritySourceNpcResourceCoordinator(v, f.trap, f.trap, f.trap))
    assert.throws(() => api.healAuthoritySourceNpcResourceHp(v, f.trap, f.trap, f.trap))
  }
  assert.equal(f.calls(), 0)
})
test('resource dispatch retains defining methods across prototype shadows', () => {
  const f = fixture()
  let calls = 0
  const saved = [
    api.Server.prototype.readSourceNpcResourceOwners,
    api.Npc.prototype.assertBinding,
    api.Npc.prototype.healHp,
  ]
  api.Server.prototype.readSourceNpcResourceOwners = () => {
    calls++
    return f.trap
  }
  api.Npc.prototype.assertBinding = () => {
    calls++
  }
  api.Npc.prototype.healHp = () => {
    calls++
  }
  try {
    assert.throws(() => api.readAuthoritySourceNpcResourceOwners(f.server, f.trap, f.trap), TypeError)
    assert.throws(() => api.assertAuthoritySourceNpcResourceCoordinator(f.npc, f.trap, f.trap, f.trap))
    assert.throws(() => api.healAuthoritySourceNpcResourceHp(f.npc, f.trap, f.trap, f.trap))
  } finally {
    ;[api.Server.prototype.readSourceNpcResourceOwners, api.Npc.prototype.assertBinding, api.Npc.prototype.healHp] =
      saved
  }
  assert.equal(calls, 0)
  assert.equal(f.calls(), 0)
})
test('NPC Resource binding authenticates Resources before inspecting coordinator or actor', () => {
  const f = fixture()
  assert.throws(() => api.bindAuthorityResourceOriginalNpcFatigueCoordinator(f.resources, f.trap, f.trap), TypeError)
  assert.equal(f.calls(), 0)
})
