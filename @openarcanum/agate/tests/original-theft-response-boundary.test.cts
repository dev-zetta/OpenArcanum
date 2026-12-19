// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
type World = import('../dist-types/server/authority/AuthorityOriginalSpellWorld').default
type Payload = import('../dist-types/server/authority/AuthorityOriginalAttackPayload').default
type Draft = import('../dist-types/shared/scripting/ScriptApi').ScriptTransactionDraft
let api: {
  World: typeof import('../dist-types/server/authority/AuthorityOriginalSpellWorld').default
  Payload: typeof import('../dist-types/server/authority/AuthorityOriginalAttackPayload').default
} & Pick<
  typeof import('../dist-types/server/authority/AuthorityOriginalSpellWorld'),
  | 'readAuthorityPcTheftTurnClaim'
  | 'readAuthorityOriginalNpcResponseState'
  | 'readAuthorityOriginalNativeFightFocus'
  | 'requestAuthorityOriginalNativeRetaliation'
> &
  Pick<
    typeof import('../dist-types/server/authority/AuthorityOriginalAttackPayload'),
    'requestAuthorityOriginalPcTheftTurn'
  >
before(async () => {
  const { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents:
          "export {default as World,readAuthorityPcTheftTurnClaim,readAuthorityOriginalNpcResponseState,readAuthorityOriginalNativeFightFocus,requestAuthorityOriginalNativeRetaliation} from './server/authority/AuthorityOriginalSpellWorld';export {default as Payload,requestAuthorityOriginalPcTheftTurn} from './server/authority/AuthorityOriginalAttackPayload';",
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
    m = { exports: {} as typeof api }
  new Function('require', 'module', 'exports', r.outputFiles[0]!.text)(require, m, m.exports)
  api = m.exports
})
test('copied theft constructor data cannot replace the World or Native payload private owner', () => {
  let reads = 0
  const watched = new Proxy(
      {},
      {
        get() {
          reads++
          throw new Error('foreign supplier read')
        },
      },
    ),
    draft = watched as Draft,
    world = Object.create(api.World.prototype) as World,
    payload = Object.create(api.Payload.prototype) as Payload
  assert.throws(() => api.readAuthorityPcTheftTurnClaim(world, watched as Payload, draft))
  assert.equal(reads, 0)
  assert.throws(() => api.requestAuthorityOriginalPcTheftTurn(payload, watched as World, draft))
  assert.equal(reads, 0)
})
test('committed response projection requires the real private World and grants no constructor claim', () => {
  assert.throws(() => api.readAuthorityOriginalNpcResponseState(Object.create(api.World.prototype) as World))
  assert.throws(() =>
    api.readAuthorityPcTheftTurnClaim(
      { actorId: 'guard', requested: 5 } as unknown as World,
      {} as Payload,
      {} as Draft,
    ),
  )
})

test('Source retaliation cannot replace its private World, Server or Native tuple with copied facts', () => {
  let reads = 0
  const watched = new Proxy(
      {},
      {
        get() {
          reads++
          throw Error('foreign retaliation supplier')
        },
      },
    ),
    world = Object.create(api.World.prototype) as World,
    server = watched as import('../dist-types/server/authority/AuthorityServer').AuthorityServer,
    native = watched as import('../dist-types/server/authority/AuthorityOriginalAttackNative').default,
    draft = watched as Draft
  assert.throws(() => api.readAuthorityOriginalNativeFightFocus(world, server, native, draft))
  assert.equal(reads, 0)
  assert.throws(() => api.requestAuthorityOriginalNativeRetaliation(world, server, native, draft))
  assert.equal(reads, 0)
  assert.throws(() =>
    api.requestAuthorityOriginalNativeRetaliation(
      { sourceFightFocus: true } as unknown as World,
      server,
      native,
      draft,
    ),
  )
  assert.equal(reads, 0)
})
