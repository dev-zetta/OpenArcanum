// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict'
import fs from 'node:fs'
import Module from 'node:module'
import path from 'node:path'
import test from 'node:test'
import { execFileSync } from 'node:child_process'
import { build } from 'esbuild'
import type { BetaCommandContext } from '../src/server/authority/GameplayRuntime.ts'
import type { AuthoritativeGuiBridge } from '../../../app/lib/authoritative-gui-bridge.ts'

const ROOT = path.resolve(import.meta.dirname, '../../..')
const CORE_OAMOD = path.join(ROOT, 'local-data/modules/arcanum-1074/archives/arcanum-core.oamod')

let cachedExportsPromise: Promise<{
  GameplayRuntime: typeof import('../src/server/authority/GameplayRuntime.ts').default
  ActorSessionStateStore: typeof import('../src/server/authority/ActorSessionStateStore.ts').ActorSessionStateStore
  MagickCastingEngine: typeof import('../src/shared/magic/MagickCollegesMatrix.ts').default
  expertiseFor: typeof import('../src/shared/magic/TechDisciplinesAndCrafting.ts').expertiseFor
  createEmptyTechState: typeof import('../src/shared/magic/TechDisciplinesAndCrafting.ts').createEmptyTechState
  learnTechDegree: typeof import('../src/shared/magic/TechDisciplinesAndCrafting.ts').learnTechDegree
  matchesAmmoInventoryLabel: typeof import('../../../app/lib/gui-bridge/actions/oracle-equipment-rules.ts').matchesAmmoInventoryLabel
  mapOracleQuestNumericState: typeof import('../../../app/lib/gui-bridge/actions/oracle-quest-progression.ts').mapOracleQuestNumericState
  formatOamodItemExamineSummary: typeof import('../../../app/lib/gui-bridge/data/archive-prototype-catalog.ts').formatOamodItemExamineSummary
}> | null = null

async function loadSweepModules() {
  if (!cachedExportsPromise) {
    cachedExportsPromise = (async () => {
      const bundle = await build({
        absWorkingDir: ROOT,
        stdin: {
          contents: `
            export { default as GameplayRuntime } from './@openarcanum/agate/src/server/authority/GameplayRuntime.ts'
            export { ActorSessionStateStore } from './@openarcanum/agate/src/server/authority/ActorSessionStateStore.ts'
            export { default as MagickCastingEngine } from './@openarcanum/agate/src/shared/magic/MagickCollegesMatrix.ts'
            export { expertiseFor, createEmptyTechState, learnTechDegree } from './@openarcanum/agate/src/shared/magic/TechDisciplinesAndCrafting.ts'
            export { matchesAmmoInventoryLabel } from './app/lib/gui-bridge/actions/oracle-equipment-rules.ts'
            export { mapOracleQuestNumericState } from './app/lib/gui-bridge/actions/oracle-quest-progression.ts'
            export { formatOamodItemExamineSummary } from './app/lib/gui-bridge/data/archive-prototype-catalog.ts'
          `,
          resolveDir: ROOT,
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
      const ModCtor = Module as unknown as {
        new (id: string): {
          filename: string
          paths: string[]
          _compile(code: string, filename: string): void
          exports: Awaited<typeof cachedExportsPromise>
        }
        _nodeModulePaths(from: string): string[]
      }
      const mod = new ModCtor(path.join(ROOT, 'local-tmp/full-sweep-helpers.cjs'))
      mod.filename = path.join(ROOT, 'local-tmp/full-sweep-helpers.cjs')
      mod.paths = ModCtor._nodeModulePaths(ROOT)
      mod._compile(bundle.outputFiles[0]!.text, mod.filename)
      return mod.exports
    })()
  }
  return cachedExportsPromise
}

function makeCtx(actorId = '0'): BetaCommandContext {
  return {
    actorId,
    mapId: 'Arcanum1-024-fixed',
    location: [82592, 92960],
    activePlayerIds: [actorId],
    activePlayerPositions: new Map([[actorId, { mapId: 'Arcanum1-024-fixed', location: [82592, 92960] }]]),
    nowMs: 1_700_000_000_000,
  }
}

test('Wave 1: HP/Fatigue CP purchases (+4) and Velorien blessing (+100) persist across attribute allocations and level-ups; baseline stat/skill refund exploit is blocked', async () => {
  const { GameplayRuntime, ActorSessionStateStore } = await loadSweepModules()
  const rt = new GameplayRuntime(new ActorSessionStateStore())
  const ctx = makeCtx()

  const sel = rt.executeCommand(
    'select-hero',
    {
      name: 'HalfOgreChampion',
      race: 'half-ogre',
      gender: 'male',
      portraitId: 'HOM_M_01',
      backgroundId: 'none',
      applyBackgroundGold: true,
    },
    ctx,
  )
  assert.equal(sel.ok, true)

  // Starting shop uses ST * 500 carry capacity (Half-Ogre ST 12 -> 6000 stone, not 600)
  const snap0 = rt.snapshotFor('0', ctx.mapId).actor
  const startHp = snap0.maxHitPoints
  const startFt = snap0.maxFatigue
  const startSt = snap0.attributes.strength!
  assert.equal(startSt, 12)

  // Negative delta below baseline attribute must be rejected (blocks free +56 CP exploit!)
  const exploitAttr = rt.executeCommand('allocate-attribute', { statId: 'strength', delta: -1 }, ctx)
  assert.equal(exploitAttr.ok, false)
  if (!exploitAttr.ok) assert.equal(exploitAttr.code, 'MIN_STAT')

  // Negative delta on baseline HP / Fatigue must also be rejected
  const exploitHp = rt.executeCommand('allocate-attribute', { statId: 'hitPoints', delta: -1 }, ctx)
  assert.equal(exploitHp.ok, false)
  if (!exploitHp.ok) assert.equal(exploitHp.code, 'MIN_STAT')

  // Spend 1 CP on Hit Points (+4 HP) and 1 CP on Fatigue (+4 FT)
  const buyHp = rt.executeCommand('allocate-attribute', { statId: 'hitPoints', delta: 1 }, ctx)
  assert.equal(buyHp.ok, true)
  const buyFt = rt.executeCommand('allocate-attribute', { statId: 'fatigue', delta: 1 }, ctx)
  assert.equal(buyFt.ok, true)
  const afterPools = rt.snapshotFor('0', ctx.mapId).actor
  assert.equal(afterPools.maxHitPoints, startHp + 4)
  assert.equal(afterPools.maxFatigue, startFt + 4)

  // Now spend 1 CP on Intelligence (+1 IN -> +0 derived HP/FT). Previously this wiped out the +4 HP/+4 FT!
  const buyInt = rt.executeCommand('allocate-attribute', { statId: 'intelligence', delta: 1 }, ctx)
  assert.equal(buyInt.ok, true)
  const afterInt = rt.snapshotFor('0', ctx.mapId).actor
  assert.equal(afterInt.maxHitPoints, startHp + 4, 'Purchased +4 HP must survive subsequent attribute allocations')
  assert.equal(afterInt.maxFatigue, startFt + 4, 'Purchased +4 FT must survive subsequent attribute allocations')

  // Grant Velorien blessing (+100 HP / +100 FT) and then allocate +1 Strength (Half-Ogre cap > 20!)
  rt.executeCommand(
    'grant-blessing',
    {
      blessingId: 'god:velorien',
      name: 'Blessing of Velorien',
      kind: 'blessing',
      maxHpDelta: 100,
      maxFatigueDelta: 100,
    },
    ctx,
  )
  // Award XP to gain levels & CP, and push Half-Ogre Strength past 20 up to racial cap 24!
  rt.executeCommand('adjust-gold', { delta: 0, xpDelta: 90000 }, ctx)
  for (let s = 0; s < 12; s++) {
    const r = rt.executeCommand('allocate-attribute', { statId: 'strength', delta: 1 }, ctx)
    assert.equal(r.ok, true, `Half-Ogre should be able to raise Strength to 24 (step ${s + 1})`)
  }
  const ogre24 = rt.snapshotFor('0', ctx.mapId).actor
  assert.equal(ogre24.attributes.strength, 24)
  assert.ok(ogre24.maxHitPoints >= startHp + 104, `Velorien +100 HP & purchased +4 HP must persist (got ${ogre24.maxHitPoints})`)
  assert.ok(ogre24.maxFatigue >= startFt + 104, `Velorien +100 FT & purchased +4 FT must persist (got ${ogre24.maxFatigue})`)

  // Investing in a Technological Skill ('firearms') shifts aptitude toward Tech (-2 per rank)
  rt.executeCommand('allocate-attribute', { statId: 'perception', delta: 1 }, ctx)
  const aptBefore = rt.snapshotFor('0', ctx.mapId).actor.aptitude
  const skRes = rt.executeCommand('allocate-skill', { skillId: 'firearms', delta: 1 }, ctx)
  assert.equal(skRes.ok, true)
  const aptAfter = rt.snapshotFor('0', ctx.mapId).actor.aptitude
  assert.equal(aptAfter, aptBefore - 2)

  // Explicit `fatigueRestore` on `use-consumable` restores Fatigue on the authority actor
  rt.executeCommand('drain-fatigue', { amount: 30, reason: 'test' }, ctx)
  const ftDrained = rt.snapshotFor('0', ctx.mapId).actor.fatiguePoints
  const potRes = rt.executeCommand(
    'use-consumable',
    { itemName: 'Fatigue Restorer', hpRestore: 0, fatigueRestore: 20 },
    ctx,
  )
  assert.equal(potRes.ok, true)
  assert.equal(rt.snapshotFor('0', ctx.mapId).actor.fatiguePoints, ftDrained + 20)
})

test('Wave 1 & 3: Spell character-level gates [1, 1, 5, 10, 15], Tech Aptitude expertise bonus, Ammo label filter, Quest state 5, and .oamod Examine tooltips', async t => {
  const {
    MagickCastingEngine,
    createEmptyTechState,
    learnTechDegree,
    expertiseFor,
    matchesAmmoInventoryLabel,
    mapOracleQuestNumericState,
    formatOamodItemExamineSummary,
  } = await loadSweepModules()

  // 1. Spell minimum character level gate when actorLevel is supplied
  const magick = new MagickCastingEngine()
  magick.learnSpell('mage', 10, 18, 12, 1) // Tier 1
  magick.learnSpell('mage', 11, 18, 12, 1) // Tier 2 (min lv 1)
  assert.throws(
    () => magick.learnSpell('mage', 12, 18, 12, 4), // Tier 3 requires Level 5
    (err: { code?: string }) => err.code === 'INSUFFICIENT_LEVEL',
  )
  magick.learnSpell('mage', 12, 18, 12, 5) // Succeeds at Level 5!

  // 2. Technological Aptitude adds to discipline expertise without breaking 0-TA baseline
  let tech = createEmptyTechState()
  tech = learnTechDegree(tech, 'electric', 8)
  assert.equal(expertiseFor(tech, 'electric', 0, 0), 14)
  assert.equal(expertiseFor(tech, 'electric', 0, 25), 39)

  // Ammo filter must match Charges/Fuel/Bullets/Arrows and NEVER match Charged Ring / Charged Sword / Tesla Gun
  assert.equal(matchesAmmoInventoryLabel('charge', 'Charges'), true)
  assert.equal(matchesAmmoInventoryLabel('charge', 'Power Cell'), true)
  assert.equal(matchesAmmoInventoryLabel('charge', 'Charged Ring'), false)
  assert.equal(matchesAmmoInventoryLabel('charge', 'Charged Sword'), false)
  assert.equal(matchesAmmoInventoryLabel('charge', 'Tesla Gun'), false)
  assert.equal(matchesAmmoInventoryLabel('fuel', 'Fuel'), true)
  assert.equal(matchesAmmoInventoryLabel('fuel', 'Pyrotechnic Axe'), false)

  // Quest state 4 & 5 (`completed-other`) both map to `'completed'`; state 6 / 0x100 maps to `'botched'`
  assert.equal(mapOracleQuestNumericState(4), 'completed')
  assert.equal(mapOracleQuestNumericState(5), 'completed')
  assert.equal(mapOracleQuestNumericState(6), 'botched')
  assert.equal(mapOracleQuestNumericState(0x102), 'botched')

  if (!fs.existsSync(CORE_OAMOD)) {
    t.skip('arcanum-core.oamod not present for live prototype tooltip check')
    return
  }
  const py = `
import zipfile, json, sys
zf = zipfile.ZipFile(sys.argv[1])
print(json.dumps({
  "desc": json.loads(zf.read("rules/Description.json")),
  "rifle": json.loads(zf.read("Prototypes/Weapon/6066.json")),
  "armor": json.loads(zf.read("Prototypes/Armor/8062.json")),
}))
`
  const archiveSample = JSON.parse(
    execFileSync('python3', ['-c', py, CORE_OAMOD], { maxBuffer: 16 * 1024 * 1024, encoding: 'utf8' }),
  ) as { desc: Record<string, string>; rifle: Record<string, unknown>; armor: Record<string, unknown> }
  const lowerKeys = (doc: Record<string, unknown>) =>
    Object.fromEntries(Object.entries(doc).map(([k, v]) => [k[0]!.toLowerCase() + k.slice(1), v]))
  const protos = new Map<string, Record<string, unknown>>([
    ['6066', lowerKeys(archiveSample.rifle)],
    ['8062', lowerKeys(archiveSample.armor)],
  ])
  const fakeBridge = {
    client: { world: { entityManager: { prototypes: protos, entities: new Map() } } },
    retailDescriptions: archiveSample.desc,
    localEquippedSlots: new Map(),
    controller: { viewModel: { aptitude: 0, snapshot: { actor: { aptitude: 0 } } } },
  } as unknown as AuthoritativeGuiBridge

  const rifleExamine = formatOamodItemExamineSummary(fakeBridge, { label: 'Hunting Rifle', prototypeId: 6066 })
  assert.match(rifleExamine.statsLine, /Dmg \d+-\d+/)
  assert.match(rifleExamine.statsLine, /Spd \d+ \(\d+ AP\)/)
  assert.match(rifleExamine.statsLine, /Value \d+g/)

  const armorExamine = formatOamodItemExamineSummary(fakeBridge, { label: 'Armor', prototypeId: 8062 })
  assert.match(armorExamine.statsLine, /AC [+-]?\d+/)
  assert.match(armorExamine.statsLine, /DR [+-]?\d+%/)
})
