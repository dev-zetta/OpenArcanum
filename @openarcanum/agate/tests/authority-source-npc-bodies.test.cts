// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
let api: any
before(async () => {
  const path = require('node:path'),
    Module = require('node:module'),
    { build } = await import('esbuild'),
    b = await build({
      stdin: {
        contents:
          "export{default as World,enrollAuthoritySourceNpcBody,setAuthoritySourceNpcScriptRotation,readAuthoritySourceNpcScriptRotationClaim,readAuthorityOriginalNpcCriticalTurnClaim,acceptsAuthorityOriginalNpcCriticalTurnRead}from'./server/authority/AuthorityOriginalSpellWorld';export{AuthorityServer as Server,readAuthoritySourceNpcBodyOwners}from'./server/authority/AuthorityServer';export{default as Actors,stageAuthorityOriginalActorScriptRotation,interruptAuthorityOriginalActorCriticalTurn,acceptsAuthorityOriginalActorCriticalTurnRead}from'./server/authority/AuthorityOriginalActorAnimation'",
        resolveDir: path.resolve(__dirname, '../src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
      external: ['electron', 'workerpool'],
      loader: { '.glsl': 'text' },
    }),
    m = new Module(__filename + '.bundle.cjs', module)
  m.filename = __filename + '.bundle.cjs'
  m.paths = module.paths
  m._compile(b.outputFiles[0].text, m.filename)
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
    world: Object.create(api.World.prototype),
    server: Object.create(api.Server.prototype),
    actors: Object.create(api.Actors.prototype),
  }
}
test('copied World and Server instances cannot grant NPC body or script word ownership', () => {
  const f = fixture()
  assert.throws(() => api.readAuthoritySourceNpcBodyOwners(f.server, f.trap, f.trap), TypeError)
  assert.throws(() => api.enrollAuthoritySourceNpcBody(f.world, f.server, f.trap, f.trap))
  assert.throws(() => api.setAuthoritySourceNpcScriptRotation(f.world, f.trap, f.trap, f.trap))
  assert.equal(f.calls(), 0)
})
test('typed rotation claims and copied actor owners reject before supplier access', () => {
  const f = fixture()
  assert.throws(() => api.readAuthoritySourceNpcScriptRotationClaim(f.world, f.actors, f.trap, f.trap))
  assert.throws(() => api.stageAuthorityOriginalActorScriptRotation(f.actors, f.world, f.trap, f.trap))
  assert.equal(f.calls(), 0)
})
test('defining rotation routes ignore later prototype shadows', () => {
  const f = fixture()
  let called = 0
  const old = api.World.prototype.setSourceNpcScriptRotation
  api.World.prototype.setSourceNpcScriptRotation = () => {
    called++
  }
  try {
    assert.throws(() => api.setAuthoritySourceNpcScriptRotation(f.world, f.trap, f.trap, f.trap))
  } finally {
    api.World.prototype.setSourceNpcScriptRotation = old
  }
  assert.equal(called, 0)
  assert.equal(f.calls(), 0)
})

test('critical turn cleanup needs its actual World grant and cannot mint a consumed-word exception', () => {
  const f = fixture()
  assert.throws(() => api.readAuthorityOriginalNpcCriticalTurnClaim(f.world, f.actors, f.trap, f.trap))
  assert.throws(() => api.interruptAuthorityOriginalActorCriticalTurn(f.actors, f.world, f.trap, f.trap))
  assert.throws(() =>
    api.acceptsAuthorityOriginalActorCriticalTurnRead(f.actors, f.world, f.trap, f.trap, f.trap, f.trap),
  )
  assert.throws(() => api.acceptsAuthorityOriginalNpcCriticalTurnRead(f.world, f.trap, f.trap, f.trap, f.trap, f.trap))
  assert.equal(f.calls(), 0)
})
