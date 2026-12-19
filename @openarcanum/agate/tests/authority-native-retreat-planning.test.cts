// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
let api: any
before(async () => {
  const { build } = await import('esbuild'),
    r = await build({
      stdin: {
        contents:
          "export {default as Payload,captureAuthorityOriginalAttackPayloadRequestPlanningWork,captureAuthorityOriginalAttackPayloadPlanningWork,planAuthorityOriginalAttackPayloadRetreat} from './server/authority/AuthorityOriginalAttackPayload';" +
          "export {default as World,planAuthorityOriginalSourceRetreat,readAuthorityOriginalRequestPlanningGround} from './server/authority/AuthorityOriginalSpellWorld';" +
          "export {default as Native,readAuthorityOriginalAttackNativePlanningOrigin,bindAuthorityOriginalAttackRequestPlanningGroundRewind} from './server/authority/AuthorityOriginalAttackNative'",
        resolveDir: path.resolve(__dirname, '../src'),
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    }),
    m = { exports: {} as any }
  new Function('require', 'module', 'exports', r.outputFiles[0]!.text)(require, m, m.exports)
  api = m.exports
})
function poison() {
  let count = 0
  return {
    value: new Proxy(
      {},
      {
        get() {
          count++
          throw Error('foreign supplier')
        },
        getPrototypeOf() {
          count++
          throw Error('foreign supplier')
        },
        ownKeys() {
          count++
          throw Error('foreign supplier')
        },
      },
    ),
    count: () => count,
  }
}
test('Native retreat planning authenticates actual World before Native target distance or draft suppliers', () => {
  const p = poison()
  for (const world of [{}, Object.create(api.World.prototype), p.value])
    assert.throws(() => api.planAuthorityOriginalSourceRetreat(world, p.value, p.value, p.value, p.value))
  assert.equal(p.count(), 0)
})
test('Native planning origins require actual private capture and owner before operands', () => {
  const p = poison()
  for (const native of [{}, Object.create(api.Native.prototype), p.value])
    assert.throws(() => api.readAuthorityOriginalAttackNativePlanningOrigin(native, p.value, p.value))
  assert.equal(p.count(), 0)
})
test('request planning and callback planning stamps reject forged and copied invocation tokens before supplier reads', () => {
  const p = poison()
  for (const token of [{}, Object.freeze({ kind: 'request' }), p.value]) {
    assert.throws(() => api.captureAuthorityOriginalAttackPayloadRequestPlanningWork(token, p.value, p.value, p.value))
    assert.throws(() => api.captureAuthorityOriginalAttackPayloadPlanningWork(token, p.value, p.value, p.value))
  }
  assert.equal(p.count(), 0)
})
test('Native request planner rejects copied payloads without reading target or signed distance', () => {
  const p = poison()
  for (const owner of [{}, Object.create(api.Payload.prototype), p.value])
    assert.throws(() => api.planAuthorityOriginalAttackPayloadRetreat(owner, p.value, p.value, p.value))
  assert.equal(p.count(), 0)
})

test('request planning Ground rewind requires the actual World finalization claim before receipt or draft suppliers', () => {
  const p = poison()
  for (const world of [{}, Object.create(api.World.prototype), p.value])
    assert.throws(() => api.readAuthorityOriginalRequestPlanningGround(world, p.value, p.value))
  for (const native of [{}, Object.create(api.Native.prototype), p.value])
    assert.throws(() => api.bindAuthorityOriginalAttackRequestPlanningGroundRewind(native, p.value, p.value))
  assert.equal(p.count(), 0)
})
