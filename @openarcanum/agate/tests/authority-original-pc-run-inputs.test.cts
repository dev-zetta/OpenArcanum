// SPDX-License-Identifier: GPL-3.0-or-later
// Reuse the genuine native-byte Source world, Campaign/Social and ledger owners.
// This suite exercises genuine Run admission facts and rejected carrying contexts.
// Motion, actual-map requests and native desktop witnesses have separate scopes.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const { EventEmitter } = require('node:events') as typeof import('node:events')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { createOriginalOverlayCurrentWordWorld } =
  require('./fixtures/original-overlay-current-word-world.cts') as import('./fixtures/original-overlay-current-word-world.cts').OriginalOverlayCurrentWordWorldFixtures
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: [
        "export {default as MotionInputs, readAuthorityOriginalPcMotionInputs} from './server/authority/AuthorityOriginalPcMotionInputs'",
        "export {prepareOwnWrites} from './server/authority/InventoryOwnership'",
        "export {readAuthorityResourceRevision} from './server/authority/AuthorityResources'",
        "export {default as Backend, ORIGINAL_SALVE_17190_TARGET} from './server/authority/AuthorityOriginalItemSpellBackend'",
        "export {default as HealContext} from './server/authority/AuthorityOriginalSpellHealContext'",
        "export {default as Modifiers, readAuthorityOriginalSpellHealModifiers} from './server/authority/AuthorityOriginalSpellHealModifiers'",
        "export {default as Aid, peekAuthorityOriginalCurrentAid} from './server/authority/AuthorityOriginalCurrentAid'",
        "export {default as Campaign} from './server/authority/OriginalCampaignState'",
        "export * from './server/dialogue/OriginalCampaignContent'",
        "export {loadOriginalCalendar} from './server/authority/OriginalCalendar'",
        "export {default as Resources, readAuthorityResourceActor} from './server/authority/AuthorityResources'",
        "export {default as Social} from './server/authority/OriginalConversationState'",
        "export {default as Ownership} from './server/authority/InventoryOwnership'",
        "export {default as Scripts} from './server/authority/AuthorityScripts'",
        "export {default as Manager} from './shared/entity/Manager'",
        "export {default as Progression, LEVEL_EXPERIENCE} from './server/authority/CharacterProgression'",
        "export {bindAuthorityWorld} from './server/authority/AuthorityWorldScope'",
        "export {default as References, readAuthorityRuntimeReferenceCandidate} from './server/authority/AuthorityRuntimeReferences'",
        "export * from './server/authority/AuthorityReferenceUniverse'",
        "export {default as Ground} from './server/authority/AuthoritySourceGroundOrder'",
        "export * from './server/authority/OriginalGroundSources'",
        "export * from './server/authority/OriginalGroundReferences'",
        "export * from './server/authority/OriginalRuntimeReferences'",
        "export * from './server/authority/OriginalSourceHistory'",
        "export {default as AdmissionWorld} from './server/authority/AuthorityOriginalSpellAdmissionWorld'",
        "export {default as Doors} from './server/authority/DoorInteractions'",
        "export {default as ObjectLights} from './server/authority/AuthorityObjectLights'",
        "export {default as Seeds} from './server/authority/AuthorityObjectLightSeeds'",
        "export * from './server/authority/OriginalObjectLightContent'",
        "export {default as EyeCandyPool} from './server/authority/AuthorityEyeCandyPool'",
        "export {loadOriginalSpellEyeCandyContent, readOriginalSpellEyeCandyNativeFacts} from './server/authority/OriginalSpellEyeCandyContent'",
        "export {prepareAuthorityWorldCommit} from './server/authority/AuthorityWorldCommit'",
        "export {originalCurrentAidRotation, originalCurrentAidCritterRace} from './shared/entity/OriginalCurrentAid'",
        "export * from '@openarcanum/original-formats/art/OriginalEyeCandyArt'",
        "export * as formats from '@openarcanum/original-formats'",
        "export {parseOriginalMapList} from '@openarcanum/original-formats/maps/OriginalMap'",
        "export {originalMobileAggregateBasename} from '@openarcanum/original-formats/maps/OriginalMobileAggregate'",
        "export * as objects from '../../asset-converter/lib/src/maps/OriginalObject.cts'",
        "export * as converter from '../../asset-converter/lib/src/maps/OriginalSocialCatalog.cts'",
        "export * as writer from '../../asset-converter/lib/src/maps/OriginalRegionWriter.cts'",
        "export * as social from './server/dialogue/OriginalSocialCatalog'",
      ].join('\n'),
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'source-pc-motion-input-tests.ts',
      loader: 'ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
    external: ['electron', 'workerpool'],
  })
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})

const fixture = async (
  t: import('node:test').TestContext,
  worldOptions: import('./fixtures/original-overlay-current-word-world.cts').OriginalOverlayCurrentWordWorldOptions = {},
) => {
  const f = await createOriginalOverlayCurrentWordWorld(t, api, { deferBackend: true, ...worldOptions })
  const options = {
    manager: f.manager,
    map: f.map,
    player: f.player,
    scripts: f.scripts,
    resources: f.resources,
    currentAid: f.aid,
    social: f.social,
    catalog: f.source.value,
    campaign: f.campaign,
    progression: f.progression,
  }
  const inputs = new api.MotionInputs(options)
  t.after(() => inputs.dispose())
  return { ...f, inputs, inputOptions: options }
}
function commit(tx: any) {
  tx.commit()
  tx.flushEffects()
  assert.equal(tx.publicationErrors.length, 0)
}

const runFixture = async (t: import('node:test').TestContext) => {
  const f = await fixture(t),
    ownership = new api.Ownership(f.map, f.player, { getCarryCapacity: () => f.progression.carryCapacity() }),
    options = { ...f.inputOptions, run: { profile: 'selected-source-pc16086-empty-flags-run-v1', ownership } },
    inputs = new api.MotionInputs(options)
  t.after(() => inputs.dispose())
  return { ...f, ownership, runOptions: options, runInputs: inputs }
}
test('Run facts consume genuine current source fatigue life and complete carrying, with frozen source snapshots', async t => {
  const f = await runFixture(t),
    row = api.readAuthorityOriginalPcMotionInputs(f.runInputs),
    resource = api.readAuthorityResourceActor(f.resources, f.player)
  assert.deepEqual(row.run, {
    life: 'conscious',
    fatiguePoints: resource.fatiguePoints,
    encumbrance: 0,
    weight: 0,
    capacity: 4000,
  })
  assert.equal(resource.fatiguePoints > 0, true)
  assert.equal(Object.isFrozen(row.run), true)
  assert.equal(Object.hasOwn(f.inputs.read(), 'run'), false, 'default input row remains ordinary Walk facts')
  f.ownership.actorInventory = () => ({
    carrying: { supported: true, weight: 2400, capacity: 4000, encumbrance: 'significant' },
  })
  f.runInputs.read = () => ({ run: { life: 'conscious', fatiguePoints: 1, encumbrance: 0, weight: 0, capacity: 4000 } })
  assert.equal(
    api.readAuthorityOriginalPcMotionInputs(f.runInputs).run.encumbrance,
    0,
    'captured real intrinsics ignore public DTO/method shadows',
  )
})
test('Run capacity follows actual purchased Strength and rejects unavailable or counterfeit carrying instead of inventing zero weight', async t => {
  const f = await runFixture(t),
    old = f.runInputs.read(),
    write = api.prepareOwnWrites(f.progression.purchaseWrites('strength'))
  write.apply()
  assert.equal(f.runInputs.read().run.capacity, 4500)
  assert.equal(old.run.capacity, 4000)
  write.rollback()
  assert.equal(f.runInputs.read().run.capacity, 4000)
  const missing = new api.Ownership(f.map, f.player)
  assert.throws(
    () =>
      new api.MotionInputs({
        ...f.inputOptions,
        run: { profile: 'selected-source-pc16086-empty-flags-run-v1', ownership: missing },
      }),
    /complete genuine current carrying profile/,
  )
  const invalid = new api.Ownership(f.map, f.player, { getCarryCapacity: () => 10000 })
  assert.throws(
    () =>
      new api.MotionInputs({
        ...f.inputOptions,
        run: { profile: 'selected-source-pc16086-empty-flags-run-v1', ownership: invalid },
      }),
    /carrying inputs exceed/,
  )
})
test('Run admission refuses fake and foreign genuine ownership and accessor options before granting any movement facts', async t => {
  const f = await runFixture(t),
    other = await runFixture(t)
  for (const ownership of [
    { actor: f.player, carrying: { supported: true, weight: 0, capacity: 4000 } },
    other.ownership,
  ])
    assert.throws(
      () =>
        new api.MotionInputs({
          ...f.inputOptions,
          run: { profile: 'selected-source-pc16086-empty-flags-run-v1', ownership },
        }),
      /genuine Run ownership|another controlled source world/,
    )
  let reads = 0
  const declared: any = { ...f.inputOptions }
  Object.defineProperty(declared, 'run', {
    get() {
      reads++
      return f.runOptions.run
    },
  })
  assert.throws(() => new api.MotionInputs(declared), /own DATA/)
  assert.equal(reads, 0)
  const option: any = { profile: 'selected-source-pc16086-empty-flags-run-v1' }
  Object.defineProperty(option, 'ownership', {
    enumerable: true,
    get() {
      reads++
      return f.ownership
    },
  })
  assert.throws(() => new api.MotionInputs({ ...f.inputOptions, run: option }), /genuine Run ownership/)
  assert.equal(reads, 0)
})
test('a carrying provider cannot commit a Strength change and mint a stale Run admission', async t => {
  const f = await fixture(t)
  let armed = false,
    write: any
  const ownership = new api.Ownership(f.map, f.player, {
    getCarryCapacity: () => {
      if (armed) {
        armed = false
        write = api.prepareOwnWrites(f.progression.purchaseWrites('strength'))
        write.apply()
      }
      return f.progression.carryCapacity()
    },
  })
  const inputs = new api.MotionInputs({
    ...f.inputOptions,
    run: { profile: 'selected-source-pc16086-empty-flags-run-v1', ownership },
  })
  t.after(() => inputs.dispose())
  armed = true
  assert.throws(() => inputs.read(), /carrying inputs exceed|primary state changed/)
  assert.equal(!!write, true)
  write.rollback()
  assert.equal(inputs.read().run.capacity, 4000)
})
test('Run facts retain exact current allocation and empty native flag fences instead of admitting combat fatigue branches', async t => {
  const f = await runFixture(t),
    old = f.ownership.actor
  f.player.critter.flags.add('CombatModeActive')
  try {
    assert.throws(() => f.runInputs.read(), /current Spell\/Critter flags must remain empty/)
  } finally {
    f.player.critter.flags.remove('CombatModeActive')
  }
  assert.equal(f.runInputs.read().run.life, 'conscious')
  f.ownership.actor = f.npc
  try {
    assert.throws(() => f.runInputs.read(), /DATA edge changed/)
  } finally {
    f.ownership.actor = old
  }
  assert.equal(f.runInputs.read().run.weight, 0)
})
export type {}
