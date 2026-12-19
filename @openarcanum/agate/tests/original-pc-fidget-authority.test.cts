// SPDX-License-Identifier: GPL-3.0-or-later
// Foreign brands must fail before any caller-supplied actor/draft provider.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild'),
    built = await build({
      stdin: {
        contents:
          "export {default as Aid,stageAuthorityOriginalPcFidgetReset,stageAuthorityOriginalPcFidgetCleanup,readAuthorityOriginalPcFidgetAidWork,stageAuthorityOriginalPcCombatCommandAid,readAuthorityOriginalPcCombatCommandAidWork} from './server/authority/AuthorityOriginalCurrentAid'; export {default as World,readAuthorityOriginalPcFidgetAidClaim,readAuthorityOriginalNativeSoundPolicy,setAuthorityOriginalPcCombatMode,readAuthorityOriginalPcCombatMode,readAuthorityOriginalPcCombatCommandAidClaim} from './server/authority/AuthorityOriginalSpellWorld'",
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        loader: 'ts',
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
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
function fixture() {
  let calls = 0
  const trap = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('untrusted get')
      },
      getPrototypeOf() {
        calls++
        throw Error('untrusted prototype')
      },
      getOwnPropertyDescriptor() {
        calls++
        throw Error('untrusted descriptor')
      },
    },
  )
  return { trap, aid: Object.create(api.Aid.prototype), world: Object.create(api.World.prototype), calls: () => calls }
}
test('PC fidget claim and canonical setter reject copied World and Aid brands before token or draft traps', () => {
  const f = fixture()
  assert.throws(() => api.readAuthorityOriginalPcFidgetAidClaim(f.world, f.aid, f.trap, f.trap), TypeError)
  assert.throws(() => api.stageAuthorityOriginalPcFidgetReset(f.aid, f.world, f.trap, f.trap), TypeError)
  assert.throws(() => api.stageAuthorityOriginalPcFidgetCleanup(f.aid, f.world, f.trap, f.trap), TypeError)
  assert.throws(() => api.readAuthorityOriginalPcFidgetAidWork(f.aid, f.world, f.trap), TypeError)
  assert.equal(f.calls(), 0)
})
test('PC fidget routes retain defining methods instead of dispatching copied instance or replaceable prototype hooks', () => {
  const f = fixture()
  let hooks = 0
  const saved = api.World.prototype.sourcePcFidgetAidClaim
  Object.defineProperty(f.world, 'sourcePcFidgetAidClaim', {
    get() {
      hooks++
      throw Error('copied instance hook')
    },
  })
  api.World.prototype.sourcePcFidgetAidClaim = () => {
    hooks++
    return { actor: {}, content: {}, cell: {}, beforeWord: 1, afterWord: 1 }
  }
  try {
    assert.throws(() => api.stageAuthorityOriginalPcFidgetReset(f.aid, f.world, f.trap, f.trap), TypeError)
    assert.throws(() => api.readAuthorityOriginalPcFidgetAidClaim(f.world, f.aid, f.trap, f.trap), TypeError)
  } finally {
    api.World.prototype.sourcePcFidgetAidClaim = saved
  }
  assert.equal(hooks, 0)
  assert.equal(f.calls(), 0)
})
test('Native sound metadata rejects copied World before suppliers or mutable method shadows', () => {
  const f = fixture()
  let hooks = 0
  const saved = api.World.prototype.sourceAttackNativeSoundPolicy
  Object.defineProperty(f.world, 'sourceAttackNativeSoundPolicy', {
    get() {
      hooks++
      throw Error('shadow sound policy')
    },
  })
  api.World.prototype.sourceAttackNativeSoundPolicy = () => {
    hooks++
    return 'server-muted-v1'
  }
  try {
    assert.throws(() => api.readAuthorityOriginalNativeSoundPolicy(f.world, f.trap, f.trap), TypeError)
  } finally {
    api.World.prototype.sourceAttackNativeSoundPolicy = saved
  }
  assert.equal(hooks, 0)
  assert.equal(f.calls(), 0)
})

test('PC combat command routes reject copied owners before token, actor or draft suppliers', () => {
  const f = fixture()
  assert.throws(() => api.setAuthorityOriginalPcCombatMode(f.world, f.trap, true, f.trap), TypeError)
  assert.throws(() => api.readAuthorityOriginalPcCombatMode(f.world, f.trap), TypeError)
  assert.throws(() => api.readAuthorityOriginalPcCombatCommandAidClaim(f.world, f.aid, f.trap, f.trap), TypeError)
  assert.throws(() => api.stageAuthorityOriginalPcCombatCommandAid(f.aid, f.world, f.trap, f.trap), TypeError)
  assert.throws(() => api.readAuthorityOriginalPcCombatCommandAidWork(f.aid, f.world, f.trap), TypeError)
  assert.equal(f.calls(), 0)
})
test('captured PC combat command operations ignore replaceable public prototype methods', () => {
  const f = fixture(),
    saved = api.World.prototype.setPcCombatMode
  let hooks = 0
  api.World.prototype.setPcCombatMode = () => {
    hooks++
    return true
  }
  try {
    assert.throws(() => api.setAuthorityOriginalPcCombatMode(f.world, f.trap, true, f.trap), TypeError)
  } finally {
    api.World.prototype.setPcCombatMode = saved
  }
  assert.equal(hooks, 0)
  assert.equal(f.calls(), 0)
})
