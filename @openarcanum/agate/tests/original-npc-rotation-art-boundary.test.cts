// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    result = await build({
      stdin: {
        contents: [
          "export * from './server/authority/OriginalNpcRotationArtContent'",
          "export * from './server/authority/AuthorityOriginalActorAnimation'",
          "export {default as ActorAnimation} from './server/authority/AuthorityOriginalActorAnimation'",
          "export * from './server/authority/AuthorityOriginalFollowerAi'",
          "export {readAuthorityOriginalFollowerTurnFactory,composeAuthorityOriginalFollowerTurnPose,readAuthorityOriginalFollowerSpeechOwners} from './server/authority/AuthorityServer'",
          "export {default as FloatingSpeech} from './server/authority/AuthorityOriginalFloatingSpeech'",
        ].join('\n'),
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
    m = { exports: {} }
  new Function('require', 'module', 'exports', result.outputFiles[0]!.text)(require, m, m.exports)
  api = m.exports
})
function watched() {
  let calls = 0
  const proxy = new Proxy(
    {},
    Object.fromEntries(
      ['get', 'getPrototypeOf', 'getOwnPropertyDescriptor', 'ownKeys'].map(key => [
        key,
        () => {
          calls++
          throw Error('untrusted supplier touched')
        },
      ]),
    ),
  )
  return { proxy, calls: () => calls }
}
test('a copied rotation reader cannot access Source metadata or asset suppliers', async () => {
  const w = watched(),
    reader = { profile: 'active-npc-rotation-art-reader-v1', dispose() {} }
  await assert.rejects(
    api.loadOriginalNpcRotationArtContent({
      reader,
      sources: w.proxy,
      manager: w.proxy,
      map: w.proxy,
      actor: w.proxy,
      metadata: w.proxy,
    }),
    /genuine active rotation reader/,
  )
  assert.equal(w.calls(), 0)
})
test('rotation declarations with accessors fail without invoking a supplied getter', async () => {
  let calls = 0
  const input = { sources: {}, manager: {}, map: {}, actor: {}, metadata: {} }
  Object.defineProperty(input, 'reader', {
    enumerable: true,
    get() {
      calls++
      throw Error('reader getter called')
    },
  })
  await assert.rejects(api.loadOriginalNpcRotationArtContent(input), /own DATA field/)
  assert.equal(calls, 0)
})
test('a copied standing ART profile cannot grant a rotation word or inspect expected actors', () => {
  const fake = {
      profile: 'source-npc-standing-rotation-art-v1',
      identity: 'a'.repeat(64),
      sourcePath: 'target',
      sourceAid: 0xd0302000,
      resourcePath: 'UniqueNpc/GnomeVillager/Stand',
      palette: 0,
      dispose() {},
    },
    w = watched()
  assert.throws(() => api.assertOriginalNpcRotationArtBindings(fake, w.proxy), /genuine standing rotation content/)
  assert.throws(() => api.assertOriginalActorRotationWord(fake, 0xd0303800))
  assert.equal(w.calls(), 0)
})
test('Native animation word proofs require their genuine defining owner before supplied World or draft access', () => {
  const fake = Object.create(api.ActorAnimation.prototype),
    w = watched()
  assert.throws(() => api.captureAuthorityOriginalActorAnimationNativeWords(fake, w.proxy, w.proxy, w.proxy, w.proxy))
  assert.throws(() =>
    api.assertAuthorityOriginalActorAnimationNativeWords(fake, {}, w.proxy, w.proxy, w.proxy, w.proxy),
  )
  assert.throws(() => api.releaseAuthorityOriginalActorAnimationNativeWords(fake, {}))
  assert.equal(w.calls(), 0)
})
test('standing clip metadata can only be read from its genuine retained Source catalog', () => {
  const w = watched()
  for (const content of [{}, { profile: 'source-npc-standing-rotation-art-v1' }, w.proxy])
    assert.throws(() => api.readOriginalNpcStandingArtClip(content), /genuine standing rotation content/)
  assert.equal(w.calls(), 0)
})
test('a copied follower owner cannot grant a queued rotation or touch supplied native services', () => {
  const w = watched()
  assert.throws(
    () => api.assertAuthorityOriginalFollowerRotationClaim({}, w.proxy, 'source', 0, 1),
    /genuine follower rotation owner/,
  )
  assert.throws(
    () => api.prepareAuthorityOriginalFollowerTurnPose({}, w.proxy, 'source', 1, w.proxy),
    /genuine follower turn owner/,
  )
  assert.throws(
    () => api.readAuthorityOriginalFollowerTurnActor({}, w.proxy, 'source', w.proxy),
    /genuine follower turn owner/,
  )
  assert.throws(() => api.readAuthorityOriginalFollowerTurnFactory(w.proxy, w.proxy, {}, 'source'))
  assert.throws(() => api.composeAuthorityOriginalFollowerTurnPose(w.proxy, w.proxy, {}, 'source', 1, w.proxy, w.proxy))
  assert.throws(() => api.readAuthorityOriginalFollowerSpeechOwners(w.proxy, {}, w.proxy))
  assert.throws(
    () => api.assertAuthorityOriginalFollowerSpeechClaim({}, w.proxy, 'source', 'warning', 3, w.proxy),
    /genuine follower speech owner/,
  )
  assert.throws(
    () => api.FloatingSpeech.prototype.followerSpeech.call(w.proxy, {}, 'source', 'warning', 3, w.proxy),
    /genuine follower speech owner/,
  )
  assert.equal(w.calls(), 0)
})
