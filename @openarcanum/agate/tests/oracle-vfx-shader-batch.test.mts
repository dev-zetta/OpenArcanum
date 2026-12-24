// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import esbuild from 'esbuild'

async function loadVfxModule() {
  const built = esbuild.buildSync({
    entryPoints: ['@openarcanum/agate/src/client/render/SpellVfxShaders.ts'],
    bundle: true,
    format: 'cjs',
    platform: 'node',
    external: ['pixi.js', '@zetta-app/microprofiler'],
    write: false,
  })
  const code = built.outputFiles[0]!.text
  const req = createRequire(import.meta.url)
  const mod = { exports: {} as Record<string, unknown> }
  const fn = new Function('require', 'module', 'exports', code)
  fn(req, mod, mod.exports)
  return mod.exports as unknown as typeof import('../src/client/render/SpellVfxShaders.ts')
}

test('All 16 Arcanum spell colleges & tactical combat devices map across all 10 procedural GPU shader archetypes', async () => {
  const { resolveSpellVfxArchetypeProfile } = await loadVfxModule()

  const seenArchetypes = new Set<number>()
  const samples: ReadonlyArray<readonly [string, string]> = [
    ['fire', 'Fireflash'],
    ['fire', 'Wall of Fire'],
    ['force', 'Bolt of Lightning'],
    ['force', 'Shield of Protection'],
    ['force', 'Disintegrate'],
    ['air', 'Call Winds'],
    ['water', 'Squall of Ice'],
    ['earth', 'Wall of Stone'],
    ['nature', 'Entangle'],
    ['black-necromantic', 'Harm'],
    ['black-necromantic', 'Quench Life'],
    ['white-necromantic', 'Resurrect'],
    ['white-necromantic', 'Minor Healing'],
    ['temporal', 'Hasten'],
    ['conveyance', 'Teleport'],
    ['divination', 'Read Aura'],
    ['meta', 'Reflection Shield'],
    ['morph', 'Flesh to Stone'],
    ['mental', 'Nightmare'],
    ['phantasm', 'Phantasmal Fiend'],
    ['summoning', 'Hellgate'],
  ]

  for (const [college, spell] of samples) {
    const p = resolveSpellVfxArchetypeProfile(college, spell)
    seenArchetypes.add(p.casterArchetype)
    seenArchetypes.add(p.projectileArchetype)
    seenArchetypes.add(p.impactArchetype)
    seenArchetypes.add(p.hazardArchetype)
  }

  // Every single one of the 10 procedural GPU shader archetypes (0..9) is exercised!
  for (let arch = 0; arch <= 9; arch++) {
    assert.ok(seenArchetypes.has(arch), `Expected GPU shader archetype ${arch} to be covered`)
  }
})

test('Hardware-instanced SpellVfxManager recycles 512 slots across 1,200+ rapid spell casts in <= 1 draw call with frustum culling', async () => {
  const { SpellVfxManager, MAX_VFX_INSTANCES } = await loadVfxModule()
  const PIXI = await import('pixi.js')
  const root = new PIXI.Container()
  const mgr = new SpellVfxManager(root)

  // Spawn 420 full 3-stage spell casts (1,260 VFX instances) rapidly to stress ring/pool eviction & recycling
  for (let i = 0; i < 420; i++) {
    const angle = (i / 16) * Math.PI * 2
    mgr.spawnSpellCast(
      0,
      0,
      Math.cos(angle) * 280,
      Math.sin(angle) * 180,
      i % 2 === 0 ? 'force' : 'fire',
      i % 3 === 0 ? 'Bolt of Lightning' : i % 3 === 1 ? 'Fireflash' : 'Squall of Ice',
      '#a8ecff',
      '#ff5522',
      { aoe: i % 4 === 0 },
    )
  }
  mgr.syncAura('mage-1', 10, 10, '#ffe680', '#ffffff', 52)
  mgr.spawnGroundHazard('wall-fire-1', 60, 40, 72, '#ffbb33', '#ff4400', 4000)

  mgr.setViewportBounds(-500, -500, 500, 500)
  mgr.tick(16.67)
  const peakStats = mgr.getStats()
  assert.equal(peakStats.maxCapacity, MAX_VFX_INSTANCES)
  assert.ok(peakStats.activeCount <= MAX_VFX_INSTANCES)
  assert.ok(peakStats.visibleCount > 0)
  assert.equal(peakStats.drawCallsPerFrame, 1, 'All 512 active VFX instances render in ONE hardware-instanced draw call!')
  assert.ok(peakStats.totalSpawned >= 1260)

  // Test viewport frustum culling when camera pans far away
  mgr.setViewportBounds(50000, 50000, 51280, 50900)
  mgr.tick(16.67)
  const culledStats = mgr.getStats()
  assert.equal(culledStats.visibleCount, 0)
  assert.ok(culledStats.culledCount > 0)
  assert.equal(culledStats.drawCallsPerFrame, 0)

  // Advance past all transient durations; only the persistent aura should remain!
  mgr.setViewportBounds(-500, -500, 500, 500)
  for (let step = 0; step < 60; step++) {
    mgr.tick(100)
  }
  const settledStats = mgr.getStats()
  assert.equal(settledStats.activeCount, 1)
  assert.equal(settledStats.visibleCount, 1)

  mgr.clearAura('mage-1')
  mgr.tick(16.67)
  assert.equal(mgr.getStats().activeCount, 0)
  assert.equal(mgr.getStats().drawCallsPerFrame, 0)

  mgr.destroy()
})
