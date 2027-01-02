// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')

let creationApi: typeof import('../src/shared/character/CharacterCreation')
let betaApi: typeof import('../src/server/authority/GameplayRuntime') & {
  ActorSessionStateStore: typeof import('../src/server/authority/ActorSessionStateStore').ActorSessionStateStore
}
let bridgeApi: {
  DEFAULT_HERO_IDENTITY: {
    readonly name: string
    readonly race: string
    readonly gender: string
    readonly age: number
    readonly portraitBase: string
    readonly backgroundId: string
  }
  guiPortraitBase: (portraitId: unknown, fallback?: string) => string
  heroIdentityFromSnapshot: (actor: unknown) => {
    readonly name: string
    readonly race: string
    readonly gender: string
    readonly age: number
    readonly portraitBase: string
    readonly backgroundId: string
  }
}
let importApi: {
  ORIGINAL_CREATION_BODY_TABLE: readonly number[]
  HERO_BODY_ANIMATIONS: readonly number[]
  originalHeroBodySelectors: () => readonly { readonly body: number; readonly gender: 0 | 1 }[]
  originalHeroBodyAnimationAids: (currentAid: number, animations?: readonly number[]) => readonly number[]
}

before(async () => {
  const root = path.resolve(__dirname, '../../..')
  const { build } = await import('esbuild')

  const emberStubPlugin = {
    name: 'ember-stub',
    setup(pluginBuild: { onResolve: Function; onLoad: Function }) {
      pluginBuild.onResolve({ filter: /^@ember\// }, (args: { path: string }) => ({
        path: args.path,
        namespace: 'ember-stub',
      }))
      pluginBuild.onLoad({ filter: /.*/, namespace: 'ember-stub' }, () => ({
        contents: 'export const htmlSafe = (s) => s',
        loader: 'js',
      }))
    },
  }

  const compileBundle = async (contents: string, resolveDir: string, sourcefile: string, external: string[] = []) => {
    const output = await build({
      stdin: { contents, resolveDir, sourcefile },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      external,
      plugins: [emberStubPlugin as never],
      write: false,
    })
    const compiled = new Module(`${__filename}.${sourcefile}.cjs`, module)
    compiled.filename = `${__filename}.${sourcefile}.cjs`
    compiled.paths = Module._nodeModulePaths(root)
    compiled._compile(output.outputFiles[0].text, compiled.filename)
    return compiled.exports
  }

  creationApi = await compileBundle(
    "export * from './shared/character/CharacterCreation'",
    path.join(root, '@openarcanum/agate/src'),
    'creation.ts',
  )
  betaApi = await compileBundle(
    "export { default, heroAppearanceForRecord, BETA_COMMAND_TYPES } from './server/authority/GameplayRuntime'; export { ActorSessionStateStore } from './server/authority/ActorSessionStateStore'",
    path.join(root, '@openarcanum/agate/src'),
    'beta-runtime.ts',
  )
  bridgeApi = await compileBundle(
    "export { DEFAULT_HERO_IDENTITY, guiPortraitBase, heroIdentityFromSnapshot } from './lib/authoritative-gui-bridge'",
    path.join(root, 'app'),
    'gui-bridge.ts',
  )
  importApi = await import(path.join(root, 'scripts/import/import-retail-world.mts'))
})

function makeRuntime() {
  return new betaApi.default(new betaApi.ActorSessionStateStore(), false)
}

function ctxFor(actorId = '0') {
  return {
    actorId,
    mapId: 'Arcanum1-024-fixed',
    location: [82500, 92900] as const,
    activePlayerIds: [actorId],
    activePlayerPositions: new Map([[actorId, { mapId: 'Arcanum1-024-fixed', location: [82500, 92900] as const }]]),
    isMultiplayer: false,
    nowMs: 1_700_000_000_000,
  }
}

test('select-hero accepts a fresh Halfling male and computes server-side attributes and derived vitals', () => {
  const runtime = makeRuntime()
  const outcome = runtime.executeCommand(
    'select-hero',
    {
      name: 'Merwin Tumblebrook',
      race: 'Halfling',
      gender: 'Male',
      age: 50,
      portraitId: 'ham1',
      backgroundId: 'none',
      // Untrusted client stat fields must be ignored by authority
      attributes: { strength: 20, dexterity: 20 },
    },
    ctxFor(),
  )

  assert.equal(outcome.ok, true)
  assert.equal(outcome.mutated, true)
  const snap = runtime.snapshotFor('0', 'Arcanum1-024-fixed')
  assert.equal(snap.actor.name, 'Merwin Tumblebrook')
  assert.equal(snap.actor.race, 'halfling')
  assert.equal(snap.actor.gender, 'male')
  assert.equal(snap.actor.age, 50)
  assert.equal(snap.actor.portraitId, 'ham1')
  assert.equal(snap.actor.backgroundId, 'none')
  assert.equal(snap.actor.heroSelected, true)
  assert.equal(snap.actor.attributes.strength, 5)
  assert.equal(snap.actor.attributes.dexterity, 10)
  assert.equal(snap.actor.attributes.constitution, 8)
  assert.equal(snap.actor.attributes.beauty, 8)
  assert.equal(snap.actor.attributes.intelligence, 8)
  assert.equal(snap.actor.attributes.willpower, 8)
  assert.equal(snap.actor.attributes.perception, 8)
  assert.equal(snap.actor.attributes.charisma, 8)

  const expectedDerived = creationApi.deriveCreatedStats(creationApi.originalStartingAttributes(5, 1), 1)
  assert.equal(snap.actor.maxHitPoints, expectedDerived.maxHealth)
  assert.equal(snap.actor.hitPoints, expectedDerived.maxHealth)
  assert.equal(snap.actor.maxFatigue, expectedDerived.maxFatigue)
  assert.equal(snap.actor.fatiguePoints, expectedDerived.maxFatigue)
  assert.deepEqual(runtime.heroAppearanceFor('0'), { body: 'Gnome', gender: 'Male', artIdentityVersion: 1 })
})

test('select-hero applies original female modifier and non-none backgrounds without overwriting World gold', () => {
  const runtime = makeRuntime()
  const initialGold = runtime.snapshotFor('0', 'Arcanum1-024-fixed').actor.gold
  const outcome = runtime.executeCommand(
    'select-hero',
    {
      name: 'Clarissa Shalmo',
      race: 'Human',
      gender: 'Female',
      age: 26,
      portraitId: 'huf1',
      backgroundId: 'miracle-operation',
    },
    ctxFor(),
  )

  assert.equal(outcome.ok, true)
  const snap = runtime.snapshotFor('0', 'Arcanum1-024-fixed')
  // Human female baseline: ST 7, CN 9; Miracle Operation: ST -3, CN -5, PE +3, IN +3, CH +3, aptitude -10
  assert.equal(snap.actor.attributes.strength, 4)
  assert.equal(snap.actor.attributes.constitution, 4)
  assert.equal(snap.actor.attributes.perception, 11)
  assert.equal(snap.actor.attributes.intelligence, 11)
  assert.equal(snap.actor.attributes.charisma, 11)
  assert.equal(snap.actor.aptitude, -10)
  assert.equal(snap.actor.backgroundId, 'miracle-operation')
  assert.equal(snap.actor.gold, initialGold)
  assert.deepEqual(runtime.heroAppearanceFor('0'), { body: 'Human', gender: 'Female', artIdentityVersion: 1 })
})

test('select-hero rejects second selection, progressed actors, and invalid race/gender combinations', () => {
  const runtime = makeRuntime()
  const first = runtime.executeCommand(
    'select-hero',
    {
      name: 'Merwin Tumblebrook',
      race: 'Halfling',
      gender: 'Male',
      age: 50,
      portraitId: 'ham1',
      backgroundId: 'none',
    },
    ctxFor(),
  )
  assert.equal(first.ok, true)

  const second = runtime.executeCommand(
    'select-hero',
    {
      name: 'Garret Ironhand',
      race: 'Dwarf',
      gender: 'Male',
      age: 78,
      portraitId: 'dwm1',
      backgroundId: 'none',
    },
    ctxFor(),
  )
  assert.equal(second.ok, false)
  if (!second.ok) assert.equal(second.code, 'HERO_ALREADY_SELECTED')

  // Reject after unspent points spent
  const spentRuntime = makeRuntime()
  spentRuntime.syncOwnerFromAuthoritativePlayer('0', { level: 1, experiencePoints: 0, unspentPoints: 4 })
  const afterSpend = spentRuntime.executeCommand(
    'select-hero',
    {
      name: 'Merwin',
      race: 'Halfling',
      gender: 'Male',
      age: 50,
      portraitId: 'ham1',
      backgroundId: 'none',
    },
    ctxFor(),
  )
  assert.equal(afterSpend.ok, false)
  if (!afterSpend.ok) assert.equal(afterSpend.code, 'HERO_NOT_FRESH')

  // Reject after XP gained
  const xpRuntime = makeRuntime()
  xpRuntime.syncOwnerFromAuthoritativePlayer('0', { level: 1, experiencePoints: 100, unspentPoints: 5 })
  const afterXp = xpRuntime.executeCommand(
    'select-hero',
    {
      name: 'Merwin',
      race: 'Halfling',
      gender: 'Male',
      age: 50,
      portraitId: 'ham1',
      backgroundId: 'none',
    },
    ctxFor(),
  )
  assert.equal(afterXp.ok, false)
  if (!afterXp.ok) assert.equal(afterXp.code, 'HERO_NOT_FRESH')

  // Reject disallowed female race (Dwarf female)
  const freshRuntime = makeRuntime()
  const badGender = freshRuntime.executeCommand(
    'select-hero',
    {
      name: 'Dwarfette',
      race: 'Dwarf',
      gender: 'Female',
      age: 100,
      portraitId: 'dwm1',
      backgroundId: 'none',
    },
    ctxFor(),
  )
  assert.equal(badGender.ok, false)
  if (!badGender.ok) assert.equal(badGender.code, 'INVALID_HERO')
})

test('syncOwnerFromAuthoritativePlayer preserves selected hero offsets and derived vitals', () => {
  const runtime = makeRuntime()
  const outcome = runtime.executeCommand(
    'select-hero',
    {
      name: 'Merwin Tumblebrook',
      race: 'Halfling',
      gender: 'Male',
      age: 50,
      portraitId: 'ham1',
      backgroundId: 'none',
    },
    ctxFor(),
  )
  assert.equal(outcome.ok, true)

  // Neutral World sync must not clobber Halfling ST 5 / DX 10
  runtime.syncOwnerFromAuthoritativePlayer('0', {
    level: 1,
    experiencePoints: 0,
    unspentPoints: 5,
    attributes: {
      strength: 8,
      dexterity: 8,
      constitution: 8,
      beauty: 8,
      intelligence: 8,
      willpower: 8,
      perception: 8,
      charisma: 8,
    },
    hitPoints: 35,
    maxHitPoints: 40,
    fatiguePoints: 38,
    maxFatigue: 40,
  })
  const afterNeutral = runtime.snapshotFor('0', 'Arcanum1-024-fixed').actor
  assert.equal(afterNeutral.attributes.strength, 5)
  assert.equal(afterNeutral.attributes.dexterity, 10)
  const expectedDerived = creationApi.deriveCreatedStats(creationApi.originalStartingAttributes(5, 1), 1)
  assert.equal(afterNeutral.maxHitPoints, expectedDerived.maxHealth)
  assert.equal(afterNeutral.hitPoints, expectedDerived.maxHealth - 5)
  assert.equal(afterNeutral.maxFatigue, expectedDerived.maxFatigue)
  assert.equal(afterNeutral.fatiguePoints, expectedDerived.maxFatigue - 2)

  // Later World attribute purchase (+1 ST) stacks on top of the Halfling offset
  runtime.syncOwnerFromAuthoritativePlayer('0', {
    level: 1,
    experiencePoints: 0,
    unspentPoints: 4,
    attributes: {
      strength: 9,
      dexterity: 8,
      constitution: 8,
      beauty: 8,
      intelligence: 8,
      willpower: 8,
      perception: 8,
      charisma: 8,
    },
  })
  const afterPurchase = runtime.snapshotFor('0', 'Arcanum1-024-fixed').actor
  assert.equal(afterPurchase.attributes.strength, 6)
  assert.equal(afterPurchase.attributes.dexterity, 10)
  assert.equal(afterPurchase.unspentPoints, 4)
})

test('checkpoint roundtrip preserves hero identity and remains backward-compatible with legacy checkpoints', () => {
  const runtime = makeRuntime()
  assert.equal(runtime.needsCheckpoint, false)
  const outcome = runtime.executeCommand(
    'select-hero',
    {
      name: 'Merwin Tumblebrook',
      race: 'Halfling',
      gender: 'Male',
      age: 50,
      portraitId: 'ham1',
      backgroundId: 'none',
    },
    ctxFor(),
  )
  assert.equal(outcome.ok, true)
  assert.equal(runtime.touched, false)
  assert.equal(runtime.needsCheckpoint, true)

  const checkpoint = structuredClone(runtime.toCheckpoint())
  const restored = makeRuntime()
  restored.fromCheckpoint(checkpoint)
  assert.equal(restored.touched, false)
  assert.equal(restored.needsCheckpoint, true)
  const snap = restored.snapshotFor('0', 'Arcanum1-024-fixed').actor
  assert.equal(snap.name, 'Merwin Tumblebrook')
  assert.equal(snap.race, 'halfling')
  assert.equal(snap.gender, 'male')
  assert.equal(snap.age, 50)
  assert.equal(snap.portraitId, 'ham1')
  assert.equal(snap.heroSelected, true)
  assert.equal(snap.attributes.strength, 5)
  assert.equal(snap.attributes.dexterity, 10)
  assert.deepEqual(restored.heroAppearanceFor('0'), { body: 'Gnome', gender: 'Male', artIdentityVersion: 1 })

  // Legacy checkpoint without age/heroSelected/heroAttributeModifiers/touched still loads
  const legacy = structuredClone(checkpoint) as unknown as Record<string, unknown>
  delete legacy.touched
  const legacyActors = (legacy.actorStates as { actors: Record<string, unknown>[] }).actors
  for (const actor of legacyActors) {
    delete actor.age
    delete actor.heroSelected
    delete actor.heroAttributeModifiers
  }
  const fromLegacy = makeRuntime()
  fromLegacy.fromCheckpoint(legacy as never)
  assert.equal(fromLegacy.touched, true)
  const legacyActor = fromLegacy.snapshotFor('0', 'Arcanum1-024-fixed').actor
  assert.equal(legacyActor.age, 20)
  assert.equal(legacyActor.heroSelected, false)
  assert.equal(fromLegacy.heroAppearanceFor('0'), undefined)
})

test('GUI snapshot identity helpers render authoritative hero fields and validate portrait stems', () => {
  const runtime = makeRuntime()
  runtime.executeCommand(
    'select-hero',
    {
      name: 'Merwin Tumblebrook',
      race: 'Halfling',
      gender: 'Male',
      age: 50,
      portraitId: 'ham1',
      backgroundId: 'none',
    },
    ctxFor(),
  )
  const snap = runtime.snapshotFor('0', 'Arcanum1-024-fixed')
  assert.deepEqual(bridgeApi.heroIdentityFromSnapshot(snap.actor), {
    name: 'Merwin Tumblebrook',
    race: 'Halfling',
    gender: 'Male',
    age: 50,
    portraitBase: 'ham1',
    backgroundId: 'none',
  })
  assert.deepEqual(bridgeApi.heroIdentityFromSnapshot(null), bridgeApi.DEFAULT_HERO_IDENTITY)
  assert.equal(bridgeApi.guiPortraitBase('ham1'), 'ham1')
  assert.equal(bridgeApi.guiPortraitBase('HUM_M_01'), 'hum1')
})

test('appearance mapping and retail converter body table match original Arcanum.exe 0x5C5170 rules', () => {
  assert.deepEqual([...importApi.ORIGINAL_CREATION_BODY_TABLE], [...creationApi.ORIGINAL_CREATION_BODY_TABLE])
  assert.deepEqual(creationApi.originalCreationAppearance(0, 1), {
    body: 'Human',
    artGender: 'Male',
    artIdentityVersion: 1,
  })
  assert.deepEqual(creationApi.originalCreationAppearance(0, 0), {
    body: 'Human',
    artGender: 'Female',
    artIdentityVersion: 1,
  })
  assert.deepEqual(creationApi.originalCreationAppearance(1, 1), {
    body: 'Dwarf',
    artGender: 'Male',
    artIdentityVersion: 1,
  })
  assert.deepEqual(creationApi.originalCreationAppearance(2, 1), {
    body: 'Elf',
    artGender: 'Male',
    artIdentityVersion: 1,
  })
  assert.deepEqual(creationApi.originalCreationAppearance(2, 0), {
    body: 'Human',
    artGender: 'Female',
    artIdentityVersion: 1,
  })
  assert.deepEqual(creationApi.originalCreationAppearance(3, 1), {
    body: 'Elf',
    artGender: 'Male',
    artIdentityVersion: 1,
  })
  assert.deepEqual(creationApi.originalCreationAppearance(3, 0), {
    body: 'Human',
    artGender: 'Female',
    artIdentityVersion: 1,
  })
  assert.deepEqual(creationApi.originalCreationAppearance(4, 1), {
    body: 'Gnome',
    artGender: 'Male',
    artIdentityVersion: 1,
  })
  assert.deepEqual(creationApi.originalCreationAppearance(5, 1), {
    body: 'Gnome',
    artGender: 'Male',
    artIdentityVersion: 1,
  })
  assert.deepEqual(creationApi.originalCreationAppearance(6, 1), {
    body: 'Human',
    artGender: 'Male',
    artIdentityVersion: 1,
  })
  assert.deepEqual(creationApi.originalCreationAppearance(6, 0), {
    body: 'Human',
    artGender: 'Female',
    artIdentityVersion: 1,
  })
  assert.deepEqual(creationApi.originalCreationAppearance(7, 1), {
    body: 'HalfOgre',
    artGender: 'Male',
    artIdentityVersion: 1,
  })

  const selectors = importApi.originalHeroBodySelectors()
  assert.equal(selectors.length, 6)
  const aids = importApi.originalHeroBodyAnimationAids(0x28002000)
  assert.equal(aids.length, 18)
  assert.equal(new Set(aids).size, 18)
  assert.equal(aids.includes(0x2a002000), true) // Gnome/Halfling Male Stand
  assert.equal(aids.includes(0x2a002040), true) // Gnome/Halfling Male Walk
  assert.equal(aids.includes(0x2a002180), true) // Gnome/Halfling Male Run
})

test('fast-travel enforces +45 Magick-Aptitude Steam Train ban while permitting Passenger Ships and auto-level schemes', () => {
  const runtime = makeRuntime()
  runtime.executeCommand('adjust-gold', { delta: 500, xpDelta: 4500 }, ctxFor())

  // Spend unspent CP via new thief-prowler Auto-Level Scheme
  const autoRes = runtime.executeCommand('auto-level', { schemeId: 'thief-prowler' }, ctxFor())
  assert.equal(autoRes.ok, true)
  const afterAuto = runtime.snapshotFor('0', 'Arcanum1-024-fixed').actor
  assert.equal(afterAuto.autoLevelSchemeId, 'thief-prowler')
  assert.equal(afterAuto.unspentPoints, 0)
  assert.equal((afterAuto.skills.prowling?.ranks ?? 0) >= 1, true)

  // Neutral/tech hero boards Steam Train with retail tileX/tileY coordinates
  const railOk = runtime.executeCommand(
    'fast-travel',
    {
      routeId: 'train:tarant-ashbury',
      targetMapId: 'Arcanum1-024-fixed',
      tileX: 62472,
      tileY: 32320,
    },
    ctxFor(),
  )
  assert.equal(railOk.ok, true)
  if (railOk.ok) {
    assert.equal(railOk.requestedTransition?.tileX, 62472)
    assert.equal(railOk.requestedTransition?.tileY, 32320)
  }

  // Raise Magickal Aptitude >= +45 via spell learning and verify Steam Train refusal + Ship acceptance
  // (Retail xp_level.mes requires ~210k+ XP to earn 20+ CP for 10 Willpower + 10 Spells)
  runtime.executeCommand('adjust-gold', { delta: 0, xpDelta: 250000 }, ctxFor())
  for (let i = 0; i < 10; i++) {
    runtime.executeCommand('allocate-attribute', { statId: 'willpower', delta: 1 }, ctxFor())
  }
  for (const spellId of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]) {
    runtime.executeCommand('learn-spell', { spellId }, ctxFor())
  }
  const mageSnap = runtime.snapshotFor('0', 'Arcanum1-024-fixed').actor
  assert.equal(mageSnap.aptitude >= 45, true)

  const railBanned = runtime.executeCommand('fast-travel', { routeId: 'train:ashbury-tarant' }, ctxFor())
  assert.equal(railBanned.ok, false)
  if (!railBanned.ok) {
    assert.equal(railBanned.code, 'MAGICK_TRAIN_BANNED')
  }

  const shipAllowed = runtime.executeCommand(
    'fast-travel',
    {
      routeId: 'ship:ashbury-caladon',
      targetMapId: 'Arcanum1-024-fixed',
      tileX: 116894,
      tileY: 102768,
    },
    ctxFor(),
  )
  assert.equal(shipAllowed.ok, true)
})

test('running fatigue exhaustion knocks actor unconscious, blocks attacks, and critical miss/hit tables resolve accurately', () => {
  const runtime = makeRuntime()
  const initSnap = runtime.snapshotFor('0', 'Arcanum1-024-fixed').actor
  const startXp = initSnap.experiencePoints
  const startHp = initSnap.hitPoints

  // Critical Miss (self-hit): deals non-lethal self damage, zero XP
  const missRes = runtime.executeCommand(
    'called-shot',
    {
      targetId: 'npc:wolf',
      zone: 'none',
      baseDamage: 10,
      forceCritical: 'self-hit',
    },
    ctxFor(),
  )
  assert.equal(missRes.ok, true)
  if (missRes.ok) {
    const r = missRes.result as Record<string, unknown>
    assert.equal(r.criticalTier, 'critical-miss')
    assert.equal(r.effect, 'self-hit')
    assert.equal(r.damage, 0)
    assert.equal(r.xpAwarded, 0)
    assert.equal((r.selfDamage as number) >= 2, true)
  }
  const afterMiss = runtime.snapshotFor('0', 'Arcanum1-024-fixed').actor
  assert.equal(afterMiss.experiencePoints, startXp)
  assert.equal(afterMiss.hitPoints < startHp, true)

  // Critical Hit (knockdown): >= 2x base damage & targetKnockedDown
  const critRes = runtime.executeCommand(
    'called-shot',
    {
      targetId: 'npc:wolf',
      zone: 'none',
      baseDamage: 10,
      forceCritical: 'knockdown',
    },
    ctxFor(),
  )
  assert.equal(critRes.ok, true)
  if (critRes.ok) {
    const r = critRes.result as Record<string, unknown>
    assert.equal(r.criticalTier, 'critical-hit')
    assert.equal(r.effect, 'knockdown')
    assert.equal(r.targetKnockedDown, true)
    assert.equal((r.damage as number) >= 20, true)
  }

  // Drain fatigue to 0 -> Unconscious knockout blocks attacks until recovery
  const koRes = runtime.executeCommand('drain-fatigue', { amount: 200, reason: 'run' }, ctxFor())
  assert.equal(koRes.ok, true)
  const koActor = runtime.snapshotFor('0', 'Arcanum1-024-fixed').actor
  assert.equal(koActor.fatiguePoints, 0)
  assert.equal(koActor.unconscious, true)

  const blockedAtk = runtime.executeCommand('called-shot', { targetId: 'npc:wolf', baseDamage: 10 }, ctxFor())
  assert.equal(blockedAtk.ok, false)
  if (!blockedAtk.ok) assert.equal(blockedAtk.code, 'UNCONSCIOUS')

  const wakeRes = runtime.executeCommand('drain-fatigue', { recover: true, amount: 12 }, ctxFor())
  assert.equal(wakeRes.ok, true)
  const awakeActor = runtime.snapshotFor('0', 'Arcanum1-024-fixed').actor
  assert.equal(awakeActor.unconscious, false)
  assert.equal(awakeActor.fatiguePoints, 12)
})

test('use-consumable applies Healing Salve, Fatigue Restorer wake-up, Poison Cure, and Potion of Haste buffs', () => {
  const runtime = makeRuntime()
  // Self-hit + exhaust actor to test Healing Salve & Fatigue Restorer wake-up
  runtime.executeCommand('called-shot', { targetId: 'npc:wolf', zone: 'none', baseDamage: 12, forceCritical: 'self-hit' }, ctxFor())
  runtime.executeCommand('drain-fatigue', { amount: 200, reason: 'run' }, ctxFor())
  const before = runtime.snapshotFor('0', 'Arcanum1-024-fixed').actor
  assert.equal(before.unconscious, true)
  assert.equal(before.fatiguePoints, 0)

  const ftRes = runtime.executeCommand('use-consumable', { itemName: 'Fatigue Restorer' }, ctxFor())
  assert.equal(ftRes.ok, true)
  if (ftRes.ok) {
    const r = ftRes.result as Record<string, unknown>
    assert.equal(r.wokeUp, true)
    assert.equal(r.unconscious, false)
    assert.equal((r.fatigueRestored as number) > 0, true)
  }

  const healRes = runtime.executeCommand('use-consumable', { itemName: 'Healing Salve' }, ctxFor())
  assert.equal(healRes.ok, true)
  if (healRes.ok) {
    const r = healRes.result as Record<string, unknown>
    assert.equal((r.hpRestored as number) > 0, true)
  }

  const cureRes = runtime.executeCommand('use-consumable', { itemName: 'Poison Cure' }, ctxFor())
  assert.equal(cureRes.ok, true)
  if (cureRes.ok) {
    const r = cureRes.result as Record<string, unknown>
    assert.equal(r.curedPoison, true)
  }

  const hasteRes = runtime.executeCommand('use-consumable', { itemName: 'Potion of Haste' }, ctxFor())
  assert.equal(hasteRes.ok, true)
  if (hasteRes.ok) {
    const r = hasteRes.result as Record<string, unknown>
    const buff = r.buff as { id: string; speedBonus: number } | null
    assert.equal(buff?.id, 'haste')
    assert.equal(buff?.speedBonus, 4)
  }
})

test('adjust-social computes reaction/haggle pricing and follower loyalty, and ground drop/pickup enforces carry capacity', () => {
  const runtime = makeRuntime()
  // Fine attire boosts reaction & improves barter pricing
  const polite = runtime.executeCommand('adjust-social', { npcId: 'npc:ristezze', wearingFineAttire: true }, ctxFor())
  assert.equal(polite.ok, true)
  if (polite.ok) {
    const r = polite.result as Record<string, unknown>
    assert.equal((r.reaction as number) >= 60, true)
    assert.equal((r.buyMultiplier as number) < 1, true)
    assert.equal(r.loyaltyStatus, 'allowed')
  }

  // Evil alignment shift triggers good follower loyalty warning (004ADB50)
  const evil = runtime.executeCommand('adjust-social', { npcId: 'npc:virgil', alignmentDelta: -45, followerAlignment: 25 }, ctxFor())
  assert.equal(evil.ok, true)
  if (evil.ok) {
    const r = evil.result as Record<string, unknown>
    assert.equal(r.alignment, -45)
    assert.equal(r.loyaltyStatus, 'too-bad')
  }

  // Drop 3000-stone ballast and verify pickup rejects when overloaded (> 4000 cap at ST 8) and succeeds when room exists
  const drop = runtime.executeCommand('drop-ground-item', { itemName: 'Iron Anvil', weight: 3000 }, ctxFor())
  assert.equal(drop.ok, true)
  const tooHeavy = runtime.executeCommand('pickup-ground-item', { itemName: 'Iron Anvil', carriedWeight: 2000 }, ctxFor())
  assert.equal(tooHeavy.ok, false)
  if (!tooHeavy.ok) assert.equal(tooHeavy.code, 'TOO_HEAVY')

  const okPickup = runtime.executeCommand('pickup-ground-item', { itemName: 'Iron Anvil', carriedWeight: 500 }, ctxFor())
  assert.equal(okPickup.ok, true)
})

test('bash-object smashes locked containers/doors and poison-tick applies DoT until cured', () => {
  const runtime = makeRuntime()
  const bash1 = runtime.executeCommand('bash-object', { objectId: 'chest:oak-1', maxHp: 25, damage: 15, material: 'wood' }, ctxFor())
  assert.equal(bash1.ok, true)
  if (bash1.ok) {
    const r = bash1.result as Record<string, unknown>
    assert.equal(r.broken, false)
    assert.equal(r.remainingHp, 10)
  }
  const bash2 = runtime.executeCommand('bash-object', { objectId: 'chest:oak-1', maxHp: 25, damage: 15, material: 'wood' }, ctxFor())
  assert.equal(bash2.ok, true)
  if (bash2.ok) {
    const r = bash2.result as Record<string, unknown>
    assert.equal(r.broken, true)
    assert.equal(r.unlocked, true)
  }

  const startHp = runtime.snapshotFor('0', 'Arcanum1-024-fixed').actor.hitPoints
  const pTick = runtime.executeCommand('poison-tick', { applyPoison: 24, ticks: 2 }, ctxFor())
  assert.equal(pTick.ok, true)
  if (pTick.ok) {
    const r = pTick.result as Record<string, unknown>
    assert.equal((r.damageTaken as number) >= 3, true)
    assert.equal((r.hitPoints as number) < startHp, true)
  }
  const pCure = runtime.executeCommand('poison-tick', { cure: true }, ctxFor())
  assert.equal(pCure.ok, true)
  if (pCure.ok) {
    const r = pCure.result as Record<string, unknown>
    assert.equal(r.cured, true)
    assert.equal(r.poisonLevel, 0)
  }
})

test('reload-weapon loads firearm magazines from reserve and publish-headline adds Tarantian issues & reputations', () => {
  const runtime = makeRuntime()
  const emptyReload = runtime.executeCommand('reload-weapon', { weaponId: 'fine-revolver', capacity: 6, reserve: 0 }, ctxFor())
  assert.equal(emptyReload.ok, false)
  if (!emptyReload.ok) assert.equal(emptyReload.code, 'OUT_OF_AMMO')

  const okReload = runtime.executeCommand('reload-weapon', { weaponId: 'fine-revolver', capacity: 6, reserve: 18 }, ctxFor())
  assert.equal(okReload.ok, true)
  if (okReload.ok) {
    const r = okReload.result as Record<string, unknown>
    assert.equal(r.loaded, 6)
    assert.equal(r.reserve, 12)
  }

  const news = runtime.executeCommand('publish-headline', {
    title: 'HERO OF SHROUDED HILLS FREES THE BRIDGE!',
    reputation: 'Hero of Shrouded Hills',
  }, ctxFor())
  assert.equal(news.ok, true)
  if (news.ok) {
    const r = news.result as Record<string, unknown>
    assert.equal(r.totalIssues, 2)
    assert.equal((r.reputations as string[]).includes('Hero of Shrouded Hills'), true)
  }
})

test('throw-explosive resolves AoE splash grenades and refresh-merchant-stock enforces 24-hour restock cycle', () => {
  const runtime = makeRuntime()
  const blast = runtime.executeCommand('throw-explosive', {
    grenadeName: 'Explosive Grenade',
    targets: ['npc:wolf-1', 'npc:wolf-2'],
  }, ctxFor())
  assert.equal(blast.ok, true)
  if (blast.ok) {
    const r = blast.result as Record<string, unknown>
    assert.equal(r.affectedCount, 2)
    assert.equal(r.statusEffect, 'knockdown')
    assert.equal((r.damagePerTarget as number) >= 38, true)
  }

  const stun = runtime.executeCommand('throw-explosive', { grenadeName: 'Stun Grenade', targetId: 'npc:lukan' }, ctxFor())
  assert.equal(stun.ok, true)
  if (stun.ok) {
    const r = stun.result as Record<string, unknown>
    assert.equal(r.statusEffect, 'stunned')
    assert.equal(r.fatigueDamagePerTarget, 30)
  }

  const restock1 = runtime.executeCommand('refresh-merchant-stock', { merchantId: 'merchant:ristezze' }, ctxFor())
  assert.equal(restock1.ok, true)
  if (restock1.ok) assert.equal((restock1.result as Record<string, unknown>).refreshed, true)

  // Same calendar day skips duplicate restock
  const restockSameDay = runtime.executeCommand('refresh-merchant-stock', { merchantId: 'merchant:ristezze' }, ctxFor())
  assert.equal(restockSameDay.ok, true)
  if (restockSameDay.ok) assert.equal((restockSameDay.result as Record<string, unknown>).refreshed, false)

  // Advancing 24 hours triggers fresh stock rotation
  const restockNextDay = runtime.executeCommand('refresh-merchant-stock', { merchantId: 'merchant:ristezze', advanceHours: 24 }, ctxFor())
  assert.equal(restockNextDay.ok, true)
  if (restockNextDay.ok) assert.equal((restockNextDay.result as Record<string, unknown>).refreshed, true)
})

test('follower recruitment enforces CH/4 cap (with Worthless Mutt exempt) and item aptitude evaluates magick/tech interference', () => {
  const runtime = makeRuntime()
  // CH 8 -> max 2 followers
  assert.equal(runtime.executeCommand('recruit-follower', { name: 'Virgil' }, ctxFor()).ok, true)
  assert.equal(runtime.executeCommand('recruit-follower', { name: 'Sogg Mead Mug' }, ctxFor()).ok, true)
  const third = runtime.executeCommand('recruit-follower', { name: 'Magnus' }, ctxFor())
  assert.equal(third.ok, false)
  if (!third.ok) assert.equal(third.code, 'PARTY_FULL')

  // Worthless Mutt is exempt from CH follower cap
  assert.equal(runtime.executeCommand('recruit-follower', { name: 'Worthless Mutt' }, ctxFor()).ok, true)
  assert.equal(runtime.executeCommand('set-follower-order', { name: 'Virgil', order: 'wait' }, ctxFor()).ok, true)
  assert.equal(runtime.executeCommand('dismiss-follower', { name: 'Sogg Mead Mug' }, ctxFor()).ok, true)
  assert.equal(runtime.executeCommand('recruit-follower', { name: 'Magnus' }, ctxFor()).ok, true)

  // Mage (+70) wielding a Tech Fine Revolver suffers critical mismatch interference
  const mageGun = runtime.executeCommand('evaluate-item-aptitude', { itemName: 'Fine Revolver', aptitudeOverride: 70 }, ctxFor())
  assert.equal(mageGun.ok, true)
  if (mageGun.ok) {
    const r = mageGun.result as Record<string, unknown>
    assert.equal(r.itemAffinity, 'tech')
    assert.equal(r.status, 'critical-mismatch')
    assert.equal((r.critFailPenaltyPct as number) >= 35, true)
  }

  // Mage (+80) wielding Arcane Sword gets optimal Magick Power Available
  const mageSword = runtime.executeCommand('evaluate-item-aptitude', { itemName: 'Arcane Sword', aptitudeOverride: 80 }, ctxFor())
  assert.equal(mageSword.ok, true)
  if (mageSword.ok) {
    const r = mageSword.result as Record<string, unknown>
    assert.equal(r.itemAffinity, 'magick')
    assert.equal(r.status, 'optimal')
    assert.equal(r.magickPowerAvailablePct, 90)
  }
})

test('evaluate-dialogue-check handles persuasion/bribe/dumb-speech, identify-gear charges Wise Woman fee, and consume-tech-charge enforces batteries', () => {
  const runtime = makeRuntime()
  // Dumb speech (IN <= 4) overrides persuasion
  const dumb = runtime.executeCommand('evaluate-dialogue-check', { checkKind: 'persuasion', difficulty: 4, intelligenceOverride: 3 }, ctxFor())
  assert.equal(dumb.ok, true)
  if (dumb.ok) {
    const r = dumb.result as Record<string, unknown>
    assert.equal(r.dumbDialogue, true)
    assert.equal(r.passed, false)
  }

  // Bribe deducts gold cleanly
  const startGold = runtime.snapshotFor('0', 'Arcanum1-024-fixed').actor.gold
  const bribe = runtime.executeCommand('evaluate-dialogue-check', { checkKind: 'bribe', bribeCost: 50 }, ctxFor())
  assert.equal(bribe.ok, true)
  if (bribe.ok) {
    const r = bribe.result as Record<string, unknown>
    assert.equal(r.passed, true)
    assert.equal(r.goldRemaining, startGold - 50)
  }

  // Wise Woman identification deducts 100g & reveals bonus
  const idRes = runtime.executeCommand('identify-gear', { itemId: 'ring:1', itemName: 'Arcane Ring', method: 'wise-woman' }, ctxFor())
  assert.equal(idRes.ok, true)
  if (idRes.ok) {
    const r = idRes.result as Record<string, unknown>
    assert.equal(r.feePaid, 100)
    assert.equal(r.valueMultiplier, 3)
  }

  // Tesla Rod battery drain & OUT_OF_CHARGES enforcement + recharge
  const fire1 = runtime.executeCommand('consume-tech-charge', { deviceName: 'Tesla Rod', chargeKind: 'battery', cost: 10 }, ctxFor())
  assert.equal(fire1.ok, true)
  const empty = runtime.executeCommand('consume-tech-charge', { deviceName: 'Tesla Rod', chargeKind: 'battery', cost: 2 }, ctxFor())
  assert.equal(empty.ok, false)
  if (!empty.ok) assert.equal(empty.code, 'OUT_OF_CHARGES')
  const recharged = runtime.executeCommand('consume-tech-charge', { deviceName: 'Tesla Rod', chargeKind: 'battery', recharge: 15 }, ctxFor())
  assert.equal(recharged.ok, true)
})

test('evaluate-ending-epilogue synthesizes reactive multi-region slides from alignment, aptitude, reputations, and Kerghan outcome', () => {
  const runtime = makeRuntime()
  runtime.executeCommand('publish-headline', {
    title: 'HERO OF SHROUDED HILLS FREES THE BRIDGE!',
    reputation: 'Hero of Shrouded Hills',
  }, ctxFor())
  const ep = runtime.executeCommand('evaluate-ending-epilogue', {
    kerghanOutcome: 'persuaded',
    alignmentOverride: 65,
    aptitudeOverride: -60,
  }, ctxFor())
  assert.equal(ep.ok, true)
  if (ep.ok) {
    const r = ep.result as Record<string, unknown>
    assert.equal(r.slideCount, 4)
    const slides = r.slides as Array<{ region: string; headline: string }>
    assert.equal(slides[0]?.headline.includes('Reason'), true)
    assert.equal(slides[1]?.headline.includes('Prospers'), true)
    assert.equal(slides[2]?.headline.includes('Steam'), true)
    assert.equal(slides[3]?.headline.includes('Savior'), true)
  }
})

test('Milestone O: witnessed crime & bounty resolution, arcane scroll/staff mana charges, and IN/4 maintained spell upkeep', () => {
  const runtime = makeRuntime()

  // 1. Unwitnessed theft incurs no bounty; witnessed theft alerts guards & adds 150g bounty
  const unwit = runtime.executeCommand('commit-crime', { town: 'Shrouded Hills', crimeKind: 'theft', witnessed: false }, ctxFor())
  assert.equal(unwit.ok, true)
  if (unwit.ok) {
    const r = unwit.result as Record<string, unknown>
    assert.equal(r.guardsAlerted, false)
    assert.equal(r.bountyGold, 0)
  }

  const wit = runtime.executeCommand('commit-crime', { town: 'Shrouded Hills', crimeKind: 'theft', witnessed: true, witnessName: 'Constable Owens' }, ctxFor())
  assert.equal(wit.ok, true)
  if (wit.ok) {
    const r = wit.result as Record<string, unknown>
    assert.equal(r.guardsHostile, true)
    assert.equal(r.bountyGold, 150)
  }

  // Persuade fail with 0 persuasion, then clear via pay-fine
  const persFail = runtime.executeCommand('resolve-bounty', { town: 'Shrouded Hills', method: 'persuade', persuasionOverride: 0 }, ctxFor())
  assert.equal(persFail.ok, true)
  if (persFail.ok) {
    const r = persFail.result as Record<string, unknown>
    assert.equal(r.cleared, false)
    assert.equal(r.guardsHostile, true)
  }

  const fine = runtime.executeCommand('resolve-bounty', { town: 'Shrouded Hills', method: 'pay-fine' }, ctxFor())
  assert.equal(fine.ok, true)
  if (fine.ok) {
    const r = fine.result as Record<string, unknown>
    assert.equal(r.cleared, true)
    assert.equal(r.paidGold, 150)
    assert.equal(r.guardsHostile, false)
  }

  // 2. Arcane Scroll (0 Fatigue) & Staff mana charges + high tech interference
  const startFatigue = runtime.snapshotFor('0', 'Arcanum1-024-fixed').actor.fatiguePoints
  const scroll = runtime.executeCommand('use-arcane-item', { itemName: 'Scroll of Harm', kind: 'scroll' }, ctxFor())
  assert.equal(scroll.ok, true)
  if (scroll.ok) {
    const r = scroll.result as Record<string, unknown>
    assert.equal(r.consumedScroll, true)
    assert.equal(r.fatigueCost, 0)
    assert.equal(r.heroFatigue, startFatigue)
  }

  const staff1 = runtime.executeCommand('use-arcane-item', { itemName: 'Arcane Staff', kind: 'staff', spellName: 'Fireflash', chargeCost: 50, maxCharges: 80 }, ctxFor())
  assert.equal(staff1.ok, true)
  if (staff1.ok) {
    const r = staff1.result as Record<string, unknown>
    assert.equal(r.chargesRemaining, 30)
  }
  const staffEmpty = runtime.executeCommand('use-arcane-item', { itemName: 'Arcane Staff', kind: 'staff', chargeCost: 50, maxCharges: 80 }, ctxFor())
  assert.equal(staffEmpty.ok, false)
  if (!staffEmpty.ok) assert.equal(staffEmpty.code, 'OUT_OF_MANA')

  const fizzle = runtime.executeCommand('use-arcane-item', { itemName: 'Scroll of Harm', aptitudeOverride: -60 }, ctxFor())
  assert.equal(fizzle.ok, false)
  if (!fizzle.ok) assert.equal(fizzle.code, 'MAGICK_INTERFERENCE')

  // 3. Maintained spell IN/4 slot cap (IN 8 -> 2 slots), non-stacking, and Fatigue auto-cancel at 0
  const m1 = runtime.executeCommand('tick-maintained-spells', { action: 'cast', spellName: 'Shield of Protection', upkeepPerTick: 6, intelligenceOverride: 8 }, ctxFor())
  assert.equal(m1.ok, true)
  const dup = runtime.executeCommand('tick-maintained-spells', { action: 'cast', spellName: 'Shield of Protection', upkeepPerTick: 6, intelligenceOverride: 8 }, ctxFor())
  assert.equal(dup.ok, true)
  if (dup.ok) {
    const r = dup.result as Record<string, unknown>
    assert.equal(r.alreadyActive, true)
    assert.equal(r.stacked, false)
  }
  const m2 = runtime.executeCommand('tick-maintained-spells', { action: 'cast', spellName: 'Agility of Fire', upkeepPerTick: 6, intelligenceOverride: 8 }, ctxFor())
  assert.equal(m2.ok, true)
  const m3 = runtime.executeCommand('tick-maintained-spells', { action: 'cast', spellName: 'Hasten', upkeepPerTick: 6, intelligenceOverride: 8 }, ctxFor())
  assert.equal(m3.ok, false)
  if (!m3.ok) assert.equal(m3.code, 'MAINTAINED_SLOT_CAP')

  const exhaust = runtime.executeCommand('tick-maintained-spells', { action: 'tick', ticks: 10 }, ctxFor())
  assert.equal(exhaust.ok, true)
  if (exhaust.ok) {
    const r = exhaust.result as Record<string, unknown>
    assert.equal(r.fatigue, 0)
    assert.deepEqual(r.autoCancelled, ['Shield of Protection', 'Agility of Fire'])
    assert.deepEqual(r.activeSlots, [])
  }
})

test('Milestone P: equipment durability/breakage vs stone, darkness/torch lighting penalties, and party follower auto-level XP', () => {
  const runtime = makeRuntime()

  // 1. Stone Golem 3x weapon wear -> breakage at 0 condition -> repair restoration
  const hit1 = runtime.executeCommand('degrade-equipment', { itemName: 'Balanced Sword', targetMaterial: 'stone', wear: 20 }, ctxFor())
  assert.equal(hit1.ok, true)
  if (hit1.ok) {
    const r = hit1.result as Record<string, unknown>
    assert.equal(r.wearApplied, 60)
    assert.equal(r.condition, 40)
    assert.equal(r.broken, false)
  }
  const shatter = runtime.executeCommand('degrade-equipment', { itemName: 'Balanced Sword', targetMaterial: 'stone', wear: 20 }, ctxFor())
  assert.equal(shatter.ok, true)
  if (shatter.ok) {
    const r = shatter.result as Record<string, unknown>
    assert.equal(r.condition, 0)
    assert.equal(r.broken, true)
    assert.equal(r.damageMultiplier, 0.25)
  }
  const rep = runtime.executeCommand('degrade-equipment', { itemName: 'Balanced Sword', repair: 75 }, ctxFor())
  assert.equal(rep.ok, true)
  if (rep.ok) {
    const r = rep.result as Record<string, unknown>
    assert.equal(r.condition, 75)
    assert.equal(r.broken, false)
  }
  const arcane = runtime.executeCommand('degrade-equipment', { itemName: 'Arcane Great Sword', targetMaterial: 'stone', wear: 30 }, ctxFor())
  assert.equal(arcane.ok, true)
  if (arcane.ok) {
    const r = arcane.result as Record<string, unknown>
    assert.equal(r.unbreakable, true)
    assert.equal(r.wearApplied, 0)
    assert.equal(r.condition, 100)
  }

  // 2. Darkness hit penalty (-40% in dungeon) eliminated by Lantern, which reveals Prowling
  const dark = runtime.executeCommand('evaluate-lighting', { ambientLight: 'dungeon', lightSource: 'none' }, ctxFor())
  assert.equal(dark.ok, true)
  if (dark.ok) {
    const r = dark.result as Record<string, unknown>
    assert.equal(r.toHitPenaltyPct, -40)
  }
  const lit = runtime.executeCommand('evaluate-lighting', { ambientLight: 'dungeon', lightSource: 'lantern', prowling: true }, ctxFor())
  assert.equal(lit.ok, true)
  if (lit.ok) {
    const r = lit.result as Record<string, unknown>
    assert.equal(r.toHitPenaltyPct, 0)
    assert.equal(r.lightRadiusTiles, 12)
    assert.equal(r.revealedByLight, true)
    assert.equal(r.stealthPenaltyPct, -50)
  }

  // 3. Shared Party XP auto-levels hero + Virgil via Cleric/Melee scheme
  const xp = runtime.executeCommand('grant-party-xp', { xp: 2400, source: 'Shrouded Hills Bridge' }, ctxFor())
  assert.equal(xp.ok, true)
  if (xp.ok) {
    const r = xp.result as Record<string, unknown>
    assert.equal(r.heroLevel, 2)
    assert.equal(r.heroLevelsGained, 1)
    const followers = r.followerUpdates as Array<{ name: string; level: number; levelsGained: number; scheme: string }>
    assert.equal(followers[0]?.name, 'Virgil')
    assert.equal(followers[0]?.level, 2)
    assert.equal(followers[0]?.levelsGained, 1)
  }
})

test('Milestone Q: Backstab multiplier & Master stealth retention, reaction-gated town rumors, and 95%-capped 5-channel damage resistance', () => {
  const runtime = makeRuntime()

  // 1. Backstab rejects firearms & untrained axes; Master dagger backstab deals 3.25x and stays prowling
  const gun = runtime.executeCommand('perform-backstab', { weaponKind: 'firearm' }, ctxFor())
  assert.equal(gun.ok, false)
  if (!gun.ok) assert.equal(gun.code, 'INVALID_BACKSTAB_WEAPON')

  const axeFail = runtime.executeCommand('perform-backstab', { weaponKind: 'axe', trainingOverride: 'apprentice' }, ctxFor())
  assert.equal(axeFail.ok, false)
  if (!axeFail.ok) assert.equal(axeFail.code, 'NEEDS_EXPERT_BACKSTAB')

  const master = runtime.executeCommand('perform-backstab', {
    targetName: 'Lukan the Witless',
    weaponKind: 'dagger',
    prowling: true,
    baseDamage: 16,
    ranksOverride: 5,
    trainingOverride: 'master',
  }, ctxFor())
  assert.equal(master.ok, true)
  if (master.ok) {
    const r = master.result as Record<string, unknown>
    assert.equal(r.qualified, true)
    assert.equal(r.multiplier, 3.25)
    assert.equal(r.finalDamage, 52)
    assert.equal(r.remainedProwling, true)
  }

  // 2. Town rumors reject low reaction (< 35), unlock Bessie Toone Mine at >= 35
  const low = runtime.executeCommand('evaluate-rumors', { town: 'Shrouded Hills', reaction: 20 }, ctxFor())
  assert.equal(low.ok, false)
  if (!low.ok) assert.equal(low.code, 'LOW_REACTION')

  const rum = runtime.executeCommand('evaluate-rumors', { town: 'Shrouded Hills', reaction: 60 }, ctxFor())
  assert.equal(rum.ok, true)
  if (rum.ok) {
    const r = rum.result as Record<string, unknown>
    assert.equal(r.unlockedLocation, 'Bessie Toone Mine')
    assert.equal(r.totalRumors, 1)
  }

  // 3. 5-channel damage resistance caps at 95% and amplifies negative resistance
  const capped = runtime.executeCommand('resolve-damage-resistance', { channel: 'fire', rawDamage: 100, resistance: 120 }, ctxFor())
  assert.equal(capped.ok, true)
  if (capped.ok) {
    const r = capped.result as Record<string, unknown>
    assert.equal(r.effectiveResistance, 95)
    assert.equal(r.cappedAt95, true)
    assert.equal(r.finalDamage, 5)
  }
  const vuln = runtime.executeCommand('resolve-damage-resistance', { channel: 'fire', rawDamage: 40, resistance: -50 }, ctxFor())
  assert.equal(vuln.ok, true)
  if (vuln.ok) {
    const r = vuln.result as Record<string, unknown>
    assert.equal(r.finalDamage, 60)
  }
})

test('Milestone R: Pick Pocket risk & Master stealth, Ancient Pagan God altar circle conflicts, and Throwing boomerang/range scaling', () => {
  const runtime = makeRuntime()

  // 1. Pick Pocket failure triggers detection (-30 reaction), Master avoids detection even on failed roll
  const caught = runtime.executeCommand('evaluate-pickpocket-risk', { targetName: 'Ristezze', ranksOverride: 0, roll: 99 }, ctxFor())
  assert.equal(caught.ok, true)
  if (caught.ok) {
    const r = caught.result as Record<string, unknown>
    assert.equal(r.succeeded, false)
    assert.equal(r.detected, true)
    assert.equal(r.reactionDelta, -30)
  }
  const masterMiss = runtime.executeCommand('evaluate-pickpocket-risk', { targetName: 'Ristezze', ranksOverride: 5, trainingOverride: 'master', roll: 99 }, ctxFor())
  assert.equal(masterMiss.ok, true)
  if (masterMiss.ok) {
    const r = masterMiss.result as Record<string, unknown>
    assert.equal(r.detected, false)
    assert.equal(r.reactionDelta, 0)
  }

  // 2. Pagan Altar offering validation, Good->Evil conflict replacement, and Velorien chain prerequisite
  const wrong = runtime.executeCommand('evaluate-pagan-altar', { god: "Ter'el", offering: 'Ruby' }, ctxFor())
  assert.equal(wrong.ok, false)
  if (!wrong.ok) assert.equal(wrong.code, 'WRONG_OFFERING')

  const good = runtime.executeCommand('evaluate-pagan-altar', { god: "Ter'el", offering: "Li'tani" }, ctxFor())
  assert.equal(good.ok, true)
  const evil = runtime.executeCommand('evaluate-pagan-altar', { god: 'Torg', offering: 'Ruby' }, ctxFor())
  assert.equal(evil.ok, true)
  if (evil.ok) {
    const r = evil.result as Record<string, unknown>
    assert.equal(r.replacedConflictingCircle, true)
    assert.equal(r.previousGod, "Ter'el")
  }
  const velBlocked = runtime.executeCommand('evaluate-pagan-altar', { god: 'Velorien', offering: 'Final Sacrifice' }, ctxFor())
  assert.equal(velBlocked.ok, false)
  if (!velBlocked.ok) assert.equal(velBlocked.code, 'ALTAR_CHAIN_INCOMPLETE')

  // 3. Throwing boomerang return, Master zero range penalty, and OUT_OF_THROW_RANGE enforcement
  const boom = runtime.executeCommand('evaluate-throwing-range', {
    weaponName: 'Aerial Decapitator',
    distanceTiles: 16,
    strengthOverride: 14,
    ranksOverride: 5,
    trainingOverride: 'master',
  }, ctxFor())
  assert.equal(boom.ok, true)
  if (boom.ok) {
    const r = boom.result as Record<string, unknown>
    assert.equal(r.returnsToHand, true)
    assert.equal(r.rangePenaltyPct, 0)
    assert.equal(r.hitChancePct, 95)
  }
  const tooFar = runtime.executeCommand('evaluate-throwing-range', { weaponName: 'Balanced Boomerang', distanceTiles: 40, strengthOverride: 8 }, ctxFor())
  assert.equal(tooFar.ok, false)
  if (!tooFar.ok) assert.equal(tooFar.code, 'OUT_OF_THROW_RANGE')
})

test('Milestone S: Hexed item curse lock & Remove Curse, deployed mechanical traps, and co-op loot distribution', () => {
  const runtime = makeRuntime()

  // 1. Bangellian Scourge hex locks item until Remove Curse
  const eq = runtime.executeCommand('evaluate-hex-curse', { action: 'equip', itemName: 'Bangellian Scourge' }, ctxFor())
  assert.equal(eq.ok, true)
  const blocked = runtime.executeCommand('evaluate-hex-curse', { action: 'unequip', itemName: 'Bangellian Scourge' }, ctxFor())
  assert.equal(blocked.ok, false)
  if (!blocked.ok) assert.equal(blocked.code, 'CURSED_ITEM_LOCKED')
  const clean = runtime.executeCommand('evaluate-hex-curse', { action: 'remove-curse', itemName: 'Bangellian Scourge' }, ctxFor())
  assert.equal(clean.ok, true)
  const unEq = runtime.executeCommand('evaluate-hex-curse', { action: 'unequip', itemName: 'Bangellian Scourge' }, ctxFor())
  assert.equal(unEq.ok, true)

  // 2. Bear Trap deploy -> trigger deals 22 dmg + 2 rounds root -> second trigger fails
  const arm = runtime.executeCommand('deploy-mechanical-trap', { action: 'deploy', trapName: 'Bear Trap' }, ctxFor())
  assert.equal(arm.ok, true)
  const snap = runtime.executeCommand('deploy-mechanical-trap', { action: 'trigger', trapName: 'Bear Trap', targetName: 'Ailing Wolf' }, ctxFor())
  assert.equal(snap.ok, true)
  if (snap.ok) {
    const r = snap.result as Record<string, unknown>
    assert.equal(r.damageDealt, 22)
    assert.equal(r.immobilizeRounds, 2)
  }
  const spent = runtime.executeCommand('deploy-mechanical-trap', { action: 'trigger', trapName: 'Bear Trap' }, ctxFor())
  assert.equal(spent.ok, false)
  if (!spent.ok) assert.equal(spent.code, 'NO_ARMED_TRAP')

  // 3. Co-op equal-gold-split & round-robin loot distribution
  const startGold = runtime.snapshotFor('0', 'Arcanum1-024-fixed').actor.gold
  const split = runtime.executeCommand('distribute-coop-loot', { mode: 'equal-gold-split', goldAmount: 300, members: ['Hero', 'Virgil', 'Magnus'] }, ctxFor())
  assert.equal(split.ok, true)
  if (split.ok) {
    const r = split.result as Record<string, unknown>
    assert.equal(r.perMemberGold, 100)
    assert.equal(r.heroGold, startGold + 100)
  }
  const rr1 = runtime.executeCommand('distribute-coop-loot', { mode: 'round-robin', itemName: 'Fine Steel Dagger', members: ['Hero', 'Virgil'] }, ctxFor())
  const rr2 = runtime.executeCommand('distribute-coop-loot', { mode: 'round-robin', itemName: 'Arcane Ring', members: ['Hero', 'Virgil'] }, ctxFor())
  assert.equal(rr1.ok && rr2.ok, true)
  if (rr1.ok && rr2.ok) {
    assert.equal((rr1.result as Record<string, unknown>).recipient, 'Hero')
    assert.equal((rr2.result as Record<string, unknown>).recipient, 'Virgil')
  }
})

test('Milestone T: Conjure Spirit corpse questioning, tech schematic upgrade crafting, and 24-hour NPC shop/sleep schedules', () => {
  const runtime = makeRuntime()

  // 1. Conjure Spirit extracts Preston Radcliffe clue, rejects disintegrated & deep-tech corpses
  const spirit = runtime.executeCommand('conjure-spirit', { corpseName: 'Preston Radcliffe' }, ctxFor())
  assert.equal(spirit.ok, true)
  if (spirit.ok) {
    const r = spirit.result as Record<string, unknown>
    assert.equal(r.questHook, 'Schuyler & Sons Ring Investigation')
  }
  const ash = runtime.executeCommand('conjure-spirit', { corpseName: 'Preston Radcliffe', disintegrated: true }, ctxFor())
  assert.equal(ash.ok, false)
  if (!ash.ok) assert.equal(ash.code, 'CORPSE_DESTROYED')

  // 2. Tech schematic upgrade enforces expertise and appends Pyrotechnic Axe to inventory
  const lowExp = runtime.executeCommand('craft-upgrade', { schematic: 'Pyrotechnic Axe', expertise: 30 }, ctxFor())
  assert.equal(lowExp.ok, false)
  if (!lowExp.ok) assert.equal(lowExp.code, 'INSUFFICIENT_EXPERTISE')

  const axe = runtime.executeCommand('craft-upgrade', { schematic: 'Pyrotechnic Axe', expertise: 70 }, ctxFor())
  assert.equal(axe.ok, true)
  if (axe.ok) {
    const r = axe.result as Record<string, unknown>
    assert.equal(r.resultValue, 1800)
  }

  // 3. 24-hour shopkeeper schedule: open at 10:00, sleeping & trespassing at 23:00
  const day = runtime.executeCommand('evaluate-schedule', { npcName: 'Ristezze', hour: 10 }, ctxFor())
  assert.equal(day.ok, true)
  if (day.ok) {
    const r = day.result as Record<string, unknown>
    assert.equal(r.shopOpen, true)
    assert.equal(r.trespassingIfInside, false)
  }
  const night = runtime.executeCommand('evaluate-schedule', { npcName: 'Ristezze', hour: 23 }, ctxFor())
  assert.equal(night.ok, true)
  if (night.ok) {
    const r = night.result as Record<string, unknown>
    assert.equal(r.shopOpen, false)
    assert.equal(r.sleeping, true)
    assert.equal(r.trespassingIfInside, true)
  }
})

test('Milestone U: Telekinesis remote pull, Invisibility/Mirror Image/Reflection Shield defenses, and extended campaign summary', () => {
  const runtime = makeRuntime()

  // 1. Telekinesis pulls item at 9 tiles, rejects > 12 tiles
  const tk = runtime.executeCommand('cast-telekinesis', { targetName: 'Silver Key', targetKind: 'item', distanceTiles: 9 }, ctxFor())
  assert.equal(tk.ok, true)
  if (tk.ok) {
    const r = tk.result as Record<string, unknown>
    assert.equal(r.bypassedFloorTraps, true)
    assert.equal(r.fatigueCost, 8)
  }
  const tooFar = runtime.executeCommand('cast-telekinesis', { targetName: 'Silver Key', distanceTiles: 18 }, ctxFor())
  assert.equal(tooFar.ok, false)
  if (!tooFar.ok) assert.equal(tooFar.code, 'OUT_OF_TELEKINESIS_RANGE')

  // 2. Illusion defenses: Invisibility -60% hit, Mirror Image decoy absorb, Reflection Shield reflect
  const inv = runtime.executeCommand('evaluate-illusion-defense', { defenseKind: 'invisibility', attackerPerception: 10 }, ctxFor())
  assert.equal(inv.ok, true)
  if (inv.ok) assert.equal((inv.result as Record<string, unknown>).attackerHitPenaltyPct, -60)

  const mir = runtime.executeCommand('evaluate-illusion-defense', { defenseKind: 'mirror-image', decoys: 3 }, ctxFor())
  assert.equal(mir.ok, true)
  if (mir.ok) {
    const r = mir.result as Record<string, unknown>
    assert.equal(r.absorbedByDecoy, true)
    assert.equal(r.remainingDecoys, 2)
  }

  const ref = runtime.executeCommand('evaluate-illusion-defense', { defenseKind: 'reflection-shield', incomingSpell: true }, ctxFor())
  assert.equal(ref.ok, true)
  if (ref.ok) assert.equal((ref.result as Record<string, unknown>).reflectedToCaster, true)

  // 3. Extended campaign summary consolidates bounties/headlines cleanly
  runtime.executeCommand('commit-crime', { town: 'Tarant', crimeKind: 'trespass', witnessed: true }, ctxFor())
  const sum = runtime.executeCommand('snapshot-extended-summary', {}, ctxFor())
  assert.equal(sum.ok, true)
  if (sum.ok) {
    const r = sum.result as Record<string, unknown>
    assert.equal((r.bounties as unknown[]).length, 1)
    assert.equal(r.headlineCount, 1)
  }
})

test('Milestone V: weather elemental/ranged modifiers and full extended campaign checkpoint round-trip', () => {
  const runtime = makeRuntime()
  const storm = runtime.executeCommand('evaluate-weather', { weather: 'storm' }, ctxFor())
  assert.equal(storm.ok, true)
  if (storm.ok) {
    const r = storm.result as Record<string, unknown>
    assert.equal(r.rangedPenaltyPct, -20)
    assert.equal(r.electricalDamageModPct, 20)
    assert.equal(r.fireDamageModPct, -15)
  }
  runtime.executeCommand('commit-crime', { town: 'Shrouded Hills', crimeKind: 'theft', witnessed: true }, ctxFor())
  runtime.executeCommand('evaluate-pagan-altar', { god: "Ter'el", offering: "Li'tani" }, ctxFor())
  runtime.executeCommand('evaluate-rumors', { town: 'Tarant', reaction: 60 }, ctxFor())
  runtime.executeCommand('evaluate-hex-curse', { action: 'equip', itemName: 'Dark Helm' }, ctxFor())
  runtime.executeCommand('deploy-mechanical-trap', { action: 'deploy', trapName: 'Spike Trap' }, ctxFor())
  runtime.executeCommand('publish-headline', { title: 'STORM HITS SHROUDED HILLS!' }, ctxFor())

  const cp = runtime.toCheckpoint()
  const restored = makeRuntime()
  restored.fromCheckpoint(cp)
  const summary = restored.executeCommand('snapshot-extended-summary', {}, ctxFor())
  assert.equal(summary.ok, true)
  if (summary.ok) {
    const r = summary.result as Record<string, unknown>
    assert.equal(r.weather, 'storm')
    assert.equal((r.bounties as unknown[]).length, 1)
    assert.equal((r.blessing as { activeGod: string }).activeGod, "Ter'el")
    assert.equal(r.rumorCount, 1)
    assert.equal(r.cursedItemCount, 1)
    assert.equal(r.armedTrapCount, 1)
    assert.equal(r.headlineCount, 2)
  }
})

test('Milestone W: retail reputation, blessing/curse, and written-document archive ledger with checkpoint round-trip', () => {
  const runtime = makeRuntime()

  // 1. Grant retail reputation (Thieves Underground #1001)
  const rep = runtime.executeCommand(
    'record-reputation',
    {
      action: 'grant',
      reputationId: '1001',
      title: 'Member of the Thieves Underground',
      description: 'Enables black market stores and free job leads.',
      alignmentDelta: -5,
      reactionDelta: 10,
    },
    ctxFor(),
  )
  assert.equal(rep.ok, true)
  if (rep.ok) {
    const r = rep.result as Record<string, unknown>
    assert.equal(r.added, true)
    assert.equal(r.alignment, -5)
    assert.equal((r.reputations as unknown[]).length, 1)
  }

  // 2. Apply retail blessing (#510 Sacred Chalice) and curse (#500 Gypsy Blood Curse)
  const bless = runtime.executeCommand(
    'apply-blessing-or-curse',
    {
      action: 'apply',
      kind: 'blessing',
      entryId: '510',
      effectId: '8',
      label: 'Sacred Chalice Blessing',
      logText: 'While possessing the Sacred Chalice, you are blessed.',
    },
    ctxFor(),
  )
  assert.equal(bless.ok, true)
  const curse = runtime.executeCommand(
    'apply-blessing-or-curse',
    {
      action: 'apply',
      kind: 'curse',
      entryId: '500',
      effectId: '114',
      label: 'Gypsy Blood Curse',
      logText: 'For killing Madame Toussaude, you have received an ancient gypsy blood curse.',
    },
    ctxFor(),
  )
  assert.equal(curse.ok, true)
  if (curse.ok) {
    const r = curse.result as Record<string, unknown>
    assert.equal((r.activeEntries as unknown[]).length, 2)
  }

  // 3. Read retail written document (Stennar's Journal #1010) — first read awards XP + unlocks location, second read does not double-award XP
  const read1 = runtime.executeCommand(
    'read-written-document',
    {
      docId: '1010',
      docKind: 'book',
      title: "Gilbert Bates' Journal",
      unlockedLocation: 'loc:black-mountain-mines',
      firstReadXp: 150,
    },
    ctxFor(),
  )
  assert.equal(read1.ok, true)
  if (read1.ok) {
    const r = read1.result as Record<string, unknown>
    assert.equal(r.firstRead, true)
    assert.equal(r.xpAwarded, 150)
    assert.equal(r.unlockedLocation, 'loc:black-mountain-mines')
  }
  const read2 = runtime.executeCommand(
    'read-written-document',
    { docId: '1010', docKind: 'book', title: "Gilbert Bates' Journal", firstReadXp: 150 },
    ctxFor(),
  )
  assert.equal(read2.ok, true)
  if (read2.ok) {
    const r = read2.result as Record<string, unknown>
    assert.equal(r.firstRead, false)
    assert.equal(r.xpAwarded, 0)
  }

  // 4. Checkpoint round-trip preserves Milestone W state
  const cp = runtime.toCheckpoint()
  const restored = makeRuntime()
  restored.fromCheckpoint(cp)
  const summary = restored.executeCommand('snapshot-extended-summary', {}, ctxFor())
  assert.equal(summary.ok, true)
  if (summary.ok) {
    const r = summary.result as Record<string, unknown>
    assert.equal(r.reputationCount, 1)
    assert.equal(r.blessingOrCurseCount, 2)
    assert.equal(r.readDocumentCount, 1)
  }
})

test('Milestone X: Tulla College Mastery half-fatigue upkeep and Summoned Ally / Mechanical Automaton combat turn AI', () => {
  const runtime = makeRuntime()

  // 1. Before mastery, a 20 FT Summoning spell costs 20 FT; after Tulla mastery, it costs 10 FT (50% saved)
  const before = runtime.executeCommand(
    'evaluate-college-mastery',
    { college: 'summoning', action: 'check', baseFatigueCost: 20 },
    ctxFor(),
  )
  assert.equal(before.ok, true)
  if (before.ok) {
    const r = before.result as Record<string, unknown>
    assert.equal(r.mastered, false)
    assert.equal(r.effectiveFatigueCost, 20)
  }

  const grant = runtime.executeCommand(
    'evaluate-college-mastery',
    { college: 'summoning', action: 'grant', baseFatigueCost: 20 },
    ctxFor(),
  )
  assert.equal(grant.ok, true)
  if (grant.ok) {
    const r = grant.result as Record<string, unknown>
    assert.equal(r.mastered, true)
    assert.equal(r.effectiveFatigueCost, 10)
    assert.equal(r.fatigueSaved, 10)
  }

  // 2. Summon a magical Ogre (upkeep halved from 4 FT -> 2 FT by Summoning mastery) & deploy a Mechanical Automaton (0 FT upkeep)
  const ogre = runtime.executeCommand(
    'command-summoned-ally',
    { action: 'summon', allyId: 'ogre-1', name: 'Summoned Ogre', kind: 'elemental', attackDamage: 20, upkeepFatigue: 4 },
    ctxFor(),
  )
  assert.equal(ogre.ok, true)
  if (ogre.ok) {
    const r = ogre.result as Record<string, unknown>
    assert.equal(r.upkeepFatigue, 2)
    assert.equal(r.isConstruct, false)
  }

  const automaton = runtime.executeCommand(
    'command-summoned-ally',
    { action: 'summon', allyId: 'auto-1', name: 'Mechanical Automaton', kind: 'automaton', attackDamage: 30 },
    ctxFor(),
  )
  assert.equal(automaton.ok, true)
  if (automaton.ok) {
    const r = automaton.result as Record<string, unknown>
    assert.equal(r.upkeepFatigue, 0)
    assert.equal(r.isConstruct, true)
  }

  // 3. Execute combat turn AI for Mechanical Automaton (0 FT upkeep, AC mitigation)
  const turn = runtime.executeCommand(
    'command-summoned-ally',
    { action: 'attack-turn', allyId: 'auto-1', targetName: 'Kite Shaman', targetAc: 20 },
    ctxFor(),
  )
  assert.equal(turn.ok, true)
  if (turn.ok) {
    const r = turn.result as Record<string, unknown>
    assert.equal(r.upkeepPaid, 0)
    assert.equal(r.damageDealt, 24)
  }

  // 4. Checkpoint round-trip preserves mastered colleges & active summoned allies
  const cp = runtime.toCheckpoint()
  const restored = makeRuntime()
  restored.fromCheckpoint(cp)
  const summary = restored.executeCommand('snapshot-extended-summary', {}, ctxFor())
  assert.equal(summary.ok, true)
  if (summary.ok) {
    const r = summary.result as Record<string, unknown>
    assert.equal(r.masteredCollegeCount, 1)
    assert.equal(r.activeSummonCount, 2)
  }
})

test('Milestone Y: Authoritative Companion Combat, Auto-Heal (Magickal vs Tech Salve), Tech Interference & Resurrect AI', () => {
  const runtime = makeRuntime()

  // 1. Magickal healer (Virgil, aptitude +30) auto-heals an injured hero (<60% HP) with Minor Healing
  const virgilHeal = runtime.executeCommand(
    'evaluate-companion-ai-turn',
    {
      companionName: 'Virgil',
      aptitude: 30,
      role: 'healer',
      targetHp: 12,
      targetMaxHp: 40,
      targetTechAptitude: 0,
      manaFatigue: 60,
    },
    ctxFor(),
  )
  assert.equal(virgilHeal.ok, true)
  if (virgilHeal.ok) {
    const r = virgilHeal.result as Record<string, unknown>
    assert.equal(r.actionTaken, 'cast-heal')
    assert.equal(r.spellName, 'Minor Healing')
    assert.ok((r.healAmount as number) >= 20)
    assert.equal(r.fatigueSpent, 10)
    assert.equal(r.remainingFatigue, 50)
  }

  // 2. Magickal heal fizzles on a heavily technological hero (targetTechAptitude <= -50)
  const fizzle = runtime.executeCommand(
    'evaluate-companion-ai-turn',
    {
      companionName: 'Virgil',
      aptitude: 30,
      role: 'healer',
      targetHp: 10,
      targetMaxHp: 40,
      targetTechAptitude: -70,
    },
    ctxFor(),
  )
  assert.equal(fizzle.ok, true)
  if (fizzle.ok) {
    const r = fizzle.result as Record<string, unknown>
    assert.equal(r.actionTaken, 'heal-fizzled')
    assert.equal(r.techInterference, true)
    assert.equal(r.healAmount, 0)
  }

  // 3. Technological companion (Jayna Stiles, aptitude -45) applies Healing Salve with 0 fatigue even on tech hero
  const jaynaSalve = runtime.executeCommand(
    'evaluate-companion-ai-turn',
    {
      companionName: 'Jayna Stiles',
      aptitude: -45,
      role: 'healer',
      targetHp: 10,
      targetMaxHp: 40,
      targetTechAptitude: -70,
      salvesRemaining: 3,
    },
    ctxFor(),
  )
  assert.equal(jaynaSalve.ok, true)
  if (jaynaSalve.ok) {
    const r = jaynaSalve.result as Record<string, unknown>
    assert.equal(r.actionTaken, 'apply-salve')
    assert.equal(r.fatigueSpent, 0)
    assert.equal(r.salvesRemaining, 2)
    assert.ok((r.healAmount as number) >= 20)
  }

  // 4. Virgil resurrects a downed hero (restores 50% max HP, costs 25 FT)
  const resurrect = runtime.executeCommand(
    'evaluate-companion-ai-turn',
    {
      companionName: 'Virgil',
      aptitude: 30,
      role: 'healer',
      targetDowned: true,
      targetHp: 0,
      targetMaxHp: 40,
    },
    ctxFor(),
  )
  assert.equal(resurrect.ok, true)
  if (resurrect.ok) {
    const r = resurrect.result as Record<string, unknown>
    assert.equal(r.actionTaken, 'resurrect')
    assert.equal(r.restoredHp, 20)
    assert.equal(r.fatigueSpent, 25)
  }

  // 5. When party HP is healthy (>= 60%), companion executes combat strike against enemy
  const strike = runtime.executeCommand(
    'evaluate-companion-ai-turn',
    {
      companionName: 'Virgil',
      aptitude: 30,
      role: 'healer',
      targetHp: 38,
      targetMaxHp: 40,
      enemyName: 'Kite Shaman',
      enemyAc: 20,
      attackDamage: 15,
    },
    ctxFor(),
  )
  assert.equal(strike.ok, true)
  if (strike.ok) {
    const r = strike.result as Record<string, unknown>
    assert.equal(r.actionTaken, 'combat-strike')
    assert.equal(r.damageDealt, 12)
  }

  // 6. Checkpoint round-trip preserves companion AI states (Virgil + Jayna Stiles)
  const cp = runtime.toCheckpoint()
  const restored = makeRuntime()
  restored.fromCheckpoint(cp)
  const summary = restored.executeCommand('snapshot-extended-summary', {}, ctxFor())
  assert.equal(summary.ok, true)
  if (summary.ok) {
    const r = summary.result as Record<string, unknown>
    assert.equal(r.companionAiCount, 2)
  }
})

test('Milestone Z: Authoritative Faction Standing, Ally/Rival Propagation, Shop Ban & Guard Aggro', () => {
  const runtime = makeRuntime()

  // 1. Earn +80 standing with Panarii Temple Priests (faction 8) -> Revered (0.8x shop discount)
  //    Allied Constables (3) gain +40 (Friendly, 0.9x); Rival Molochean Hand (7) lose -40 (Suspicious, shopBanned)
  const revered = runtime.executeCommand(
    'evaluate-faction-standing',
    {
      action: 'adjust',
      factionId: '8',
      factionName: 'Panarii Temple Priests',
      delta: 80,
      alliedFactionIds: ['3'],
      rivalFactionIds: ['7'],
    },
    ctxFor(),
  )
  assert.equal(revered.ok, true)
  if (revered.ok) {
    const r = revered.result as Record<string, unknown>
    assert.equal(r.standing, 80)
    assert.equal(r.band, 'Revered')
    assert.equal(r.shopPriceMultiplier, 0.8)
    assert.equal(r.shopBanned, false)
    assert.equal(r.hostile, false)
    const prop = r.propagated as Array<{ factionId: string; standing: number; relation: string }>
    assert.equal(prop.length, 2)
    assert.equal(prop[0]!.standing, 40)
    assert.equal(prop[1]!.standing, -40)
  }

  // 2. Drop Molochean Hand (7) another -20 -> -60 (Hostile, guardAggro, shopBanned, 2.0x)
  const hostile = runtime.executeCommand(
    'evaluate-faction-standing',
    { action: 'adjust', factionId: '7', factionName: 'Molochean Hand', delta: -20 },
    ctxFor(),
  )
  assert.equal(hostile.ok, true)
  if (hostile.ok) {
    const r = hostile.result as Record<string, unknown>
    assert.equal(r.standing, -60)
    assert.equal(r.band, 'Hostile')
    assert.equal(r.hostile, true)
    assert.equal(r.guardAggro, true)
    assert.equal(r.shopBanned, true)
    assert.equal(r.shopPriceMultiplier, 2.0)
  }

  // 3. Checkpoint round-trip preserves all 3 faction standing records
  const cp = runtime.toCheckpoint()
  const restored = makeRuntime()
  restored.fromCheckpoint(cp)
  const summary = restored.executeCommand('snapshot-extended-summary', {}, ctxFor())
  assert.equal(summary.ok, true)
  if (summary.ok) {
    const r = summary.result as Record<string, unknown>
    assert.equal(r.factionStandingCount, 3)
  }
})

test('Milestone AC: ClientAudioEngine looping music/ambient tracks, stereo SFX cues, and mixer mute', async () => {
  const { ClientAudioEngine } = (await import('../dist/browser.mjs')) as typeof import('../src/AGateBrowser')
  const { AUTHORITY_PROTOCOL_VERSION } = await import('../src/shared/AuthorityProtocol.ts')
  const playedLoops: string[] = []
  const stoppedLoops: string[] = []
  const playedCues: Array<{ soundId: string; gain: number; pan: number }> = []
  const audio = new ClientAudioEngine({
    resolveSoundUrl: sid => `asset://sound/${sid.replace(/[:/]+/g, '-')}.wav`,
    backend: {
      unlock: async () => {},
      playToneOrBuffer: async opts => {
        playedCues.push({ soundId: opts.soundId, gain: opts.gain, pan: opts.pan })
        return true
      },
      playLoopingTrack: async opts => {
        playedLoops.push(`${opts.category}:${opts.soundId}`)
        return true
      },
      stopLoopingTrack: cat => {
        stoppedLoops.push(cat)
      },
      setCategoryGain: () => {},
      dispose: () => {},
    },
  })

  // Queue region music before unlock; unlock immediately starts the queued track
  await audio.setMusicTheme('music:shrouded-hills')
  assert.equal(audio.activeMusicTrack, 'music:shrouded-hills')
  assert.equal(playedLoops.length, 0)

  await audio.unlock()
  assert.deepEqual(playedLoops, ['music:music:shrouded-hills'])

  // Switch to Void music and rain ambient loop
  await audio.setMusicTheme('music:void')
  await audio.setAmbientLoop('ambient:weather-rain')
  assert.equal(audio.activeMusicTrack, 'music:void')
  assert.equal(audio.activeAmbientTrack, 'ambient:weather-rain')

  // Positional stereo SFX cue
  audio.setListenerTile([100, 100])
  const rec = await audio.handleCue({
    version: AUTHORITY_PROTOCOL_VERSION,
    category: 'sfx',
    soundId: 'sfx:melee-hit',
    sourceTile: [106, 100],
  })
  assert.equal(rec.played, true)
  assert.ok(rec.pan > 0, 'Expected right-channel stereo pan for source to the east')
  assert.equal(playedCues.length, 1)

  // Clear music theme stops loop cleanly
  await audio.setMusicTheme('')
  assert.equal(audio.activeMusicTrack, null)
  assert.ok(stoppedLoops.includes('music'))
  audio.dispose()
})

test('Milestone AD: Live world-tick autonomy (companion auto-heal/resurrect, summon upkeep, and trap triggers)', () => {
  const runtime = makeRuntime()

  // Register Virgil as companion AI and a mechanical construct + magical summon
  runtime.executeCommand(
    'evaluate-companion-ai-turn',
    { companionName: 'Virgil', aptitude: 30, role: 'healer', manaFatigue: 60, targetHp: 40, targetMaxHp: 40 },
    ctxFor(),
  )
  runtime.executeCommand(
    'command-summoned-ally',
    { action: 'summon', allyId: 'auto-1', name: 'Mechanical Automaton', kind: 'automaton' },
    ctxFor(),
  )
  runtime.executeCommand(
    'command-summoned-ally',
    { action: 'summon', allyId: 'ogre-1', name: 'Summoned Ogre', kind: 'elemental', upkeepFatigue: 5 },
    ctxFor(),
  )

  // Injure hero below 60% HP and drain fatigue to 2 (so Ogre auto-dismisses on tick while Automaton stays active)
  const actor = runtime.actorStates.ensureActor('0')
  actor.maxHitPoints = 40
  actor.hitPoints = 10
  actor.fatiguePoints = 2

  // Deploy a bear trap right under a hostile NPC on the same map & tile
  const trapCtx = ctxFor()
  runtime.ingestAuthoritativeMapEntities(trapCtx.mapId, [
    { id: 'npc:hostile-wolf', type: 'Npc', name: 'Timber Wolf', location: trapCtx.location, hostile: true, maxHp: 20 },
  ])
  runtime.executeCommand(
    'deploy-mechanical-trap',
    { action: 'deploy', trapId: 'trap-1', trapName: 'Bear Trap' },
    trapCtx,
  )

  // Advance one 5-second world tick
  const tickRes = runtime.tick(5000, 5000)
  assert.equal(tickRes.changed, true)
  assert.ok(actor.hitPoints > 10, 'Virgil should have auto-healed the injured hero on tick')

  // Verify Ogre auto-dismissed for lack of fatigue while Automaton stayed active
  const summary = runtime.executeCommand('snapshot-extended-summary', {}, ctxFor())
  assert.equal(summary.ok, true)
  if (summary.ok) {
    const r = summary.result as Record<string, unknown>
    assert.equal(r.activeSummonCount, 1)
    assert.equal(r.armedTrapCount, 0, 'Bear Trap should have sprung on the hostile Timber Wolf')
  }

  // Verify Virgil auto-resurrects a downed hero on tick
  actor.hitPoints = 0
  actor.alive = false
  runtime.tick(5000, 10000)
  assert.equal(actor.alive, true)
  assert.equal(actor.hitPoints, 20)

  // Milestone AG: Hostile faction turns nearby faction NPC hostile & deals sight-range aggro damage on tick
  actor.hitPoints = 40
  runtime.executeCommand(
    'evaluate-faction-standing',
    { action: 'adjust', factionId: '3', factionName: 'Constables', delta: -60 },
    ctxFor(),
  )
  runtime.ingestAuthoritativeMapEntities(trapCtx.mapId, [
    { id: 'npc:constable-guard', type: 'Npc', name: 'Constable Guard', location: [12, 10], hostile: false, maxHp: 40 },
  ])
  const hpBeforeAggro = actor.hitPoints
  runtime.tick(5000, 15000, [{ actorId: '0', mapId: trapCtx.mapId, location: [10, 10] }])
  assert.ok(actor.hitPoints < hpBeforeAggro, 'Hostile Constable Guard within 6 tiles should aggro & damage hero')
})
