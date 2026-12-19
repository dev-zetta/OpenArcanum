// SPDX-License-Identifier: GPL-3.0-or-later
// Boundary checks only. Genuine Source registration is exercised separately
// against the frozen original-data scene, not by minting an owned Source role.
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
          "export {default as World,requestAuthorityOriginalSourcePcAttack,readAuthorityOriginalSourcePcAttackRequest,requestAuthorityOriginalSourcePcItemUse,readAuthorityOriginalSourcePcItemUseStatus,readAuthorityOriginalPcActionMotionStep,assertAuthorityOriginalPcPortalUseStep,readAuthorityOriginalSourcePcPathParameters,readAuthorityOriginalSourcePcPlanningOwners,stepAuthorityOriginalAnimationEvent} from './server/authority/AuthorityOriginalSpellWorld'\nexport {captureAuthorityOriginalPcPlanningImage,readAuthorityOriginalPcProbeNext,queryAuthorityOriginalPcProbeCollision,searchAuthorityOriginalPcOffsetProbe,readAuthorityOriginalPcPlanningPair,readAuthorityOriginalPcPlanningFact,queryAuthorityOriginalPcNearCollision,queryAuthorityOriginalPcNextTileGround,queryAuthorityOriginalPcMovementGeometry,readAuthorityOriginalPcPortalPermission,useAuthorityOriginalPcPortal,readAuthorityOriginalPcPortalSoundPolicy,readAuthorityOriginalPcPortalUseInvocation,readAuthorityOriginalPcPortalInvocation} from './server/authority/AuthorityOriginalNpcPlanningImage'\nexport {AuthorityServer as Server,readAuthorityServerPcAttackRequestServices,captureAuthorityServerPcPlanningServices,readAuthorityServerPcPlanningServices,captureAuthorityServerPcCrossing,performAuthorityServerPcCenter,assertAuthorityServerPcCenterQueries} from './server/authority/AuthorityServer'\nexport {default as Native,assertAuthorityOriginalPcPlanningPeer} from './server/authority/AuthorityOriginalAttackNative'\nexport {default as Portals,invokeOriginalPcPlanningPortalPermission,invokeOriginalPcItemUsePortalUse} from './server/authority/OriginalPortalActions'\nexport {default as Motion,stageAuthorityOriginalPcActionMoveBegin,stageAuthorityOriginalPcActionMoveUpdate,stageAuthorityOriginalPcActionCleanup,readAuthorityOriginalPcActionWordClaim,readAuthorityOriginalPcActionCrossingClaim,readAuthorityOriginalPcActionCenterClaim,hasAuthorityOriginalPcNativeCenterDraft,readAuthorityOriginalPcNativeFrameTrace} from './server/authority/AuthorityOriginalPcMotion'\nexport {withAuthorityPcNativeTileUse} from './server/authority/AuthorityScripts'\nexport {default as Aid,stageAuthorityOriginalPcActionWord} from './server/authority/AuthorityOriginalCurrentAid'",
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
        throw Error('foreign read')
      },
      getPrototypeOf() {
        calls++
        throw Error('foreign prototype')
      },
      getOwnPropertyDescriptor() {
        calls++
        throw Error('foreign descriptor')
      },
    },
  )
  return { world: Object.create(api.World.prototype), trap, calls: () => calls }
}
test('a copied World cannot read supplied PC item target or draft providers', () => {
  const f = fixture()
  assert.throws(
    () => api.requestAuthorityOriginalSourcePcItemUse(f.world, f.trap, f.trap, f.trap, 14, 0, f.trap),
    TypeError,
  )
  assert.throws(() => api.readAuthorityOriginalSourcePcItemUseStatus(f.world, f.trap, f.trap), TypeError)
  assert.equal(f.calls(), 0)
})
test('PC item-use routes retain defining World methods before mutable instance or prototype shadows', () => {
  const f = fixture()
  let hooks = 0
  const request = api.World.prototype.requestPcItemUse,
    status = api.World.prototype.pcItemUseStatus
  Object.defineProperty(f.world, 'requestPcItemUse', {
    get() {
      hooks++
      throw Error('foreign instance')
    },
  })
  Object.defineProperty(f.world, 'pcItemUseStatus', {
    get() {
      hooks++
      throw Error('foreign status')
    },
  })
  api.World.prototype.requestPcItemUse = () => {
    hooks++
    return 1
  }
  api.World.prototype.pcItemUseStatus = () => {
    hooks++
    return []
  }
  try {
    assert.throws(
      () => api.requestAuthorityOriginalSourcePcItemUse(f.world, f.trap, f.trap, f.trap, 14, 0, f.trap),
      TypeError,
    )
    assert.throws(() => api.readAuthorityOriginalSourcePcItemUseStatus(f.world, f.trap, f.trap), TypeError)
  } finally {
    api.World.prototype.requestPcItemUse = request
    api.World.prototype.pcItemUseStatus = status
  }
  assert.equal(hooks, 0)
  assert.equal(f.calls(), 0)
})
test('PC path parameters require the defining World before actor or draft suppliers and cannot borrow a shadow reader', () => {
  const f = fixture()
  assert.throws(() => api.readAuthorityOriginalSourcePcPathParameters(f.world, f.trap, 0, 1, f.trap), TypeError)
  let hooks = 0
  const saved = api.World.prototype.sourcePcPathParameters
  Object.defineProperty(f.world, 'sourcePcPathParameters', {
    get() {
      hooks++
      throw Error('shadow path inputs')
    },
  })
  api.World.prototype.sourcePcPathParameters = () => {
    hooks++
    return { flags: 0, nativeReturn: 1 }
  }
  try {
    assert.throws(() => api.readAuthorityOriginalSourcePcPathParameters(f.world, f.trap, 0, 1, f.trap), TypeError)
  } finally {
    api.World.prototype.sourcePcPathParameters = saved
  }
  assert.equal(f.calls(), 0)
  assert.equal(hooks, 0)
})
test('PC planning admission rejects a copied World before actor draft or map suppliers', () => {
  const f = fixture()
  assert.throws(() => api.readAuthorityOriginalSourcePcPlanningOwners(f.world, f.trap), TypeError)
  assert.throws(() => api.captureAuthorityOriginalPcPlanningImage(f.world, f.trap, f.trap), TypeError)
  assert.equal(f.calls(), 0)
})
test('PC planning keeps its defining World reader despite public method shadows', () => {
  const f = fixture()
  let hooks = 0
  const saved = api.World.prototype.sourcePcPlanningOwners
  Object.defineProperty(f.world, 'sourcePcPlanningOwners', {
    get() {
      hooks++
      throw Error('shadow planning owners')
    },
  })
  api.World.prototype.sourcePcPlanningOwners = () => {
    hooks++
    return { server: f.trap }
  }
  try {
    assert.throws(() => api.readAuthorityOriginalSourcePcPlanningOwners(f.world, f.trap), TypeError)
    assert.throws(() => api.captureAuthorityOriginalPcPlanningImage(f.world, f.trap, f.trap), TypeError)
  } finally {
    api.World.prototype.sourcePcPlanningOwners = saved
  }
  assert.equal(f.calls(), 0)
  assert.equal(hooks, 0)
})
test('copied Server planning capsules and method shadows cannot read foreign provider traps', () => {
  const f = fixture(),
    server = Object.create(api.Server.prototype)
  let hooks = 0
  const saved = api.Server.prototype.capturePcPlanningServices
  Object.defineProperty(server, 'sourceSpellWorld', {
    get() {
      hooks++
      throw Error('foreign Server world')
    },
  })
  api.Server.prototype.capturePcPlanningServices = () => {
    hooks++
    return f.trap
  }
  try {
    assert.throws(() => api.captureAuthorityServerPcPlanningServices(server, f.trap, f.trap, f.trap), TypeError)
    assert.throws(
      () =>
        api.readAuthorityServerPcPlanningServices(
          server,
          { profile: 'authority-server-pc-planning-services-v1', version: 1 },
          f.trap,
          f.trap,
          f.trap,
        ),
      TypeError,
    )
  } finally {
    api.Server.prototype.capturePcPlanningServices = saved
  }
  assert.equal(f.calls(), 0)
  assert.equal(hooks, 0)
})

test('a copied World cannot dispatch a PC common callback through a shadow method or draft', () => {
  const f = fixture()
  let hooks = 0
  const saved = api.World.prototype.stepAnimationSchedulerEvent
  Object.defineProperty(f.world, 'stepAnimationSchedulerEvent', {
    get() {
      hooks++
      throw Error('shadow dispatch')
    },
  })
  api.World.prototype.stepAnimationSchedulerEvent = () => {
    hooks++
    return null
  }
  try {
    assert.throws(() => api.stepAuthorityOriginalAnimationEvent(f.world, f.trap), TypeError)
  } finally {
    api.World.prototype.stepAnimationSchedulerEvent = saved
  }
  assert.equal(hooks, 0)
  assert.equal(f.calls(), 0)
})
test('a copied planning image cannot read PC facts or near-collision suppliers', () => {
  const f = fixture(),
    copy = { profile: 'authority-source-ground-planning-image-v1', version: 1 }
  assert.throws(
    () => api.readAuthorityOriginalPcPlanningFact(copy, f.world, f.trap, f.trap, f.trap),
    /actual retained PC planning fact tuple/,
  )
  assert.throws(
    () => api.queryAuthorityOriginalPcNearCollision(copy, f.world, f.trap, f.trap, f.trap, f.trap),
    /actual retained PC near-collision tuple/,
  )
  assert.equal(f.calls(), 0)
})
test('paired PC facts reject copied and proxy images before either operand supplier', () => {
  const f = fixture()
  for (const image of [{ profile: 'authority-source-ground-planning-image-v1', version: 1 }, f.trap])
    assert.throws(
      () => api.readAuthorityOriginalPcPlanningPair(image, f.world, f.trap, f.trap, f.trap, f.trap),
      /actual retained PC planning pair tuple/,
    )
  assert.equal(f.calls(), 0)
})
test('PC next-tile queries reject copied and proxy observations before coordinate or mask suppliers', () => {
  const f = fixture()
  for (const image of [{ profile: 'authority-source-ground-planning-image-v1', version: 1 }, f.trap])
    assert.throws(
      () => api.queryAuthorityOriginalPcNextTileGround(image, f.world, f.trap, f.trap, f.trap, f.trap),
      /actual retained PC next-tile tuple/,
    )
  assert.equal(f.calls(), 0)
})
test('PC peer metadata needs the defining Native allocation before inspecting a World or state', () => {
  const f = fixture(),
    native = Object.create(api.Native.prototype)
  let hooks = 0
  const saved = api.Native.prototype.assertPcPlanningPeer
  Object.defineProperty(native, 'assertPcPlanningPeer', {
    get() {
      hooks++
      throw Error('shadow peer')
    },
  })
  api.Native.prototype.assertPcPlanningPeer = () => {
    hooks++
  }
  try {
    assert.throws(() => api.assertAuthorityOriginalPcPlanningPeer(native, f.trap, f.trap, f.trap), TypeError)
  } finally {
    api.Native.prototype.assertPcPlanningPeer = saved
  }
  assert.equal(f.calls(), 0)
  assert.equal(hooks, 0)
})

test('PC Portal defaults require their defining service and active image invocation before providers', () => {
  const f = fixture(),
    owner = Object.create(api.Portals.prototype)
  assert.throws(
    () => api.readAuthorityOriginalPcPortalInvocation({}, owner, f.trap),
    /actual active PC default Portal invocation/,
  )
  assert.throws(() => api.invokeOriginalPcPlanningPortalPermission(owner, f.trap, f.trap), TypeError)
  assert.equal(f.calls(), 0)
})

test('PC movement geometry refuses copied observations before direction suppliers', () => {
  const f = fixture(),
    copy = { profile: 'authority-source-ground-planning-image-v1', version: 1 }
  assert.throws(
    () => api.queryAuthorityOriginalPcMovementGeometry(copy, f.world, f.trap, f.trap, f.trap, f.trap),
    /actual retained PC movement-geometry tuple/,
  )
  assert.equal(f.calls(), 0)
})

test('PC Portal decisions and Use reject copied images before target direction or draft suppliers', () => {
  const f = fixture(),
    copy = { profile: 'authority-source-ground-planning-image-v1', version: 1 }
  assert.throws(
    () => api.readAuthorityOriginalPcPortalPermission(copy, f.world, f.trap, f.trap, f.trap, f.trap),
    /actual retained PC Portal-permission tuple/,
  )
  assert.throws(
    () => api.useAuthorityOriginalPcPortal(copy, f.world, f.trap, f.trap, f.trap, f.trap, f.trap),
    /actual retained PC Portal-Use tuple/,
  )
  assert.throws(
    () => api.readAuthorityOriginalPcPortalSoundPolicy(copy, f.world, f.trap, f.trap),
    /actual retained PC Portal-sound tuple/,
  )
  assert.equal(f.calls(), 0)
})
test('PC Portal Use needs a defining selected callback and a different service invocation from permission', () => {
  const f = fixture(),
    owner = Object.create(api.Portals.prototype)
  assert.throws(
    () => api.assertAuthorityOriginalPcPortalUseStep({}, f.world, f.trap, f.trap, f.trap),
    /actual selected PC428A10 invocation/,
  )
  assert.throws(
    () => api.readAuthorityOriginalPcPortalUseInvocation({ operation: 'permission' }, owner, f.trap),
    /actual active PC item-use Portal invocation/,
  )
  assert.throws(() => api.invokeOriginalPcItemUsePortalUse(owner, f.trap, f.trap), TypeError)
  let hooks = 0
  const saved = api.Portals.prototype.useFromPcItemUse
  api.Portals.prototype.useFromPcItemUse = () => {
    hooks++
    return true
  }
  try {
    assert.throws(() => api.invokeOriginalPcItemUsePortalUse(owner, f.trap, f.trap), TypeError)
  } finally {
    api.Portals.prototype.useFromPcItemUse = saved
  }
  assert.equal(hooks, 0)
  assert.equal(f.calls(), 0)
})

test('PC61 motion rejects copied or foreign callback scopes before physical owner and draft providers', () => {
  const f = fixture(),
    owner = Object.create(api.Motion.prototype)
  for (const token of [{}, f.trap]) {
    assert.throws(
      () => api.readAuthorityOriginalPcActionMotionStep(token, f.trap, f.trap, f.trap),
      /actual selected PC61 motion invocation/,
    )
    assert.throws(
      () => api.stageAuthorityOriginalPcActionMoveBegin(owner, f.world, token, f.trap),
      /actual selected PC61 motion invocation/,
    )
  }
  assert.equal(f.calls(), 0)
})
test('PC61 physical dispatch retains its defining method despite public prototype shadows', () => {
  const f = fixture(),
    owner = Object.create(api.Motion.prototype)
  let hooks = 0
  const saved = api.Motion.prototype.stageSourceActionMoveBegin
  api.Motion.prototype.stageSourceActionMoveBegin = () => {
    hooks++
    return 1
  }
  try {
    assert.throws(
      () => api.stageAuthorityOriginalPcActionMoveBegin(owner, f.world, {}, f.trap),
      /actual selected PC61 motion invocation/,
    )
  } finally {
    api.Motion.prototype.stageSourceActionMoveBegin = saved
  }
  assert.equal(hooks, 0)
  assert.equal(f.calls(), 0)
})
test('PC native frame update rejects copied scopes before physical and draft suppliers', () => {
  const f = fixture(),
    owner = Object.create(api.Motion.prototype)
  for (const token of [{}, f.trap])
    assert.throws(
      () => api.stageAuthorityOriginalPcActionMoveUpdate(owner, f.world, token, f.trap),
      /actual selected PC61 motion invocation/,
    )
  assert.equal(f.calls(), 0)
})
test('PC raw frame and invalidation require a genuine active physical word step', () => {
  const f = fixture(),
    owner = Object.create(api.Motion.prototype),
    aid = Object.create(api.Aid.prototype)
  assert.throws(() => api.readAuthorityOriginalPcActionWordClaim(owner, f.world, f.trap, f.trap, f.trap), TypeError)
  assert.throws(() => api.stageAuthorityOriginalPcActionWord(aid, owner, f.world, f.trap, f.trap), TypeError)
  assert.equal(f.calls(), 0)
})
test('PC frame and word dispatch retain defining methods before prototype shadows', () => {
  const f = fixture(),
    owner = Object.create(api.Motion.prototype),
    aid = Object.create(api.Aid.prototype)
  let hooks = 0
  const update = api.Motion.prototype.stageSourceActionMoveUpdate,
    claim = api.Motion.prototype.itemUseWordClaim,
    write = api.Aid.prototype.stagePcActionWord
  api.Motion.prototype.stageSourceActionMoveUpdate = () => {
    hooks++
    return 1
  }
  api.Motion.prototype.itemUseWordClaim = () => {
    hooks++
    return f.trap
  }
  api.Aid.prototype.stagePcActionWord = () => {
    hooks++
    return true
  }
  try {
    assert.throws(
      () => api.stageAuthorityOriginalPcActionMoveUpdate(owner, f.world, {}, f.trap),
      /actual selected PC61 motion invocation/,
    )
    assert.throws(() => api.readAuthorityOriginalPcActionWordClaim(owner, f.world, f.trap, f.trap, f.trap), TypeError)
    assert.throws(() => api.stageAuthorityOriginalPcActionWord(aid, owner, f.world, f.trap, f.trap), TypeError)
  } finally {
    api.Motion.prototype.stageSourceActionMoveUpdate = update
    api.Motion.prototype.itemUseWordClaim = claim
    api.Aid.prototype.stagePcActionWord = write
  }
  assert.equal(hooks, 0)
  assert.equal(f.calls(), 0)
})
test('PC crossing and tile views require the active physical owner before draft or body suppliers', () => {
  const f = fixture(),
    owner = Object.create(api.Motion.prototype),
    server = Object.create(api.Server.prototype)
  let bodies = 0
  for (const phase of ['check', 'refresh'])
    assert.throws(
      () => api.readAuthorityOriginalPcActionCrossingClaim(owner, f.world, f.trap, f.trap, phase),
      TypeError,
    )
  assert.throws(
    () => api.captureAuthorityServerPcCrossing(server, f.trap, f.world, owner, f.trap, f.trap, 'check'),
    TypeError,
  )
  assert.throws(
    () =>
      api.withAuthorityPcNativeTileUse(f.trap, owner, f.world, f.trap, f.trap, () => {
        bodies++
      }),
    TypeError,
  )
  assert.throws(() => api.readAuthorityOriginalPcNativeFrameTrace(owner, f.trap), TypeError)
  assert.equal(bodies, 0)
  assert.equal(f.calls(), 0)
})
test('PC crossing and trace readers retain defining methods before public shadows', () => {
  const f = fixture(),
    owner = Object.create(api.Motion.prototype)
  let hooks = 0
  const crossing = api.Motion.prototype.itemUseCrossingClaim,
    trace = api.Motion.prototype.nativeFrameTrace
  api.Motion.prototype.itemUseCrossingClaim = () => {
    hooks++
    return f.trap
  }
  api.Motion.prototype.nativeFrameTrace = () => {
    hooks++
    return []
  }
  try {
    assert.throws(
      () => api.readAuthorityOriginalPcActionCrossingClaim(owner, f.world, f.trap, f.trap, 'check'),
      TypeError,
    )
    assert.throws(() => api.readAuthorityOriginalPcNativeFrameTrace(owner, f.trap), TypeError)
  } finally {
    api.Motion.prototype.itemUseCrossingClaim = crossing
    api.Motion.prototype.nativeFrameTrace = trace
  }
  assert.equal(hooks, 0)
  assert.equal(f.calls(), 0)
})

test('PC center query and terrain operations authenticate private owners before providers', () => {
  const f = fixture(),
    motion = Object.create(api.Motion.prototype),
    server = Object.create(api.Server.prototype)
  for (const operation of ['query', 'slippery', 'use']) {
    assert.throws(
      () => api.readAuthorityOriginalPcActionCenterClaim(motion, f.trap, f.trap, f.trap, operation),
      TypeError,
    )
    assert.throws(
      () => api.performAuthorityServerPcCenter(server, f.trap, f.trap, motion, f.trap, f.trap, operation),
      TypeError,
    )
  }
  assert.throws(() => api.assertAuthorityServerPcCenterQueries(server, {}, f.trap, f.trap, f.trap), TypeError)
  assert.throws(() => api.hasAuthorityOriginalPcNativeCenterDraft(motion, f.trap), TypeError)
  assert.equal(f.calls(), 0)
})
test('PC center helpers retain defining methods despite public prototype shadows', () => {
  const f = fixture(),
    motion = Object.create(api.Motion.prototype),
    server = Object.create(api.Server.prototype)
  let calls = 0
  const read = api.Motion.prototype.itemUseCenterClaim,
    perform = api.Server.prototype.performPcCenter,
    review = api.Server.prototype.assertPcCenterQueries
  api.Motion.prototype.itemUseCenterClaim = () => {
    calls++
    return f.trap
  }
  api.Server.prototype.performPcCenter = () => {
    calls++
    return []
  }
  api.Server.prototype.assertPcCenterQueries = () => {
    calls++
  }
  try {
    assert.throws(
      () => api.readAuthorityOriginalPcActionCenterClaim(motion, f.trap, f.trap, f.trap, 'query'),
      TypeError,
    )
    assert.throws(
      () => api.performAuthorityServerPcCenter(server, f.trap, f.trap, motion, f.trap, f.trap, 'query'),
      TypeError,
    )
    assert.throws(() => api.assertAuthorityServerPcCenterQueries(server, {}, f.trap, f.trap, f.trap), TypeError)
  } finally {
    api.Motion.prototype.itemUseCenterClaim = read
    api.Server.prototype.performPcCenter = perform
    api.Server.prototype.assertPcCenterQueries = review
  }
  assert.equal(calls, 0)
  assert.equal(f.calls(), 0)
})

test('PC root pose cleanup requires its real World scope and ignores public setter shadows', () => {
  const f = fixture(),
    owner = Object.create(api.Motion.prototype)
  let calls = 0
  for (const token of [{}, f.trap])
    assert.throws(
      () => api.stageAuthorityOriginalPcActionCleanup(owner, f.world, token, f.trap),
      /actual selected PC61 motion invocation/,
    )
  const saved = api.Motion.prototype.stageSourceActionCleanup
  api.Motion.prototype.stageSourceActionCleanup = () => {
    calls++
    return 1
  }
  try {
    assert.throws(
      () => api.stageAuthorityOriginalPcActionCleanup(owner, f.world, {}, f.trap),
      /actual selected PC61 motion invocation/,
    )
  } finally {
    api.Motion.prototype.stageSourceActionCleanup = saved
  }
  assert.equal(calls, 0)
  assert.equal(f.calls(), 0)
})

test('PC attack requests reject copied World before actor target sound or draft providers', () => {
  const f = fixture()
  assert.throws(() => api.requestAuthorityOriginalSourcePcAttack(f.world, f.trap, f.trap, f.trap, f.trap), TypeError)
  assert.throws(() => api.readAuthorityOriginalSourcePcAttackRequest(f.world, f.trap, f.trap), TypeError)
  assert.equal(f.calls(), 0)
})
test('PC attack operations retain their defining methods despite replaceable public shadows', () => {
  const f = fixture()
  let hooks = 0
  const request = api.World.prototype.requestPcAttack,
    status = api.World.prototype.pcAttackRequestStatus
  Object.defineProperty(f.world, 'requestPcAttack', {
    get() {
      hooks++
      throw Error('shadow request')
    },
  })
  api.World.prototype.requestPcAttack = () => {
    hooks++
    return 1
  }
  api.World.prototype.pcAttackRequestStatus = () => {
    hooks++
    return []
  }
  try {
    assert.throws(() => api.requestAuthorityOriginalSourcePcAttack(f.world, f.trap, f.trap, 0, f.trap), TypeError)
    assert.throws(() => api.readAuthorityOriginalSourcePcAttackRequest(f.world, f.trap, f.trap), TypeError)
  } finally {
    api.World.prototype.requestPcAttack = request
    api.World.prototype.pcAttackRequestStatus = status
  }
  assert.equal(hooks, 0)
  assert.equal(f.calls(), 0)
})
test('PC request Ground services reject copied Server before foreign World or actor suppliers', () => {
  const f = fixture(),
    server = Object.create(api.Server.prototype)
  let hooks = 0
  const saved = api.Server.prototype.pcAttackRequestServices
  Object.defineProperty(server, 'sourceSpellWorld', {
    get() {
      hooks++
      throw Error('foreign Source world')
    },
  })
  api.Server.prototype.pcAttackRequestServices = () => {
    hooks++
    return f.trap
  }
  try {
    assert.throws(() => api.readAuthorityServerPcAttackRequestServices(server, f.trap, f.trap, f.trap), TypeError)
  } finally {
    api.Server.prototype.pcAttackRequestServices = saved
  }
  assert.equal(f.calls(), 0)
  assert.equal(hooks, 0)
})

test('offset-probe ports reject copied images and foreign tuples before flags origin or search suppliers', () => {
  const f = fixture()
  for (const image of [{ profile: 'authority-source-ground-planning-image-v1', version: 1 }, f.trap]) {
    assert.throws(
      () => api.readAuthorityOriginalPcProbeNext(image, f.world, f.trap, f.trap),
      /actual retained PC probe tuple/,
    )
    assert.throws(
      () => api.queryAuthorityOriginalPcProbeCollision(image, f.world, f.trap, f.trap, f.trap),
      /actual retained PC probe tuple/,
    )
    assert.throws(
      () => api.searchAuthorityOriginalPcOffsetProbe(image, f.world, f.trap, f.trap, f.trap, f.trap, f.trap, f.trap),
      /actual retained PC probe tuple/,
    )
  }
  assert.equal(f.calls(), 0)
})
