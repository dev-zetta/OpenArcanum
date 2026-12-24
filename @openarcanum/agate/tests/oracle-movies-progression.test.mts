// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict'
import fs from 'node:fs'
import Module from 'node:module'
import path from 'node:path'
import test from 'node:test'

import { parseMoviesMesCatalog } from '../../asset-converter/dist/src/movies/OriginalMovieConverter.cjs'
import {
  resolveMovieItemByKeyOrId,
  resolveRetailMovieSequence,
} from '../../../app/lib/gui-bridge/actions/movie-cutscene-player.ts'
import {
  computeOracleCritterKillXp,
  isAttackWithinWeaponReach,
  ORACLE_XP_CRITTER_BY_LEVEL,
} from '../../../app/lib/gui-bridge/actions/oracle-combat-math.ts'

test('parseMoviesMesCatalog parses retail movies.mes IDs #1..#8 and ignores comments', () => {
  const sample = `
// Retail Arcanum movies.mes
{1}{00069.bik} // IFS Zephyr Part 1
{2}{51169.bik}
{3}{91568.bik}
{4}{02112.bik} // Dual audio Nasrudin / K'an Hua
{5}{G0021.bik}
{6}{A0021.bik}
{7}{01138.bik}
{8}{50000.bik}
`
  const catalog = parseMoviesMesCatalog(sample)
  assert.deepEqual(catalog, {
    1: '00069.bik',
    2: '51169.bik',
    3: '91568.bik',
    4: '02112.bik',
    5: 'G0021.bik',
    6: 'A0021.bik',
    7: '01138.bik',
    8: '50000.bik',
  })
})

test('resolveRetailMovieSequence maps all 9 Arcanum.exe cutscene triggers to Ghidra-verified queues & narration tracks', () => {
  // Startup sequence (0x00402179 -> 0x00404810 + 0x004014a6): SierraLogo -> TroikaLogo -> #8 50000 Main Title Intro
  const logos = resolveRetailMovieSequence('startup-logos')
  assert.deepEqual(
    logos.map(m => m.key),
    ['sierralogo', 'troikalogo', '50000'],
  )
  assert.deepEqual(
    logos.map(m => m.movieId),
    [null, null, 8],
  )

  // View Intro (0x004d34be / 0x004d34d5): #8 50000 Main Title Intro -> #1 00069 -> #7 01138
  assert.deepEqual(
    resolveRetailMovieSequence('view-intro').map(m => m.movieId),
    [8, 1, 7],
  )
  // New Game Intro (0x00544600 / 0x0054460b): #1 00069 -> #7 01138
  assert.deepEqual(
    resolveRetailMovieSequence('new-game-intro').map(m => m.movieId),
    [1, 7],
  )

  // Dual-narration Age of Legends movie (#4 02112): Track 0 = Nasrudin, Track 1 = K'an Hua
  const nasrudin = resolveRetailMovieSequence('nasrudin-history')
  assert.equal(nasrudin.length, 1)
  assert.equal(nasrudin[0]!.movieId, 4)
  assert.equal(nasrudin[0]!.audioTrack, 0)

  const kanhua = resolveRetailMovieSequence('kanhua-history')
  assert.equal(kanhua.length, 1)
  assert.equal(kanhua[0]!.movieId, 4)
  assert.equal(kanhua[0]!.audioTrack, 1)

  // Endgame sequences (02862 / 02863 / 03061 / 01105)
  assert.deepEqual(
    resolveRetailMovieSequence('endgame-vendigroth-device').map(m => m.movieId),
    [3, 5],
  )
  assert.deepEqual(
    resolveRetailMovieSequence('endgame-falchion').map(m => m.movieId),
    [2, 5],
  )
  assert.deepEqual(
    resolveRetailMovieSequence('endgame-combat').map(m => m.movieId),
    [2, 5],
  )
  assert.deepEqual(
    resolveRetailMovieSequence('endgame-dark-alliance').map(m => m.movieId),
    [6],
  )

  const customKanhua = resolveMovieItemByKeyOrId(4, 1)
  assert.equal(customKanhua?.key, '02112')
  assert.equal(customKanhua?.audioTrack, 1)
})

test('converted local-data/movies/movies-manifest.json (when present) verifies 10 2x AI-upscaled HD AV1+Opus entries', () => {
  const manifestPath = path.resolve(import.meta.dirname, '..', '..', '..', 'local-data', 'movies', 'movies-manifest.json')
  if (!fs.existsSync(manifestPath)) return
  const doc = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as {
    format: string
    scaleFactor: number
    entries: Array<{
      key: string
      sourceWidth: number
      sourceHeight: number
      outputWidth: number
      outputHeight: number
      outputBytes: number
      alternateAudioFiles: string[]
    }>
  }
  assert.equal(doc.format, 'openarcanum-movies-manifest')
  assert.equal(doc.scaleFactor, 2)
  assert.equal(doc.entries.length, 10)
  for (const e of doc.entries) {
    assert.equal(e.outputWidth, e.sourceWidth * 2)
    assert.equal(e.outputHeight, e.sourceHeight * 2)
    assert.ok(e.outputBytes > 100_000, `Expected non-empty WebM output for ${e.key}`)
  }
  const ageOfLegends = doc.entries.find(e => e.key === '02112')
  assert.ok(ageOfLegends)
  assert.deepEqual(ageOfLegends.alternateAudioFiles, ['02112.track1.opus'])
})

test('computeOracleCritterKillXp matches verbatim rules/xp_critter.mes (Lv 0..50) and isAttackWithinWeaponReach blocks 16.5-tile phantom melee hits', () => {
  assert.equal(Object.keys(ORACLE_XP_CRITTER_BY_LEVEL).length, 51)
  assert.equal(computeOracleCritterKillXp(0), 10)
  assert.equal(computeOracleCritterKillXp(1), 160)
  assert.equal(computeOracleCritterKillXp(2), 200)
  assert.equal(computeOracleCritterKillXp(5), 340)
  assert.equal(computeOracleCritterKillXp(10), 620)
  assert.equal(computeOracleCritterKillXp(25), 1700)
  assert.equal(computeOracleCritterKillXp(50), 5100)
  assert.equal(computeOracleCritterKillXp(99), 5100)

  // Melee adjacency (1.0 .. 2.4 tiles) is reachable, while 16.5 tiles away is strictly rejected
  assert.equal(isAttackWithinWeaponReach(1.41, 1.5, false).reachable, true)
  assert.equal(isAttackWithinWeaponReach(2.4, 1.5, false).reachable, true)
  assert.equal(isAttackWithinWeaponReach(4.0, 1.5, false).reachable, false)
  assert.equal(isAttackWithinWeaponReach(16.5, 1.5, false).reachable, false)

  // Ranged weapons allow long-distance shots up to maxRangeTiles + 1.5
  assert.equal(isAttackWithinWeaponReach(12.0, 14, true).reachable, true)
  assert.equal(isAttackWithinWeaponReach(22.0, 14, true).reachable, false)
})

test('GameplayRuntime update-shared-quest and grant-party-xp level up hero, award +1/+2 CP on 5th levels, and sync followers', async () => {
  const { build } = await import('esbuild')
  const repoRoot = path.resolve(import.meta.dirname, '..', '..', '..')
  const agateSrc = path.join(repoRoot, '@openarcanum', 'agate', 'src')
  const bundled = await build({
    absWorkingDir: repoRoot,
    stdin: {
      contents: `
        export { default as GameplayRuntime } from './server/authority/GameplayRuntime.ts';
        export { ActorSessionStateStore } from './server/authority/ActorSessionStateStore.ts';
      `,
      resolveDir: agateSrc,
      sourcefile: 'oracle-movies-progression-entry.ts',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const ModCtor = Module as unknown as {
    new (id: string): {
      filename: string
      paths: string[]
      _compile(code: string, filename: string): void
      exports: Record<string, unknown>
    }
    _nodeModulePaths(from: string): string[]
  }
  const mod = new ModCtor('oracle-movies-progression-bundle')
  mod.filename = path.join(agateSrc, 'oracle-movies-progression-bundle.cjs')
  mod.paths = ModCtor._nodeModulePaths(agateSrc)
  mod._compile(bundled.outputFiles[0]!.text, mod.filename)
  const { GameplayRuntime, ActorSessionStateStore } = mod.exports as {
    GameplayRuntime: typeof import('../src/server/authority/GameplayRuntime.ts').default
    ActorSessionStateStore: typeof import('../src/server/authority/ActorSessionStateStore.ts').ActorSessionStateStore
  }

  const rt = new GameplayRuntime(new ActorSessionStateStore(), false)
  const ctx = {
    actorId: 'player-1',
    mapId: 'ShroudedHills',
    nowMs: 1000,
    activePlayerIds: ['player-1'],
  }

  // Recruit Virgil so follower progression is tracked alongside hero quest XP
  const rec = rt.executeCommand('recruit-follower', { name: 'Virgil', alignment: 20 }, ctx)
  assert.equal(rec.ok, true)

  // Complete a 2,200 XP quest -> Hero advances Lv 1 -> Lv 2 (threshold 2,100 XP) and gains +1 CP (5 -> 6 CP)
  const q1 = rt.executeCommand(
    'update-shared-quest',
    {
      questId: 'quest-1012',
      title: 'Present the Strange Ring to Gilbert Bates',
      status: 'completed',
      rewardXp: 2200,
    },
    ctx,
  )
  assert.equal(q1.ok, true)
  if (!q1.ok) return
  const res1 = q1.result as {
    awardedXpNow: number
    levelsGained: number
    pointsAwarded: number
    newLevel: number
    snapshot: { actor: { level: number; experiencePoints: number; unspentPoints: number } }
  }
  assert.equal(res1.awardedXpNow, 2200)
  assert.equal(res1.levelsGained, 1)
  assert.equal(res1.pointsAwarded, 1)
  assert.equal(res1.newLevel, 2)
  assert.equal(res1.snapshot.actor.level, 2)
  assert.equal(res1.snapshot.actor.unspentPoints, 6)
  assert.ok(q1.audioCues?.some(c => c.soundId === 'sfx:levelup'))

  // Duplicate completion of same quest awards 0 XP (idempotent rewardClaimed guard)
  const q1Dup = rt.executeCommand(
    'update-shared-quest',
    {
      questId: 'quest-1012',
      title: 'Present the Strange Ring to Gilbert Bates',
      status: 'completed',
      rewardXp: 2200,
    },
    ctx,
  )
  assert.equal(q1Dup.ok, true)
  if (q1Dup.ok) {
    assert.equal((q1Dup.result as { awardedXpNow: number }).awardedXpNow, 0)
  }

  // Grant +9,500 party XP (total 11,700 XP >= Lv 5 threshold 11,400 XP):
  // Hero advances Lv 2 -> Lv 5 (+1 CP at Lv 3, +1 CP at Lv 4, +2 CP at Lv 5 = +4 CP -> 10 CP total!)
  const g1 = rt.executeCommand(
    'grant-party-xp',
    {
      xp: 9500,
      source: 'Black Mountain Clan Expedition',
    },
    ctx,
  )
  assert.equal(g1.ok, true)
  if (!g1.ok) return
  const gRes = g1.result as {
    heroPrevLevel: number
    heroLevel: number
    heroLevelsGained: number
    pointsAwarded: number
    followerUpdates: Array<{ name: string; level: number }>
    snapshot: { actor: { level: number; unspentPoints: number } }
  }
  assert.equal(gRes.heroPrevLevel, 2)
  assert.equal(gRes.heroLevel, 5)
  assert.equal(gRes.heroLevelsGained, 3)
  assert.equal(gRes.pointsAwarded, 4)
  assert.equal(gRes.snapshot.actor.unspentPoints, 10)
  assert.ok(gRes.followerUpdates.some(f => f.name === 'Virgil' && f.level >= 5))
})
