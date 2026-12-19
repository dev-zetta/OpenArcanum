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
          "export {default as Payload,maintainAuthorityOriginalAttackPayloadEquipment,requestAuthorityOriginalRecipientFlee,isAuthorityOriginalRecipientFleeCleanup,requestAuthorityOriginalFleePayload,requestAuthorityOriginalUseObjectPayload,assertAuthorityOriginalAttackPayloadPlanningUninstalled,queryAuthorityOriginalPayloadPortalPermission} from './server/authority/AuthorityOriginalAttackPayload';" +
          "export {queryAuthorityOriginalSourcePortalPermission,requestAuthorityOriginalSourceUseObject,canAuthorityOriginalSourcePortalClose,assertAuthorityOriginalAttackWorldWorkUninstalled} from './server/authority/AuthorityOriginalSpellWorld';" +
          "export {default as Native,stageAuthorityOriginalNpcRecipientCombat,readAuthorityOriginalNpcRecipientCombatMutation,stageAuthorityOriginalNativeFleeReset,readAuthorityOriginalNativePortalDecisions,assertAuthorityOriginalAttackPortalUsePlanning} from './server/authority/AuthorityOriginalAttackNative';" +
          "export {captureAuthorityOriginalAttackMovementPlanningImage,readAuthorityOriginalAttackMovementLife,readAuthorityOriginalAttackPortalPermission,readAuthorityOriginalAttackPortalUse,readAuthorityOriginalNativePortalInvocation} from './server/authority/AuthorityOriginalNpcPlanningImage';" +
          "export {default as Portals,invokeOriginalNativePortalPermission,invokeOriginalNativePortalUse} from './server/authority/OriginalPortalActions';" +
          "export {readAuthorityOriginalSourceAttackExecutionView} from './server/authority/AuthorityOriginalSpellWorld';" +
          "export {default as World,maintainAuthorityOriginalNativeActorEquipment,readAuthorityOriginalNativeActorEquipmentBindings,readAuthorityNativeEquipmentSocialEnrollment,readAuthorityNativeEquipmentFlagClaim,readAuthorityOriginalSourceNativeNpcFlags} from './server/authority/AuthorityOriginalSpellWorld';" +
          "export {default as Social,bindOriginalSocialNativeEquipmentWorld,readOriginalSocialNativeEquipmentFlags,stageOriginalSocialNativeEquipmentFlags} from './server/authority/OriginalConversationState';" +
          "export {readAuthorityNpcRecipientCombatClaim,stageAuthorityNpcRecipientCombatPresentation,readAuthorityNpcRecipientFleeGoalClaim,readAuthorityNpcRecipientFleeInvocation,readAuthorityNpcRecipientCleanupPolicy,readAuthorityNpcRecipientCleanupMotionContent,resetAuthorityOriginalNativeFleeMode,readAuthorityOriginalNativeFleeResetWordClaim,requestAuthorityOriginalSourceFlee} from './server/authority/AuthorityOriginalSpellWorld';" +
          "export {AuthorityServer as Server,readAuthorityNativeActorEquipmentBindings} from './server/authority/AuthorityServer'",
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
test('Native execution diagnostics authenticate genuine World before any Native provider', () => {
  const p = poison()
  for (const world of [{}, Object.create(api.World.prototype), p.value])
    assert.throws(() => api.readAuthorityOriginalSourceAttackExecutionView(world, p.value))
  assert.equal(p.count(), 0)
})
test('committed Portal decision diagnostics reject copied Native before World suppliers', () => {
  const p = poison()
  for (const native of [{}, Object.create(api.Native.prototype), p.value])
    assert.throws(() => api.readAuthorityOriginalNativePortalDecisions(native, p.value))
  assert.equal(p.count(), 0)
})
test('Native movement image rejects copied Native before any capture or draft supplier', () => {
  const p = poison()
  for (const native of [{}, Object.create(api.Native.prototype), p.value])
    assert.throws(() => api.captureAuthorityOriginalAttackMovementPlanningImage(native, p.value, p.value))
  assert.equal(p.count(), 0)
})
test('movement creature life refuses copied image tuples before handles or Resource suppliers', () => {
  const p = poison()
  for (const image of [{}, Object.freeze({ nextTile: true }), p.value])
    assert.throws(() => api.readAuthorityOriginalAttackMovementLife(image, p.value, p.value, p.value, p.value))
  assert.equal(p.count(), 0)
})
test('Native Portal permission refuses copied image tuples before handle direction or service suppliers', () => {
  const p = poison()
  for (const image of [{}, Object.freeze({ permissionRead: () => 0 }), p.value])
    assert.throws(() =>
      api.readAuthorityOriginalAttackPortalPermission(image, p.value, p.value, p.value, p.value, p.value),
    )
  assert.equal(p.count(), 0)
})
test('Native Portal invocation refuses copied scope tokens before action owner or draft suppliers', () => {
  const p = poison()
  for (const token of [{}, Object.create(null), p.value])
    assert.throws(() => api.readAuthorityOriginalNativePortalInvocation(token, p.value, p.value))
  assert.equal(p.count(), 0)
})
test('Native Portal action entry authenticates its private class before scope or draft suppliers', () => {
  const p = poison()
  for (const owner of [{}, Object.create(api.Portals.prototype), p.value])
    assert.throws(() => api.invokeOriginalNativePortalPermission(owner, p.value, p.value))
  assert.equal(p.count(), 0)
})
test('Native Portal decision request rejects copied World and Payload before Portal direction or draft suppliers', () => {
  const p = poison()
  for (const world of [{}, Object.create(api.World.prototype), p.value])
    assert.throws(() => api.queryAuthorityOriginalSourcePortalPermission(world, p.value, p.value, p.value, p.value))
  for (const owner of [{}, Object.create(api.Payload.prototype), p.value])
    assert.throws(() => api.queryAuthorityOriginalPayloadPortalPermission(owner, p.value, p.value, p.value))
  assert.equal(p.count(), 0)
})
test('Native equipment request authenticates actual World before actor kind target or draft suppliers', () => {
  const p = poison()
  for (const world of [{}, Object.create(api.World.prototype), p.value])
    assert.throws(() => api.maintainAuthorityOriginalNativeActorEquipment(world, p.value, p.value, p.value, p.value))
  assert.equal(p.count(), 0)
})
test('Native equipment bindings reject copied World before Native and draft providers', () => {
  const p = poison()
  for (const world of [{}, Object.create(api.World.prototype), p.value])
    assert.throws(() => api.readAuthorityOriginalNativeActorEquipmentBindings(world, p.value, p.value))
  assert.equal(p.count(), 0)
})
test('Native equipment factory requires genuine Server before World actor or draft providers', () => {
  const p = poison()
  for (const server of [{}, Object.create(api.Server.prototype), p.value])
    assert.throws(() => api.readAuthorityNativeActorEquipmentBindings(server, p.value, p.value, p.value))
  assert.equal(p.count(), 0)
})
test('Native equipment request refuses copied Payload without reading sweep kind target or draft', () => {
  const p = poison()
  for (const owner of [{}, Object.create(api.Payload.prototype), p.value])
    assert.throws(() => api.maintainAuthorityOriginalAttackPayloadEquipment(owner, p.value, p.value, p.value))
  assert.equal(p.count(), 0)
})
test('Native equipment Social enrollment rejects copied World before consulting Social suppliers', () => {
  const p = poison()
  for (const world of [{}, Object.create(api.World.prototype), p.value])
    assert.throws(() => api.readAuthorityNativeEquipmentSocialEnrollment(world, p.value))
  assert.equal(p.count(), 0)
})
test('Native equipment flag claims reject copied World before Social actor and draft providers', () => {
  const p = poison()
  for (const world of [{}, Object.create(api.World.prototype), p.value])
    assert.throws(() => api.readAuthorityNativeEquipmentFlagClaim(world, p.value, p.value, p.value))
  assert.equal(p.count(), 0)
})
test('Native primary NPC flag projection requires genuine World before Input actor and draft reads', () => {
  const p = poison()
  for (const world of [{}, Object.create(api.World.prototype), p.value])
    assert.throws(() => api.readAuthorityOriginalSourceNativeNpcFlags(world, p.value, p.value, p.value))
  assert.equal(p.count(), 0)
})
test('Native equipment Social binding refuses copied owners before World enrollment', () => {
  const p = poison()
  for (const social of [{}, Object.create(api.Social.prototype), p.value])
    assert.throws(() => api.bindOriginalSocialNativeEquipmentWorld(social, p.value))
  assert.equal(p.count(), 0)
})
test('Native equipment Social reads refuse copied owners before World actor and draft providers', () => {
  const p = poison()
  for (const social of [{}, Object.create(api.Social.prototype), p.value])
    assert.throws(() => api.readOriginalSocialNativeEquipmentFlags(social, p.value, p.value, p.value))
  assert.equal(p.count(), 0)
})
test('Native equipment Social writes refuse copied owners before an equipment claim can be requested', () => {
  const p = poison()
  for (const social of [{}, Object.create(api.Social.prototype), p.value])
    assert.throws(() => api.stageOriginalSocialNativeEquipmentFlags(social, p.value, p.value, p.value))
  assert.equal(p.count(), 0)
})
test('Native recipient combat claim and presentation reject copied World before Native and draft suppliers', () => {
  const p = poison()
  for (const world of [{}, Object.create(api.World.prototype), p.value])
    for (const fn of [api.readAuthorityNpcRecipientCombatClaim, api.stageAuthorityNpcRecipientCombatPresentation])
      assert.throws(() => fn(world, p.value, p.value))
  assert.equal(p.count(), 0)
})
test('Native recipient combat mutations reject copied Native before World and draft suppliers', () => {
  const p = poison()
  for (const native of [{}, Object.create(api.Native.prototype), p.value])
    for (const fn of [
      api.stageAuthorityOriginalNpcRecipientCombat,
      api.readAuthorityOriginalNpcRecipientCombatMutation,
    ])
      assert.throws(() => fn(native, p.value, p.value))
  assert.equal(p.count(), 0)
})
test('Native recipient flee request rejects copied Payload before World and draft suppliers', () => {
  const p = poison()
  for (const payload of [{}, Object.create(api.Payload.prototype), p.value])
    assert.throws(() => api.requestAuthorityOriginalRecipientFlee(payload, p.value, p.value))
  assert.equal(p.count(), 0)
})
test('Native recipient flee claim rejects copied World before Payload and draft suppliers', () => {
  const p = poison()
  for (const world of [{}, Object.create(api.World.prototype), p.value])
    assert.throws(() => api.readAuthorityNpcRecipientFleeGoalClaim(world, p.value, p.value))
  assert.equal(p.count(), 0)
})
test('recipient sibling cleanup authenticates World before Payload Native callback draft or motion suppliers', () => {
  const p = poison()
  for (const world of [{}, Object.create(api.World.prototype), p.value]) {
    assert.throws(() => api.readAuthorityNpcRecipientFleeInvocation(world, p.value, p.value))
    for (const fn of [api.readAuthorityNpcRecipientCleanupPolicy, api.readAuthorityNpcRecipientCleanupMotionContent])
      assert.throws(() => fn(world, p.value, p.value, p.value))
  }
  assert.equal(p.count(), 0)
})
test('recipient sibling cleanup rejects copied or proxy callback tokens before any owner suppliers', () => {
  const p = poison()
  for (const token of [{}, Object.create(null), p.value])
    assert.throws(() => api.isAuthorityOriginalRecipientFleeCleanup(token, p.value, p.value, p.value))
  assert.equal(p.count(), 0)
})
test('selected flee mode reset authenticates World before Native callback draft or flag suppliers', () => {
  const p = poison()
  for (const world of [{}, Object.create(api.World.prototype), p.value])
    for (const fn of [api.resetAuthorityOriginalNativeFleeMode, api.readAuthorityOriginalNativeFleeResetWordClaim])
      assert.throws(() => fn(world, p.value, p.value, p.value))
  assert.equal(p.count(), 0)
})
test('selected flee reset writer authenticates Native before World callback or draft suppliers', () => {
  const p = poison()
  for (const native of [{}, Object.create(api.Native.prototype), p.value])
    assert.throws(() => api.stageAuthorityOriginalNativeFleeReset(native, p.value, p.value, p.value))
  assert.equal(p.count(), 0)
})
test('direct original flee request rejects copied World and Payload before target or draft suppliers', () => {
  const p = poison()
  for (const world of [{}, Object.create(api.World.prototype), p.value])
    assert.throws(() => api.requestAuthorityOriginalSourceFlee(world, p.value, p.value, p.value))
  for (const payload of [{}, Object.create(api.Payload.prototype), p.value])
    assert.throws(() => api.requestAuthorityOriginalFleePayload(payload, p.value, p.value))
  assert.equal(p.count(), 0)
})

test('Native Portal Use refuses forged movement images and unselected Native scopes before suppliers', () => {
  const p = poison()
  for (const image of [{}, Object.freeze({ useRead: () => 1 }), p.value])
    assert.throws(() => api.readAuthorityOriginalAttackPortalUse(image, p.value, p.value, p.value, p.value, p.value))
  for (const owner of [{}, Object.create(api.Native.prototype), p.value])
    assert.throws(() => api.assertAuthorityOriginalAttackPortalUsePlanning(owner, p.value, p.value, p.value))
  for (const owner of [{}, Object.create(api.Portals.prototype), p.value])
    assert.throws(() => api.invokeOriginalNativePortalUse(owner, p.value, p.value))
  assert.equal(p.count(), 0)
})

test('UseObject request rejects copied World and Payload before target or draft suppliers', () => {
  const p = poison()
  for (const world of [{}, Object.create(api.World.prototype), p.value])
    assert.throws(() => api.requestAuthorityOriginalSourceUseObject(world, p.value, p.value, p.value))
  for (const payload of [{}, Object.create(api.Payload.prototype), p.value])
    assert.throws(() => api.requestAuthorityOriginalUseObjectPayload(payload, p.value, p.value))
  assert.equal(p.count(), 0)
})
test('selected Portal close decision rejects copied World before Native callback or draft suppliers', () => {
  const p = poison()
  for (const world of [{}, Object.create(api.World.prototype), p.value])
    assert.throws(() => api.canAuthorityOriginalSourcePortalClose(world, p.value, p.value, p.value))
  assert.equal(p.count(), 0)
})

test('uninstalled planning checks reject forged Payload and World identities before Native draft or scheduler suppliers', () => {
  const p = poison()
  for (const cap of [{}, Object.freeze({ phase: 'sealed' }), p.value])
    assert.throws(() => api.assertAuthorityOriginalAttackPayloadPlanningUninstalled(cap, p.value, p.value, p.value))
  for (const world of [{}, Object.create(api.World.prototype), p.value])
    assert.throws(() =>
      api.assertAuthorityOriginalAttackWorldWorkUninstalled(world, p.value, p.value, p.value, p.value),
    )
  assert.equal(p.count(), 0)
})
test('budget retirement refuses forged Payload receivers before inspecting a purported budget Scope', () => {
  const p = poison(),
    fn = api.Payload.prototype.assertBudgetMutationCallback
  for (const owner of [{}, Object.create(api.Payload.prototype), p.value])
    assert.throws(() => Reflect.apply(fn, owner, [p.value]))
  assert.equal(p.count(), 0)
})
