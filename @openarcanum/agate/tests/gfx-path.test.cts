const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const fs = require('node:fs') as typeof import('node:fs')
const path = require('node:path') as typeof import('node:path')
const Module = require('node:module') as typeof import('node:module')
let builder: typeof import('../dist-types/shared/assets/GfxPathBuilder').default
before(async () => {
  const { build } = await import('esbuild'),
    root = path.resolve(__dirname, '../../..')
  const result = await build({
    entryPoints: [path.join(root, '@openarcanum/agate/src/shared/assets/GfxPathBuilder.ts')],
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
  builder = compiled.exports.default
})
test('eye-candy paths preserve the effect name and all three original layer names', () => {
  for (const layer of ['Foreground', 'Background', 'Underlay']) {
    assert.equal(builder.build({ type: 'EyeCandy', name: 'BoxDestroy', layer }), `EyeCandy/BoxDestroy/${layer}`)
  }
  assert.equal(builder.build({ type: 'EyeCandy', name: 0, layer: 'Foreground' }), 'EyeCandy/0/Foreground')
})
test('invalid or absent effect names and unsupported layers fail before loading an unrelated resource', () => {
  for (const name of [
    undefined,
    '',
    ' ',
    '.',
    '..',
    '../BoxDestroy',
    'nested/effect',
    'nested\\effect',
    '\0',
    -1,
    1.5,
  ]) {
    assert.throws(() => builder.build({ type: 'EyeCandy', name, layer: 'Foreground' }), /effect name/)
  }
  for (const layer of [undefined, 'Invalid', 'Foreground/../Background', 0, '']) {
    assert.throws(() => builder.build({ type: 'EyeCandy', name: 'BoxDestroy', layer }), /eye-candy layer/)
  }
})
test('resolved Critter identity agrees with importer paths while preserving legacy nonhuman gender behavior', () => {
  const { decodeCritterArtId } =
    require('../../asset-converter/dist/src/art/CritterArtId.cjs') as typeof import('../../asset-converter/lib/src/art/CritterArtId.cjs')
  for (const id of [0x2c002000, 0x24002000, 0x29400000, 0x2a400000, 0x29000600]) {
    const decoded = decodeCritterArtId(id)
    assert.equal(builder.build(decoded.visual), decoded.resourcePath)
  }
  const legacy = {
    type: 'Critter',
    race: 'Dwarf',
    gender: 'Female',
    armor: 'Underwear',
    shield: 'None',
    weapon: 'Unarmed',
    animation: 'Stand',
  }
  assert.equal(builder.build(legacy), 'Critter/Dwarf/Male/Underwear/None/Unarmed/Stand')
  assert.equal(builder.build({ ...legacy, artIdentityVersion: 1 }), 'Critter/Dwarf/Female/Underwear/None/Unarmed/Stand')
  assert.throws(() => builder.build({ ...legacy, artIdentityVersion: 2 }), /identity version/)
})
test('resolved Monster identity uses canonical species names and filename selectors accepted by the renderer', () => {
  const { decodeMonsterArtId } =
    require('../../asset-converter/dist/src/art/MonsterArtId.cjs') as typeof import('../../asset-converter/lib/src/art/MonsterArtId.cjs')
  const sourceNames = Array.from({ length: 32 }, (_, id) => `owned${id}`)
  for (let species = 0; species < 32; species++) {
    for (const selectors of [0, 0x700000, 0x600, 0x80007]) {
      const decoded = decodeMonsterArtId((0xc0000000 + species * 0x800000 + selectors) >>> 0, { sourceNames })
      assert.equal(builder.build(decoded.visual), decoded.resourcePath)
      const edited = { ...decoded.visual, name: 'OwnedSpeciesEdit' }
      assert.equal(builder.build(edited), decoded.resourcePath.replace(decoded.visual.name, 'OwnedSpeciesEdit'))
    }
  }
})
test('local original named eye-candy paths resolve actual metadata and stage records in the converted archive', {
  skip: !fs.existsSync(path.resolve(__dirname, '../../../local-data/archives/Gfx.zip')),
}, async () => {
  const StreamZip = require('node-stream-zip') as typeof import('node-stream-zip')
  const zip = new StreamZip.async({ file: path.resolve(__dirname, '../../../local-data/archives/Gfx.zip') })
  try {
    const effectPath = builder.build({ type: 'EyeCandy', name: 'BoxDestroy', layer: 'Foreground' })
    const meta = JSON.parse((await zip.entryData(`Gfx/2D/${effectPath}/Meta.json`)).toString())
    const stage = JSON.parse((await zip.entryData(`Gfx/2D/${effectPath}/0/North/Stage.json`)).toString())
    assert.equal(meta.frameRate, 15)
    assert.equal(meta.triggerFrame, 11)
    assert.ok(Object.keys(stage.frames).length > meta.triggerFrame)
    assert.ok(Object.keys(stage.frames).every(key => key.startsWith(`${effectPath}/0/North/`)))
    const otherPath = builder.build({ type: 'EyeCandy', name: 'Bronwycks-Hit', layer: 'Foreground' })
    const otherStage = JSON.parse((await zip.entryData(`Gfx/2D/${otherPath}/0/North/Stage.json`)).toString())
    assert.notEqual(otherPath, effectPath)
    assert.ok(Object.keys(otherStage.frames).length > 0)
    assert.ok(Object.keys(otherStage.frames).every(key => key.startsWith(`${otherPath}/0/North/`)))
  } finally {
    await zip.close()
  }
})
