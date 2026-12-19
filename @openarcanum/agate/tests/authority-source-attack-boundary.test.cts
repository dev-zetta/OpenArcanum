// SPDX-License-Identifier: GPL-3.0-or-later
// Defining module-entry and opaque-boundary controls only. Actual Source request,
// allocation/Reference rollback and stop require the real retail scene probe.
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
          "export {readAuthorityOriginalNativeDamageActorEnrollment,readAuthorityOriginalSourceAttackOwnedOverlayBits,readAuthorityNativeSelfMeleeCombatClaim,readAuthorityNativeSelfMeleeDamageClaim,readAuthorityNativeMeleeScriptClaim,readAuthorityNativeMeleeDamageOwners,invokeAuthorityOriginalNativeMeleeEvent,applyAuthorityOriginalNativeMeleeDamage,renderAuthorityOriginalNativeMeleeHit,notifyAuthorityOriginalNativeAttack} from './@openarcanum/agate/src/server/authority/AuthorityOriginalSpellWorld';export {readAuthorityOriginalNativeMeleeField,resolveAuthorityOriginalNativeMeleeCritical,readAuthorityOriginalNativeAttackDiagnostic,readAuthorityOriginalNativeMeleeOperation,readAuthorityOriginalNativeReleaseNotification} from './@openarcanum/agate/src/server/authority/AuthorityOriginalAttackNative';export {applyAuthoritySourcePcMeleeDamage} from './@openarcanum/agate/src/server/authority/AuthoritySourcePcScriptDamage';export {invokeAuthorityNativeSelfMeleeCombat,invokeAuthorityNativeMeleeTakingDamage,invokeAuthorityNativeMeleeEvent} from './@openarcanum/agate/src/server/authority/AuthorityScripts';" +
          "export {readAuthorityOriginalDefenderFacingClaim} from './@openarcanum/agate/src/server/authority/AuthorityOriginalSpellWorld';export {stageAuthorityOriginalActorAttackFacing} from './@openarcanum/agate/src/server/authority/AuthorityOriginalActorAnimation';" +
          "export {readAuthorityOriginalDefenderRayScene} from './@openarcanum/agate/src/server/authority/AuthorityOriginalSpellWorld'; export {default as Editor,traceAuthorityOriginalDefenderAttackRay} from './@openarcanum/agate/src/server/authority/AuthorityEditorSpellAdmissionWorld';" +
          "export {default as ActorAnimation,readAuthorityOriginalActorWordInvalidations,readAuthorityOriginalActorPresentationOperations} from './@openarcanum/agate/src/server/authority/AuthorityOriginalActorAnimation';" +
          "export {invokeAuthorityNpcCombatEvent,invokeAuthorityNpcTakingDamage,default as Scripts} from './@openarcanum/agate/src/server/authority/AuthorityScripts'; export {readAuthorityNpcCombatScriptClaim,readAuthorityNpcDamageScriptClaim} from './@openarcanum/agate/src/server/authority/AuthorityOriginalSpellWorld';" +
          "export {readAuthorityOriginalNpcImpactSocialEnrollment,readAuthorityOriginalNpcImpactFlagClaim,readAuthorityOriginalSourceNpcImpactFlags} from './@openarcanum/agate/src/server/authority/AuthorityOriginalSpellWorld'; export {findAuthorityOriginalSourceAttackTargetMetadata} from './@openarcanum/agate/src/server/authority/AuthorityServer'; export {bindOriginalSocialNpcImpactWorld,readOriginalSocialNpcImpactFlags,stageOriginalSocialNpcImpactFlags} from './@openarcanum/agate/src/server/authority/OriginalConversationState'; export {readAuthorityOriginalSourceAttackTargetMetadata} from './@openarcanum/agate/src/server/authority/AuthorityServer'; export {requestAuthorityOriginalSourceMove,readAuthorityOriginalSourceMoveAdmission,readAuthorityOriginalSourceAttackTargetPcLeader,readAuthorityOriginalSourceAttackTargetInputMetadata} from './@openarcanum/agate/src/server/authority/AuthorityOriginalSpellWorld'; export {default as Pool} from './@openarcanum/agate/src/server/authority/AuthorityEyeCandyPool'; export {assertAuthorityOriginalDamageOverlayActor,assertAuthorityOriginalProjectileModifierRegistration,publishAuthorityOriginalDamageOverlayRestore,readAuthorityOriginalNativePcMotionRestore,readAuthorityOriginalNativePcAidRestore,readAuthorityOriginalDamageOverlayRestore,prepareAuthorityOriginalNativeCombatRestore,readAuthorityOriginalNativeCombatRestoreState,prepareAuthorityOriginalNativeAttackRestore,readAuthorityOriginalNativeAttackRestore,readAuthorityOriginalAttackPayloadRestore} from './@openarcanum/agate/src/server/authority/AuthorityOriginalSpellWorld'; export {prepareAuthorityOriginalAttackPayloadRestore} from './@openarcanum/agate/src/server/authority/AuthorityOriginalAttackPayload'; export {assertOriginalSourceAttackMotionContentPlanningMetadata,readBoundOriginalSourceAttackMotionClip} from './@openarcanum/agate/src/server/authority/OriginalSourceAttackMotionContent'; export {readAuthorityOriginalProjectileFlightStatus,prepareAuthorityOriginalProjectileRegistration,readAuthorityOriginalProjectileRegistrationWorld,prepareAuthorityOriginalProjectileBindings,assertAuthorityOriginalProjectilePlanningRegistration,assertAuthorityOriginalProjectileMotionRegistration,assertAuthorityOriginalProjectileAidRegistration,registerAuthorityOriginalSourceProjectile,readAuthorityOriginalSourceProjectileSubmission,stageAuthorityOriginalSourcePcCombatWord,readAuthorityOriginalSourcePcAidWriteClaim,readAuthorityOriginalSourcePcCombatArt,readAuthorityOriginalAttackMotionContent,assertAuthorityOriginalSourceAttackSceneryGoalPolicy,readAuthorityOriginalAttackProcessingMode,readAuthorityOriginalAttackActionMode,readAuthorityOriginalAttackSearchBudget,stopAuthorityOriginalAttackAction,searchAuthorityOriginalAttackNativePath,readAuthorityOriginalAttackPlanningOwners,captureAuthorityOriginalAttackPlanningServices,default as World,captureAuthorityOriginalAttackWorldWork,assertAuthorityOriginalAttackWorldWork,releaseAuthorityOriginalAttackWorldWork,readAuthorityOriginalSourceAttackInputOwners,readAuthorityOriginalSourceAttackNativeOwners,readAuthorityOriginalSourceAttackRestoreOwners,bindAuthorityOriginalSourceAttack,requestAuthorityOriginalSourceAttack,assertAuthorityOriginalSourceAttackNativeMetadata,stageAuthorityOriginalAttackFrameInvalidation,readAuthorityOriginalSourceAttackPublicPose,stageAuthorityOriginalAttackWordPresentation,stageAuthorityOriginalAttackOffsetPresentation,peekAuthorityOriginalSourceAttackPose} from './@openarcanum/agate/src/server/authority/AuthorityOriginalSpellWorld'; export {readAuthorityOriginalAttackNativeProjectileRecipient,prepareAuthorityOriginalAttackNativeRestore,readAuthorityOriginalAttackNativeRestorePhysicalPose,assertAuthorityOriginalAttackNativePlanningSceneryGoalPolicy,readAuthorityOriginalAttackNativePlanningWorldImage,readAuthorityOriginalAttackNativePlanningGroundPhase,assertAuthorityOriginalAttackNativePlanningWorldServices,readAuthorityOriginalAttackNativePlanningWorldServices,default as Native,bindAuthorityOriginalAttackNativeProjectileGroundRewind,readAuthorityOriginalAttackNativeFinalizedRelease,readAuthorityOriginalAttackNativeReleaseReading,readAuthorityOriginalAttackNativePlanningActorState,assertAuthorityOriginalAttackNativePlanningActorState,readAuthorityOriginalAttackNativeActivePlanning,assertAuthorityOriginalAttackNativePlanningData,readAuthorityOriginalAttackNativePlanningActorTerms,readAuthorityOriginalAttackNativePlanningEquipmentTerms,readAuthorityOriginalAttackNativePlanningEquipmentSetTerms,readAuthorityOriginalAttackNativePlanningMovementTerms,readAuthorityOriginalAttackNativePlanningDiagnostics,peekAuthorityOriginalAttackNativeActorState,readAuthorityOriginalAttackNativeCurrentMutation,readAuthorityOriginalAttackNativeFramePresentationClaim} from './@openarcanum/agate/src/server/authority/AuthorityOriginalAttackNative'; export {default as Payload,prepareAuthorityOriginalAttackProjectileRegistrationPins,readAuthorityOriginalProjectileRegistration,captureAuthorityOriginalAttackPayloadPlanningWork,assertAuthorityOriginalAttackPayloadPlanningWork,releaseAuthorityOriginalAttackPayloadPlanningWork,readAuthorityOriginalAttackRequest,readAuthorityOriginalAttackCallback,assertAuthorityOriginalAttackMutationCallback} from './@openarcanum/agate/src/server/authority/AuthorityOriginalAttackPayload'; export {default as CurrentAid,assertAuthorityOriginalCurrentAidAttackPlanningBeforeEngineUndo,readAuthorityOriginalCurrentAidPlanningCaptureCount,captureAuthorityOriginalCurrentAidAttackPlanningState,assertAuthorityOriginalCurrentAidAttackPlanningState,bindAuthorityOriginalCurrentAidAttackNative} from './@openarcanum/agate/src/server/authority/AuthorityOriginalCurrentAid'; export {default as Speed} from './@openarcanum/agate/src/server/authority/AuthorityOriginalInventorySpeed'; export {assertAuthorityServerAttackPlanningSceneryGoalPolicy,captureAuthorityServerAttackPlanningServices,assertAuthorityServerAttackPlanningServices,readAuthorityServerAttackPlanningServices,disposeAuthorityServerAttackPlanningServices,readAuthorityServerAttackPlanningServiceCount,AuthorityServer as Server,readAuthorityOriginalSourceAttackFactoryOwners,assertAuthorityOriginalSourceAttackFactoryMetadata} from './@openarcanum/agate/src/server/authority/AuthorityServer'; export {readAuthorityOriginalSourceAttackMovementTerms,default as Inputs,readAuthorityOriginalSourceAttackInputPlanningContent,readAuthorityOriginalSourceAttackInputPhysicalPose,bindAuthorityOriginalSourceAttackInputPose,assertAuthorityOriginalSourceAttackInputContentBindings,withAuthorityOriginalSourceAttackActiveInputs,captureAuthorityOriginalSourceAttackPlanningData,assertAuthorityOriginalSourceAttackPlanningData,releaseAuthorityOriginalSourceAttackPlanningData} from './@openarcanum/agate/src/server/authority/AuthorityOriginalSourceAttackInputs'; export {assertOriginalNpcEquipmentAttackActorPhysical} from './@openarcanum/agate/src/server/authority/OriginalNpcEquipmentContent'; export {readAuthorityOriginalSourceAttackPoseProjection,assertAuthorityOriginalSourceAttackInputPoseBinding} from './@openarcanum/agate/src/server/authority/AuthorityOriginalSpellWorld'; export {captureAuthorityOriginalAttackPlannerInputs} from './@openarcanum/agate/src/server/authority/AuthorityOriginalAttackPlannerInputs'; export {default as Ownership,readInventoryNativePlanningHeld} from './@openarcanum/agate/src/server/authority/InventoryOwnership'; export {readAuthorityOriginalAttackRayFact,assertAuthorityOriginalAttackRayImage,queryAuthorityOriginalAttackRayGround,captureAuthorityOriginalAttackPlanningImage,captureAuthorityOriginalAttackSceneryPlanningImage,captureAuthorityOriginalAttackNextTilePlanningImage,queryAuthorityOriginalAttackNextTileGround,captureAuthorityOriginalAttackCollisionPlanningImage,queryAuthorityOriginalAttackCollisionGround,readAuthorityOriginalAttackCollisionFact,queryAuthorityOriginalAttackSceneryGround,readAuthorityOriginalAttackSceneryFact,stepAuthorityOriginalAttackSceneryLocation,assertAuthorityOriginalAttackSceneryImage} from './@openarcanum/agate/src/server/authority/AuthorityOriginalNpcPlanningImage'; export {default as PcMotion,assertAuthorityOriginalPcMotionPlanningBeforeEngineUndo} from './@openarcanum/agate/src/server/authority/AuthorityOriginalPcMotion'; export {default as Social,assertOriginalSocialPlanningBeforeEngineUndo} from './@openarcanum/agate/src/server/authority/OriginalConversationState'; export {default as Ground,captureAuthoritySourceGroundPlanningImageForAttack,assertAuthoritySourceGroundPlanningCurrentAidProvider} from './@openarcanum/agate/src/server/authority/AuthoritySourceGroundOrder'",
        resolveDir: root,
        loader: 'ts',
        sourcefile: 'source-attack-boundary-tests.ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      write: false,
    })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
test('NPC TakingDamage dispatch authenticates its private owners before foreign packet draft or actor suppliers', () => {
  let calls = 0
  const foreign = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier')
      },
      ownKeys() {
        calls++
        throw Error('supplier')
      },
    },
  )
  for (const scripts of [{}, Object.create(api.Scripts.prototype), foreign])
    assert.throws(() => api.invokeAuthorityNpcTakingDamage(scripts, foreign, foreign))
  for (const world of [{}, Object.create(api.World.prototype), foreign])
    assert.throws(() => api.readAuthorityNpcDamageScriptClaim(world, foreign, foreign))
  assert.equal(calls, 0)
})
test('Native release notification rejects forged owners and public context images before supplier access', () => {
  let calls = 0
  const foreign = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier')
      },
      ownKeys() {
        calls++
        throw Error('supplier')
      },
    },
  )
  for (const world of [{}, Object.create(api.World.prototype), foreign])
    assert.throws(() => api.notifyAuthorityOriginalNativeAttack(world, foreign, foreign, foreign))
  for (const native of [{}, Object.create(api.Native.prototype), foreign])
    assert.throws(() => api.readAuthorityOriginalNativeReleaseNotification(native, foreign, foreign, foreign))
  assert.equal(calls, 0)
})
test('Native melee events damage and effects authenticate private owners before context token or draft suppliers', () => {
  let calls = 0
  const foreign = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier')
      },
      ownKeys() {
        calls++
        throw Error('supplier')
      },
    },
  )
  for (const world of [{}, Object.create(api.World.prototype), foreign]) {
    for (const fn of [
      api.invokeAuthorityOriginalNativeMeleeEvent,
      api.applyAuthorityOriginalNativeMeleeDamage,
      api.renderAuthorityOriginalNativeMeleeHit,
    ])
      assert.throws(() => fn(world, foreign, foreign, foreign))
    assert.throws(() => api.readAuthorityNativeMeleeScriptClaim(world, foreign, foreign))
    assert.throws(() => api.readAuthorityNativeMeleeDamageOwners(world, foreign, foreign, foreign, foreign))
  }
  for (const native of [{}, Object.create(api.Native.prototype), foreign]) {
    assert.throws(() => api.readAuthorityOriginalNativeMeleeOperation(native, foreign, foreign, foreign))
    assert.throws(() => api.readAuthorityOriginalNativeAttackDiagnostic(native, foreign, foreign))
  }
  for (const owner of [{}, Object.create(api.Scripts.prototype), foreign])
    assert.throws(() => api.invokeAuthorityNativeMeleeEvent(owner, foreign, foreign))
  for (const owner of [{}, foreign])
    assert.throws(() => api.applyAuthoritySourcePcMeleeDamage(owner, foreign, foreign, foreign, foreign))
  assert.equal(calls, 0)
})
test('NPC combat event requires private Script and World owners before draft or actor suppliers', () => {
  let calls = 0
  const foreign = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier')
      },
      ownKeys() {
        calls++
        throw Error('supplier')
      },
    },
  )
  for (const scripts of [{}, Object.create(api.Scripts.prototype), foreign])
    assert.throws(() => api.invokeAuthorityNpcCombatEvent(scripts, foreign, foreign))
  for (const world of [{}, Object.create(api.World.prototype), foreign])
    assert.throws(() => api.readAuthorityNpcCombatScriptClaim(world, foreign, foreign))
  assert.equal(calls, 0)
})
test('projectile recipient reader authenticates Native startup before World token packet or draft suppliers', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier')
      },
      ownKeys() {
        calls++
        throw Error('supplier')
      },
    },
  )
  for (const owner of [{}, Object.create(api.Native.prototype), supplier])
    assert.throws(
      () => api.readAuthorityOriginalAttackNativeProjectileRecipient(owner, supplier, supplier, supplier, supplier),
      /private|brand|member|receiver|Native/i,
    )
  assert.equal(calls, 0)
})
test('Source Attack and Speed entry modules retain their defining routes across the real import cycle', () => {
  for (const name of [
    'World',
    'Payload',
    'Speed',
    'readAuthorityOriginalAttackRequest',
    'readAuthorityOriginalAttackCallback',
    'bindAuthorityOriginalSourceAttack',
    'requestAuthorityOriginalSourceAttack',
  ])
    assert.equal(typeof api[name], 'function', name)
  assert.equal(Object.hasOwn(api.Payload, 'requestReading'), false)
  assert.equal(Object.hasOwn(api.Payload, 'callbackReading'), false)
})
test('Source Attack invocation readers refuse forged inherited and Proxy tokens before any supplier', () => {
  let calls = 0
  const marker = new Error('unexpected supplier'),
    supplier = new Proxy(
      {},
      {
        get() {
          calls++
          throw marker
        },
        getPrototypeOf() {
          calls++
          throw marker
        },
        ownKeys() {
          calls++
          throw marker
        },
      },
    )
  const tokens = [
    {},
    Object.freeze({}),
    Object.create({}),
    new Proxy(
      {},
      {
        get() {
          calls++
          throw marker
        },
        getPrototypeOf() {
          calls++
          throw marker
        },
        ownKeys() {
          calls++
          throw marker
        },
      },
    ),
  ]
  for (let i = 0; i < tokens.length; i++)
    for (const name of ['readAuthorityOriginalAttackRequest', 'readAuthorityOriginalAttackCallback'])
      assert.throws(() => api[name](tokens[i], supplier, supplier, supplier), {
        code: 'UNSUPPORTED_ORIGINAL_ATTACK_PAYLOAD',
      })
  assert.equal(calls, 0)
})
test('constructing a numeric Attack payload does not admit a forged World or dispatch target draft suppliers', () => {
  let calls = 0
  const marker = new Error('unexpected supplier'),
    supplier = new Proxy(
      {},
      {
        get() {
          calls++
          throw marker
        },
        getPrototypeOf() {
          calls++
          throw marker
        },
        ownKeys() {
          calls++
          throw marker
        },
      },
    ),
    payload = new api.Payload(supplier)
  assert.throws(() => payload.request(supplier, 0, supplier))
  assert.throws(() => payload.stepSelected(supplier))
  assert.throws(() => api.readAuthorityOriginalSourceAttackInputOwners(supplier))
  assert.throws(() => api.readAuthorityOriginalSourceAttackNativeOwners(supplier, supplier))
  assert.equal(calls, 0)
})

test('Source Attack factory reader refuses forged inherited and Proxy Server before World or actor suppliers', () => {
  let calls = 0
  const marker = new Error('untrusted factory supplier'),
    supplier = new Proxy(
      {},
      {
        get() {
          calls++
          throw marker
        },
        getPrototypeOf() {
          calls++
          throw marker
        },
        ownKeys() {
          calls++
          throw marker
        },
      },
    )
  for (const server of [{}, Object.create(api.Server.prototype), supplier])
    assert.throws(
      () => api.readAuthorityOriginalSourceAttackFactoryOwners(server, supplier, supplier),
      /private|brand|member|receiver|Source Attack/i,
    )
  assert.equal(calls, 0)
})

test('Source Attack mutation callback refuses forged inherited and Proxy grants before any selected owner supplier', () => {
  let calls = 0
  const marker = new Error('untrusted mutation supplier'),
    supplier = new Proxy(
      {},
      {
        get() {
          calls++
          throw marker
        },
        getPrototypeOf() {
          calls++
          throw marker
        },
        ownKeys() {
          calls++
          throw marker
        },
      },
    )
  const tokens = [
    {},
    Object.create(null),
    Object.create(api.Payload.prototype),
    new Proxy(
      {},
      {
        get() {
          calls++
          throw marker
        },
        getPrototypeOf() {
          calls++
          throw marker
        },
        ownKeys() {
          calls++
          throw marker
        },
      },
    ),
  ]
  for (let i = 0; i < tokens.length; i++)
    assert.throws(() => api.assertAuthorityOriginalAttackMutationCallback(tokens[i], supplier, supplier, supplier), {
      code: 'UNSUPPORTED_ORIGINAL_ATTACK_PAYLOAD',
    })
  assert.equal(calls, 0)
})
test('Source Attack presentation requires the real private World and CurrentAid before actor Native or draft suppliers', () => {
  let calls = 0
  const marker = new Error('untrusted presentation supplier'),
    supplier = new Proxy(
      {},
      {
        get() {
          calls++
          throw marker
        },
        getPrototypeOf() {
          calls++
          throw marker
        },
        ownKeys() {
          calls++
          throw marker
        },
      },
    )
  for (const world of [{}, Object.create(api.World.prototype), supplier]) {
    assert.throws(() => api.stageAuthorityOriginalAttackWordPresentation(world, supplier, supplier, supplier))
    assert.throws(() => api.stageAuthorityOriginalAttackOffsetPresentation(world, supplier, supplier, supplier))
    assert.throws(() => api.peekAuthorityOriginalSourceAttackPose(world, supplier))
  }
  for (const aid of [{}, supplier])
    assert.throws(() => api.bindAuthorityOriginalCurrentAidAttackNative(aid, supplier, supplier, supplier, supplier))
  assert.equal(calls, 0)
})

test('Source Attack final metadata closes refuse forged private owners before every supplied operand', () => {
  let calls = 0
  const marker = new Error('metadata supplier must not run'),
    supplier = new Proxy(
      {},
      {
        get() {
          calls++
          throw marker
        },
        getPrototypeOf() {
          calls++
          throw marker
        },
        ownKeys() {
          calls++
          throw marker
        },
      },
    )
  for (const server of [{}, Object.create(api.Server.prototype), supplier])
    assert.throws(
      () => api.assertAuthorityOriginalSourceAttackFactoryMetadata(server, supplier, supplier),
      /private|brand|member|receiver|Source Attack/i,
    )
  for (const world of [{}, Object.create(api.World.prototype), supplier])
    assert.throws(
      () => api.assertAuthorityOriginalSourceAttackNativeMetadata(world, supplier),
      /private|brand|member|receiver|Source Attack/i,
    )
  assert.equal(calls, 0)
})

test('Source Native immutable peek refuses forged private services before World actor or draft suppliers', () => {
  let calls = 0
  const marker = new Error('Native peek supplier must not run'),
    supplier = new Proxy(
      {},
      {
        get() {
          calls++
          throw marker
        },
        getPrototypeOf() {
          calls++
          throw marker
        },
        ownKeys() {
          calls++
          throw marker
        },
      },
    )
  for (const owner of [{}, Object.create(api.Native.prototype), supplier])
    assert.throws(
      () => api.peekAuthorityOriginalAttackNativeActorState(owner, supplier, supplier, supplier),
      /private|brand|member|receiver|Source actor|Native/i,
    )
  assert.equal(calls, 0)
})

test('Source Attack physical pose readers reject forged private roles before coordinate or Source suppliers', () => {
  let calls = 0
  const marker = new Error('pose supplier must not run'),
    supplier = new Proxy(
      {},
      {
        get() {
          calls++
          throw marker
        },
        getPrototypeOf() {
          calls++
          throw marker
        },
        ownKeys() {
          calls++
          throw marker
        },
      },
    )
  for (const inputs of [{}, Object.create(api.Inputs.prototype), supplier]) {
    assert.throws(
      () => api.readAuthorityOriginalSourceAttackInputPhysicalPose(inputs, supplier, supplier, supplier, supplier),
      /private|brand|member|receiver|Source/i,
    )
    assert.throws(
      () => api.bindAuthorityOriginalSourceAttackInputPose(inputs, supplier, supplier),
      /private|brand|member|receiver|Source/i,
    )
  }
  for (const world of [{}, Object.create(api.World.prototype), supplier]) {
    assert.throws(
      () => api.readAuthorityOriginalSourceAttackPoseProjection(world, supplier, supplier, supplier),
      /private|brand|member|receiver|Source|world/i,
    )
    assert.throws(
      () => api.assertAuthorityOriginalSourceAttackInputPoseBinding(world, supplier, supplier, supplier),
      /private|brand|member|receiver|Source|world/i,
    )
  }
  for (const content of [{}, Object.freeze({ profile: 'source-npc-equipment-content-v1' }), supplier])
    assert.throws(
      () =>
        api.assertOriginalNpcEquipmentAttackActorPhysical(content, supplier, supplier, supplier, supplier, supplier),
      { code: 'UNSUPPORTED_ORIGINAL_NPC_EQUIPMENT_CONTENT' },
    )
  assert.equal(calls, 0)
})

test('Native mutation images require the actual private in-progress writer before token or draft suppliers', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw new Error('supplier')
      },
      getPrototypeOf() {
        calls++
        throw new Error('supplier')
      },
    },
  )
  for (const owner of [{}, Object.create(api.Native.prototype), supplier])
    assert.throws(
      () => api.readAuthorityOriginalAttackNativeCurrentMutation(owner, supplier, supplier, supplier),
      /private|brand|member|receiver|Native/i,
    )
  assert.equal(calls, 0)
})

test('Source input content binding metadata rejects forged private owners before actor content or world suppliers', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw new Error('supplier')
      },
      getPrototypeOf() {
        calls++
        throw new Error('supplier')
      },
    },
  )
  for (const owner of [{}, Object.create(api.Inputs.prototype), supplier])
    assert.throws(
      () => api.assertAuthorityOriginalSourceAttackInputContentBindings(owner, supplier, supplier, supplier, supplier),
      /private|brand|member|receiver|Source/i,
    )
  assert.equal(calls, 0)
})

test('Source active review and retained DATA entry points refuse forged private owners before every operand', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw new Error('supplier')
      },
      getPrototypeOf() {
        calls++
        throw new Error('supplier')
      },
      ownKeys() {
        calls++
        throw new Error('supplier')
      },
    },
  )
  for (const owner of [{}, Object.create(api.Inputs.prototype), supplier]) {
    assert.throws(
      () => api.withAuthorityOriginalSourceAttackActiveInputs(owner, supplier, supplier, supplier),
      /private|brand|member|receiver|Source/i,
    )
    assert.throws(
      () => api.captureAuthorityOriginalSourceAttackPlanningData(owner, supplier, supplier),
      /private|brand|member|receiver|Source/i,
    )
    assert.throws(
      () => api.assertAuthorityOriginalSourceAttackPlanningData(owner, supplier, supplier, supplier),
      /private|brand|member|receiver|Source/i,
    )
  }
  assert.equal(calls, 0)
})

test('Source common Work stamps reject forged World owners before Payload scheduler or draft suppliers', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier')
      },
      ownKeys() {
        calls++
        throw Error('supplier')
      },
    },
  )
  for (const world of [{}, Object.create(api.World.prototype), supplier]) {
    assert.throws(
      () => api.captureAuthorityOriginalAttackWorldWork(world, supplier, supplier, supplier),
      /private|brand|member|receiver|World/i,
    )
    assert.throws(
      () => api.assertAuthorityOriginalAttackWorldWork(world, supplier, supplier, supplier, supplier, false),
      /private|brand|member|receiver|World/i,
    )
    assert.throws(
      () => api.releaseAuthorityOriginalAttackWorldWork(world, supplier),
      /private|brand|member|receiver|World/i,
    )
  }
  assert.equal(calls, 0)
})
test('Source Payload Work capture requires an actual selected callback and rejects forged retained stamps before suppliers', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier')
      },
      ownKeys() {
        calls++
        throw Error('supplier')
      },
    },
  )
  for (const cap of [{}, Object.create(api.Payload.prototype), supplier]) {
    assert.throws(() => api.captureAuthorityOriginalAttackPayloadPlanningWork(cap, supplier, supplier, supplier), {
      code: 'UNSUPPORTED_ORIGINAL_ATTACK_PAYLOAD',
    })
    assert.throws(
      () => api.assertAuthorityOriginalAttackPayloadPlanningWork(cap, supplier, supplier, supplier, false),
      { code: 'UNSUPPORTED_ORIGINAL_ATTACK_PAYLOAD' },
    )
    api.releaseAuthorityOriginalAttackPayloadPlanningWork(cap)
  }
  assert.equal(calls, 0)
})
test('Source Native retained Work and lazy planning readers reject forged owners before every Source operand', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier')
      },
      ownKeys() {
        calls++
        throw Error('supplier')
      },
    },
  )
  for (const owner of [{}, Object.create(api.Native.prototype), supplier]) {
    assert.throws(
      () => api.readAuthorityOriginalAttackNativeActivePlanning(owner, supplier),
      /private|brand|member|receiver|Native/i,
    )
    assert.throws(
      () => api.assertAuthorityOriginalAttackNativePlanningData(owner, supplier, supplier, 'pre-motion'),
      /private|brand|member|receiver|Native/i,
    )
    assert.throws(
      () => api.readAuthorityOriginalAttackNativePlanningActorTerms(owner, supplier, supplier),
      /private|brand|member|receiver|Native/i,
    )
    assert.throws(
      () => api.readAuthorityOriginalAttackNativePlanningEquipmentTerms(owner, supplier, 1004, supplier),
      /private|brand|member|receiver|Native/i,
    )
    assert.throws(
      () => api.readAuthorityOriginalAttackNativePlanningDiagnostics(owner),
      /private|brand|member|receiver|Native/i,
    )
  }
  assert.equal(calls, 0)
})

test('Native artwork supplements reject forged CurrentAid owners before Native capture or draft suppliers', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier')
      },
      ownKeys() {
        calls++
        throw Error('supplier')
      },
    },
  )
  for (const owner of [{}, Object.create(api.CurrentAid.prototype), supplier]) {
    assert.throws(
      () => api.captureAuthorityOriginalCurrentAidAttackPlanningState(owner, supplier, supplier, supplier),
      /private|brand|member|receiver|AID/i,
    )
    assert.throws(
      () =>
        api.assertAuthorityOriginalCurrentAidAttackPlanningBeforeEngineUndo(
          supplier,
          owner,
          supplier,
          supplier,
          supplier,
        ),
      /private|brand|member|receiver|AID|artwork/i,
    )
    assert.throws(
      () => api.readAuthorityOriginalCurrentAidPlanningCaptureCount(owner),
      /private|brand|member|receiver|AID/i,
    )
    assert.throws(
      () =>
        api.assertAuthorityOriginalCurrentAidAttackPlanningState(
          supplier,
          owner,
          supplier,
          supplier,
          supplier,
          'pre-motion',
        ),
      /private|brand|member|receiver|AID|artwork/i,
    )
  }
  assert.equal(calls, 0)
})
test('Native planning candidate readers reject forged owners before state Source or phase suppliers', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier')
      },
      ownKeys() {
        calls++
        throw Error('supplier')
      },
    },
  )
  for (const owner of [{}, Object.create(api.Native.prototype), supplier]) {
    assert.throws(
      () => api.readAuthorityOriginalAttackNativePlanningActorState(owner, supplier, supplier),
      /private|brand|member|receiver|Native/i,
    )
    assert.throws(
      () =>
        api.assertAuthorityOriginalAttackNativePlanningActorState(owner, supplier, supplier, supplier, 'pre-motion'),
      /private|brand|member|receiver|Native/i,
    )
  }
  assert.equal(calls, 0)
})

test('canonical planning held DATA refuses forged Ownership before raw actor or draft suppliers', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier')
      },
      ownKeys() {
        calls++
        throw Error('supplier')
      },
    },
  )
  for (const owner of [{}, Object.create(api.Ownership.prototype), supplier])
    assert.throws(
      () => api.readInventoryNativePlanningHeld(owner, supplier, supplier, supplier),
      /private|brand|member|receiver/i,
    )
  assert.equal(calls, 0)
})
test('Native planning Source content tuples refuse forged Input before World or Native suppliers', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier')
      },
      ownKeys() {
        calls++
        throw Error('supplier')
      },
    },
  )
  for (const owner of [{}, Object.create(api.Inputs.prototype), supplier])
    assert.throws(
      () => api.readAuthorityOriginalSourceAttackInputPlanningContent(owner, supplier, supplier),
      /private|brand|member|receiver|Source/i,
    )
  assert.equal(calls, 0)
})
test('complete planner input capture refuses forged Native before source canonical or resource suppliers', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier')
      },
      ownKeys() {
        calls++
        throw Error('supplier')
      },
    },
  )
  for (const owner of [{}, Object.create(api.Native.prototype), supplier])
    assert.throws(
      () => api.captureAuthorityOriginalAttackPlannerInputs(owner, supplier, supplier),
      /private|brand|member|receiver|Native/i,
    )
  assert.equal(calls, 0)
})

test('Native planning service entry points retain defining owners across the real Server World import cycle', () => {
  for (const name of [
    'captureAuthorityServerAttackPlanningServices',
    'assertAuthorityServerAttackPlanningServices',
    'readAuthorityServerAttackPlanningServices',
    'disposeAuthorityServerAttackPlanningServices',
    'readAuthorityServerAttackPlanningServiceCount',
    'readAuthorityOriginalAttackPlanningOwners',
    'captureAuthorityOriginalAttackPlanningServices',
    'readAuthorityOriginalAttackNativePlanningWorldServices',
  ])
    assert.equal(typeof api[name], 'function', name)
})
test('Native Server planning factory refuses foreign receivers before Native capture draft or header suppliers', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier called')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier called')
      },
      ownKeys() {
        calls++
        throw Error('supplier called')
      },
    },
  )
  for (const server of [{}, Object.create(api.Server.prototype)]) {
    assert.throws(() => api.captureAuthorityServerAttackPlanningServices(server, supplier, supplier, supplier))
    assert.throws(() =>
      api.assertAuthorityServerAttackPlanningServices(
        server,
        { profile: 'authority-server-native-attack-planning-v1', version: 1 },
        supplier,
        supplier,
        supplier,
        'pre-motion',
      ),
    )
    assert.throws(() => api.readAuthorityServerAttackPlanningServices(server, {}, supplier, supplier, supplier))
  }
  assert.equal(calls, 0)
})
test('Native World planning bridge refuses a forged World before Native or server suppliers', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier called')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier called')
      },
      ownKeys() {
        calls++
        throw Error('supplier called')
      },
    },
  )
  for (const world of [{}, Object.create(api.World.prototype)]) {
    assert.throws(() => api.readAuthorityOriginalAttackPlanningOwners(world, supplier))
    assert.throws(() => api.captureAuthorityOriginalAttackPlanningServices(world, supplier, supplier, supplier))
  }
  assert.equal(calls, 0)
})
test('Native service acquisition refuses an inherited Native before capture or draft suppliers', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier called')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier called')
      },
      ownKeys() {
        calls++
        throw Error('supplier called')
      },
    },
  )
  for (const native of [{}, Object.create(api.Native.prototype)])
    assert.throws(() => api.readAuthorityOriginalAttackNativePlanningWorldServices(native, supplier, supplier))
  assert.equal(calls, 0)
})

test('Native complete planning image authenticates Native before capture draft or PC suppliers', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier called')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier called')
      },
      ownKeys() {
        calls++
        throw Error('supplier called')
      },
    },
  )
  for (const native of [{}, Object.create(api.Native.prototype)])
    assert.throws(() => api.captureAuthorityOriginalAttackPlanningImage(native, supplier, supplier))
  assert.equal(calls, 0)
})
test('Native World search rejects forged World before request image or budget suppliers', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier called')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier called')
      },
      ownKeys() {
        calls++
        throw Error('supplier called')
      },
    },
  )
  for (const world of [{}, Object.create(api.World.prototype)])
    assert.throws(() => api.searchAuthorityOriginalAttackNativePath(world, supplier, supplier, supplier, supplier))
  assert.equal(calls, 0)
})
test('Native retained world-service assertion refuses forged Native before phase or draft suppliers', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier called')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier called')
      },
      ownKeys() {
        calls++
        throw Error('supplier called')
      },
    },
  )
  for (const native of [{}, Object.create(api.Native.prototype)])
    assert.throws(() =>
      api.assertAuthorityOriginalAttackNativePlanningWorldServices(native, supplier, supplier, supplier),
    )
  assert.equal(calls, 0)
})
test('PC planning inner-undo bridge requires genuine PC owner before Native or Script suppliers', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier called')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier called')
      },
      ownKeys() {
        calls++
        throw Error('supplier called')
      },
    },
  )
  for (const pc of [{}, Object.create(api.PcMotion.prototype)])
    assert.throws(() =>
      api.assertAuthorityOriginalPcMotionPlanningBeforeEngineUndo(supplier, pc, supplier, supplier, supplier, supplier),
    )
  assert.equal(calls, 0)
})
test('Social planning inner-undo bridge requires genuine Social owner before Native or Script suppliers', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier called')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier called')
      },
      ownKeys() {
        calls++
        throw Error('supplier called')
      },
    },
  )
  for (const social of [{}, Object.create(api.Social.prototype)])
    assert.throws(() =>
      api.assertOriginalSocialPlanningBeforeEngineUndo(social, supplier, supplier, supplier, supplier, supplier),
    )
  assert.equal(calls, 0)
})

test('Native Ground capture requires genuine Ground before population Native AID or Script suppliers', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier called')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier called')
      },
      ownKeys() {
        calls++
        throw Error('supplier called')
      },
    },
  )
  for (const ground of [{}, Object.create(api.Ground.prototype)]) {
    assert.throws(() =>
      api.captureAuthoritySourceGroundPlanningImageForAttack(ground, supplier, supplier, supplier, supplier, supplier),
    )
    assert.throws(() => api.assertAuthoritySourceGroundPlanningCurrentAidProvider(ground, supplier))
  }
  assert.equal(calls, 0)
})
test('Native Ground phase metadata refuses forged Native before capture state or draft suppliers', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier called')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier called')
      },
      ownKeys() {
        calls++
        throw Error('supplier called')
      },
    },
  )
  for (const native of [{}, Object.create(api.Native.prototype)])
    assert.throws(() => api.readAuthorityOriginalAttackNativePlanningGroundPhase(native, supplier, supplier, supplier))
  assert.equal(calls, 0)
})

test('Native no-route action stop authenticates World before Native capture or draft suppliers', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier called')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier called')
      },
      ownKeys() {
        calls++
        throw Error('supplier called')
      },
    },
  )
  for (const world of [{}, Object.create(api.World.prototype)])
    assert.throws(() => api.stopAuthorityOriginalAttackAction(world, supplier, supplier, supplier))
  assert.equal(calls, 0)
})

test('Native committed budget inspection requires genuine World before Native suppliers', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier called')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier called')
      },
      ownKeys() {
        calls++
        throw Error('supplier called')
      },
    },
  )
  for (const world of [{}, Object.create(api.World.prototype)])
    assert.throws(() => api.readAuthorityOriginalAttackSearchBudget(world, supplier))
  assert.equal(calls, 0)
})

test('Native pathPause mode read authenticates World before Native capture or draft suppliers', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier called')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier called')
      },
      ownKeys() {
        calls++
        throw Error('supplier called')
      },
    },
  )
  for (const world of [{}, Object.create(api.World.prototype)])
    assert.throws(() => api.readAuthorityOriginalAttackActionMode(world, supplier, supplier, supplier))
  assert.equal(calls, 0)
})

test('Native processing-mode read authenticates actual World before Native capture or draft suppliers', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier called')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier called')
      },
      ownKeys() {
        calls++
        throw Error('supplier called')
      },
    },
  )
  for (const world of [{}, Object.create(api.World.prototype)])
    assert.throws(() => api.readAuthorityOriginalAttackProcessingMode(world, supplier, supplier, supplier))
  assert.equal(calls, 0)
})

test('Native Scenery policy entry points retain defining owners across the actual import cycle', () => {
  for (const name of [
    'assertAuthorityOriginalSourceAttackSceneryGoalPolicy',
    'assertAuthorityOriginalAttackNativePlanningSceneryGoalPolicy',
    'assertAuthorityServerAttackPlanningSceneryGoalPolicy',
  ])
    assert.equal(typeof api[name], 'function', name)
})
test('Native Scenery policies refuse forged owner and capsule tuples before any supplied service', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier called')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier called')
      },
      ownKeys() {
        calls++
        throw Error('supplier called')
      },
    },
  )
  for (const server of [{}, Object.create(api.Server.prototype)])
    assert.throws(() =>
      api.assertAuthorityServerAttackPlanningSceneryGoalPolicy(server, {}, supplier, supplier, supplier, 'pre-motion'),
    )
  for (const world of [{}, Object.create(api.World.prototype)])
    assert.throws(() => api.assertAuthorityOriginalSourceAttackSceneryGoalPolicy(world, supplier))
  for (const native of [{}, Object.create(api.Native.prototype)])
    assert.throws(() =>
      api.assertAuthorityOriginalAttackNativePlanningSceneryGoalPolicy(native, {}, supplier, 'outer-undo'),
    )
  assert.equal(calls, 0)
})

test('Native shared ray and path image rejects forged owners and receipts before query suppliers', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier called')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier called')
      },
      ownKeys() {
        calls++
        throw Error('supplier called')
      },
    },
  )
  for (const owner of [{}, Object.create(api.Native.prototype)])
    assert.throws(() => api.readAuthorityOriginalAttackNativePlanningWorldImage(owner, supplier, supplier))
  for (const receipt of [{}, Object.freeze({ profile: 'native-ray-image-v1' }), supplier])
    assert.throws(() => api.queryAuthorityOriginalAttackRayGround(receipt, supplier, supplier, supplier, supplier, 3))
  assert.equal(calls, 0)
})

test('Native ray scalar reads and complete review reject forged tuples before object or field suppliers', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier called')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier called')
      },
      ownKeys() {
        calls++
        throw Error('supplier called')
      },
    },
  )
  for (const receipt of [{}, supplier]) {
    assert.throws(() =>
      api.readAuthorityOriginalAttackRayFact(receipt, supplier, supplier, supplier, supplier, 'spell'),
    )
    assert.throws(() => api.assertAuthorityOriginalAttackRayImage(receipt, supplier, supplier, supplier))
  }
  assert.equal(calls, 0)
})

test('Native equipment-set reads require the real active body before any capture draft or instance supplier', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier called')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier called')
      },
      ownKeys() {
        calls++
        throw Error('supplier called')
      },
    },
  )
  for (const owner of [{}, Object.create(api.Native.prototype), supplier]) {
    assert.throws(() => api.readAuthorityOriginalAttackNativePlanningEquipmentSetTerms(owner, supplier, supplier))
  }
  assert.equal(calls, 0)
})

test('Native scenery image ports reject forged tuples before handles coordinates or direction suppliers', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier called')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier called')
      },
      ownKeys() {
        calls++
        throw Error('supplier called')
      },
    },
  )
  for (const image of [{}, supplier]) {
    assert.throws(() => api.queryAuthorityOriginalAttackSceneryGround(image, supplier, supplier, supplier, supplier, 1))
    assert.throws(() => api.readAuthorityOriginalAttackSceneryFact(image, supplier, supplier, supplier, supplier))
    assert.throws(() =>
      api.stepAuthorityOriginalAttackSceneryLocation(image, supplier, supplier, supplier, supplier, supplier),
    )
    assert.throws(() =>
      api.assertAuthorityOriginalAttackSceneryImage(image, supplier, supplier, supplier, supplier, supplier),
    )
  }
  assert.equal(calls, 0)
})

test('Native scenery capture rejects forged owners before capture or draft suppliers', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier called')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier called')
      },
    },
  )
  for (const owner of [{}, Object.create(api.Native.prototype), supplier])
    assert.throws(() => api.captureAuthorityOriginalAttackSceneryPlanningImage(owner, supplier, supplier))
  assert.equal(calls, 0)
})

test('Native collision capture and facet ports reject forged capabilities before suppliers', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier called')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier called')
      },
      ownKeys() {
        calls++
        throw Error('supplier called')
      },
    },
  )
  for (const owner of [{}, Object.create(api.Native.prototype), supplier])
    assert.throws(() => api.captureAuthorityOriginalAttackCollisionPlanningImage(owner, supplier, supplier))
  for (const image of [{}, supplier]) {
    assert.throws(() =>
      api.queryAuthorityOriginalAttackCollisionGround(image, supplier, supplier, supplier, supplier, 3),
    )
    assert.throws(() =>
      api.readAuthorityOriginalAttackCollisionFact(image, supplier, supplier, supplier, supplier, 'spell'),
    )
  }
  assert.equal(calls, 0)
})

test('Native movement term reads reject forged owners before capture draft or field suppliers', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier called')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier called')
      },
    },
  )
  for (const owner of [{}, Object.create(api.Native.prototype), supplier])
    assert.throws(() => api.readAuthorityOriginalAttackNativePlanningMovementTerms(owner, supplier, supplier))
  assert.equal(calls, 0)
})

test('Native motion content bridge rejects forged Worlds before Native draft or content suppliers', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier called')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier called')
      },
    },
  )
  for (const owner of [{}, Object.create(api.World.prototype), supplier])
    assert.throws(() => api.readAuthorityOriginalAttackMotionContent(owner, supplier, supplier, supplier))
  assert.equal(calls, 0)
})
test('bound Source motion content rejects forged capabilities before World Input or word suppliers', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier called')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier called')
      },
    },
  )
  for (const owner of [{}, Object.create(null), supplier]) {
    assert.throws(() => api.assertOriginalSourceAttackMotionContentPlanningMetadata(owner, supplier, supplier))
    assert.throws(() => api.readBoundOriginalSourceAttackMotionClip(owner, supplier, supplier, supplier))
  }
  assert.equal(calls, 0)
})

test('Native next-tile factories and queries reject forged capabilities before operand suppliers', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier called')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier called')
      },
    },
  )
  for (const owner of [{}, Object.create(api.Native.prototype), supplier])
    assert.throws(() => api.captureAuthorityOriginalAttackNextTilePlanningImage(owner, supplier, supplier))
  for (const image of [{}, Object.create(null), supplier])
    assert.throws(() =>
      api.queryAuthorityOriginalAttackNextTileGround(image, supplier, supplier, supplier, supplier, 0x20000),
    )
  assert.equal(calls, 0)
})

test('fixed Source movement reader rejects forged and unpaired Input bodies before field suppliers', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier called')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier called')
      },
    },
  )
  for (const owner of [{}, Object.create(api.Inputs.prototype), supplier])
    assert.throws(() =>
      api.readAuthorityOriginalSourceAttackMovementTerms(owner, supplier, supplier, supplier, supplier),
    )
  assert.equal(calls, 0)
})

test('Native frame invalidation and public pose reject forged World and Native before supplier access', () => {
  let calls = 0
  const foreign = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier')
      },
    },
  )
  for (const owner of [{}, Object.create(api.World.prototype)]) {
    assert.throws(() => api.stageAuthorityOriginalAttackFrameInvalidation(owner, foreign, foreign, foreign))
    assert.throws(() => api.readAuthorityOriginalSourceAttackPublicPose(owner))
  }
  for (const owner of [{}, Object.create(api.Native.prototype)])
    assert.throws(() => api.readAuthorityOriginalAttackNativeFramePresentationClaim(owner, foreign, foreign, foreign))
  assert.equal(calls, 0)
})

test('PC combat ART metadata rejects forged World owners before Native callback AID or byte suppliers', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('unexpected PC supplier')
      },
      getPrototypeOf() {
        calls++
        throw Error('unexpected PC supplier')
      },
    },
  )
  for (const world of [{}, Object.create(api.World.prototype), supplier])
    assert.throws(() => api.readAuthorityOriginalSourcePcCombatArt(world, supplier, supplier, supplier, supplier))
  assert.equal(calls, 0)
})

test('PC combat word writers and transient claims reject forged Worlds before Native draft or source suppliers', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('unexpected PC writer supplier')
      },
      getPrototypeOf() {
        calls++
        throw Error('unexpected PC writer supplier')
      },
    },
  )
  for (const world of [{}, Object.create(api.World.prototype), supplier]) {
    assert.throws(() => api.stageAuthorityOriginalSourcePcCombatWord(world, supplier, supplier, supplier, supplier))
    assert.throws(() => api.readAuthorityOriginalSourcePcAidWriteClaim(world, supplier, supplier, supplier, supplier))
  }
  assert.equal(calls, 0)
})

test('projectile submission routes reject forged World and Payload before draft reference or goal suppliers', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('unexpected projectile supplier')
      },
      getPrototypeOf() {
        calls++
        throw Error('unexpected projectile supplier')
      },
    },
  )
  for (const world of [{}, Object.create(api.World.prototype), supplier]) {
    assert.throws(() =>
      api.registerAuthorityOriginalSourceProjectile(world, supplier, supplier, supplier, supplier, supplier),
    )
    assert.throws(() =>
      api.readAuthorityOriginalSourceProjectileSubmission(world, supplier, supplier, supplier, supplier, supplier),
    )
  }
  for (const payload of [{}, Object.create(api.Payload.prototype), supplier]) {
    assert.throws(() =>
      api.readAuthorityOriginalProjectileRegistration(payload, supplier, supplier, supplier, supplier, supplier, false),
    )
    assert.throws(() =>
      api.readAuthorityOriginalProjectileRegistration(payload, supplier, supplier, supplier, supplier, supplier, true),
    )
  }
  assert.equal(calls, 0)
})

test('completed release inspection rejects forged Native and World roles before draft or binding suppliers', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('unexpected completed-release supplier')
      },
      getPrototypeOf() {
        calls++
        throw Error('unexpected completed-release supplier')
      },
    },
  )
  for (const native of [{}, Object.create(api.Native.prototype), supplier]) {
    assert.throws(() => api.readAuthorityOriginalAttackNativeReleaseReading(native, supplier, supplier))
  }
  assert.equal(calls, 0)
})

test('Native projectile registration and renewal entry points reject forged roles before candidate draft or source suppliers', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('unexpected projectile registration supplier')
      },
      getPrototypeOf() {
        calls++
        throw Error('unexpected projectile registration supplier')
      },
    },
  )
  for (const world of [{}, Object.create(api.World.prototype), supplier]) {
    assert.throws(() => api.prepareAuthorityOriginalProjectileRegistration(world, supplier, supplier, supplier))
    assert.throws(() => api.readAuthorityOriginalProjectileRegistrationWorld(world, supplier, supplier, supplier))
    assert.throws(() => api.prepareAuthorityOriginalProjectileBindings(world, supplier, supplier, supplier))
    assert.throws(() =>
      api.assertAuthorityOriginalProjectileAidRegistration(world, supplier, supplier, supplier, supplier),
    )
    assert.throws(() =>
      api.assertAuthorityOriginalProjectileMotionRegistration(world, supplier, supplier, supplier, supplier),
    )
    assert.throws(() =>
      api.assertAuthorityOriginalProjectilePlanningRegistration(world, supplier, supplier, supplier, supplier),
    )
  }
  for (const payload of [{}, Object.create(api.Payload.prototype), supplier])
    assert.throws(() =>
      api.prepareAuthorityOriginalAttackProjectileRegistrationPins(payload, supplier, supplier, supplier, supplier),
    )
  for (const native of [{}, Object.create(api.Native.prototype), supplier]) {
    assert.throws(() => api.readAuthorityOriginalAttackNativeFinalizedRelease(native, supplier, supplier))
    assert.throws(() =>
      api.bindAuthorityOriginalAttackNativeProjectileGroundRewind(
        native,
        supplier,
        supplier,
        supplier,
        supplier,
        supplier,
        supplier,
      ),
    )
  }
  assert.equal(calls, 0)
})

test('projectile flight observation rejects forged World before Native or draft suppliers', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('unexpected flight supplier')
      },
      getPrototypeOf() {
        calls++
        throw Error('unexpected flight supplier')
      },
    },
  )
  for (const world of [{}, Object.create(api.World.prototype), supplier])
    assert.throws(() => api.readAuthorityOriginalProjectileFlightStatus(world, supplier, supplier))
  assert.equal(calls, 0)
})

test('external cleanup cannot be authorized by a public phase image or an unpaired Payload', () => {
  let calls = 0
  const supplier = new Proxy(
      {},
      {
        get() {
          calls++
          throw Error('foreign cleanup supplier')
        },
      },
    ),
    payload = new api.Payload(supplier)
  for (const owner of [Object.create(api.Payload.prototype), payload]) {
    assert.throws(() => api.Payload.prototype.assertExternalCleanupCallback.call(owner, supplier))
    assert.throws(() => api.Payload.prototype.assertMutationOperation.call(owner, supplier))
  }
  assert.equal(calls, 0)
})

test('Native restore rejects forged private owners before generation image placement or ART suppliers', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier')
      },
      ownKeys() {
        calls++
        throw Error('keys')
      },
      getPrototypeOf() {
        calls++
        throw Error('prototype')
      },
    },
  )
  for (const owner of [{}, Object.create(api.Native.prototype), supplier]) {
    assert.throws(() => api.prepareAuthorityOriginalAttackNativeRestore(owner, supplier, supplier, supplier, supplier))
    assert.throws(() => api.readAuthorityOriginalAttackNativeRestorePhysicalPose(owner, supplier, supplier))
  }
  for (const world of [{}, Object.create(api.World.prototype), supplier])
    assert.throws(() => api.readAuthorityOriginalSourceAttackRestoreOwners(world, supplier))
  assert.equal(calls, 0)
})

test('native attack restore routes reject forged owners before Source image generation budget or draft suppliers', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier')
      },
      ownKeys() {
        calls++
        throw Error('keys')
      },
      getPrototypeOf() {
        calls++
        throw Error('prototype')
      },
    },
  )
  for (const world of [{}, Object.create(api.World.prototype), supplier]) {
    assert.throws(() => api.prepareAuthorityOriginalNativeAttackRestore(world, supplier, supplier, supplier, supplier))
    assert.throws(() => api.readAuthorityOriginalNativeAttackRestore(world, supplier, supplier, supplier))
    assert.throws(() => api.readAuthorityOriginalAttackPayloadRestore(world, supplier, supplier, supplier))
  }
  for (const owner of [{}, Object.create(api.Payload.prototype), supplier])
    assert.throws(() => api.prepareAuthorityOriginalAttackPayloadRestore(owner, supplier))
  const detached = new api.Payload(supplier)
  assert.throws(() => api.prepareAuthorityOriginalAttackPayloadRestore(detached, supplier))
  assert.equal(calls, 0)
})

test('native roster restoration refuses forged World and presentation owners before supplied state', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier')
      },
      ownKeys() {
        calls++
        throw Error('keys')
      },
      getPrototypeOf() {
        calls++
        throw Error('prototype')
      },
    },
  )
  for (const world of [{}, Object.create(api.World.prototype), supplier]) {
    assert.throws(() =>
      api.prepareAuthorityOriginalNativeCombatRestore(world, supplier, supplier, supplier, supplier, supplier),
    )
    assert.throws(() => api.readAuthorityOriginalNativeCombatRestoreState(world, supplier, supplier, 'installed'))
  }
  for (const owner of [{}, Object.create(api.Pool.prototype), supplier])
    assert.throws(() => api.Pool.prototype.assertNativeDamageRestore.call(owner, supplier, supplier, supplier))
  assert.equal(calls, 0)
})

test('native damage overlay restore reads require actual World before generation or supplied image', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier')
      },
      ownKeys() {
        calls++
        throw Error('keys')
      },
      getPrototypeOf() {
        calls++
        throw Error('prototype')
      },
    },
  )
  for (const world of [{}, Object.create(api.World.prototype), supplier]) {
    assert.throws(() => api.readAuthorityOriginalDamageOverlayRestore(world, supplier, supplier, supplier, supplier))
    assert.throws(() => api.readAuthorityOriginalNativePcAidRestore(world, supplier, supplier, supplier))
    assert.throws(() => api.readAuthorityOriginalNativePcMotionRestore(world, supplier, supplier, supplier))
    assert.throws(() => api.publishAuthorityOriginalDamageOverlayRestore(world, supplier, supplier, supplier))
  }
  for (const owner of [{}, Object.create(api.Pool.prototype), supplier])
    assert.throws(() => api.Pool.prototype.prepareCurrentWordRestore.call(owner, supplier, supplier, supplier))
  for (const owner of [{}, Object.create(api.PcMotion.prototype), supplier]) {
    assert.throws(() => api.PcMotion.prototype.nativeCheckpointSnapshot.call(owner, supplier, supplier))
    assert.throws(() => api.PcMotion.prototype.prepareNativeRestoreBinding.call(owner, supplier, supplier))
  }
  for (const owner of [{}, Object.create(api.CurrentAid.prototype), supplier]) {
    assert.throws(() => api.CurrentAid.prototype.nativePcAidState.call(owner, supplier, supplier))
    assert.throws(() => api.CurrentAid.prototype.nativePcAidRestoreState.call(owner, supplier, supplier))
  }
  assert.equal(calls, 0)
})

test('Native modifier registration requires the genuine World before every supplied operand', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier')
      },
    },
  )
  for (const world of [{}, Object.create(api.World.prototype), supplier])
    assert.throws(
      () => api.assertAuthorityOriginalProjectileModifierRegistration(world, supplier, supplier, supplier, supplier),
      /private|brand|member|receiver|World/i,
    )
  assert.equal(calls, 0)
})

test('declared NPC target metadata requires the genuine Server before target or World suppliers', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('target supplier')
      },
      getPrototypeOf() {
        calls++
        throw Error('target supplier')
      },
      ownKeys() {
        calls++
        throw Error('target supplier')
      },
    },
  )
  for (const server of [{}, Object.create(api.Server.prototype), supplier])
    assert.throws(
      () => api.readAuthorityOriginalSourceAttackTargetMetadata(server, supplier, supplier, supplier),
      /private|brand|member|receiver|Source/i,
    )
  assert.equal(calls, 0)
})
test('declared NPC target inputs require the genuine World before input or target suppliers', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('target supplier')
      },
      getPrototypeOf() {
        calls++
        throw Error('target supplier')
      },
      ownKeys() {
        calls++
        throw Error('target supplier')
      },
    },
  )
  for (const world of [{}, Object.create(api.World.prototype), supplier])
    assert.throws(
      () => api.readAuthorityOriginalSourceAttackTargetInputMetadata(world, supplier, supplier),
      /private|brand|member|receiver|World/i,
    )
  assert.equal(calls, 0)
})

test('NPC target PC-leader reads require the genuine World before Native target or draft suppliers', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier')
      },
      ownKeys() {
        calls++
        throw Error('supplier')
      },
    },
  )
  for (const world of [{}, Object.create(api.World.prototype), supplier])
    assert.throws(
      () => api.readAuthorityOriginalSourceAttackTargetPcLeader(world, supplier, supplier, supplier),
      /private|brand|member|receiver|World/i,
    )
  assert.equal(calls, 0)
})

test('native local move requests and admission reject forged World before every operand supplier', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier')
      },
      ownKeys() {
        calls++
        throw Error('supplier')
      },
    },
  )
  for (const world of [{}, Object.create(api.World.prototype), supplier]) {
    assert.throws(() => api.requestAuthorityOriginalSourceMove(world, supplier, supplier, supplier, supplier))
    assert.throws(() => api.readAuthorityOriginalSourceMoveAdmission(world, supplier, supplier))
  }
  assert.equal(calls, 0)
})
test('native move Payload entry requires a paired private owner before LOCATION value or draft reads', () => {
  let calls = 0
  const supplier = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier')
      },
      ownKeys() {
        calls++
        throw Error('supplier')
      },
    },
  )
  for (const payload of [{}, Object.create(api.Payload.prototype), supplier, new api.Payload(supplier)])
    assert.throws(() => api.Payload.prototype.requestMovement.call(payload, supplier, supplier, supplier))
  assert.equal(calls, 0)
})

test('NPC impact flag enrollment reads and writes authenticate private owners before foreign operand suppliers', () => {
  let calls = 0
  const foreign = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('foreign supplier')
      },
      getPrototypeOf() {
        calls++
        throw Error('foreign supplier')
      },
      ownKeys() {
        calls++
        throw Error('foreign supplier')
      },
    },
  )
  for (const world of [{}, Object.create(api.World.prototype), foreign]) {
    assert.throws(() => api.readAuthorityOriginalNpcImpactSocialEnrollment(world, foreign))
    assert.throws(() => api.readAuthorityOriginalNpcImpactFlagClaim(world, foreign, foreign, foreign))
    assert.throws(() => api.readAuthorityOriginalSourceNpcImpactFlags(world, foreign, foreign, foreign))
  }
  for (const social of [{}, Object.create(api.Social.prototype), foreign]) {
    assert.throws(() => api.bindOriginalSocialNpcImpactWorld(social, foreign))
    assert.throws(() => api.readOriginalSocialNpcImpactFlags(social, foreign, foreign, foreign))
    assert.throws(() => api.stageOriginalSocialNpcImpactFlags(social, foreign, foreign, foreign))
  }
  for (const server of [{}, Object.create(api.Server.prototype), foreign])
    assert.throws(() => api.findAuthorityOriginalSourceAttackTargetMetadata(server, foreign, foreign, foreign))
  assert.equal(calls, 0)
})

test('native damage actor ownership rejects forged Worlds before pool actor or effect suppliers', () => {
  let reads = 0
  const foreign = new Proxy(
    {},
    {
      get() {
        reads++
        throw Error('foreign damage supplier')
      },
      getOwnPropertyDescriptor() {
        reads++
        throw Error('foreign damage descriptor')
      },
    },
  )
  for (const world of [{}, Object.create(api.World.prototype)])
    assert.throws(() =>
      api.assertAuthorityOriginalDamageOverlayActor(
        world,
        foreign,
        foreign,
        foreign,
        foreign,
        foreign,
        foreign,
        foreign,
      ),
    )
  assert.equal(reads, 0)
})

test('combined projectile word tape requires its actual sealed actor receipt before touching supplied data', () => {
  let reads = 0
  const foreign = new Proxy(
    {},
    {
      get() {
        reads++
        throw Error('foreign actor frame supplier')
      },
      getOwnPropertyDescriptor() {
        reads++
        throw Error('foreign actor frame descriptor')
      },
      getPrototypeOf() {
        reads++
        throw Error('foreign actor frame prototype')
      },
    },
  )
  for (const owner of [{}, Object.create(api.ActorAnimation.prototype), foreign])
    assert.throws(() => api.readAuthorityOriginalActorWordInvalidations(owner, foreign, foreign, foreign))
  const world = {},
    owner = new api.ActorAnimation(world)
  Object.defineProperty(owner, 'readSourceWordInvalidations', {
    value() {
      throw Error('public reader shadow')
    },
  })
  assert.throws(
    () => api.readAuthorityOriginalActorWordInvalidations(owner, {}, foreign, foreign),
    /actual actor animation World/,
  )
  assert.throws(
    () => api.readAuthorityOriginalActorWordInvalidations(owner, world, foreign, foreign),
    /actual sealed actor receipt/,
  )
  assert.equal(reads, 0)
})
test('combined projectile pose tape rejects forged owners and receipts before offset or actor suppliers', () => {
  let reads = 0
  const foreign = new Proxy(
    {},
    {
      get() {
        reads++
        throw Error('foreign pose supplier')
      },
      getOwnPropertyDescriptor() {
        reads++
        throw Error('foreign pose descriptor')
      },
      getPrototypeOf() {
        reads++
        throw Error('foreign pose prototype')
      },
    },
  )
  for (const owner of [{}, Object.create(api.ActorAnimation.prototype), foreign])
    assert.throws(() => api.readAuthorityOriginalActorPresentationOperations(owner, foreign, foreign, foreign))
  const world = {},
    owner = new api.ActorAnimation(world)
  Object.defineProperty(owner, 'readSourcePresentationOperations', {
    value() {
      throw Error('public pose reader shadow')
    },
  })
  assert.throws(
    () => api.readAuthorityOriginalActorPresentationOperations(owner, {}, foreign, foreign),
    /actual actor presentation World/,
  )
  assert.throws(
    () => api.readAuthorityOriginalActorPresentationOperations(owner, world, foreign, foreign),
    /actual sealed actor presentation receipt/,
  )
  assert.equal(reads, 0)
})

test('defender ray reads require the actual selected World claim before inspecting geometry or operands', () => {
  let reads = 0
  const foreign = new Proxy(
    {},
    {
      get() {
        reads++
        throw Error('ray supplier')
      },
      getPrototypeOf() {
        reads++
        throw Error('ray prototype')
      },
      ownKeys() {
        reads++
        throw Error('ray keys')
      },
    },
  )
  for (const world of [{}, Object.create(api.World.prototype), foreign])
    assert.throws(() => api.readAuthorityOriginalDefenderRayScene(world, foreign, foreign, foreign))
  for (const editor of [{}, Object.create(api.Editor.prototype), foreign])
    assert.throws(() => api.traceAuthorityOriginalDefenderAttackRay(editor, foreign, foreign, foreign))
  assert.equal(reads, 0)
})

test('defender facing requires the actual selected World claim before any writer or Source supplier access', () => {
  let reads = 0
  const foreign = new Proxy(
    {},
    {
      get() {
        reads++
        throw Error('facing supplier')
      },
      getPrototypeOf() {
        reads++
        throw Error('facing prototype')
      },
      ownKeys() {
        reads++
        throw Error('facing keys')
      },
    },
  )
  for (const world of [{}, Object.create(api.World.prototype), foreign])
    assert.throws(() => api.readAuthorityOriginalDefenderFacingClaim(world, foreign, foreign, foreign))
  for (const owner of [{}, Object.create(api.ActorAnimation.prototype), foreign])
    assert.throws(() => api.stageAuthorityOriginalActorAttackFacing(owner, foreign, foreign, foreign))
  assert.equal(reads, 0)
})

test('self-hit critical fields combat hooks and damage claims reject copied owners before every foreign supplier', () => {
  let calls = 0
  const foreign = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier')
      },
      ownKeys() {
        calls++
        throw Error('supplier')
      },
    },
  )
  for (const world of [{}, Object.create(api.World.prototype), foreign]) {
    assert.throws(() => api.readAuthorityNativeSelfMeleeCombatClaim(world, foreign, foreign))
    assert.throws(() => api.readAuthorityNativeSelfMeleeDamageClaim(world, foreign, foreign, foreign, foreign))
  }
  for (const native of [{}, Object.create(api.Native.prototype), foreign]) {
    assert.throws(() => api.readAuthorityOriginalNativeMeleeField(native, foreign, foreign, foreign, foreign, 0xda))
    assert.throws(() => api.resolveAuthorityOriginalNativeMeleeCritical(native, foreign, foreign, foreign))
  }
  for (const scripts of [{}, Object.create(api.Scripts.prototype), foreign]) {
    assert.throws(() => api.invokeAuthorityNativeSelfMeleeCombat(scripts, foreign, foreign))
    assert.throws(() => api.invokeAuthorityNativeMeleeTakingDamage(scripts, foreign, foreign))
  }
  assert.equal(calls, 0)
})

test('primary damage enrollment and overlay flag ownership reject copied owners before foreign actor or content suppliers', () => {
  let calls = 0
  const foreign = new Proxy(
    {},
    {
      get() {
        calls++
        throw Error('supplier')
      },
      getPrototypeOf() {
        calls++
        throw Error('supplier')
      },
      ownKeys() {
        calls++
        throw Error('supplier')
      },
    },
  )
  for (const world of [{}, Object.create(api.World.prototype), foreign]) {
    assert.throws(() => api.readAuthorityOriginalNativeDamageActorEnrollment(world, foreign, foreign, foreign))
    assert.throws(() => api.readAuthorityOriginalSourceAttackOwnedOverlayBits(world, foreign, foreign))
  }
  for (const pool of [{}, Object.create(api.Pool.prototype), foreign])
    assert.throws(() => api.Pool.prototype.nativeActorOverlayBits.call(pool, foreign, foreign, foreign))
  assert.equal(calls, 0)
})
