// SPDX-License-Identifier: GPL-3.0-or-later
// Permission boundaries only; genuine PC18/19 execution is checked separately
// with the original-data scene, real movement, references and current artwork.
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
        contents: [
          "export {default as World,readAuthorityOriginalNpcStunWordClaim,acceptsAuthorityOriginalNpcStunWordRead,readAuthorityOriginalNpcKnockdownWordClaim,acceptsAuthorityOriginalNpcKnockdownWordRead,readAuthorityOriginalPcCombatIntention,assertAuthorityOriginalPcCombatIntentionServices,applyAuthorityOriginalPcIncomingMeleeKnockdown,readAuthorityPcSelfMeleeDamageOwners,readAuthorityOriginalNativePcFateRestore,readAuthorityOriginalNpcSelfMeleeDamageClaim,cancelAuthorityOriginalSourcePcAttack,assertAuthorityOriginalPcStrikeCleanupServices,readAuthorityNpcPcMeleeDamageOwners,readAuthorityOriginalPcStrikeAidClaim,readAuthorityOriginalPcStrikeDamageClaim,readAuthorityOriginalPcStrikeExperienceClaim,assertAuthorityOriginalPcStrikeServices} from './server/authority/AuthorityOriginalSpellWorld'",
          "export {AuthorityServer as Server,readAuthorityServerPcAttackRequestServices,readAuthorityServerPcCombatIntentionServices,readAuthorityServerPcStrikeServices,readAuthorityServerPcStrikeCleanupServices} from './server/authority/AuthorityServer'",
          "export {default as ActorAnimation,stageAuthorityOriginalActorStun,acceptsAuthorityOriginalActorStunRead,stageAuthorityOriginalActorKnockdown,acceptsAuthorityOriginalActorKnockdownRead} from './server/authority/AuthorityOriginalActorAnimation'",
          "export {default as Aid,stageAuthorityOriginalPcStrike,readAuthorityOriginalPcStrikeAidWork,readAuthorityOriginalPcStrikeFrame} from './server/authority/AuthorityOriginalCurrentAid'",
          "export {readAuthorityOriginalPcTurnMotionClaim} from './server/authority/AuthorityOriginalSpellWorld'",
          "export {default as PcMotion,stageAuthorityOriginalPcTurnRotation} from './server/authority/AuthorityOriginalPcMotion'",
          "export {default as Progression} from './server/authority/CharacterProgression'",
          "export {default as NativeDamage,applyAuthorityNativeNpcSelfMeleeDamage,applyAuthorityNativeNpcPcStrikeDamage} from './server/authority/AuthorityNativeNpcDamage'",
          "export {default as PcDamage,applyAuthoritySourcePcNpcMeleeDamage,applyAuthoritySourcePcSelfMeleeDamage} from './server/authority/AuthoritySourcePcScriptDamage'",
        ].join('\n'),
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
        throw Error('foreign provider')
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
  return {
    world: Object.create(api.World.prototype),
    aid: Object.create(api.Aid.prototype),
    server: Object.create(api.Server.prototype),
    trap,
    calls: () => calls,
  }
}
test('dialogue player interruption requires its genuine World before inspecting Server Native player or draft suppliers', () => {
  const f = fixture()
  assert.throws(
    () => api.World.prototype.prepareNativeDialoguePlayerInterruption.call(f.world, f.trap, f.trap, f.trap, f.trap),
    TypeError,
  )
  assert.equal(f.calls(), 0)
})
test('PC dialogue turn requests and motion claims reject borrowed owners before supplier access', () => {
  const f = fixture()
  assert.throws(
    () => api.World.prototype.requestNativeDialoguePlayerTurn.call(f.world, f.trap, f.trap, f.trap, f.trap, f.trap),
    TypeError,
  )
  assert.throws(() => api.readAuthorityOriginalPcTurnMotionClaim(f.world, f.trap, f.trap, f.trap), TypeError)
  assert.throws(
    () => api.stageAuthorityOriginalPcTurnRotation(Object.create(api.PcMotion.prototype), f.world, f.trap, f.trap),
    TypeError,
  )
  assert.equal(f.calls(), 0)
})
test('PC turn claim and motion dispatch retain their defining methods across prototype shadows', () => {
  const f = fixture(),
    saved = [api.World.prototype.sourcePcTurnMotionClaim, api.PcMotion.prototype.stageSourceTurnRotation]
  let calls = 0
  api.World.prototype.sourcePcTurnMotionClaim = () => {
    calls++
    return f.trap
  }
  api.PcMotion.prototype.stageSourceTurnRotation = () => {
    calls++
    return 1
  }
  try {
    assert.throws(() => api.readAuthorityOriginalPcTurnMotionClaim(f.world, f.trap, f.trap, f.trap), TypeError)
    assert.throws(
      () => api.stageAuthorityOriginalPcTurnRotation(Object.create(api.PcMotion.prototype), f.world, f.trap, f.trap),
      TypeError,
    )
  } finally {
    ;[api.World.prototype.sourcePcTurnMotionClaim, api.PcMotion.prototype.stageSourceTurnRotation] = saved
  }
  assert.equal(calls, 0)
  assert.equal(f.calls(), 0)
})
test('combat intention queries and Ground joins require their actual World and Server before supplier access', () => {
  const f = fixture()
  assert.throws(() => api.readAuthorityOriginalPcCombatIntention(f.world, f.trap, f.trap), TypeError)
  assert.throws(() => api.assertAuthorityOriginalPcCombatIntentionServices(f.world, f.trap, f.trap), TypeError)
  assert.throws(() => api.readAuthorityServerPcCombatIntentionServices(f.server, f.trap, f.trap, f.trap), TypeError)
  assert.equal(f.calls(), 0)
})
test('PC strike claims require the defining World before inspecting supplied owners or drafts', () => {
  const f = fixture()
  assert.throws(() => api.readAuthorityOriginalPcStrikeAidClaim(f.world, f.trap, f.trap, f.trap), TypeError)
  assert.throws(() => api.assertAuthorityOriginalPcStrikeServices(f.world, f.trap, f.trap), TypeError)
  assert.equal(f.calls(), 0)
})
test('NPC-to-PC damage refuses borrowed World and coordinator roles before reading suppliers', () => {
  const f = fixture()
  assert.throws(() => api.readAuthorityNpcPcMeleeDamageOwners(f.world, f.trap, f.trap, f.trap), TypeError)
  assert.throws(
    () => api.applyAuthoritySourcePcNpcMeleeDamage(Object.create(api.PcDamage.prototype), f.trap, f.trap, f.trap),
    /genuine live Source PC damage coordinator/,
  )
  assert.equal(f.calls(), 0)
})
test('NPC-to-PC damage dispatch retains the defining World method across prototype shadows', () => {
  const f = fixture()
  let calls = 0
  const saved = api.World.prototype.npcPcMeleeDamageOwners
  api.World.prototype.npcPcMeleeDamageOwners = () => {
    calls++
    return f.trap
  }
  try {
    assert.throws(() => api.readAuthorityNpcPcMeleeDamageOwners(f.world, f.trap, f.trap, f.trap), TypeError)
  } finally {
    api.World.prototype.npcPcMeleeDamageOwners = saved
  }
  assert.equal(calls, 0)
  assert.equal(f.calls(), 0)
})
test('incoming PC knockdown requires the defining World before inspecting Native, coordinator or draft', () => {
  const f = fixture()
  assert.throws(
    () => api.applyAuthorityOriginalPcIncomingMeleeKnockdown(f.world, f.trap, f.trap, f.trap, f.trap),
    TypeError,
  )
  assert.equal(f.calls(), 0)
})
test('incoming PC knockdown retains its defining damage join across prototype shadows', () => {
  const f = fixture()
  let calls = 0
  const saved = [api.World.prototype.applyPcIncomingMeleeKnockdown, api.World.prototype.nativeMeleeDamageOwners]
  api.World.prototype.applyPcIncomingMeleeKnockdown = () => {
    calls++
  }
  api.World.prototype.nativeMeleeDamageOwners = () => {
    calls++
    return f.trap
  }
  try {
    assert.throws(
      () => api.applyAuthorityOriginalPcIncomingMeleeKnockdown(f.world, f.trap, f.trap, f.trap, f.trap),
      TypeError,
    )
  } finally {
    ;[api.World.prototype.applyPcIncomingMeleeKnockdown, api.World.prototype.nativeMeleeDamageOwners] = saved
  }
  assert.equal(calls, 0)
  assert.equal(f.calls(), 0)
})
test('PC damage and experience refuse borrowed Worlds and coordinator roles before reading operands', () => {
  const f = fixture()
  assert.throws(() => api.readAuthorityOriginalPcStrikeDamageClaim(f.world, f.trap, f.trap, f.trap, f.trap), TypeError)
  assert.throws(() => api.readAuthorityOriginalPcStrikeExperienceClaim(f.world, f.trap, f.trap, f.trap), TypeError)
  assert.throws(
    () =>
      api.Progression.prototype.stageOriginalCombatExperience.call(
        Object.create(api.Progression.prototype),
        f.world,
        f.trap,
        f.trap,
      ),
    TypeError,
  )
  assert.throws(
    () =>
      api.applyAuthorityNativeNpcPcStrikeDamage(
        Object.create(api.NativeDamage.prototype),
        f.world,
        f.trap,
        f.trap,
        f.trap,
      ),
    /genuine live Native NPC damage/,
  )
  assert.equal(f.calls(), 0)
})
test('PC strike services require the defining Server before accessing a supplied World or actor', () => {
  const f = fixture()
  assert.throws(() => api.readAuthorityServerPcStrikeServices(f.server, f.trap, f.trap, f.trap), TypeError)
  assert.equal(f.calls(), 0)
})
test('PC attack cancellation and external cleanup require actual private owners before supplied actors or drafts', () => {
  const f = fixture()
  assert.throws(() => api.cancelAuthorityOriginalSourcePcAttack(f.world, f.trap, f.trap), TypeError)
  assert.throws(() => api.assertAuthorityOriginalPcStrikeCleanupServices(f.world, f.trap, f.trap), TypeError)
  assert.throws(() => api.readAuthorityServerPcStrikeCleanupServices(f.server, f.trap, f.trap, f.trap), TypeError)
  assert.equal(f.calls(), 0)
})
test('PC cancellation dispatch retains its defining World and Server methods across prototype shadows', () => {
  const f = fixture()
  let calls = 0
  const saved = [
    api.World.prototype.cancelPcAttack,
    api.World.prototype.assertPcStrikeCleanupServices,
    api.Server.prototype.pcStrikeCleanupServices,
  ]
  api.World.prototype.cancelPcAttack = () => {
    calls++
    return 1
  }
  api.World.prototype.assertPcStrikeCleanupServices = () => {
    calls++
  }
  api.Server.prototype.pcStrikeCleanupServices = () => {
    calls++
    return f.trap
  }
  try {
    assert.throws(() => api.cancelAuthorityOriginalSourcePcAttack(f.world, f.trap, f.trap), TypeError)
    assert.throws(() => api.assertAuthorityOriginalPcStrikeCleanupServices(f.world, f.trap, f.trap), TypeError)
    assert.throws(() => api.readAuthorityServerPcStrikeCleanupServices(f.server, f.trap, f.trap, f.trap), TypeError)
  } finally {
    ;[
      api.World.prototype.cancelPcAttack,
      api.World.prototype.assertPcStrikeCleanupServices,
      api.Server.prototype.pcStrikeCleanupServices,
    ] = saved
  }
  assert.equal(calls, 0)
  assert.equal(f.calls(), 0)
})
test('PC strike CurrentAid routes cannot accept copied owners or borrowed state', () => {
  const f = fixture()
  assert.throws(() => api.readAuthorityOriginalPcStrikeAidWork(f.aid, f.trap, f.trap), TypeError)
  assert.throws(() => api.readAuthorityOriginalPcStrikeFrame(f.aid, f.trap, 0x28000501), TypeError)
  assert.throws(() => api.stageAuthorityOriginalPcStrike(f.aid, f.world, f.trap, f.trap), TypeError)
  assert.equal(f.calls(), 0)
})
test('PC strike World and Server dispatch retain their defining methods across prototype shadows', () => {
  const f = fixture()
  let hooks = 0
  const saved = [
    api.World.prototype.sourcePcStrikeAidClaim,
    api.World.prototype.assertPcStrikeServices,
    api.Server.prototype.pcStrikeServices,
  ]
  api.World.prototype.sourcePcStrikeAidClaim = () => {
    hooks++
    return f.trap
  }
  api.World.prototype.assertPcStrikeServices = () => {
    hooks++
  }
  api.Server.prototype.pcStrikeServices = () => {
    hooks++
    return f.trap
  }
  try {
    assert.throws(() => api.readAuthorityOriginalPcStrikeAidClaim(f.world, f.trap, f.trap, f.trap), TypeError)
    assert.throws(() => api.assertAuthorityOriginalPcStrikeServices(f.world, f.trap, f.trap), TypeError)
    assert.throws(() => api.readAuthorityServerPcStrikeServices(f.server, f.trap, f.trap, f.trap), TypeError)
  } finally {
    ;[
      api.World.prototype.sourcePcStrikeAidClaim,
      api.World.prototype.assertPcStrikeServices,
      api.Server.prototype.pcStrikeServices,
    ] = saved
  }
  assert.equal(hooks, 0)
  assert.equal(f.calls(), 0)
})

test('secondary NPC self-hit requires its genuine World and damage owner before any operand access', () => {
  const f = fixture()
  assert.throws(
    () => api.readAuthorityOriginalNpcSelfMeleeDamageClaim(f.world, f.trap, f.trap, f.trap, f.trap),
    TypeError,
  )
  assert.throws(
    () =>
      api.applyAuthorityNativeNpcSelfMeleeDamage(
        Object.create(api.NativeDamage.prototype),
        f.trap,
        f.trap,
        f.trap,
        f.trap,
      ),
    /genuine live Native NPC damage/,
  )
  assert.equal(f.calls(), 0)
})
test('secondary self-hit dispatch retains the defining World and damage methods across prototype shadows', () => {
  const f = fixture()
  let calls = 0
  const saved = [api.World.prototype.npcSelfMeleeDamageClaim, api.NativeDamage.prototype.applyPreparedSelfMelee]
  api.World.prototype.npcSelfMeleeDamageClaim = () => {
    calls++
    return f.trap
  }
  api.NativeDamage.prototype.applyPreparedSelfMelee = () => {
    calls++
    return f.trap
  }
  try {
    assert.throws(
      () => api.readAuthorityOriginalNpcSelfMeleeDamageClaim(f.world, f.trap, f.trap, f.trap, f.trap),
      TypeError,
    )
    assert.throws(
      () =>
        api.applyAuthorityNativeNpcSelfMeleeDamage(
          Object.create(api.NativeDamage.prototype),
          f.trap,
          f.trap,
          f.trap,
          f.trap,
        ),
      /genuine live Native NPC damage/,
    )
  } finally {
    ;[api.World.prototype.npcSelfMeleeDamageClaim, api.NativeDamage.prototype.applyPreparedSelfMelee] = saved
  }
  assert.equal(calls, 0)
  assert.equal(f.calls(), 0)
})

test('native Fate restore requires its actual World reservation and retains the defining reader across shadows', () => {
  const f = fixture()
  let calls = 0
  const saved = api.World.prototype.nativePcFateRestoreReading
  assert.throws(() => api.readAuthorityOriginalNativePcFateRestore(f.world, f.trap, f.trap, 'before'), TypeError)
  api.World.prototype.nativePcFateRestoreReading = () => {
    calls++
    return f.trap
  }
  try {
    assert.throws(() => api.readAuthorityOriginalNativePcFateRestore(f.world, f.trap, f.trap, 'before'), TypeError)
  } finally {
    api.World.prototype.nativePcFateRestoreReading = saved
  }
  assert.equal(calls, 0)
  assert.equal(f.calls(), 0)
})

test('player self-hit requires its genuine World and PC coordinator before inspecting operands', () => {
  const f = fixture()
  assert.throws(() => api.readAuthorityPcSelfMeleeDamageOwners(f.world, f.trap, f.trap, f.trap), TypeError)
  assert.throws(
    () => api.applyAuthoritySourcePcSelfMeleeDamage(Object.create(api.PcDamage.prototype), f.trap, f.trap, f.trap),
    /genuine live Source PC damage coordinator/,
  )
  assert.equal(f.calls(), 0)
})
test('player self-hit dispatch retains its defining World and coordinator methods across shadows', () => {
  const f = fixture()
  let calls = 0
  const saved = [api.World.prototype.pcSelfMeleeDamageOwners, api.PcDamage.prototype.selfMeleeDamage]
  api.World.prototype.pcSelfMeleeDamageOwners = () => {
    calls++
    return f.trap
  }
  api.PcDamage.prototype.selfMeleeDamage = () => {
    calls++
    return true
  }
  try {
    assert.throws(() => api.readAuthorityPcSelfMeleeDamageOwners(f.world, f.trap, f.trap, f.trap), TypeError)
    assert.throws(
      () => api.applyAuthoritySourcePcSelfMeleeDamage(Object.create(api.PcDamage.prototype), f.trap, f.trap, f.trap),
      /genuine live Source PC damage coordinator/,
    )
  } finally {
    ;[api.World.prototype.pcSelfMeleeDamageOwners, api.PcDamage.prototype.selfMeleeDamage] = saved
  }
  assert.equal(calls, 0)
  assert.equal(f.calls(), 0)
})

test('NPC knockdown word claims require the genuine World before actor or draft suppliers', () => {
  const f = fixture()
  for (const world of [{}, f.world, f.trap]) {
    assert.throws(() => api.readAuthorityOriginalNpcKnockdownWordClaim(world, f.trap, f.trap, f.trap))
    assert.throws(() => api.acceptsAuthorityOriginalNpcKnockdownWordRead(world, f.trap, f.trap, f.trap, 0, 0))
  }
  assert.equal(f.calls(), 0)
})
test('NPC knockdown dispatch retains captured methods and refuses copied animation owners before suppliers', () => {
  const f = fixture()
  let shadows = 0
  const saved = api.World.prototype.readNpcKnockdownWordClaim
  api.World.prototype.readNpcKnockdownWordClaim = () => {
    shadows++
    return f.trap
  }
  try {
    assert.throws(() => api.readAuthorityOriginalNpcKnockdownWordClaim(f.world, f.trap, f.trap, f.trap), TypeError)
    for (const owner of [{}, Object.create(api.ActorAnimation.prototype), f.trap]) {
      assert.throws(() => api.stageAuthorityOriginalActorKnockdown(owner, f.world, f.trap, f.trap))
      assert.throws(() => api.acceptsAuthorityOriginalActorKnockdownRead(owner, f.trap, f.trap, f.trap, 0, 0))
    }
  } finally {
    api.World.prototype.readNpcKnockdownWordClaim = saved
  }
  assert.equal(shadows, 0)
  assert.equal(f.calls(), 0)
})

test('NPC stun word claims and writers reject copied World or ActorAnimation owners before every supplier', () => {
  const f = fixture()
  for (const world of [{}, f.world, f.trap]) {
    assert.throws(() => api.readAuthorityOriginalNpcStunWordClaim(world, f.trap, f.trap, f.trap))
    assert.throws(() => api.acceptsAuthorityOriginalNpcStunWordRead(world, f.trap, f.trap, f.trap, 0, 0))
  }
  for (const owner of [{}, Object.create(api.ActorAnimation.prototype), f.trap]) {
    assert.throws(() => api.stageAuthorityOriginalActorStun(owner, f.world, f.trap, f.trap))
    assert.throws(() => api.acceptsAuthorityOriginalActorStunRead(owner, f.trap, f.trap, f.trap, 0, 0))
  }
  assert.equal(f.calls(), 0)
})

test('PC request ground services reject borrowed owners and keep defining dispatch across prototype shadows', () => {
  const f = fixture(),
    saved = api.Server.prototype.pcAttackRequestServices
  let calls = 0
  try {
    api.Server.prototype.pcAttackRequestServices = () => {
      calls++
      return f.trap
    }
    assert.throws(() => api.readAuthorityServerPcAttackRequestServices(f.server, f.trap, f.trap, f.trap), TypeError)
  } finally {
    api.Server.prototype.pcAttackRequestServices = saved
  }
  assert.equal(calls, 0)
  assert.equal(f.calls(), 0)
})
