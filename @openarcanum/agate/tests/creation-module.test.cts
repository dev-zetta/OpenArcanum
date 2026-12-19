// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const crypto = require('node:crypto') as typeof import('node:crypto')
const zlib = require('node:zlib') as typeof import('node:zlib')
const Module = require('node:module') as typeof import('node:module')
const StreamZip = require('node-stream-zip') as typeof import('node-stream-zip')
const content = require('../../../examples/creation-workshop/generate.cts')
const root = path.resolve(__dirname, '../../..'),
  directory = path.join(root, 'examples/creation-workshop')
let files: Map<string, Buffer>, api
before(async () => {
  files = content.buildFiles()
  const { build } = await import('esbuild'),
    result = await build({
      stdin: {
        contents: `
    export {parseCreationRules,creationChoices,previewCreation,emptyAllocation} from './shared/character/CharacterCreation';
    export {parseCharacterSkillsRules} from './shared/character/CharacterSkills';
    export {default as GfxPathBuilder} from './shared/assets/GfxPathBuilder';
  `,
        resolveDir: path.join(root, '@openarcanum/agate/src'),
        sourcefile: 'creation-module-entry.ts',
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
  api = compiled.exports
})
const json = (name: string) => JSON.parse(files.get(name)!.toString())
function decodePng(bytes: Buffer) {
  assert.deepEqual([...bytes.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10])
  let width = 0,
    height = 0,
    offset = 8
  const packed: Buffer[] = []
  while (offset < bytes.length) {
    const length = bytes.readUInt32BE(offset),
      type = bytes.toString('ascii', offset + 4, offset + 8),
      body = bytes.subarray(offset + 8, offset + 8 + length)
    assert.ok(offset + length + 12 <= bytes.length)
    if (type === 'IHDR') {
      width = body.readUInt32BE()
      height = body.readUInt32BE(4)
      assert.equal(body[8], 8)
      assert.equal(body[9], 6)
    }
    if (type === 'IDAT') packed.push(body)
    offset += length + 12
  }
  assert.equal(offset, bytes.length)
  const rows = zlib.inflateSync(Buffer.concat(packed))
  assert.equal(rows.length, (width * 4 + 1) * height)
  for (let y = 0; y < height; y++) assert.equal(rows[y * (width * 4 + 1)], 0)
  const alpha = (x: number, y: number) => rows[y * (width * 4 + 1) + 1 + x * 4 + 3]
  return { width, height, alpha }
}

test('creation module generates deterministic owned source, portraits and archives', async () => {
  const repeat = content.buildFiles(),
    expected = content.manifest(files)
  assert.deepEqual(JSON.parse(await fs.readFile(path.join(directory, 'module.json'), 'utf8')), expected)
  assert.equal(expected.id, 'creation-workshop')
  assert.equal(files.size, 8939)
  for (const [name, bytes] of files) {
    assert.equal(path.posix.normalize(name), name)
    assert.equal(name.split('/').includes('..'), false)
    assert.deepEqual(repeat.get(name), bytes, `deterministic ${name}`)
    assert.deepEqual(await fs.readFile(path.join(directory, 'data', name)), bytes, `generated ${name}`)
  }
  const archive = new StreamZip.async({ file: path.join(directory, 'data/archives/Gfx.zip') })
  try {
    const entries = await archive.entries(),
      names = [...files.keys()].filter(name => name.startsWith('Gfx/')).sort()
    assert.deepEqual(Object.keys(entries).sort(), names)
    for (const name of names) assert.deepEqual(await archive.entryData(name), files.get(name), name)
  } finally {
    await archive.close()
  }
})

test('all twelve legal original combinations have matching owned portrait and physical body bindings', () => {
  const rules = api.parseCreationRules(json('rules/Creation.json')),
    choices = api.creationChoices(rules)
  assert.equal(choices.length, 12)
  assert.deepEqual(
    choices.map(row => `${row.race}:${row.gender}`),
    ['0:0', '0:1', '1:1', '2:0', '2:1', '3:0', '3:1', '4:1', '5:1', '6:0', '6:1', '7:1'],
  )
  const hashes = new Set<string>()
  for (const choice of choices) {
    assert.equal(choice.portraits.length, 1)
    const portrait = choice.portraits[0],
      bytes = files.get(portrait.path)!
    assert.ok(bytes)
    const decoded = decodePng(bytes)
    assert.equal(decoded.width, 96)
    assert.equal(decoded.height, 96)
    hashes.add(crypto.createHash('sha256').update(bytes).digest('hex'))
    assert.equal(choice.appearance.artIdentityVersion, 1)
    const base = `Gfx/2D/Critter/${choice.appearance.body}/${choice.appearance.artGender}/Coat/None/Unarmed/Stand`
    assert.ok(files.has(`${base}/Meta.json`))
    assert.ok(files.has(`${base}/0/South/Sprite.png`))
    const preview = api.previewCreation(rules, {
      name: 'Created traveler',
      race: choice.race,
      gender: choice.gender,
      portraitId: portrait.id,
      backgroundId: 0,
      allocation: api.emptyAllocation(),
    })
    assert.equal(preview.unspentPoints, 5)
    assert.deepEqual(preview.attributes, choice.attributes)
  }
  assert.equal(hashes.size, 12, 'every race/gender portrait has different owned pixels')
})

test('six body silhouettes differ in real pixels and every gear, direction and combat pose has complete frames', () => {
  const silhouettes = new Map<string, { minX: number; maxX: number; minY: number; maxY: number; count: number }>(),
    hashes = new Set<string>()
  let checkedSheets = 0,
    checkedFrames = 0
  for (const profile of content.BODY_PROFILES) {
    for (const armor of ['Coat', 'Leather'])
      for (const shield of ['None', 'Shield'])
        for (const weapon of ['Unarmed', 'Sword', 'Axe'])
          for (const [animation, count] of Object.entries(content.ANIMATIONS) as [string, number][]) {
            const resource = `Critter/${profile.body}/${profile.artGender}/${armor}/${shield}/${weapon}/${animation}`
            assert.ok(files.has(`Gfx/2D/${resource}/Meta.json`))
            const visual = {
              type: 'Critter',
              artIdentityVersion: 1,
              race: profile.body,
              gender: profile.artGender,
              armor,
              shield,
              weapon,
              animation,
            }
            assert.equal(api.GfxPathBuilder.build(visual), resource)
            for (const direction of content.DIRECTIONS) {
              const base = `Gfx/2D/${resource}/0/${direction}`,
                stage = json(`${base}/Stage.json`),
                bytes = files.get(`${base}/Sprite.png`)!,
                image = decodePng(bytes)
              assert.equal(Object.keys(stage.frames).length, count)
              assert.equal(image.width, count * 64)
              assert.equal(image.height, 88)
              let index = 0
              for (const [key, frame] of Object.entries(stage.frames) as [
                string,
                { frame: { x: number; y: number; w: number; h: number }; center: { x: number; y: number } },
              ][]) {
                assert.equal(key, `${resource}/0/${direction}/${index}`)
                assert.deepEqual(frame.frame, { x: index * 64, y: 0, w: 64, h: 88 })
                assert.deepEqual(frame.center, { x: 32, y: 80 })
                let nonempty = false
                for (let y = 0; y < 88 && !nonempty; y++)
                  for (let x = index * 64; x < (index + 1) * 64; x++)
                    if (image.alpha(x, y)) {
                      nonempty = true
                      break
                    }
                assert.equal(nonempty, true, key)
                checkedFrames++
                index++
              }
              checkedSheets++
              if (
                armor === 'Coat' &&
                shield === 'None' &&
                weapon === 'Unarmed' &&
                animation === 'Stand' &&
                direction === 'South'
              ) {
                const shape = { minX: 64, maxX: -1, minY: 88, maxY: -1, count: 0 },
                  alpha = []
                for (let y = 0; y < 88; y++)
                  for (let x = 0; x < 64; x++) {
                    const opaque = !!image.alpha(x, y)
                    alpha.push(opaque ? 1 : 0)
                    if (opaque) {
                      shape.minX = Math.min(shape.minX, x)
                      shape.maxX = Math.max(shape.maxX, x)
                      shape.minY = Math.min(shape.minY, y)
                      shape.maxY = Math.max(shape.maxY, y)
                      shape.count++
                    }
                  }
                hashes.add(crypto.createHash('sha256').update(Buffer.from(alpha)).digest('hex'))
                silhouettes.set(`${profile.body}/${profile.artGender}`, shape)
              }
            }
          }
  }
  assert.equal(checkedSheets, 3456)
  assert.equal(checkedFrames, 13248)
  assert.equal(hashes.size, 6, 'silhouette changes cannot be a palette-only substitution')
  const ogre = silhouettes.get('HalfOgre/Male')!,
    gnome = silhouettes.get('Gnome/Male')!,
    human = silhouettes.get('Human/Male')!,
    female = silhouettes.get('Human/Female')!
  assert.ok(ogre.maxX - ogre.minX > human.maxX - human.minX)
  assert.ok(ogre.maxY - ogre.minY > human.maxY - human.minY)
  assert.ok(gnome.maxY - gnome.minY < female.maxY - female.minY)
  assert.ok(female.maxX - female.minX < human.maxX - human.minX)
})

test('creation preserves real expedition ownership, original locations and the immutable base actor visual', () => {
  const actor = json(content.ACTOR_ID)
  const prototype = json(`Prototypes/Pc/${actor.Base.prototype}.json`)
  assert.equal(actor.Visual, undefined)
  assert.equal(prototype.Visual.classes.current.race, 'Workshop')
  assert.equal(prototype.Visual.classes.current.gender, 'Male')
  assert.deepEqual(
    json('rules/Travel.json').maps.map(row => row.id),
    content.MAP_IDS,
  )
  assert.deepEqual(
    json(content.ARMORY_ID).Container.inventory.map(row => row.id),
    [content.SWORD_ID, content.AXE_ID, content.ARMOR_ID, content.SHIELD_ID],
  )
  assert.equal(json(content.RELIC_ID).Item.parent, content.RELIC_BOX_ID)
  assert.equal(json(content.RELIC_ID).Item.invLocation, 37)
  assert.equal(json('rules/Combat.json').criticalEffects.profile, 'owned-mundane')
  assert.equal(json('rules/Conversations.json').quests[0].rewardExperience, 200)
  assert.deepEqual(Object.keys(json('rules/Creation.json')).sort(), [
    'actorId',
    'appearances',
    'format',
    'portraits',
    'version',
  ])
})

test('only creation opts into zero purchased ranks and a zero-baseline retained PC combat binding', async () => {
  const skills = api.parseCharacterSkillsRules(json('rules/CharacterSkills.json'))
  assert.equal(skills.profile, 'original-skill-points-v1')
  assert.equal(skills.actorId, content.ACTOR_ID)
  assert.deepEqual(skills.baseline, { points: Array(16).fill(0), technologyPoints: 0 })
  const combat = json('rules/Combat.json'),
    players = combat.actors.filter(row => row.side === 'player')
  assert.equal(combat.actorId, content.ACTOR_ID)
  assert.equal(players.length, 1)
  assert.deepEqual([players[0].id, players[0].meleeSkill, players[0].dodgeSkill], ['0', 0, 0])
  const travelCombat = JSON.parse(
    await fs.readFile(path.join(root, 'examples/travel-workshop/data/rules/Combat.json'), 'utf8'),
  )
  assert.deepEqual(
    combat.actors.filter(row => row.side !== 'player'),
    travelCombat.actors.filter(row => row.side !== 'player'),
  )
  assert.deepEqual(
    [
      travelCombat.actors.find(row => row.side === 'player').meleeSkill,
      travelCombat.actors.find(row => row.side === 'player').dodgeSkill,
    ],
    [12, 2],
  )
  assert.equal(combat.encounters[0].experiencePoints, 100)
  assert.equal(json('rules/Conversations.json').quests[0].rewardExperience, 200)
})
