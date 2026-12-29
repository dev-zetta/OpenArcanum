// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict'
import fs from 'node:fs'
import Module from 'node:module'
import path from 'node:path'
import test from 'node:test'
import { execFileSync } from 'node:child_process'
import { build } from 'esbuild'
import type { AuthoritativeGuiBridge } from '../../../app/lib/authoritative-gui-bridge.ts'

const ROOT = path.resolve(import.meta.dirname, '../../..')
const CORE_OAMOD = path.join(ROOT, 'local-data/modules/arcanum-1074/archives/arcanum-core.oamod')

function readCoreOamodJsonEntries(pathsWanted: readonly string[]): Record<string, unknown> {
  const py = `
import zipfile, json, sys
zf = zipfile.ZipFile(sys.argv[1])
out = {}
for p in sys.argv[2:]:
    if p in zf.namelist():
        out[p] = json.loads(zf.read(p))
print(json.dumps(out))
`
  const stdout = execFileSync('python3', ['-c', py, CORE_OAMOD, ...pathsWanted], {
    maxBuffer: 32 * 1024 * 1024,
    encoding: 'utf8',
  })
  return JSON.parse(stdout) as Record<string, unknown>
}

function toRuntimeProto(doc: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(doc)) {
    const lowKey = k[0]!.toLowerCase() + k.slice(1)
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      const rec = { ...(v as Record<string, unknown>) }
      if (Array.isArray(rec.flags)) {
        const set = new Set(rec.flags as string[])
        rec.flags = { has: (f: string) => set.has(f) }
      }
      out[lowKey] = rec
    } else {
      out[lowKey] = v
    }
  }
  return out
}

test('Direct arcanum-core.oamod weapon, armor, and NPC prototypes resolve 100% authentic stats with zero mock fallbacks', async t => {
  if (!fs.existsSync(CORE_OAMOD)) {
    t.skip('local-data arcanum-core.oamod not present on this machine')
    return
  }

  const res = await build({
    absWorkingDir: ROOT,
    entryPoints: ['app/lib/gui-bridge/data/archive-prototype-catalog.ts'],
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
      exports: typeof import('../../../app/lib/gui-bridge/data/archive-prototype-catalog.ts')
    }
    _nodeModulePaths(from: string): string[]
  }
  const mod = new ModCtor(path.join(ROOT, 'local-tmp/oamod-prototype-catalog.cjs'))
  mod.filename = path.join(ROOT, 'local-tmp/oamod-prototype-catalog.cjs')
  mod.paths = ModCtor._nodeModulePaths(ROOT)
  mod._compile(res.outputFiles[0]!.text, mod.filename)
  const {
    getOamodPrototypeTelemetry,
    resolveOamodEntityCombatRecord,
    resolveOamodItemCombatStats,
    resolveOamodWeaponCombatProfile,
  } = mod.exports

  const files = readCoreOamodJsonEntries([
    'rules/Description.json',
    'rules/InvenSource.json',
    'Prototypes/Weapon/6049.json', // Dagger
    'Prototypes/Weapon/6055.json', // Bow
    'Prototypes/Weapon/6058.json', // Envenomed Sword
    'Prototypes/Weapon/6060.json', // Tesla Rod
    'Prototypes/Weapon/6061.json', // Flame Thrower
    'Prototypes/Weapon/6066.json', // Hunting Rifle
    'Prototypes/Weapon/6153.json', // Pyrotechnic Axe
    'Prototypes/Armor/8062.json', // Armor sample
    'Prototypes/Npc/17330.json', // Bounty Hunter (packed skills 133 = 0x85)
    'Prototypes/Npc/27388.json', // Kerghan across the Void
    'Prototypes/Npc/28332.json', // Fire Elemental
    'Prototypes/Npc/28339.json', // Wolf
    'Prototypes/Npc/28359.json', // Ailing Wolf
  ])

  const protos = new Map<string, Record<string, unknown>>()
  for (const [p, raw] of Object.entries(files)) {
    if (!p.startsWith('Prototypes/')) continue
    const pid = path.basename(p, '.json')
    protos.set(pid, toRuntimeProto(raw as Record<string, unknown>))
  }

  const fakeBridge = {
    client: { world: { entityManager: { prototypes: protos, entities: new Map() } } },
    retailDescriptions: (files['rules/Description.json'] ?? {}) as Record<string, string>,
    retailInvenSources: (files['rules/InvenSource.json'] ?? {}) as Record<string, unknown>,
    localEquippedSlots: new Map(),
    controller: { viewModel: { snapshot: { actor: { aptitude: 0 } } } },
  } as unknown as AuthoritativeGuiBridge

  // 1. Hunting Rifle resolved ONLY by display name via Description.json -> Prototype 6066!
  const rifle = resolveOamodWeaponCombatProfile(fakeBridge, { label: 'Hunting Rifle' })
  assert.equal(rifle.fromOamodPrototype, true)
  assert.equal(rifle.prototypeId, 6066)
  assert.equal(rifle.weaponSpeed, 6)
  assert.equal(rifle.apCost, 6) // 0x4B7C30: 8 - trunc(6 / 3) = 6 AP
  assert.equal(rifle.maxRangeTiles, 15)
  assert.equal(rifle.minStrength, 8)
  assert.equal(rifle.ammoKind, 'bullet')
  assert.equal(rifle.twoHanded, true)

  // 2. Multi-channel elemental weapons (Pyrotechnic Axe = Fire [30..50], Envenomed Sword = Poison [10..35], Tesla Rod = Electrical [10..40])
  const pyroAxe = resolveOamodWeaponCombatProfile(fakeBridge, { label: 'Pyrotechnic Axe' })
  assert.equal(pyroAxe.fromOamodPrototype, true)
  assert.equal(pyroAxe.prototypeId, 6153)
  assert.equal(pyroAxe.primaryChannel, 'fire')
  assert.deepEqual(pyroAxe.channelLower, [1, 0, 0, 30, 1])
  assert.deepEqual(pyroAxe.channelUpper, [12, 0, 0, 50, 9])

  const envenomed = resolveOamodWeaponCombatProfile(fakeBridge, { label: 'Envenomed Sword' })
  assert.equal(envenomed.fromOamodPrototype, true)
  assert.equal(envenomed.primaryChannel, 'poison')
  assert.equal(envenomed.channelLower[1], 10)
  assert.equal(envenomed.channelUpper[1], 35)

  const tesla = resolveOamodWeaponCombatProfile(fakeBridge, { label: 'Tesla Rod' })
  assert.equal(tesla.fromOamodPrototype, true)
  assert.equal(tesla.primaryChannel, 'electrical')
  assert.equal(tesla.ammoKind, 'charge')

  // 3. Armor SizeMedium & AC/DR directly from Prototype 8062
  const arm = resolveOamodItemCombatStats(fakeBridge, { prototypeId: 8062 })
  assert.ok(arm)
  assert.equal(arm.acAdj, 3)
  assert.equal(arm.drAdj, 3)
  assert.equal(arm.resistanceAdj.fire, 2)
  assert.equal(arm.armorBodySize, 'medium')

  // 4. Kerghan (27388) derives authentic 1,300 HP (0x43D5A0), 72% Normal DR, 90% Poison DR, and 5,100 XP (never mock 120 HP!)
  const kerghan = resolveOamodEntityCombatRecord(fakeBridge, protos.get('27388')!, 'Kerghan')
  assert.equal(kerghan.fromOamodPrototype, true)
  assert.equal(kerghan.maxHp, 1300)
  assert.equal(kerghan.resistance.normal, 72)
  assert.equal(kerghan.resistance.poison, 90)
  assert.equal(kerghan.killXp, 5100)

  // 5. Ailing Wolf (28359) vs Wolf (28339) natural `Npc.damage` & `0x43D5A0` HP differentiation
  const ailingWolf = resolveOamodEntityCombatRecord(fakeBridge, protos.get('28359')!, 'Ailing Wolf')
  const wolf = resolveOamodEntityCombatRecord(fakeBridge, protos.get('28339')!, 'Wolf')
  assert.ok(wolf.maxHp > ailingWolf.maxHp * 2, `Wolf (${wolf.maxHp}) must have >2x Ailing Wolf HP (${ailingWolf.maxHp})`)
  assert.ok(wolf.channelUpper[0] > ailingWolf.channelUpper[0])
  assert.equal(ailingWolf.killXp, 160)
  assert.equal(wolf.killXp, 240)

  // 6. Bounty Hunter (17330) decodes packed `0x85` (133) Dodge skill ranks
  const bountyHunter = resolveOamodEntityCombatRecord(fakeBridge, protos.get('17330')!, 'Bounty Hunter')
  assert.ok(bountyHunter.dodgeRanks >= 11, `Expected decoded Dodge ranks >= 11, got ${bountyHunter.dodgeRanks}`)

  const tel = getOamodPrototypeTelemetry()
  assert.equal(tel.weaponHeuristicFallbacks, 0)
  assert.equal(tel.npcHeuristicFallbacks, 0)
})
