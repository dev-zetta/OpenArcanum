// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs') as typeof import('node:fs')
const path = require('node:path') as typeof import('node:path')

const repoRoot = path.resolve(__dirname, '../../..')
const moduleRoot = path.join(repoRoot, 'local-data/modules/arcanum-1074')
const mk2OamodPath = path.join(moduleRoot, 'archives/zz-openarcanum-mk2-constructs.oamod')

const { EditorFileHost, MainAssetHost } = require(
  path.join(repoRoot, '@openarcanum/agate/dist/host-services.cjs'),
) as typeof import('@openarcanum/agate/host-services')

test('Mk.II mechanical constructs (.oamod) expose stronger NPC/item prototypes, WorldEd catalog entries, and valid 8-dir clips', async t => {
  if (!fs.existsSync(mk2OamodPath)) {
    t.skip('local-data arcanum-1074 mk2 constructs archive not present')
    return
  }

  const assetHost = new MainAssetHost(moduleRoot, { enableWorkerPool: false })
  t.after(async () => {
    await assetHost.dispose()
  })
  await assetHost.initialize()

  const readJson = async (virtualPath: string) => {
    const bytes = await assetHost.readFile(virtualPath)
    assert.ok(bytes, `Expected ${virtualPath} in mounted module archives`)
    return JSON.parse(Buffer.from(bytes).toString('utf8'))
  }

  // 1. Verify stronger NPC stats vs vanilla Mk.I prototypes
  const spiderMk1 = await readJson('Prototypes/Npc/28480.json')
  const spiderMk2 = await readJson('Prototypes/Npc/28510.json')
  const autoMk1 = await readJson('Prototypes/Npc/28379.json')
  const autoMk2 = await readJson('Prototypes/Npc/28511.json')

  const calcMaxHp = (p: any) =>
    p.Critter.stats.willpower +
    4 +
    2 * (p.Critter.stats.level + p.Critter.stats.strength) +
    4 * (p.Base.health.points ?? 0) +
    (p.Base.health.adjustment ?? 0)

  assert.equal(calcMaxHp(spiderMk1), 60)
  assert.equal(calcMaxHp(spiderMk2), 170)
  assert.ok(spiderMk2.Critter.stats.level > spiderMk1.Critter.stats.level)
  assert.ok(spiderMk2.Npc.damage[1] > spiderMk1.Npc.damage[1])
  assert.equal(spiderMk2.Visual.classes.current.name, 'MechanicalSpiderMk2')

  assert.equal(calcMaxHp(autoMk1), 100)
  assert.equal(calcMaxHp(autoMk2), 260)
  assert.ok(autoMk2.Critter.stats.level > autoMk1.Critter.stats.level)
  assert.ok(autoMk2.Npc.damage[1] > autoMk1.Npc.damage[1])
  assert.equal(autoMk2.Visual.classes.current.name, 'AutomatonMk2')

  // 2. Verify WorldEd Studio catalog indexing & custom Monster thumbnails
  const editorHost = new EditorFileHost(moduleRoot, assetHost)
  const mk2Critters = await editorHost.listCatalog('critters', 'Mk.II', 20)
  const critterNames = mk2Critters.map(c => c.name)
  assert.ok(critterNames.includes('Reaper Arachnid Mk.II'), `Expected Reaper Arachnid Mk.II in ${critterNames}`)
  assert.ok(critterNames.includes('Dreadnought Automaton Mk.II'), `Expected Dreadnought Automaton Mk.II in ${critterNames}`)
  for (const entry of mk2Critters) {
    if (entry.prototypeId === 28510 || entry.prototypeId === 28511) {
      assert.ok(entry.resourcePath?.startsWith('Monster/'), `Expected Monster resourcePath on ${entry.name}`)
      assert.ok(entry.thumbnailUrl?.includes('/Stand/0/SouthEast/Sprite.png'), `Expected baked thumbnail on ${entry.name}`)
    }
  }

  const mk2Items = await editorHost.listCatalog('items', 'Mk.II', 20)
  const itemIds = mk2Items.map(i => i.prototypeId)
  assert.ok(itemIds.includes(15240), 'Expected deployable item #15240')
  assert.ok(itemIds.includes(15241), 'Expected deployable item #15241')

  // 3. Verify every required 8-direction animation clip passes SpriteAnimation metadata contract
  const requiredClips: ReadonlyArray<readonly [string, boolean]> = [
    ['Monster/MechanicalSpiderMk2/Underwear/None/Default/Stand', true],
    ['Monster/MechanicalSpiderMk2/Underwear/None/Unarmed/Stand', true],
    ['Monster/MechanicalSpiderMk2/Underwear/None/Default/Walk', true],
    ['Monster/MechanicalSpiderMk2/Underwear/None/Unarmed/Walk', true],
    ['Monster/MechanicalSpiderMk2/Underwear/None/Unarmed/Run', true],
    ['Monster/MechanicalSpiderMk2/Underwear/None/Default/Attack', false],
    ['Monster/MechanicalSpiderMk2/Underwear/None/Unarmed/Attack', false],
    ['Monster/MechanicalSpiderMk2/Underwear/None/Default/AttackLow', false],
    ['Monster/MechanicalSpiderMk2/Underwear/None/Default/Stunned', true],
    ['Monster/MechanicalSpiderMk2/Underwear/None/Unarmed/FallDown', false],
    ['Monster/MechanicalSpiderMk2/Underwear/None/Unarmed/GetUp', false],
    ['Monster/MechanicalSpiderMk2/Underwear/None/Unarmed/ConcealFidget', true],
    ['Monster/MechanicalSpiderMk2/Underwear/None/Unarmed/BlownOut', false],
    ['Monster/AutomatonMk2/Underwear/None/Default/Stand', true],
    ['Monster/AutomatonMk2/Underwear/None/Unarmed/Stand', true],
    ['Monster/AutomatonMk2/Underwear/None/Unarmed/Walk', true],
    ['Monster/AutomatonMk2/Underwear/None/Default/Walk', true],
    ['Monster/AutomatonMk2/Underwear/None/Unarmed/Run', true],
    ['Monster/AutomatonMk2/Underwear/None/Default/Attack', false],
    ['Monster/AutomatonMk2/Underwear/None/Unarmed/Attack', false],
    ['Monster/AutomatonMk2/Underwear/None/Default/AttackLow', false],
    ['Monster/AutomatonMk2/Underwear/None/Default/Stunned', true],
    ['Monster/AutomatonMk2/Underwear/None/Unarmed/FallDown', false],
    ['Monster/AutomatonMk2/Underwear/None/Unarmed/GetUp', false],
    ['Monster/AutomatonMk2/Underwear/None/Unarmed/BlownOut', false],
  ]

  const directions = ['North', 'NorthEast', 'East', 'SouthEast', 'South', 'SouthWest', 'West', 'NorthWest']
  for (const [clipPath, expectedLoop] of requiredClips) {
    const meta = await readJson(`Gfx/2D/${clipPath}/Meta.json`)
    assert.equal(meta.animated, expectedLoop, `Unexpected loop flag on ${clipPath}`)
    assert.equal(meta.stageCount, 8, `Expected 8 directions on ${clipPath}`)
    assert.ok(Number.isInteger(meta.frameRate) && meta.frameRate > 0, `Expected positive frameRate on ${clipPath}`)
    assert.ok(Number.isInteger(meta.frameCount) && meta.frameCount >= 5, `Expected multi-frame clip on ${clipPath}`)
    const stageSe = await readJson(`Gfx/2D/${clipPath}/0/SouthEast/Stage.json`)
    assert.equal(Object.keys(stageSe.frames).length, meta.frameCount)
    assert.equal(stageSe.meta.normalImage, 'Normal.png')
    for (const dir of directions) {
      const pngBytes = await assetHost.readFile(`Gfx/2D/${clipPath}/0/${dir}/Sprite.png`)
      assert.ok(pngBytes && pngBytes.byteLength > 64, `Missing Sprite.png for ${clipPath}/${dir}`)
    }
  }
})
