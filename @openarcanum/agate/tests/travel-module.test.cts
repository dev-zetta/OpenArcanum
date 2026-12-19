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
  CAMP_MAP,
  EXPEDITION_MAP,
  MAP_IDS,
  ACTOR_ID,
  CAMP_EXIT_ID,
  RETURN_EXIT_ID,
  CAMP_EXIT_LOCATION,
  RETURN_EXIT_LOCATION,
  CAMP_RETURN_LOCATION,
  EXPEDITION_START,
  PLAYER_START,
  CAMP_DOOR_ID,
  SCRIPTED_DOOR_ID,
  EXPEDITION_DOOR_ID,
  ARMORY_ID,
  STORAGE_ID,
  RELIC_BOX_ID,
  RELIC_ID,
  RELIC_LABEL,
  SWORD_ID,
  AXE_ID,
  ARMOR_ID,
  SHIELD_ID,
  HOSTILE_ID,
  GUIDE_ID,
  PATROLLER_ID,
  QUEST_ID,
  ENCOUNTER_ID,
  EXPERIENCE_REWARD,
  QUEST_EXPERIENCE_REWARD,
  EQUIPMENT_LABELS,
  WET_WAYSTONE_ID,
  DRY_WAYSTONE_ID,
  WET_ARRIVAL,
  DRY_ARRIVAL,
} = require('../../../examples/travel-workshop/generate.cts')
const root = path.resolve(__dirname, '../../..'),
  directory = path.join(root, 'examples/travel-workshop'),
  dataPath = path.join(directory, 'data')
let engine, files
before(async () => {
  files = buildFiles()
  const { build } = await import('esbuild')
  const result = await build({
    absWorkingDir: root,
    stdin: {
      contents: `
    export { default as GfxPathBuilder } from './@openarcanum/agate/src/shared/assets/GfxPathBuilder.ts';
    export { default as ItemDisplayCatalog } from './@openarcanum/agate/src/server/authority/ItemDisplayCatalog.ts';
    export { default as ScriptEngine } from './@openarcanum/agate/src/shared/scripting/ScriptEngine.ts';
    export { default as doorScript } from './examples/travel-workshop/scripts/door.ts';
    export { default as relocationScript } from './examples/travel-workshop/scripts/relocation.ts';
  `,
      resolveDir: root,
      sourcefile: 'travel-module-test-entry.js',
    },
    alias: { '@openarcanum/script-api': path.join(root, '@openarcanum/agate/src/shared/scripting/ScriptApi.ts') },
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
function readJson(name) {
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

test('two-map owned world reproduces readable data and exact archives without leaking prior modules', async () => {
  const second = buildFiles(),
    recorded = JSON.parse(await fs.readFile(path.join(directory, 'module.json'), 'utf8'))
  assert.deepEqual(recorded, manifest(files))
  assert.equal(recorded.id, 'travel-workshop')
  assert.equal(recorded.files.length, 1581)
  assert.equal(new Set(recorded.files).size, 1581)
  for (const [name, bytes] of files) {
    assert.equal(path.posix.normalize(name), name)
    assert.equal(path.posix.isAbsolute(name), false)
    assert.equal(name.split('/').includes('..'), false)
    assert.deepEqual(second.get(name), bytes, `deterministic: ${name}`)
    assert.deepEqual(await fs.readFile(path.join(dataPath, name)), bytes, name)
    assert.equal(
      /Inventory workshop|Combat workshop|Perception workshop|owned-workshop-|owned-combat-/.test(name),
      false,
      name,
    )
  }
  for (const [name, prefix] of [
    ['Prototypes.zip', 'Prototypes/'],
    ...MAP_IDS.map(id => [`${id}.zip`, `${id}/`]),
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

test('authored exits connect reachable distinct tiles and maps without automatic arrival bounce', () => {
  const travel = readJson('rules/Travel.json')
  assert.deepEqual(travel, {
    format: 'openarcanum-travel',
    version: 1,
    entryMapId: CAMP_MAP,
    maps: [
      { id: CAMP_MAP, mapListId: 5000 },
      { id: EXPEDITION_MAP, mapListId: 5001 },
    ],
    exits: [
      {
        id: CAMP_EXIT_ID,
        mapId: CAMP_MAP,
        location: CAMP_EXIT_LOCATION,
        destinationMapId: EXPEDITION_MAP,
        destination: EXPEDITION_START,
        activation: 'tile',
        label: 'Travel to expedition',
      },
      {
        id: RETURN_EXIT_ID,
        mapId: EXPEDITION_MAP,
        location: RETURN_EXIT_LOCATION,
        destinationMapId: CAMP_MAP,
        destination: CAMP_RETURN_LOCATION,
        activation: 'tile',
        label: 'Return to camp',
      },
    ],
  })
  for (const mapId of MAP_IDS) {
    const sector = readJson(`${mapId}/Sector/0/0/Sector.json`)
    assert.equal(readJson(`${mapId}/Map.json`).width, 1)
    let count = 0
    for (let x = 0; x < 64; x++)
      for (let y = 0; y < 64; y++) {
        assert.equal(!!sector.tiles[x][y].type, x >= 1 && x <= 12 && y >= 1 && y <= 10)
        if (sector.tiles[x][y].type) count++
      }
    assert.equal(count, 120)
    const category = mapId === CAMP_MAP ? 'TravelCamp' : 'TravelExpedition'
    assert.equal(sector.tiles[3][5].start.category, category)
  }
  for (const exit of travel.exits) {
    assert.ok(readJson(`${exit.mapId}/Sector/0/0/Sector.json`).tiles[exit.location[0]][exit.location[1]].type)
    assert.ok(
      readJson(`${exit.destinationMapId}/Sector/0/0/Sector.json`).tiles[exit.destination[0]][exit.destination[1]].type,
    )
    assert.equal(
      travel.exits.some(
        other =>
          other.mapId === exit.destinationMapId && JSON.stringify(other.location) === JSON.stringify(exit.destination),
      ),
      false,
    )
  }
  const instances = [...files.keys()].filter(
    name => MAP_IDS.some(id => name.startsWith(`${id}/Sector/`)) && !name.endsWith('/Sector.json'),
  )
  assert.equal(
    new Set(instances.map(name => path.posix.basename(name))).size,
    instances.length,
    'basenames cannot collide in the shared entity manager',
  )
})

test('one global catalog declares real reciprocal equipment, cross-map relic ownership and quest rewards', () => {
  const actor = readJson(ACTOR_ID)
  assert.deepEqual(actor.Base.location, PLAYER_START)
  for (const marker of ['progressionSupported', 'equipmentSupported', 'combatSupported'])
    assert.equal(actor.Critter[marker], true)
  const armory = readJson(ARMORY_ID)
  assert.deepEqual(
    armory.Container.inventory.map(row => row.id),
    [SWORD_ID, AXE_ID, ARMOR_ID, SHIELD_ID],
  )
  for (const [index, row] of armory.Container.inventory.entries()) {
    assert.equal(readJson(row.id).Item.parent, ARMORY_ID)
    assert.equal(readJson(row.id).Item.invLocation, 20 + index)
    assert.equal(row.slot, index * 2 + 1)
  }
  assert.deepEqual(readJson(STORAGE_ID).Container.inventory, [])
  assert.deepEqual(readJson(RELIC_BOX_ID).Container.inventory, [{ id: RELIC_ID, slot: 3 }])
  assert.equal(readJson(RELIC_ID).Item.parent, RELIC_BOX_ID)
  assert.equal(readJson(RELIC_ID).Item.invLocation, 37)
  assert.equal(readJson('Prototypes/Generic/903009.json').Item.groundTransferSupported, true)
  const display = new engine.ItemDisplayCatalog(readJson('mes/Description.json'))
  for (const [name, label] of [
    ['Prototypes/Weapon/903004.json', EQUIPMENT_LABELS.sword],
    ['Prototypes/Armor/903006.json', EQUIPMENT_LABELS.leather],
    ['Prototypes/Generic/903009.json', RELIC_LABEL],
  ]) {
    const prototype = readJson(name)
    assert.equal(display.labelFor({ base: prototype.Base, item: prototype.Item }), label)
  }
  const combat = readJson('rules/Combat.json'),
    conversations = readJson('rules/Conversations.json')
  assert.deepEqual(
    combat.actors.map(actor => actor.id),
    ['0', HOSTILE_ID],
  )
  assert.deepEqual(combat.encounters, [
    { id: ENCOUNTER_ID, hostileIds: [HOSTILE_ID], experiencePoints: EXPERIENCE_REWARD },
  ])
  assert.equal(conversations.conversations[0].targetId, GUIDE_ID)
  assert.equal(conversations.quests[0].id, QUEST_ID)
  assert.equal(conversations.quests[0].rewardExperience, QUEST_EXPERIENCE_REWARD)
  assert.deepEqual(conversations.conversations[0].nodes[1].options[0].condition, {
    kind: 'held-item',
    itemId: RELIC_ID,
  })
  assert.deepEqual(
    readJson('rules/AiProfiles.json').profiles.map(profile => profile.objectId),
    [PATROLLER_ID, HOSTILE_ID],
  )
  for (const door of [CAMP_DOOR_ID, SCRIPTED_DOOR_ID, EXPEDITION_DOOR_ID])
    assert.equal(readJson(door).Base.prototype, 903012)
})

test('owned art covers both maps, exits, portable relic and all player/hostile action directions', () => {
  let sheets = 0,
    frameCount = 0
  for (const [name, bytes] of files) {
    if (!name.endsWith('/Stage.json') && name !== 'Gfx/2D/Tile/tiles.json') continue
    const png = name.endsWith('/Stage.json') ? name.replace(/Stage\.json$/, 'Sprite.png') : 'Gfx/2D/Tile/tiles.png'
    const { width, height, pixels } = pngInfo(files.get(png))
    for (const [id, value] of Object.entries(JSON.parse(bytes.toString('utf8')).frames)) {
      const { x, y, w, h } = (value as { frame: { x: number; y: number; w: number; h: number } }).frame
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
      frameCount++
    }
    sheets++
  }
  assert.equal(sheets, 653)
  assert.equal(frameCount, 2454)
  const floor = pngInfo(files.get('Gfx/2D/Tile/tiles.png'))
  assert.equal(floor.width, 312)
  assert.notDeepEqual(
    floor.pixels.subarray(1, 78 * 4 + 1),
    floor.pixels.subarray(1 + 156 * 4, 1 + 234 * 4),
    'map floor appearances differ',
  )
  for (const [name, bytes] of files)
    if (name.startsWith('Prototypes/')) {
      const prototype = JSON.parse(bytes.toString('utf8'))
      const visual = prototype.Visual?.classes.current
      if (visual) assert.ok(files.has(`Gfx/2D/${engine.GfxPathBuilder.build(visual)}/Meta.json`), name)
    }
})

test('editable travel script retains attachment/shared/player state and its one-shot scheduled call', () => {
  const off = new Map([[GUIDE_ID, false]]),
    effects = []
  const objects = new Map([
    ['0', { id: '0', type: 'Pc' }],
    [SCRIPTED_DOOR_ID, { id: SCRIPTED_DOOR_ID, type: 'Portal' }],
    [GUIDE_ID, { id: GUIDE_ID, type: 'Npc' }],
  ])
  const script = engine.doorScript,
    runtime = new engine.ScriptEngine({
      seed: 123,
      resolver: {
        contentIdentity: 'owned-travel-fixture-scripts-v1',
        resolve: id => (id === script.id ? script : undefined),
      },
      host: {
        getObject: id => objects.get(id) ?? null,
        isOff: id => off.get(id) ?? false,
        prepareObjectWrites: writes => {
          const before = new Map(off)
          return {
            apply() {
              for (const write of writes) off.set(write.targetId, write.off)
            },
            rollback() {
              off.clear()
              for (const [id, value] of before) off.set(id, value)
            },
          }
        },
        emitPresentation: effect => effects.push(effect),
      },
    })
  const attachmentId = `${SCRIPTED_DOOR_ID}#1`
  runtime.registerAttachment(attachmentId, { scriptId: script.id })
  const use = () =>
    runtime.prepare({
      scriptId: script.id,
      attachmentId,
      triggererId: '0',
      attacheeId: SCRIPTED_DOOR_ID,
      playerId: '0',
    })
  const first = use()
  assert.equal(first.runDefault, false)
  first.commit()
  first.flushEffects()
  assert.equal(off.get(GUIDE_ID), true)
  const saved = runtime.snapshot()
  assert.equal(saved.attachments[attachmentId].counters[0], 1)
  assert.equal(saved.shared.data.travel.value.doorUses, 1)
  assert.equal(saved.players['0'].data.travel.value.doorUses, 1)
  assert.equal(saved.scheduled.length, 1)
  for (let step = 0; step < 16; step++) {
    const tick = runtime.prepareAdvance(250)
    tick.commit()
    tick.flushEffects()
  }
  assert.equal(runtime.snapshot().shared.data.travel.value.delayedMessages, 1)
  assert.equal(runtime.snapshot().scheduled.length, 0)
  assert.ok(effects.some(effect => effect.type === 'message' && effect.text.includes('shared world clock')))
  runtime.prepareRestore(saved).commit()
  assert.equal(runtime.snapshot().scheduled.length, 1)
  const second = use()
  assert.equal(second.runDefault, true)
  second.commit()
  second.flushEffects()
  assert.equal(off.get(GUIDE_ID), false)
  assert.equal(runtime.snapshot().attachments[attachmentId].counters[0], 2)
  assert.equal(runtime.snapshot().shared.data.travel.value.doorUses, 2)
  runtime.dispose()
})

test('editable waystone TS uses runtime coordinates, explicit SkipDefault and a private character message', () => {
  const objects = new Map<string, import('../dist-types/shared/scripting/ScriptApi').ScriptObject>([
    ['0', { id: '0', type: 'Pc', mapId: CAMP_MAP, location: [PLAYER_START[0], PLAYER_START[1]] as const }],
    [WET_WAYSTONE_ID, { id: WET_WAYSTONE_ID, type: 'Scenery' }],
    [DRY_WAYSTONE_ID, { id: DRY_WAYSTONE_ID, type: 'Scenery' }],
  ])
  const effects: { effect: any; recipient: string }[] = [],
    script = engine.relocationScript
  const runtime = new engine.ScriptEngine({
    resolver: { contentIdentity: 'owned-waystones-v1', resolve: id => (id === script.id ? script : undefined) },
    host: {
      getObject: id => objects.get(id) ?? null,
      isOff: () => false,
      prepareObjectWrites: () => ({ apply() {}, rollback() {} }),
      prepareTeleports: () => ({ apply() {}, rollback() {} }),
      emitPresentation: (effect, recipient) => effects.push({ effect, recipient }),
    },
  })
  try {
    for (const [attacheeId, location, message] of [
      [WET_WAYSTONE_ID, WET_ARRIVAL, /wet camp clearing/],
      [DRY_WAYSTONE_ID, DRY_ARRIVAL, /dry ground/],
    ] as const) {
      const attachmentId = `${attacheeId}#1`
      runtime.registerAttachment(attachmentId, { scriptId: script.id })
      const prepared = runtime.prepare({
        scriptId: script.id,
        attachmentId,
        attacheeId,
        triggererId: '0',
        playerId: '0',
      })
      assert.equal(prepared.runDefault, false)
      assert.deepEqual(prepared.teleportWrites, [
        { targetId: '0', mapId: CAMP_MAP, location: [...location], coordinates: 'runtime' },
      ])
      const count = effects.length
      prepared.commit()
      assert.equal(effects.length, count)
      prepared.flushEffects()
      assert.equal(effects.length, count + 1)
      assert.equal(effects[count].recipient, '0')
      assert.match(effects[count].effect.text, message)
    }
  } finally {
    runtime.dispose()
  }
})
