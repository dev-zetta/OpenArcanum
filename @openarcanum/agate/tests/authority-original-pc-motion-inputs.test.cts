// SPDX-License-Identifier: GPL-3.0-or-later
// Reuse the genuine native-byte Source world, Campaign/Social and ledger owners.
// This suite proves instantaneous ordinary PC input reads only, with no Server
// movement, clip supplier, mutable AID, native cadence or retail runtime claim.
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
        "export {default as SourceRestore, prepareAuthorityOriginalSourceRegistration} from './server/authority/AuthorityOriginalSourceRestore'",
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

test('genuine world-controlled PC16086 has ordinary source speed inputs without changing Stand or tile movement', async t => {
  const f = await fixture(t),
    before = f.player.visual.classes.current.rawId,
    row = api.readAuthorityOriginalPcMotionInputs(f.inputs)
  assert.deepEqual(row, {
    profile: 'selected-source-pc16086-ordinary-motion-inputs-v1',
    actorId: '0',
    sourcePath: '16086.json',
    currentAid: 0x28002000,
    bodyType: 0,
    strength: 8,
    dexterity: 8,
    speed: 8,
  })
  assert.equal(Object.isFrozen(row), true)
  assert.equal(f.player.visual.classes.current.rawId, before)
  assert.equal(f.player.visual.classes.current.animation, 'Stand')
  assert.equal(Object.hasOwn(row, 'clips'), false)
  f.inputs.read = () => ({ speed: 100 })
  assert.equal(
    api.readAuthorityOriginalPcMotionInputs(f.inputs).speed,
    8,
    'captured real method ignores caller shadows',
  )
  assert.throws(() => api.readAuthorityOriginalPcMotionInputs(Object.create(api.MotionInputs.prototype)), TypeError)
})
test('actual attribute purchases and active genuine drafts read the current primary ledger with no staged-writer invention', async t => {
  const f = await fixture(t),
    write = api.prepareOwnWrites(f.progression.purchaseWrites('dexterity')),
    old = f.inputs.read()
  write.apply()
  assert.equal(f.inputs.read().dexterity, 9)
  assert.equal(f.inputs.read().speed, 9)
  assert.equal(old.speed, 8)
  let draft: any, seen: any
  const tx = f.prepare((value: any) => {
    draft = value
    f.resources.healHp(f.npc.sourcePath, 3, value)
    seen = f.inputs.read(value)
  })
  assert.equal(seen.dexterity, 9)
  assert.equal(f.resources.readCurrent(f.npc.sourcePath).hitPoints, 55)
  assert.throws(() => f.inputs.read(draft), /draft|active|invocation|capability/i)
  commit(tx)
  assert.equal(f.resources.readCurrent(f.npc.sourcePath).hitPoints, 58)
  assert.equal(f.inputs.read().speed, 9)
  write.rollback()
  assert.equal(f.inputs.read().speed, 8)
})
test('path Strength follows genuine PC primary purchases and rollback independently of Dexterity and immutable Source stats', async t => {
  const f = await fixture(t),
    before = f.inputs.read(),
    sourceStrength = f.player.critter.stats.strength,
    write = api.prepareOwnWrites(f.progression.purchaseWrites('strength'))
  write.apply()
  const after = f.inputs.read()
  assert.equal(after.strength, before.strength + 1)
  assert.equal(after.dexterity, before.dexterity)
  assert.equal(after.speed, before.speed)
  assert.equal(f.player.critter.stats.strength, sourceStrength)
  write.rollback()
  assert.deepEqual(f.inputs.read(), before)
})
test('cached source stats do not admit changes to the live base stats or source map id', async t => {
  const f = await fixture(t),
    before = f.inputs.read(),
    stats = f.player.critter.stats,
    map = f.player.map
  const strength = stats.strength,
    id = map.id,
    descriptor = Object.getOwnPropertyDescriptor(stats, 'strength')
  stats.strength = strength + 1
  assert.throws(() => f.inputs.read(), /captured source DATA edge changed: strength/)
  if (descriptor) Object.defineProperty(stats, 'strength', descriptor)
  else delete stats.strength
  map.id = 'different source map'
  assert.throws(() => f.inputs.read(), /captured source visual descriptor changed: id/)
  map.id = id
  assert.deepEqual(f.inputs.read(), before)
})
test('consecutive motion drafts share detached neutral progression until the actual ledger changes', async t => {
  const f = await fixture(t),
    before = f.progression.stateForDraft(),
    state = f.progression.state
  assert.equal(Object.isFrozen(before), true)
  assert.equal(before.attributes === state.attributes, false)
  for (let count = 0; count < 2; count++) {
    const tx = f.prepare((draft: any) => {
      assert.equal(f.progression.stateForDraft(draft) === before, true)
      assert.equal(f.inputs.read(draft).dexterity, 8)
    })
    commit(tx)
  }
  const purchase = api.prepareOwnWrites(f.progression.purchaseWrites('dexterity'))
  purchase.apply()
  const after = f.progression.stateForDraft()
  assert.equal(after === before, false)
  assert.equal(f.progression.stateForDraft() === after, true)
  assert.equal(f.inputs.read().dexterity, 9)
  purchase.rollback()
  assert.equal(f.inputs.read().dexterity, 8)
  const previous = state.attributes
  state.attributes = { ...previous, dexterity: 9 }
  try {
    assert.equal(f.progression.stateForDraft().attributes.dexterity, 9)
    assert.throws(() => f.inputs.read(), /progression could not be safely verified/i)
    state.attributes.dexterity = 10
    assert.equal(f.progression.stateForDraft().attributes.dexterity, 10)
  } finally {
    state.attributes = previous
  }
  assert.equal(f.inputs.read().dexterity, 8)
})
test('copied content, foreign genuine owners and a source NPC do not mint controlled-PC motion inputs', async t => {
  const f = await fixture(t),
    other = await fixture(t)
  const wrongSocial = {
      name: 'Error',
      message: /^Unsupported original social state: campaign stats belong to another social world or engine$/,
    },
    wrongPlayer = {
      code: 'UNSUPPORTED_ORIGINAL_PC_MOTION_INPUTS',
      message: /^Original PC motion inputs: selected controlled PC16086 allocation changed$/,
    },
    wrongResources = {
      code: 'UNSUPPORTED_ORIGINAL_CURRENT_AID',
      message: /^Original current AID owner: source resource owner differs$/,
    }
  for (const [replacement, expected] of [
    [
      { catalog: { ...f.source.value } },
      { code: 'INVALID_SOCIAL_CATALOG', message: /^Original social: Uncaptured original social catalog$/ },
    ],
    [{ social: other.social }, wrongSocial],
    [{ campaign: other.campaign }, wrongSocial],
    [{ progression: other.progression }, wrongPlayer],
    [{ currentAid: other.aid }, wrongResources],
    [{ resources: other.resources }, wrongResources],
    [{ player: f.npc }, wrongPlayer],
  ] as const) {
    assert.throws(() => new api.MotionInputs({ ...f.inputOptions, ...replacement }), expected)
  }
  let draft: any
  const tx = other.prepare((value: any) => {
    draft = value
    assert.throws(() => f.inputs.read(value), /draft|active|invocation/i)
  })
  tx.rollback()
  assert.throws(() => f.inputs.read({ ...draft }), /draft|active|invocation/i)
})
test('reached current TempusFugit, crippled and unknown flags refuse instead of becoming an assumed global false', async t => {
  const f = await fixture(t)
  for (const [flags, name] of [
    [f.player.spell.flags, 'TempusFugit'],
    [f.player.critter.flags, 'CrippledLegsBoth'],
    [f.player.spell.flags, 'unknown-native-bit'],
  ]) {
    flags.add(name)
    try {
      assert.throws(() => f.inputs.read(), /current Spell\/Critter flags must remain empty/)
    } finally {
      flags.remove(name)
    }
    assert.equal(f.inputs.read().speed, 8)
  }
  const stats = f.player.critter.stats,
    old = Object.getOwnPropertyDescriptor(stats, 'dexterity')
  stats.dexterity = 9
  try {
    assert.throws(() => f.inputs.read(), /DATA edge changed/)
  } finally {
    if (old) Object.defineProperty(stats, 'dexterity', old)
    else Reflect.deleteProperty(stats, 'dexterity')
  }
  assert.equal(f.inputs.read().dexterity, 8, 'raw component edits are distinct from genuine progression purchases')
})
test('a last genuine bound-point provider cannot change Dexterity after the Social primary snapshot', async t => {
  const f = await fixture(t),
    write = api.prepareOwnWrites(f.progression.purchaseWrites('dexterity'))
  let reads = 0,
    last = 0,
    armed = false,
    applied = false
  f.campaign.bindSkillPoints(f.player.id, () => {
    reads++
    if (armed && reads === last) {
      write.apply()
      applied = true
    }
    return Object.freeze(Array(12).fill(0))
  })
  reads = 0
  f.inputs.read()
  last = reads
  assert.equal(last > 0, true)
  const prefix = api.readAuthorityResourceRevision(f.resources)
  reads = 0
  armed = true
  try {
    assert.throws(() => f.inputs.read(), /primary state changed after final Campaign provider/)
  } finally {
    armed = false
  }
  assert.equal(applied, true)
  assert.equal(f.progression.stateForDraft().attributes.dexterity, 9)
  assert.equal(
    api.readAuthorityResourceRevision(f.resources),
    prefix,
    'real purchase leaves Resource revision unchanged',
  )
  write.rollback()
  assert.equal(f.inputs.read().speed, 8)
})
test('late provider descriptor injections are rejected before any replacement Map or flag getter executes', async t => {
  for (const kind of ['registry', 'flags']) {
    const f = await fixture(t),
      target = kind === 'registry' ? f.manager.entities : f.player.spell,
      key = kind === 'registry' ? 'get' : 'flags',
      original = Object.getOwnPropertyDescriptor(target, key)
    let armed = false,
      injected = false,
      calls = 0
    f.campaign.bindSkillPoints(f.player.id, () => {
      if (armed && !injected) {
        injected = true
        Object.defineProperty(target, key, {
          configurable: true,
          get() {
            calls++
            throw Error('unreached injected getter')
          },
        })
      }
      return Object.freeze(Array(12).fill(0))
    })
    armed = true
    try {
      assert.throws(() => f.inputs.read(), /DATA edge changed|descriptor changed/)
      assert.equal(injected, true)
      assert.equal(calls, 0)
    } finally {
      armed = false
      if (original) Object.defineProperty(target, key, original)
      else Reflect.deleteProperty(target, key)
    }
    assert.equal(f.inputs.read().speed, 8)
  }
})
test('replacing the player map DATA edge with an accessor cannot supply motion inputs', async t => {
  const f = await fixture(t),
    descriptor = Object.getOwnPropertyDescriptor(f.player, 'map')!
  let calls = 0
  Object.defineProperty(f.player, 'map', {
    configurable: true,
    get() {
      calls++
      return f.map
    },
  })
  try {
    assert.throws(() => f.inputs.read(), /DATA edge changed: map/)
    assert.equal(calls, 0)
  } finally {
    Object.defineProperty(f.player, 'map', descriptor)
  }
  assert.equal(f.inputs.read().speed, 8)
})
test('a genuine provider cannot reenter or dispose the selected input owner while it is reading', async t => {
  const f = await fixture(t)
  let armed = false,
    attempted = false
  f.campaign.bindSkillPoints(f.player.id, () => {
    if (armed && !attempted) {
      attempted = true
      assert.throws(() => f.inputs.read(), /nonreentrant/)
      assert.throws(() => f.inputs.dispose(), /nonreentrant/)
    }
    return Object.freeze(Array(12).fill(0))
  })
  armed = true
  assert.equal(f.inputs.read().speed, 8)
  assert.equal(attempted, true)
  armed = false
  f.inputs.dispose()
  assert.throws(() => f.inputs.read(), /disposed/)
})
test('Resource epoch install blocks reads, genuine rollback restores them and pooled reuse revokes old owners', async t => {
  const f = await fixture(t),
    restore = f.resources.prepareRestore(f.resources.snapshot(), 0)
  restore.apply()
  assert.throws(() => f.inputs.read(), /restore|epoch/)
  restore.rollback()
  assert.equal(f.inputs.read().speed, 8, 'genuine Resource rollback restores the captured epoch')
  const other = await fixture(t),
    old = other.player
  other.manager.removeEntity(old)
  const replacement = await other.manager.newEntity('0', { Base: { prototype: 16086 } })
  replacement.sourcePath = '16086.json'
  replacement.map = other.map
  assert.equal(replacement === old, true, 'actual Manager pool reused the selected Entity')
  assert.throws(() => other.inputs.read(), /allocation|DATA edge|superseded|binding/)
})
test('a retained disposed motion input owner releases its genuine source world', async t => {
  const collect: unknown = Reflect.get(globalThis, 'gc')
  if (typeof collect !== 'function') {
    t.skip('bounded lifetime witness requires --expose-gc')
    return
  }
  let retained: any,
    weak: WeakRef<object>[] = []
  await (async () => {
    const cleanup: (() => void)[] = [],
      lifecycle = {
        after(action: () => void) {
          cleanup.push(action)
        },
      } as unknown as import('node:test').TestContext
    const f = await fixture(lifecycle)
    retained = f.inputs
    weak = [f.manager, f.map, f.player, f.resources, f.scripts, f.social, f.campaign, f.progression, f.aid].map(
      value => new WeakRef<object>(value),
    )
    while (cleanup.length) cleanup.pop()!()
    assert.throws(() => retained.read(), /disposed/)
  })()
  for (let turn = 0; turn < 4; turn++) {
    await new Promise<void>(resolve => setImmediate(resolve))
    Reflect.apply(collect, globalThis, [])
  }
  assert.equal(
    weak.every(row => row.deref() === undefined),
    true,
    'disposed input owner clears all strong captured world references',
  )
})
test('a genuine owned encounter reward and twelve purchases prove Dexterity19 to20 native speed19 to25', async t => {
  // Explicit test-owned encounter content/provider, not source game Combat or
  // XP acceptance. The real ledger generates every reward and purchase write.
  const id = 'owned:motion-threshold',
    journal = { completed: Object.freeze([] as string[]) },
    f = await fixture(t, {
      encounters: { rewards: { [id]: api.LEVEL_EXPERIENCE[6] }, completed: () => journal.completed },
    }),
    reward = api.prepareOwnWrites([
      ...f.progression.encounterWritesBatch([id]),
      [journal, 'completed', Object.freeze([id])],
    ]),
    purchases: any[] = []
  reward.apply()
  try {
    const awarded = f.progression.stateForDraft()
    assert.equal(awarded.experiencePoints, 20300)
    assert.equal(awarded.level, 7)
    assert.equal(awarded.unspentPoints, 12)
    assert.throws(() => f.progression.encounterWritesBatch([id]), { code: 'PROGRESSION_UNAVAILABLE' })
    for (let debit = 0; debit < 11; debit++) {
      const write = api.prepareOwnWrites(f.progression.purchaseWrites('dexterity'))
      write.apply()
      purchases.push(write)
    }
    assert.equal(f.inputs.read().dexterity, 19)
    assert.equal(f.inputs.read().speed, 19)
    const last = api.prepareOwnWrites(f.progression.purchaseWrites('dexterity'))
    last.apply()
    purchases.push(last)
    const current = f.inputs.read(),
      state = f.progression.stateForDraft()
    assert.equal(current.dexterity, 20)
    assert.equal(current.speed, 25)
    assert.equal(state.unspentPoints, 0)
    assert.deepEqual(state.history, [
      { kind: 'encounter', encounterId: id },
      ...Array.from({ length: 12 }, () => ({ kind: 'attribute', statId: 'dexterity' })),
    ])
    assert.throws(() => f.progression.purchaseWrites('dexterity'), { code: 'ATTRIBUTE_AT_MAX' })
  } finally {
    // Reverse genuine purchases first; only then rewind the encounter and its
    // completion journal together through the same prepared exact-write owner.
    while (purchases.length) purchases.pop().rollback()
    reward.rollback()
  }
  assert.equal(journal.completed.length, 0)
  assert.equal(f.progression.stateForDraft().history.length, 0)
  assert.equal(f.progression.stateForDraft().unspentPoints, 5)
  assert.equal(f.inputs.read().dexterity, 8)
  assert.equal(f.inputs.read().speed, 8)
})

test('ordinary inputs return every authentic standing direction and the exact active draft prefix while source raw stays SouthStand', async t => {
  const f = await fixture(t, { pcCurrentAid: true }),
    initial = f.inputs.read(),
    turn = (direction: number) =>
      commit(
        f.prepare((draft: any) => {
          f.aid.stagePcStandDirection(direction, draft)
        }),
      )
  for (let direction = 0; direction < 8; direction++) {
    turn(direction)
    const row = f.inputs.read()
    assert.equal(row.currentAid, (0x28000000 | (direction << 11)) >>> 0)
    assert.equal(row.speed, 8)
    assert.equal(row.dexterity, 8)
    assert.equal(f.player.visual.classes.current.rawId, 0x28002000)
    assert.equal(f.manager.prototypes.get('16086').visual.classes.current.rawId, 0x28002000)
  }
  assert.equal(
    initial.currentAid,
    0x28002000,
    'old instantaneous snapshot is immutable data, not a live authority receipt',
  )
  let staged: any, revoked: any
  const tx = f.prepare((draft: any) => {
    revoked = draft
    f.aid.stagePcStandDirection(2, draft)
    staged = f.inputs.read(draft)
  })
  assert.equal(staged.currentAid, 0x28001000)
  assert.equal(f.inputs.read().currentAid, 0x28003800)
  assert.throws(() => f.inputs.read(revoked), /draft|active|capability|invocation/i)
  commit(tx)
  assert.equal(f.inputs.read().currentAid, 0x28001000)
})
test('the captured genuine current-word peek is callback-free and rejects fake actors revoked drafts and changed source descriptors', async t => {
  const f = await fixture(t, { pcCurrentAid: true }),
    original = f.progression.stateForDraft
  let calls = 0
  f.progression.stateForDraft = () => {
    calls++
    throw Error('a pure AID peek must never invoke Progression')
  }
  f.aid.peekCurrentAid = () => 0xd0302000
  try {
    assert.equal(api.peekAuthorityOriginalCurrentAid(f.aid, f.player), 0x28002000)
    assert.equal(calls, 0)
  } finally {
    f.progression.stateForDraft = original
  }
  assert.throws(() => api.peekAuthorityOriginalCurrentAid({ ...f.aid }, f.player), TypeError)
  assert.throws(() => api.peekAuthorityOriginalCurrentAid(f.aid, { ...f.player }), {
    code: 'UNSUPPORTED_ORIGINAL_CURRENT_AID',
    message:
      /^Original current AID owner: only the captured controlled source parent or selected source target is admitted$/,
  })
  let revoked: any
  const tx = f.prepare((draft: any) => {
    revoked = draft
    assert.equal(api.peekAuthorityOriginalCurrentAid(f.aid, f.player, draft), 0x28002000)
  })
  tx.rollback()
  assert.throws(
    () => api.peekAuthorityOriginalCurrentAid(f.aid, f.player, revoked),
    /draft|active|capability|invocation/i,
  )
  const current = f.player.visual.classes.current,
    before = Object.getOwnPropertyDescriptor(current, 'rawId')
  Object.defineProperty(current, 'rawId', {
    get() {
      calls++
      throw Error('unreached source getter')
    },
    configurable: true,
  })
  try {
    assert.throws(() => api.peekAuthorityOriginalCurrentAid(f.aid, f.player), /descriptor changed/)
    assert.equal(calls, 0)
  } finally {
    if (before) Object.defineProperty(current, 'rawId', before)
    else assert.equal(Reflect.deleteProperty(current, 'rawId'), true)
  }
  assert.equal(
    f.inputs.read().currentAid,
    0x28002000,
    'Inputs uses the captured pure method, not the public caller shadow',
  )
})
test('a last genuine Campaign provider committing real direction invalidates the actual Resource prefix before returning stale inputs', async t => {
  const f = await fixture(t, { pcCurrentAid: true })
  let reads = 0,
    last = 0,
    armed = false,
    committed = false,
    direction: any
  f.campaign.bindSkillPoints(f.player.id, () => {
    reads++
    if (armed && reads === last) {
      armed = false
      commit(direction)
      committed = true
    }
    return Object.freeze(Array(12).fill(0))
  })
  reads = 0
  const before = f.inputs.read()
  last = reads
  assert.equal(last > 0, true)
  // Preparing inside Campaign.player rightly hits its nonreentry guard. Seal
  // the real direction transaction before entering that provider; only its
  // genuine common-world commit/publication happens during the late read.
  direction = f.prepare((draft: any) => {
    f.aid.stagePcStandDirection(1, draft)
  })
  const prefix = api.readAuthorityResourceRevision(f.resources)
  reads = 0
  armed = true
  try {
    assert.throws(() => f.inputs.read(), {
      code: 'UNSUPPORTED_ORIGINAL_PC_MOTION_INPUTS',
      message: /^Original PC motion inputs: source primary\/Resource provider changed during read$/,
    })
  } finally {
    armed = false
  }
  assert.equal(committed, true)
  assert.equal(api.peekAuthorityOriginalCurrentAid(f.aid, f.player), 0x28000800)
  assert.notEqual(
    api.readAuthorityResourceRevision(f.resources),
    prefix,
    'genuine finalized Resource participant advances its revision even without HP changes',
  )
  assert.equal(before.currentAid, 0x28002000)
  assert.equal(f.inputs.read().currentAid, 0x28000800)
  assert.equal(f.inputs.read().speed, 8)
  assert.equal(f.player.visual.classes.current.rawId, 0x28002000)
  assert.equal(f.player.base.location.x, 84163)
  assert.equal(f.player.base.location.y, 90219)
})
export type {}

// Same genuine Source world and services as the existing input cases. These
// tests exercise explicit binding receipts, not Server moving checkpoint proof.
function inputRestoreGeneration(f: any) {
  const beforeRegistry = f.manager.entities,
    saved = f.resources.snapshot(),
    registration = f.manager.prepareStagedEntities([]),
    registry = registration.entityRegistry,
    resources = f.resources.prepareRestore(saved, saved.clockMs),
    references = f.references.prepareRestore(f.references.snapshot(), registry, f.mint(registration), registration),
    context = {
      manager: f.manager,
      map: f.map,
      player: f.player,
      target: f.npc,
      resources: f.resources,
      preparedResources: resources,
      references: f.references,
      allocations: references.allocations,
      registry,
      registration,
      scripts: f.scripts,
    },
    generation = new api.SourceRestore(context)
  return { beforeRegistry, registration, registry, resources, references, context, generation }
}
function preflightInputRestore(g: any, binding: any, aid: any) {
  g.resources.preflightApply()
  g.references.preflightApply()
  g.generation.preflightApply()
  binding.preflightApply()
  aid.preflightApply()
  g.registration.preflight()
}
function installInputRestore(g: any, binding: any, aid: any) {
  g.registration.apply()
  g.resources.apply()
  g.references.apply()
  g.generation.apply()
  binding.apply()
  aid.apply()
}
function publishInputRestore(g: any, binding: any, aid: any) {
  g.references.publish()
  g.resources.publish()
  g.registration.publish()
  g.generation.publish()
  aid.publish()
  binding.publish()
  aid.discard()
  binding.discard()
  g.generation.discard()
  g.references.discard()
  g.resources.discard()
}
function discardPreparedInputGeneration(g: any) {
  g.references.discard()
  g.resources.discard()
  g.registration.rollback()
  g.generation.discard()
}

test('genuine new Source restore generation rebases retained Run inputs and releases ordinary reads only at publication', async t => {
  const f = await fixture(t, { motionRunCarrying: true }),
    inputs = new api.MotionInputs({
      ...f.inputOptions,
      run: { profile: 'selected-source-pc16086-empty-flags-run-v1', ownership: f.ownership },
    })
  t.after(() => inputs.dispose())
  const before = api.readAuthorityResourceRevision(f.resources),
    old = inputs.read(),
    g = inputRestoreGeneration(f),
    binding = inputs.prepareRestoreBinding(g.generation, f.npc),
    aid = f.aid.prepareRestoreBinding(g.generation)
  assert.equal(g.registry === g.beforeRegistry, false, 'genuine zero-birth restore changes the registry Map')
  assert.throws(() => inputs.read(), /registration reserves ordinary reads/)
  assert.throws(() => inputs.dispose(), /finish motion input registration/)
  inputs.assertBindings(f.manager, f.map, f.player, f.aid)
  preflightInputRestore(g, binding, aid)
  installInputRestore(g, binding, aid)
  assert.throws(() => inputs.read(), /registration reserves ordinary reads/)
  const after = api.readAuthorityResourceRevision(f.resources)
  assert.equal(Number(after.split('/')[0]), Number(before.split('/')[0]) + 1)
  assert.equal(f.manager.entities === g.registry, true)
  publishInputRestore(g, binding, aid)
  const current = inputs.read()
  assert.deepEqual(current, old, 'same restored genuine primary/resources/carrying yield the same instantaneous facts')
  assert.equal(current.run.life, 'conscious')
  assert.equal(current.run.capacity, f.progression.carryCapacity())
  assert.equal(current.speed, 8)
  assert.equal(current.currentAid, 0x28002000)
  assert.equal(f.player.visual.classes.current.rawId, 0x28002000)
  assert.throws(() => binding.apply(), /registration expired/)
  binding.discard()
})

test('restored Inputs undo stays quarantined until actual outer Resource Reference and registry rewind completes', async t => {
  const f = await fixture(t),
    before = api.readAuthorityResourceRevision(f.resources),
    old = f.inputs.read(),
    g = inputRestoreGeneration(f),
    binding = f.inputs.prepareRestoreBinding(g.generation, f.npc),
    aid = f.aid.prepareRestoreBinding(g.generation)
  preflightInputRestore(g, binding, aid)
  installInputRestore(g, binding, aid)
  aid.preflightRollback()
  binding.preflightRollback()
  g.generation.preflightRollback()
  aid.rollback()
  binding.rollback()
  g.generation.rollback()
  aid.discard()
  binding.discard()
  g.generation.discard()
  assert.throws(() => f.inputs.read(), /registration reserves ordinary reads/)
  assert.throws(() => binding.rollbackComplete(), /Resource epoch differs|binding edge changed/)
  g.references.preflightRollback()
  g.references.rollback()
  g.resources.preflightRollback()
  g.resources.rollback()
  g.registration.rollback()
  assert.equal(f.manager.entities === g.beforeRegistry, true)
  assert.equal(api.readAuthorityResourceRevision(f.resources).split('/')[0], before.split('/')[0])
  assert.notEqual(
    api.readAuthorityResourceRevision(f.resources),
    before,
    'real Resource rollback retains a fresh revision',
  )
  assert.throws(() => f.inputs.read(), /registration reserves ordinary reads/)
  aid.rollbackComplete()
  binding.rollbackComplete()
  g.generation.rollbackComplete()
  aid.discard()
  binding.discard()
  g.generation.discard()
  g.references.discard()
  g.resources.discard()
  assert.deepEqual(f.inputs.read(), old)
})

test('restore binding rejects registration mode copied or foreign generation and blocks genuine reentrant preparation callbacks', async t => {
  const f = await fixture(t),
    registration = f.manager.prepareStagedEntities([]),
    registry = registration.entityRegistry,
    references = f.references.prepareUniverse(registry, f.mint(registration), registration),
    registrationGeneration = api.prepareAuthorityOriginalSourceRegistration({
      manager: f.manager,
      map: f.map,
      player: f.player,
      target: f.npc,
      resources: f.resources,
      references: f.references,
      allocations: references.allocations,
      registry,
      registration,
      scripts: f.scripts,
    })
  assert.throws(
    () => f.inputs.prepareRestoreBinding(registrationGeneration, f.npc),
    /binding requires its exact current generation/,
  )
  references.discard()
  registration.rollback()
  registrationGeneration.discard()
  assert.equal(f.inputs.read().speed, 8)
  const g = inputRestoreGeneration(f)
  assert.throws(() => f.inputs.prepareRestoreBinding({ ...g.generation }, f.npc), /genuine source restore generation/)
  assert.throws(() => f.inputs.prepareRestoreBinding(g.generation, f.sogg), /another source composition/)
  assert.throws(
    () => f.inputs.prepareRegistrationBinding(g.generation, f.npc),
    /binding requires its exact current generation/,
  )
  const original = f.manager.assertStagedRegistration.bind(f.manager)
  let armed = true,
    calls = 0
  f.manager.assertStagedRegistration = (value: any) => {
    original(value)
    if (armed) {
      armed = false
      calls++
      assert.throws(() => f.inputs.read(), /registration reserves ordinary reads/)
      assert.throws(() => f.inputs.prepareRestoreBinding(g.generation, f.npc), /quiescent/)
      assert.throws(() => f.inputs.prepareRegistrationBinding(g.generation, f.npc), /quiescent/)
      assert.throws(() => f.inputs.dispose(), /finish motion input registration/)
    }
  }
  let binding: any
  try {
    binding = f.inputs.prepareRestoreBinding(g.generation, f.npc)
  } finally {
    f.manager.assertStagedRegistration = original
  }
  assert.equal(calls, 1)
  f.inputs.assertBindings(f.manager, f.map, f.player, f.aid)
  binding.discard()
  binding.discard()
  discardPreparedInputGeneration(g)
  assert.equal(f.inputs.read().speed, 8)
})

test('restore phase freshly rejects captured source DATA drift before private epoch installation and permits an exact repaired retry', async t => {
  const f = await fixture(t),
    g = inputRestoreGeneration(f),
    binding = f.inputs.prepareRestoreBinding(g.generation, f.npc),
    aid = f.aid.prepareRestoreBinding(g.generation)
  preflightInputRestore(g, binding, aid)
  g.registration.apply()
  g.resources.apply()
  g.references.apply()
  g.generation.apply()
  const stats = f.player.critter.stats,
    before = Object.getOwnPropertyDescriptor(stats, 'dexterity')
  stats.dexterity = 9
  try {
    assert.throws(() => binding.apply(), {
      code: 'UNSUPPORTED_ORIGINAL_PC_MOTION_INPUTS',
      message: /^Original PC motion inputs: captured input registration DATA edge changed$/,
    })
  } finally {
    if (before) Object.defineProperty(stats, 'dexterity', before)
    else assert.equal(Reflect.deleteProperty(stats, 'dexterity'), true)
  }
  assert.throws(() => f.inputs.read(), /registration reserves ordinary reads/)
  binding.apply()
  aid.apply()
  publishInputRestore(g, binding, aid)
  assert.equal(f.inputs.read().dexterity, 8)
  assert.equal(f.inputs.read().speed, 8)
})
