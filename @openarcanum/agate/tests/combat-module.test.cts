// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const os = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path')
const zlib = require('node:zlib') as typeof import('node:zlib')
const Module = require('node:module') as typeof import('node:module')
const StreamZip = require('node-stream-zip') as typeof import('node-stream-zip')
const {
  buildFiles,
  manifest,
  COMBAT_MAP,
  ACTOR_ID,
  NPC_ID,
  NPC_PROFILE,
  NPC_LABEL,
  ARMORY_ID,
  SWORD_ID,
  AXE_ID,
  ARMOR_ID,
  SHIELD_ID,
  PLAYER_START,
  NPC_HOME,
  ARMORY_LOCATION,
  ENCOUNTER_ID,
  EXPERIENCE_REWARD,
  COMBAT_SEED,
  DIRECTIONS,
  ANIMATIONS,
  EQUIPMENT_LABELS,
  RECOVERY_STATION_ID,
  RECOVERY_STATION_LOCATION,
  RECOVERY_SCRIPT_ID,
} = require('../../../examples/combat-workshop/generate.cts')
const root = path.resolve(__dirname, '../../..')
const directory = path.join(root, 'examples/combat-workshop')
const dataPath = path.join(directory, 'data')
let engine
before(async () => {
  const { build } = await import('esbuild')
  const result = await build({
    absWorkingDir: root,
    stdin: {
      contents: `
    export { parseCombatRules, meleeEffectiveness, meleeFrameDurationMs } from './shared/combat/Combat.ts';
    export { parseEquipmentRules } from './shared/equipment/Equipment.ts';
    export { default as ItemDisplayCatalog } from './server/authority/ItemDisplayCatalog.ts';
    export { default as GfxPathBuilder } from './shared/assets/GfxPathBuilder.ts';
  `,
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'combat-module-test-entry.js',
    },
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node24',
    write: false,
  })
  const compiled = new Module(__filename + '.bundle.cjs', module)
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(result.outputFiles[0].text, compiled.filename)
  engine = compiled.exports
})
function readJson(files, name) {
  return JSON.parse(files.get(name).toString('utf8'))
}

function pngInfo(bytes) {
  assert.deepEqual([...bytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10])
  let offset = 8,
    width = 0,
    height = 0
  const chunks = []
  while (offset < bytes.length) {
    const length = bytes.readUInt32BE(offset),
      type = bytes.toString('ascii', offset + 4, offset + 8)
    const body = bytes.subarray(offset + 8, offset + 8 + length)
    assert.ok(offset + length + 12 <= bytes.length)
    if (type === 'IHDR') {
      width = body.readUInt32BE(0)
      height = body.readUInt32BE(4)
      assert.equal(body[8], 8)
      assert.equal(body[9], 6)
    }
    if (type === 'IDAT') chunks.push(body)
    offset += length + 12
  }
  assert.equal(offset, bytes.length)
  const pixels = zlib.inflateSync(Buffer.concat(chunks))
  assert.equal(pixels.length, (width * 4 + 1) * height)
  for (let y = 0; y < height; y++) assert.equal(pixels[y * (width * 4 + 1)], 0)
  return { width, height, pixels }
}

test('owned combat module reproduces its isolated readable data and archives exactly', async () => {
  const files = buildFiles(),
    second = buildFiles()
  const recorded = JSON.parse(await fs.readFile(path.join(directory, 'module.json'), 'utf8'))
  assert.deepEqual(recorded, manifest(files))
  assert.equal(recorded.id, 'combat-workshop')
  assert.equal(recorded.files.length, 1361)
  assert.equal(new Set(recorded.files).size, 1361)
  assert.deepEqual(recorded.spawn, PLAYER_START)
  for (const [name, bytes] of files) {
    assert.equal(path.posix.normalize(name), name)
    assert.equal(path.posix.isAbsolute(name), false)
    assert.equal(name.split('/').includes('..'), false)
    assert.deepEqual(second.get(name), bytes, `deterministic: ${name}`)
    assert.deepEqual(await fs.readFile(path.join(dataPath, name)), bytes, name)
    assert.equal(name.includes('Inventory workshop'), false, name)
    assert.equal(name.includes('Perception workshop'), false, name)
    assert.equal(name.includes('WorkshopGuide'), false, name)
    assert.equal(name.includes('WorkshopPatroller'), false, name)
  }
  assert.equal(files.has('rules/Conversations.json'), false)
  assert.deepEqual(readJson(files, 'rules/ScriptBindings.json').objects, {
    [RECOVERY_STATION_ID]: { 1: { scriptId: RECOVERY_SCRIPT_ID, flags: 0, counters: [0, 0, 0, 0] } },
  })
  assert.deepEqual(readJson(files, RECOVERY_STATION_ID).Base.location, RECOVERY_STATION_LOCATION)
  for (const [name, prefix] of [
    ['Prototypes.zip', 'Prototypes/'],
    [`${COMBAT_MAP}.zip`, `${COMBAT_MAP}/`],
    ['Gfx.zip', 'Gfx/'],
  ]) {
    const archive = new StreamZip.async({ file: path.join(dataPath, 'archives', name) })
    try {
      const entries = await archive.entries(),
        expected = [...files.keys()].filter(name => name.startsWith(prefix)).sort()
      assert.deepEqual(Object.keys(entries).sort(), expected)
      for (const name of expected) assert.deepEqual(await archive.entryData(name), files.get(name), name)
    } finally {
      await archive.close()
    }
  }
})

test('combat geometry has one hostile and a safe armory with complete ownership and neutral stats', () => {
  const files = buildFiles(),
    sector = readJson(files, `${COMBAT_MAP}/Sector/0/0/Sector.json`)
  let present = 0
  for (let x = 0; x < 64; x++)
    for (let y = 0; y < 64; y++) {
      assert.equal(!!sector.tiles[x][y].type, x >= 1 && x <= 12 && y >= 1 && y <= 10)
      if (sector.tiles[x][y].type) present++
    }
  assert.equal(present, 120)
  assert.deepEqual(readJson(files, `${COMBAT_MAP}/Map.json`).startLocation, PLAYER_START)
  const actor = readJson(files, ACTOR_ID),
    npc = readJson(files, NPC_ID)
  assert.equal(actor.Critter.progressionSupported, true)
  assert.equal(actor.Critter.equipmentSupported, true)
  assert.equal(actor.Critter.combatSupported, true)
  assert.equal(npc.Critter.combatSupported, true)
  assert.deepEqual(npc.Base.location, NPC_HOME)
  assert.equal(npc.Npc.aiProfile, NPC_PROFILE)
  assert.equal([...files.keys()].filter(name => name.startsWith(`${COMBAT_MAP}/Sector/0/0/Npc/`)).length, 1)
  const armory = readJson(files, ARMORY_ID)
  assert.deepEqual(armory.Base.location, ARMORY_LOCATION)
  assert.deepEqual(
    armory.Container.inventory.map(row => row.id),
    [SWORD_ID, AXE_ID, ARMOR_ID, SHIELD_ID],
  )
  for (const [index, row] of armory.Container.inventory.entries()) {
    const item = readJson(files, row.id)
    assert.equal(item.Item.parent, ARMORY_ID)
    assert.equal(item.Item.invLocation, 20 + index)
    assert.equal(row.slot, index * 2 + 1)
    assert.notEqual(
      item.Item.invLocation,
      row.slot,
      'physical ownership slots remain separate from original invLocation',
    )
  }
  const progression = readJson(files, 'rules/Progression.json')
  assert.equal(progression.actorId, ACTOR_ID)
  assert.equal(
    Object.values(progression.baseline.attributes).every(value => value === 8),
    true,
  )
  assert.equal(progression.baseline.experiencePoints, 0)
  assert.deepEqual(readJson(files, 'rules/CharacterSkills.json'), {
    format: 'openarcanum-character-skills',
    version: 1,
    actorId: ACTOR_ID,
    profile: 'original-skill-points-v1',
    baseline: { points: Array(16).fill(0), technologyPoints: 0 },
  })
  const ai = readJson(files, 'rules/AiProfiles.json').profiles[0]
  assert.equal(ai.objectId, NPC_ID)
  assert.deepEqual(ai.combat, { targetId: '0', retreatAtHealthPercent: 35 })
  assert.deepEqual(ai.perception.targetIds, ['0'])
  assert.equal(ai.perception.range, 3)
  assert.ok(
    Math.max(Math.abs(PLAYER_START[0] - NPC_HOME[0]), Math.abs(PLAYER_START[1] - NPC_HOME[1])) > ai.perception.range,
  )
})

test('readable authored combat opts into original chances and explicit owned critical consequences', () => {
  const files = buildFiles(),
    raw = readJson(files, 'rules/Combat.json'),
    combat = engine.parseCombatRules(raw)
  assert.equal(combat.actorId, ACTOR_ID)
  assert.equal(combat.seed, COMBAT_SEED)
  assert.equal(combat.actors.length, 2)
  const [player, npc] = combat.actors
  assert.equal(player.id, '0')
  assert.equal(player.side, 'player')
  for (const field of ['attributes', 'level', 'armorClass', 'weapon']) assert.equal(Object.hasOwn(player, field), false)
  assert.equal(player.meleeSkill, 12)
  assert.equal(
    engine.meleeEffectiveness(player.meleeSkill, 8, 8),
    60,
    'neutral Dexterity caps the authored raw skill at7',
  )
  assert.equal(npc.id, NPC_ID)
  assert.equal(npc.label, NPC_LABEL)
  assert.equal(npc.side, 'hostile')
  assert.equal(npc.weapon, undefined, 'no fake Unarmed weapon bypasses bare-handed damage rules')
  assert.equal(npc.armorClass, 0)
  assert.equal(npc.level, 1)
  assert.equal(
    Object.values(npc.attributes).every(value => value === 8),
    true,
  )
  assert.deepEqual(combat.criticalEffects, {
    profile: 'owned-mundane',
    damage: [
      { chance: 10, percent: 200 },
      { chance: 30, percent: 100 },
      { chance: 60, percent: 50 },
    ],
    stunChance: 5,
    stunDurationMs: 8000,
    knockdownChance: 5,
    knockdownDurationMs: 8000,
    knockoutChance: 5,
  })
  assert.deepEqual(combat.encounters, [{ id: ENCOUNTER_ID, hostileIds: [NPC_ID], experiencePoints: EXPERIENCE_REWARD }])
  const descriptions = readJson(files, 'mes/Description.json')
  assert.equal(files.has('mes/description.json'), false, 'catalog filename is case-sensitive')
  assert.deepEqual(descriptions.Description, [
    { id: '9102', text: NPC_LABEL },
    { id: '9103', text: 'Sparring armory' },
    { id: '9104', text: EQUIPMENT_LABELS.sword },
    { id: '9105', text: EQUIPMENT_LABELS.axe },
    { id: '9106', text: EQUIPMENT_LABELS.leather },
    { id: '9107', text: EQUIPMENT_LABELS.shield },
    { id: '9108', text: 'Workshop recovery station' },
  ])
  const display = new engine.ItemDisplayCatalog(descriptions)
  for (const [filename, expected] of [
    ['Prototypes/Weapon/901004.json', EQUIPMENT_LABELS.sword],
    ['Prototypes/Weapon/901005.json', EQUIPMENT_LABELS.axe],
    ['Prototypes/Armor/901006.json', EQUIPMENT_LABELS.leather],
    ['Prototypes/Armor/901007.json', EQUIPMENT_LABELS.shield],
  ]) {
    const prototype = readJson(files, filename)
    assert.equal(display.labelFor({ base: prototype.Base, item: prototype.Item }), expected)
  }
  const equipment = engine.parseEquipmentRules(readJson(files, 'rules/Equipment.json'))
  assert.equal(equipment.items.length, 4)
  assert.equal(equipment.items.find(item => item.id === AXE_ID).weapon.minStrength, 12)
  assert.equal(equipment.items.find(item => item.id === AXE_ID).weapon.fixedHandedness, true)
  for (const animation of combat.animations) {
    assert.equal(animation.frameCount, ANIMATIONS.Attack)
    assert.equal(animation.actionFrame, 3)
  }
})

test('all appearance directions and authored action poses have real nonempty, distinct frames', () => {
  const files = buildFiles()
  let sheets = 0,
    frames = 0
  for (const [name, bytes] of files) {
    if (!name.endsWith('/Stage.json') && name !== 'Gfx/2D/Tile/tiles.json') continue
    const png = name.endsWith('/Stage.json') ? name.replace(/Stage\.json$/, 'Sprite.png') : 'Gfx/2D/Tile/tiles.png'
    const { width, height, pixels } = pngInfo(files.get(png))
    for (const [id, value] of Object.entries(JSON.parse(bytes.toString('utf8')).frames)) {
      const frame = (value as { frame: { x: number; y: number; w: number; h: number } }).frame
      const { x, y, w, h } = frame
      assert.ok(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= width && y + h <= height, id)
      let opaque = false
      for (let yy = y; yy < y + h && !opaque; yy++)
        for (let xx = x; xx < x + w; xx++) {
          if (pixels[yy * (width * 4 + 1) + 1 + xx * 4 + 3]) {
            opaque = true
            break
          }
        }
      assert.equal(opaque, true, id)
      frames++
    }
    sheets++
  }
  assert.equal(sheets, 626)
  assert.equal(frames, 2395)
  for (const armor of ['Coat', 'Leather'])
    for (const weapon of ['Unarmed', 'Sword', 'Axe'])
      for (const shield of ['None', 'Shield'])
        for (const [animation, frameCount] of Object.entries(ANIMATIONS)) {
          const resource = `Critter/Workshop/Male/${armor}/${shield}/${weapon}/${animation}`
          const meta = readJson(files, `Gfx/2D/${resource}/Meta.json`)
          assert.equal(meta.imageExtension, 'png')
          assert.equal(meta.animated, animation === 'Walk')
          if (animation === 'Attack') assert.equal(meta.triggerFrame, 3)
          for (const direction of DIRECTIONS) {
            const stage = readJson(files, `Gfx/2D/${resource}/0/${direction}/Stage.json`)
            assert.equal(Object.keys(stage.frames).length, frameCount)
            for (const frame of Object.values(stage.frames) as { center: object }[])
              assert.deepEqual(frame.center, { x: 24, y: 68 })
          }
        }
  for (const race of ['Workshop', 'CombatPartner']) {
    const base = `Gfx/2D/Critter/${race}/Male/Coat/None/Unarmed`
    const poses = Object.keys(ANIMATIONS).map(animation =>
      files.get(`${base}/${animation}/0/South/Sprite.png`).toString('base64'),
    )
    assert.equal(new Set(poses).size, 6, `${race} life/action states have distinct images`)
  }
  for (const filename of [
    'Prototypes/Pc/901001.json',
    'Prototypes/Npc/901002.json',
    'Prototypes/Container/901003.json',
  ]) {
    assert.ok(
      files.has(`Gfx/2D/${engine.GfxPathBuilder.build(readJson(files, filename).Visual.classes.current)}/Meta.json`),
      filename,
    )
  }
})
