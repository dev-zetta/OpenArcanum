// SPDX-License-Identifier: GPL-3.0-or-later
// Real AssetLoader filesystem reads plus genuine native-byte Source bindings.
// Independently encoded ART, no retail payload or Server movement acceptance.
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { before, test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const Module = require('node:module') as typeof import('node:module') & { _nodeModulePaths(root: string): string[] }
const { createOriginalOverlayCurrentWordWorld } =
  require('./fixtures/original-overlay-current-word-world.cts') as import('./fixtures/original-overlay-current-word-world.cts').OriginalOverlayCurrentWordWorldFixtures
const { addOwnedPcMotionAssets, writePcCombatStand, pcCombatArt, directions, resourceRoot } =
  require('./fixtures/original-pc-motion-assets.cts') as import('./fixtures/original-pc-motion-assets.cts').OriginalPcMotionAssetFixtures
const { buildArtAtlases } =
  require('../../asset-converter/dist/src/art/ArtAtlas.cjs') as typeof import('../../asset-converter/lib/src/art/ArtAtlas.cjs')
let api: any
before(async () => {
  const root = path.resolve(__dirname, '../../..'),
    { build } = await import('esbuild')
  const built = await build({
    stdin: {
      contents: [
        "export * from './server/authority/OriginalPcMotionContent'",
        "export {default as AssetLoader} from './shared/assets/AssetLoader'",
        "export {captureContentIdentity,readCapturedContentJson,readCapturedContentBytes} from './server/authority/ContentIdentity'",
        "export {default as MotionInputs, readAuthorityOriginalPcMotionInputs} from './server/authority/AuthorityOriginalPcMotionInputs'",
        "export {prepareOwnWrites} from './server/authority/InventoryOwnership'",
        "export {readAuthorityResourceRevision} from './server/authority/AuthorityResources'",
        "export {default as Backend, ORIGINAL_SALVE_17190_TARGET} from './server/authority/AuthorityOriginalItemSpellBackend'",
        "export {default as HealContext} from './server/authority/AuthorityOriginalSpellHealContext'",
        "export {default as Modifiers, readAuthorityOriginalSpellHealModifiers} from './server/authority/AuthorityOriginalSpellHealModifiers'",
        "export {default as Aid, readAuthorityOriginalCurrentAid} from './server/authority/AuthorityOriginalCurrentAid'",
        "export {default as Campaign} from './server/authority/OriginalCampaignState'",
        "export * from './server/dialogue/OriginalCampaignContent'",
        "export {loadOriginalCalendar} from './server/authority/OriginalCalendar'",
        "export {default as Resources, readAuthorityResourceActor} from './server/authority/AuthorityResources'",
        "export {default as Social} from './server/authority/OriginalConversationState'",
        "export {default as Ownership} from './server/authority/InventoryOwnership'",
        "export {default as Scripts} from './server/authority/AuthorityScripts'",
        "export {default as Manager} from './shared/entity/Manager'",
        "export {default as Progression, LEVEL_EXPERIENCE} from './server/authority/CharacterProgression'",
        "export {bindAuthorityWorld} from './server/authority/AuthorityWorldScope'",
        "export {default as References, readAuthorityRuntimeReferenceCandidate} from './server/authority/AuthorityRuntimeReferences'",
        "export * from './server/authority/AuthorityReferenceUniverse'",
        "export {default as Ground} from './server/authority/AuthoritySourceGroundOrder'",
        "export * from './server/authority/OriginalGroundSources'",
        "export * from './server/authority/OriginalGroundReferences'",
        "export * from './server/authority/OriginalRuntimeReferences'",
        "export * from './server/authority/OriginalSourceHistory'",
        "export {default as AdmissionWorld} from './server/authority/AuthorityOriginalSpellAdmissionWorld'",
        "export {default as Doors} from './server/authority/DoorInteractions'",
        "export {default as ObjectLights} from './server/authority/AuthorityObjectLights'",
        "export {default as Seeds} from './server/authority/AuthorityObjectLightSeeds'",
        "export * from './server/authority/OriginalObjectLightContent'",
        "export {default as EyeCandyPool} from './server/authority/AuthorityEyeCandyPool'",
        "export {loadOriginalSpellEyeCandyContent, readOriginalSpellEyeCandyNativeFacts} from './server/authority/OriginalSpellEyeCandyContent'",
        "export {prepareAuthorityWorldCommit} from './server/authority/AuthorityWorldCommit'",
        "export {originalCurrentAidRotation, originalCurrentAidCritterRace} from './shared/entity/OriginalCurrentAid'",
        "export * from '@openarcanum/original-formats/art/OriginalEyeCandyArt'",
        "export * as formats from '@openarcanum/original-formats'",
        "export {parseOriginalMapList} from '@openarcanum/original-formats/maps/OriginalMap'",
        "export {originalMobileAggregateBasename} from '@openarcanum/original-formats/maps/OriginalMobileAggregate'",
        "export * as objects from '../../asset-converter/lib/src/maps/OriginalObject.cts'",
        "export * as converter from '../../asset-converter/lib/src/maps/OriginalSocialCatalog.cts'",
        "export * as writer from '../../asset-converter/lib/src/maps/OriginalRegionWriter.cts'",
        "export * as social from './server/dialogue/OriginalSocialCatalog'",
      ].join('\n'),
      resolveDir: path.join(root, '@openarcanum/agate/src'),
      sourcefile: 'source-pc-motion-input-tests.ts',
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
  const compiled = new Module(__filename + '.bundle.cjs', module) as InstanceType<typeof Module> & {
    _compile(text: string, file: string): void
  }
  compiled.filename = __filename + '.bundle.cjs'
  compiled.paths = Module._nodeModulePaths(root)
  compiled._compile(built.outputFiles[0]!.text, compiled.filename)
  api = compiled.exports
})
async function fixture(t: import('node:test').TestContext, changed = 0) {
  const f = await createOriginalOverlayCurrentWordWorld(t, api, { deferBackend: true }),
    root = path.resolve(__dirname, '../../..'),
    parent = path.join(root, 'local-tmp/tests')
  await fs.mkdir(parent, { recursive: true })
  const directory = await fs.mkdtemp(path.join(parent, 'pc-motion-content-'))
  t.after(async () => {
    await fs.rm(directory, { recursive: true, force: true })
  })
  const prior = Reflect.get(globalThis, 'AGate')
  Reflect.set(globalThis, 'AGate', {
    getAppPath: (name = '') => (path.isAbsolute(name) ? name : path.join(directory, name)),
  })
  t.after(() => {
    if (prior === undefined) Reflect.deleteProperty(globalThis, 'AGate')
    else Reflect.set(globalThis, 'AGate', prior)
  })
  const loader = new api.AssetLoader()
  f.manager.gameEngine.assetLoader = loader
  const inputs = new api.MotionInputs({
    manager: f.manager,
    map: f.map,
    player: f.player,
    scripts: f.scripts,
    resources: f.resources,
    currentAid: f.aid,
    social: f.social,
    catalog: f.source.value,
    campaign: f.campaign,
    progression: f.progression,
  })
  t.after(() => inputs.dispose())
  const files = new Map<string, Buffer>()
  const owner = f.lightContent.owners.find(
    (row: any) => row.kind === 'controlled-prototype' && row.prototypeId === 16086,
  )
  const {
    document: authoredDocument,
    put,
    writeManifest,
  } = addOwnedPcMotionAssets(files, owner.envelope.prototype.sourceSha256, { walkDeltaChange: changed })
  // These cases intentionally mutate the declaration into older, newer, or invalid schemas.
  const document: any = authoredDocument
  const write = async () => {
    writeManifest()
    for (const [name, raw] of files) {
      const target = path.join(directory, name)
      await fs.mkdir(path.dirname(target), { recursive: true })
      await fs.writeFile(target, raw)
    }
  }
  await write()
  const capture = api.captureContentIdentity(loader, { dataPath: directory }),
    reader = api.captureOriginalPcMotionContentReader(capture, loader)
  t.after(() => reader.dispose())
  const options = {
    manager: f.manager,
    map: f.map,
    player: f.player,
    currentAid: f.aid,
    inputs,
    lightContent: f.lightContent,
    reader,
  }
  const load = (overrides: Record<string, unknown> = {}) =>
    api.loadOriginalPcMotionContent({ ...options, ...overrides })
  return { ...f, inputs, loader, capture, reader, options, directory, files, document, put, write, load }
}

test('real AssetLoader captures native Walk and Run motion for the genuine selected PC and exact source geometry', async t => {
  const f = await fixture(t),
    rawAid = f.player.visual.classes.current.rawId,
    content = await f.load()
  t.after(() => content.dispose())
  const walk = api.readOriginalPcMotionClip(content, 'walk'),
    run = api.readOriginalPcMotionClip(content, 'run')
  assert.equal(walk.rawFps, 17)
  assert.equal(run.rawFps, 20)
  assert.equal(walk.motions.length, 8)
  assert.deepEqual(walk.motions[7][2], [10, -2])
  assert.equal(Object.isFrozen(walk), true)
  assert.equal(Object.isFrozen(walk.motions[7][2]), true)
  assert.equal(f.player.visual.classes.current.rawId, rawAid)
  assert.equal(f.player.visual.classes.current.animation, 'Stand')
  api.assertOriginalPcMotionContentBindings(content, f.options)
  assert.match(f.capture.finish(f.map.id), /^[a-f0-9]{64}$/)
  assert.equal(
    api.readOriginalPcMotionClip(content, 'walk') === walk,
    true,
    'immutable admitted content outlives loading capture',
  )
})
test('raw signed ART motion and its captured JSON affect content identity without a guessed Run clip', async t => {
  const f = await fixture(t),
    g = await fixture(t, 1),
    a = await f.load(),
    b = await g.load()
  t.after(() => a.dispose())
  t.after(() => b.dispose())
  assert.notEqual(a.identity, b.identity)
  assert.deepEqual(api.readOriginalPcMotionClip(b, 'walk').motions[7][2], [11, -2])
  assert.throws(() => api.readOriginalPcMotionClip({ ...a }, 'walk'), /foreign|disposed/)
  assert.throws(() => api.readOriginalPcMotionClip(a, 'swim'), /unadmitted gait/)
})
test('genuine constructor and active exact capture are required, while existing generic content capture stays supported', async t => {
  const fake = {
      async loadJsonFile(_filename: string) {
        return { fixture: true }
      },
    },
    old = api.captureContentIdentity(fake, { dataPath: '/unused' })
  await fake.loadJsonFile('owned.json')
  assert.match(old.finish('Owned'), /^[a-f0-9]{64}$/)
  assert.throws(() => api.captureOriginalPcMotionContentReader(old, fake), /constructed AssetLoader/)
  assert.throws(
    () => api.captureOriginalPcMotionContentReader(old, Object.create(api.AssetLoader.prototype)),
    /constructed AssetLoader/,
  )
  const f = await fixture(t),
    other = new api.AssetLoader()
  assert.throws(() => api.captureOriginalPcMotionContentReader(f.capture, other), /Foreign captured content reader/)
  await assert.rejects(f.load({ reader: { ...f.reader } }), /foreign|disposed/)
  f.reader.dispose()
  await assert.rejects(f.load(), /foreign|disposed/)
})
test('finalization and changed loader methods revoke a captured reader before replacement getters execute', async t => {
  const f = await fixture(t)
  let calls = 0
  Object.defineProperty(f.loader, 'loadFile', {
    configurable: true,
    get() {
      calls++
      throw Error('unreached byte reader getter')
    },
  })
  try {
    await assert.rejects(f.load(), /canonical AssetLoader/)
    assert.equal(calls, 0)
  } finally {
    Reflect.deleteProperty(f.loader, 'loadFile')
  }
  await f.loader.loadJsonFile(path.join(f.directory, 'rules/OriginalPcMotion.json'))
  const pending = api.readCapturedContentBytes(f.capture, f.loader, 'source/OriginalPcMotion/missing.dat')
  assert.throws(() => f.capture.finish(f.map.id), /not ready/)
  await pending
  f.capture.finish(f.map.id)
  await assert.rejects(f.load(), /finalized|replaced/)
  assert.throws(() => api.captureOriginalPcMotionContentReader(f.capture, f.loader), /finalized|replaced/)
})
test('foreign world, input owner, source PRO and disposed content cannot grant a clip binding', async t => {
  const f = await fixture(t),
    g = await fixture(t)
  await assert.rejects(f.load({ inputs: g.inputs }), /another source world|current AID/)
  await assert.rejects(f.load({ reader: g.reader }), /foreign|disposed/)
  f.document.prototypeSha256 = '0'.repeat(64)
  await f.write()
  await assert.rejects(f.load(), /PRO motion declaration/)
  const h = await fixture(t),
    content = await h.load()
  api.assertOriginalPcMotionContentBindings(content, h.options)
  assert.throws(() => api.assertOriginalPcMotionContentBindings(content, g.options), /another source world/)
  content.dispose()
  assert.throws(() => api.readOriginalPcMotionClip(content, 'walk'), /disposed/)
})
test('full Meta and source Stage deltas, centers and identities must match independently parsed native ART', async t => {
  for (const kind of ['fps', 'delta', 'center', 'frame-key']) {
    const f = await fixture(t),
      row = f.document.clips.walk,
      ref = kind === 'fps' ? row.meta : row.stages[0].stage,
      value = JSON.parse(f.files.get(ref.path)!.toString()),
      key = `${resourceRoot}/Walk/0/North/1`
    if (kind === 'fps') value.frameRate = 18
    else if (kind === 'delta') value.frames[key].delta.y = -99
    else if (kind === 'center') value.frames[key].center.x = 99
    else {
      value.frames.other = value.frames[key]
      delete value.frames[key]
    }
    ref.sha256 = f.put(ref.path, JSON.stringify(value)).sha256
    await f.write()
    await assert.rejects(f.load(), /Meta differs|Stage native|complete native frame keys|own DATA field/)
  }
})
test('missing Run, false missing-art fallback, and changed raw suppliers fail closed instead of cloning Walk', async t => {
  const f = await fixture(t)
  delete f.document.clips.run
  await f.write()
  await assert.rejects(f.load(), /exact own declaration fields/)
  const g = await fixture(t),
    raw = Buffer.from(g.files.get(g.document.missingArt.path)!)
  raw.writeUInt32LE(2, 8)
  g.document.missingArt.sha256 = g.put(g.document.missingArt.path, raw).sha256
  await g.write()
  await assert.rejects(g.load(), /resolver gait\/body\/fallback differs/)
  const h = await fixture(t)
  h.document.clips.run.source.sha256 = '0'.repeat(64)
  await h.write()
  await assert.rejects(h.load(), /source bytes\/hash differ/)
})
test('a Stage-only motion edit changes captured identity even when no content capability can be minted', async t => {
  const f = await fixture(t),
    row = f.document.clips.walk.stages[0].stage,
    clean = JSON.parse(f.files.get(row.path)!.toString()),
    wrong = structuredClone(clean)
  wrong.frames[`${resourceRoot}/Walk/0/North/1`].delta.x++
  const captureOne = f.capture
  await f.loader.loadJsonFile(path.join(f.directory, row.path))
  const before = captureOne.finish(f.map.id)
  await fs.writeFile(path.join(f.directory, row.path), JSON.stringify(wrong))
  const captureTwo = api.captureContentIdentity(f.loader, { dataPath: f.directory })
  await f.loader.loadJsonFile(path.join(f.directory, row.path))
  assert.notEqual(captureTwo.finish(f.map.id), before)
})
test('late asynchronous loader completion cannot mint content after its genuine reader or input owner is disposed', async t => {
  const f = await fixture(t),
    first = f.load()
  f.reader.dispose()
  await assert.rejects(first, /foreign|disposed/)
  const g = await fixture(t),
    second = g.load()
  g.inputs.dispose()
  await assert.rejects(second, /disposed/)
})
test('the asynchronous factory captures its initial pure option tuple rather than following a mutable caller alias', async t => {
  const f = await fixture(t),
    g = await fixture(t),
    supplied = { ...f.options },
    pending = api.loadOriginalPcMotionContent(supplied)
  Object.assign(supplied, g.options)
  const content = await pending
  t.after(() => content.dispose())
  api.assertOriginalPcMotionContentBindings(content, f.options)
  assert.throws(() => api.assertOriginalPcMotionContentBindings(content, g.options), /another source world/)
  assert.equal(api.readOriginalPcMotionClip(content, 'run').rawFps, 20)
})
export type {}

async function addPcCombatStand(f: Awaited<ReturnType<typeof fixture>>): Promise<void> {
  f.document.version = 2
  f.document.clips.combatStand = writePcCombatStand(f.put)
  await f.write()
}
function editPng(raw: Buffer, kind: 'palette' | 'indices'): Buffer {
  const { crc32, inflateSync, deflateSync } = require('node:zlib') as typeof import('node:zlib'),
    parts: Buffer[] = [raw.subarray(0, 8)]
  let changed = false
  for (let at = 8; at < raw.length; ) {
    const size = raw.readUInt32BE(at),
      name = raw.toString('ascii', at + 4, at + 8)
    let bytes = Buffer.from(raw.subarray(at + 8, at + 8 + size))
    if (kind === 'palette' && name === 'PLTE') {
      bytes[0] = bytes[0]! ^ 1
      changed = true
    }
    if (kind === 'indices' && name === 'IDAT') {
      const pixels = inflateSync(bytes),
        index = pixels.indexOf(17)
      assert.notEqual(index, -1)
      pixels[index] = 18
      bytes = deflateSync(pixels)
      changed = true
    }
    const chunk = Buffer.alloc(12 + bytes.length)
    chunk.writeUInt32BE(bytes.length)
    chunk.write(name, 4)
    bytes.copy(chunk, 8)
    chunk.writeUInt32BE(crc32(chunk.subarray(4, 8 + bytes.length)), 8 + bytes.length)
    parts.push(chunk)
    at += size + 12
  }
  assert.equal(changed, true)
  return Buffer.concat(parts)
}
test('PC combat Stand v2 verifies all four palettes eight rotations and native frame metadata without changing current AID', async t => {
  const f = await fixture(t)
  await addPcCombatStand(f)
  const before = api.readAuthorityOriginalCurrentAid(f.aid, f.player),
    content = await f.load()
  t.after(() => content.dispose())
  const clip = api.readOriginalPcCombatStandArt(content, 0x28002001)
  assert.deepEqual(
    { fps: clip.rawFps, flags: clip.sourceFlags, frames: clip.framesPerRotation, action: clip.actionFrame },
    { fps: 5, flags: 0, frames: 5, action: 4 },
  )
  for (let direction = 0; direction < 8; direction++)
    for (let frame = 0; frame < 5; frame++)
      assert.equal(
        api.readOriginalPcCombatStandArt(content, (0x28000001 | (direction << 11) | (frame << 14)) >>> 0),
        clip,
      )
  assert.equal(api.readAuthorityOriginalCurrentAid(f.aid, f.player), before)
  assert.equal(f.player.visual.classes.current.rawId, 0x28002000)
  assert.equal(Object.isFrozen(clip), true)
  assert.equal(f.document.clips.combatStand.stages.length, 32)
  assert.match(f.capture.finish(f.map.id), /^[a-f0-9]{64}$/)
})
test('PC combat Stand rejects foreign disposed content and unverified frame weapon animation body and palette', async t => {
  const f = await fixture(t)
  await addPcCombatStand(f)
  const content = await f.load()
  t.after(() => content.dispose())
  for (const aid of [0x28002000, 0x28002008, 0x28002041, 0x29002001, 0x28102001, 0x28016001])
    assert.throws(() => api.readOriginalPcCombatStandArt(content, aid), /captured PC|unavailable/)
  assert.throws(() => api.readOriginalPcCombatStandArt({ ...content }, 0x28002001), /foreign|disposed/)
  content.dispose()
  assert.throws(() => api.readOriginalPcCombatStandArt(content, 0x28002001), /foreign|disposed/)
})
test('PC combat Stand changes content identity and requires an explicit complete v2 descriptor', async t => {
  const f = await fixture(t),
    g = await fixture(t),
    a = await f.load()
  t.after(() => a.dispose())
  await addPcCombatStand(g)
  const b = await g.load()
  t.after(() => b.dispose())
  assert.notEqual(a.identity, b.identity)
  assert.throws(() => api.readOriginalPcCombatStandArt(a, 0x28002001), /unavailable/)
  const h = await fixture(t)
  h.document.version = 2
  await h.write()
  await assert.rejects(h.load(), /exact own declaration/)
})
test('PC combat movement reuses clips only when captured missing.dat proves both original visual fallbacks', async t => {
  const f = await fixture(t)
  await addPcCombatStand(f)
  const missing = Buffer.from(f.files.get(f.document.missingArt.path)!)
  missing.writeUInt32LE(1, 8)
  f.document.missingArt.sha256 = f.put(f.document.missingArt.path, missing).sha256
  await f.write()
  const content = await f.load()
  t.after(() => content.dispose())
  for (const gait of ['walk', 'run'] as const)
    assert.equal(
      api.readOriginalPcMotionClip(content, gait, 1) === api.readOriginalPcMotionClip(content, gait, 0),
      true,
      'verified visual alias shares the immutable clip',
    )
  assert.throws(() => api.readOriginalPcMotionClip(content, 'walk', 2), /weapon selection/)
  assert.throws(() => api.readOriginalPcMotionClip({ ...content }, 'walk', 1), /foreign|disposed/)
  const g = await fixture(t)
  await addPcCombatStand(g)
  const unavailable = await g.load()
  t.after(() => unavailable.dispose())
  assert.notEqual(content.identity, unavailable.identity)
  assert.throws(() => api.readOriginalPcMotionClip(unavailable, 'walk', 1), /no captured motion fallback/)
  assert.equal(
    api.readOriginalPcCombatStandArt(unavailable, 0x28002001).framesPerRotation,
    5,
    'Stand remains available without claiming uncaptured movement art',
  )
  const h = await fixture(t),
    ordinary = await h.load()
  t.after(() => ordinary.dispose())
  assert.throws(() => api.readOriginalPcMotionClip(ordinary, 'run', 1), /no captured motion fallback/)
})
test('PC combat Stand refuses a rehashed CRC-correct wrong last-palette PNG or native pixel index', async t => {
  for (const kind of ['palette', 'indices'] as const) {
    const f = await fixture(t)
    await addPcCombatStand(f)
    const ref = f.document.clips.combatStand.stages[31].texture
    ref.sha256 = f.put(ref.path, editPng(f.files.get(ref.path)!, kind)).sha256
    await f.write()
    await assert.rejects(f.load(), kind === 'palette' ? /native palette/ : /PNG indices differ/)
    assert.equal(api.readAuthorityOriginalCurrentAid(f.aid, f.player), 0x28002000)
  }
})
test('ordinary PC Walk and Run now reject rehashed CRC-correct palette tampering', async t => {
  const f = await fixture(t),
    ref = f.document.clips.walk.stages[7].texture
  ref.sha256 = f.put(ref.path, editPng(f.files.get(ref.path)!, 'palette')).sha256
  await f.write()
  await assert.rejects(f.load(), /native palette/)
})

async function addPcStunned(f: Awaited<ReturnType<typeof fixture>>): Promise<void> {
  await addPcCombatStand(f)
  const raw = pcCombatArt()
  raw.writeUInt32LE(6, 4)
  raw.writeUInt32LE(2, 28)
  const entry = 'art/critter/hmm/hmmuwxbx.ART',
    resource = 'Critter/Human/Male/Underwear/None/Default/Stunned',
    built = buildArtAtlases(raw, entry, resource)
  f.document.version = 3
  f.document.clips.stunned = {
    source: { ...f.put('source/OriginalPcMotion/hmmuwxbx.ART', raw), sourceEntry: entry },
    meta: f.put(`Gfx/2D/${resource}/Meta.json`, JSON.stringify(built.meta)),
    stages: built.sheets.map(sheet => ({
      palette: sheet.paletteSlot,
      rotation: directions.indexOf(sheet.direction),
      stage: f.put(
        `Gfx/2D/${resource}/${sheet.paletteSlot}/${sheet.direction}/Stage.json`,
        JSON.stringify(sheet.stage),
      ),
      texture: f.put(`Gfx/2D/${resource}/${sheet.paletteSlot}/${sheet.direction}/Sprite.png`, sheet.png),
    })),
  }
  await f.write()
}
test('PC Stunned v3 admits verified animation23 and every palette without granting a current-word write', async t => {
  const f = await fixture(t)
  await addPcStunned(f)
  const before = api.readAuthorityOriginalCurrentAid(f.aid, f.player),
    content = await f.load()
  t.after(() => content.dispose())
  const aid = (0x280005c1 | (7 << 11) | (4 << 14)) >>> 0,
    clip = api.readOriginalPcStunArt(content, aid)
  assert.equal(clip.rawFps, 6)
  assert.equal(clip.framesPerRotation, 5)
  assert.equal(clip.actionFrame, 2)
  assert.equal(clip.resolvedResourcePath, 'Critter/Human/Male/Underwear/None/Default/Stunned')
  assert.equal(Object.isFrozen(clip), true)
  assert.deepEqual(api.readOriginalPcStunDelta(content, aid), [0, 0])
  assert.equal(api.readAuthorityOriginalCurrentAid(f.aid, f.player), before)
  for (const wrong of [0x28000001, 0x280005c0, 0x280005c3, 0x280405c1])
    assert.throws(() => api.readOriginalPcStunArt(content, wrong))
  assert.match(f.capture.finish(f.map.id), /^[a-f0-9]{64}$/)
  content.dispose()
  assert.throws(() => api.readOriginalPcStunArt(content, aid), /disposed/)
})
test('PC Stunned v3 rejects a Stand source borrowed for the stun role and a missing stun declaration', async t => {
  const f = await fixture(t)
  await addPcStunned(f)
  f.document.clips.stunned.source = f.document.clips.combatStand.source
  await f.write()
  await assert.rejects(f.load(), /resolver/)
  const g = await fixture(t)
  await addPcCombatStand(g)
  g.document.version = 3
  await g.write()
  await assert.rejects(g.load(), /exact own declaration/)
})
test('PC Stunned v3 authenticates the last palette and rotation texture rather than trusting copied metadata', async t => {
  const f = await fixture(t)
  await addPcStunned(f)
  const row = f.document.clips.stunned.stages[31],
    raw = editPng(f.files.get(row.texture.path)!, 'indices')
  row.texture = f.put(row.texture.path, raw)
  await f.write()
  await assert.rejects(f.load(), /palette|index|indices|pixel|source|decoded/i)
})
test('PC Stunned v3 changes content identity and cannot upgrade an already-admitted v2 content object', async t => {
  const f = await fixture(t)
  await addPcCombatStand(f)
  const original = await f.load()
  t.after(() => original.dispose())
  const first = f.capture.finish(f.map.id)
  assert.throws(() => api.readOriginalPcStunArt(original, 0x280005c1), /unavailable/)
  const g = await fixture(t)
  await addPcStunned(g)
  const next = await g.load()
  t.after(() => next.dispose())
  assert.notEqual(next.identity, original.identity)
  assert.notEqual(g.capture.finish(g.map.id), first)
  assert.equal(api.readOriginalPcStunArt(next, 0x280005c1).rawFps, 6)
  assert.throws(() => api.readOriginalPcStunArt(original, 0x280005c1), /unavailable/)
})

const deathClips = [
  ['fallDown', 7, 'FallDown', 'h'],
  ['decapitation', 17, 'Decapitation', 'r'],
  ['blownOut', 18, 'BlownOut', 's'],
  ['severedLeg', 19, 'SeveredLeg', 't'],
] as const
async function addPcDeath(f: Awaited<ReturnType<typeof fixture>>, changed = 0): Promise<void> {
  await addPcStunned(f)
  f.document.version = 4
  for (const [key, animation, name, code] of deathClips) {
    const raw = pcCombatArt()
    raw.writeUInt32LE(animation + (animation === 19 ? changed : 0), 4)
    // Deliberately nonzero, signed, different raw frame motions. Content reads
    // must preserve evidence; stationary World admission is a separate check.
    const head = 132 + 4 * 1024
    raw.writeInt32LE(animation, head + 20)
    raw.writeInt32LE(-animation, head + 24)
    const entry = `art/critter/hmm/hmmuwxa${code}.ART`,
      resource = `${resourceRoot}/${name}`,
      built = buildArtAtlases(raw, entry, resource)
    f.document.clips[key] = {
      source: { ...f.put(`source/OriginalPcMotion/hmmuwxa${code}.ART`, raw), sourceEntry: entry },
      meta: f.put(`Gfx/2D/${resource}/Meta.json`, JSON.stringify(built.meta)),
      stages: built.sheets.map(sheet => ({
        palette: sheet.paletteSlot,
        rotation: directions.indexOf(sheet.direction),
        stage: f.put(
          `Gfx/2D/${resource}/${sheet.paletteSlot}/${sheet.direction}/Stage.json`,
          JSON.stringify(sheet.stage),
        ),
        texture: f.put(`Gfx/2D/${resource}/${sheet.paletteSlot}/${sheet.direction}/Sprite.png`, sheet.png),
      })),
    }
  }
  await f.write()
}
test('PC death v4 captures four distinct death animations, exact signed motion and every frame without writing the actor', async t => {
  const f = await fixture(t)
  await addPcDeath(f)
  const before = api.readAuthorityOriginalCurrentAid(f.aid, f.player),
    content = await f.load()
  t.after(() => content.dispose())
  for (const [key, animation, name] of deathClips) {
    const aid = (0x28000000 | (animation << 6)) >>> 0,
      clip = api.readOriginalPcDeathArt(content, aid)
    assert.equal(clip.animation, animation)
    assert.equal(clip.rawFps, animation)
    assert.equal(clip.sourceFlags, 0)
    assert.equal(clip.framesPerRotation, 5)
    assert.equal(clip.resolvedResourcePath, `${resourceRoot}/${name}`)
    assert.equal(f.document.clips[key].stages.length, 32)
    assert.equal(Object.isFrozen(clip), true)
    assert.deepEqual(api.readOriginalPcDeathDelta(content, aid), [animation, -animation])
    assert.equal(Object.isFrozen(api.readOriginalPcDeathDelta(content, aid)), true)
    for (let rotation = 0; rotation < 8; rotation++)
      for (let frame = 0; frame < 5; frame++) {
        const word = (aid | (rotation << 11) | (frame << 14)) >>> 0
        assert.equal(
          api.readOriginalPcDeathArt(content, word) === clip,
          true,
          'same immutable clip at each admitted frame',
        )
        if (rotation || frame) assert.deepEqual(api.readOriginalPcDeathDelta(content, word), [0, 0])
      }
  }
  assert.equal(api.readAuthorityOriginalCurrentAid(f.aid, f.player), before)
  assert.equal(f.player.visual.classes.current.rawId, 0x28002000)
  assert.equal(api.readOriginalPcStunArt(content, 0x280005c1).rawFps, 6)
  assert.equal(api.readOriginalPcCombatStandArt(content, 0x28000001).rawFps, 5)
  assert.equal(api.readOriginalPcMotionClip(content, 'run').rawFps, 20)
  assert.match(f.capture.finish(f.map.id), /^[a-f0-9]{64}$/)
})
test('PC death v4 rejects unverified animation, body, palette, equipment, frame and foreign or disposed handles', async t => {
  const f = await fixture(t)
  await addPcDeath(f)
  const content = await f.load(),
    aid = 0x280001c0
  t.after(() => content.dispose())
  for (const word of [
    aid | 1,
    aid | 8,
    aid | 32,
    aid | 0x100000,
    aid | 0x1000000,
    aid | (5 << 14),
    0x28000000,
    0x280005c0,
    -1,
    0x100000000,
    NaN,
  ]) {
    assert.throws(() => api.readOriginalPcDeathArt(content, word), /captured PC|unavailable|unsigned/)
    assert.throws(() => api.readOriginalPcDeathDelta(content, word), /captured PC|unavailable|unsigned/)
  }
  assert.throws(() => api.readOriginalPcDeathArt({ ...content }, aid), /foreign|disposed/)
  content.dispose()
  assert.throws(() => api.readOriginalPcDeathDelta(content, aid), /foreign|disposed/)
})
test('PC death v4 requires a complete explicit declaration and cannot borrow another death source', async t => {
  const f = await fixture(t)
  await addPcDeath(f)
  delete f.document.clips.severedLeg
  await f.write()
  await assert.rejects(f.load(), /exact own declaration/)
  const g = await fixture(t)
  await addPcDeath(g)
  g.document.clips.decapitation.source = g.document.clips.blownOut.source
  await g.write()
  await assert.rejects(g.load(), /resolver/)
})
test('PC death v4 rejects rehashed wrong pixels in the final palette and rotation', async t => {
  const f = await fixture(t)
  await addPcDeath(f)
  const ref = f.document.clips.severedLeg.stages[31].texture
  ref.sha256 = f.put(ref.path, editPng(f.files.get(ref.path)!, 'indices')).sha256
  await f.write()
  await assert.rejects(f.load(), /PNG indices differ/)
  assert.equal(api.readAuthorityOriginalCurrentAid(f.aid, f.player), 0x28002000)
})
test('PC death v4 rejects rehashed wrong palette in a distinct death variant', async t => {
  const f = await fixture(t)
  await addPcDeath(f)
  const ref = f.document.clips.decapitation.stages[31].texture
  ref.sha256 = f.put(ref.path, editPng(f.files.get(ref.path)!, 'palette')).sha256
  await f.write()
  await assert.rejects(f.load(), /native palette/)
})
test('PC death v4 rejects changed raw frame geometry despite matching declaration hashes', async t => {
  const f = await fixture(t)
  await addPcDeath(f)
  const ref = f.document.clips.blownOut.stages[31].stage,
    value = JSON.parse(f.files.get(ref.path)!.toString()),
    key = Object.keys(value.frames)[4]!
  value.frames[key].center.y++
  ref.sha256 = f.put(ref.path, JSON.stringify(value)).sha256
  await f.write()
  await assert.rejects(f.load(), /Stage native|center/)
})
test('PC death v4 changes content identity with raw timing and cannot upgrade prior admitted content', async t => {
  const f = await fixture(t)
  await addPcStunned(f)
  const old = await f.load()
  t.after(() => old.dispose())
  const oldIdentity = f.capture.finish(f.map.id)
  assert.throws(() => api.readOriginalPcDeathArt(old, 0x280001c0), /unavailable/)
  const g = await fixture(t)
  await addPcDeath(g)
  const current = await g.load()
  t.after(() => current.dispose())
  const currentIdentity = g.capture.finish(g.map.id)
  assert.notEqual(current.identity, old.identity)
  assert.notEqual(currentIdentity, oldIdentity)
  const h = await fixture(t)
  await addPcDeath(h, 1)
  const edited = await h.load()
  t.after(() => edited.dispose())
  assert.notEqual(edited.identity, current.identity)
  assert.notEqual(h.capture.finish(h.map.id), currentIdentity)
  assert.equal(api.readOriginalPcDeathArt(edited, 0x280004c0).rawFps, 20)
  assert.equal(api.readOriginalPcDeathArt(current, 0x280004c0).rawFps, 19)
  assert.throws(() => api.readOriginalPcDeathArt(old, 0x280001c0), /unavailable/)
})

async function addPcUnarmedStand(f: Awaited<ReturnType<typeof fixture>>, fps = 9): Promise<void> {
  await addPcDeath(f)
  const raw = pcCombatArt()
  raw.writeUInt32LE(fps, 4)
  const entry = 'art/critter/hmm/hmmuwxaa.ART',
    resource = `${resourceRoot}/Stand`,
    built = buildArtAtlases(raw, entry, resource)
  f.document.version = 5
  f.document.clips.unarmedStand = {
    source: { ...f.put('source/OriginalPcMotion/hmmuwxaa.ART', raw), sourceEntry: entry },
    meta: f.put(`Gfx/2D/${resource}/Meta.json`, JSON.stringify(built.meta)),
    stages: built.sheets.map(sheet => ({
      palette: sheet.paletteSlot,
      rotation: directions.indexOf(sheet.direction),
      stage: f.put(
        `Gfx/2D/${resource}/${sheet.paletteSlot}/${sheet.direction}/Stage.json`,
        JSON.stringify(sheet.stage),
      ),
      texture: f.put(`Gfx/2D/${resource}/${sheet.paletteSlot}/${sheet.direction}/Sprite.png`, sheet.png),
    })),
  }
  await f.write()
}
test('PC exit Stand v5 captures distinct original Unarmed and Default metadata without mutating current AID', async t => {
  const f = await fixture(t)
  await addPcUnarmedStand(f)
  const content = await f.load()
  t.after(() => content.dispose())
  const ordinary = api.readOriginalPcUnarmedStandArt(content, 0x28002000),
    armed = api.readOriginalPcCombatStandArt(content, 0x28002001)
  assert.equal(ordinary.rawFps, 9)
  assert.equal(armed.rawFps, 5)
  assert.notEqual(ordinary.sourceSha256, armed.sourceSha256)
  assert.equal(ordinary.resolvedResourcePath, `${resourceRoot}/Stand`)
  assert.equal(Object.isFrozen(ordinary), true)
  for (let rotation = 0; rotation < 8; rotation++)
    for (let frame = 0; frame < 5; frame++)
      assert.equal(
        api.readOriginalPcUnarmedStandArt(content, (0x28000000 | (rotation << 11) | (frame << 14)) >>> 0) === ordinary,
        true,
      )
  assert.equal(api.readAuthorityOriginalCurrentAid(f.aid, f.player), 0x28002000)
  for (const [, animation] of deathClips)
    assert.equal(api.readOriginalPcDeathArt(content, (0x28000000 | (animation << 6)) >>> 0).animation, animation)
})
test('PC exit Stand v5 rejects foreign frames and Default body equipment palette or animation substitutions', async t => {
  const f = await fixture(t)
  await addPcUnarmedStand(f)
  const content = await f.load()
  t.after(() => content.dispose())
  for (const word of [0x28002001, 0x28002008, 0x28002040, 0x28102000, 0x29002000, 0x28016000, -1, NaN])
    assert.throws(() => api.readOriginalPcUnarmedStandArt(content, word), /captured PC|unavailable/)
  assert.throws(() => api.readOriginalPcUnarmedStandArt({ ...content }, 0x28002000), /foreign|disposed/)
  content.dispose()
  assert.throws(() => api.readOriginalPcUnarmedStandArt(content, 0x28002000), /foreign|disposed/)
})
test('PC exit Stand v5 requires a complete declaration and refuses rehashed Default source substitutions', async t => {
  const f = await fixture(t)
  await addPcDeath(f)
  f.document.version = 5
  await f.write()
  await assert.rejects(f.load(), /exact own declaration/)
  const g = await fixture(t)
  await addPcUnarmedStand(g)
  g.document.clips.unarmedStand.source = g.document.clips.combatStand.source
  await g.write()
  await assert.rejects(g.load(), /resolver/)
})
test('PC exit Stand v5 verifies original pixels and frame geometry in every palette and rotation', async t => {
  const f = await fixture(t)
  await addPcUnarmedStand(f)
  const ref = f.document.clips.unarmedStand.stages[31].texture
  ref.sha256 = f.put(ref.path, editPng(f.files.get(ref.path)!, 'indices')).sha256
  await f.write()
  await assert.rejects(f.load(), /PNG indices differ/)
  const g = await fixture(t)
  await addPcUnarmedStand(g)
  const stage = g.document.clips.unarmedStand.stages[31].stage,
    value = JSON.parse(g.files.get(stage.path)!.toString()),
    key = Object.keys(value.frames)[4]!
  value.frames[key].center.x++
  stage.sha256 = g.put(stage.path, JSON.stringify(value)).sha256
  await g.write()
  await assert.rejects(g.load(), /Stage native|center/)
})
test('PC exit Stand v5 changes content identity and cannot widen a previously admitted v4 capture', async t => {
  const f = await fixture(t)
  await addPcDeath(f)
  const old = await f.load()
  t.after(() => old.dispose())
  assert.throws(() => api.readOriginalPcUnarmedStandArt(old, 0x28002000), /unavailable/)
  const g = await fixture(t)
  await addPcUnarmedStand(g)
  const current = await g.load()
  t.after(() => current.dispose())
  assert.notEqual(old.identity, current.identity)
  const h = await fixture(t)
  await addPcUnarmedStand(h, 10)
  const edited = await h.load()
  t.after(() => edited.dispose())
  assert.notEqual(edited.identity, current.identity)
})

async function addPcAttacks(f: Awaited<ReturnType<typeof fixture>>, changed = 0): Promise<void> {
  await addPcUnarmedStand(f)
  f.document.version = 6
  for (const [key, animation, name, code, fps] of [
    ['attack', 20, 'Attack', 'u', 15],
    ['attackLow', 21, 'AttackLow', 'v', 13],
  ] as const) {
    const raw = pcCombatArt()
    raw.writeUInt32LE(fps + (animation === 21 ? changed : 0), 4)
    raw.writeUInt32LE(animation === 20 ? 3 : 2, 28)
    raw.writeInt32LE(animation, 132 + 4 * 1024 + 20)
    raw.writeInt32LE(-animation, 132 + 4 * 1024 + 24)
    const entry = `art/critter/hmm/hmmuwxb${code}.ART`,
      resource = `Critter/Human/Male/Underwear/None/Default/${name}`,
      built = buildArtAtlases(raw, entry, resource)
    f.document.clips[key] = {
      source: { ...f.put(`source/OriginalPcMotion/hmmuwxb${code}.ART`, raw), sourceEntry: entry },
      meta: f.put(`Gfx/2D/${resource}/Meta.json`, JSON.stringify(built.meta)),
      stages: built.sheets.map(sheet => ({
        palette: sheet.paletteSlot,
        rotation: directions.indexOf(sheet.direction),
        stage: f.put(
          `Gfx/2D/${resource}/${sheet.paletteSlot}/${sheet.direction}/Stage.json`,
          JSON.stringify(sheet.stage),
        ),
        texture: f.put(`Gfx/2D/${resource}/${sheet.paletteSlot}/${sheet.direction}/Sprite.png`, sheet.png),
      })),
    }
  }
  await f.write()
}
test('PC attacks v6 capture distinct original action frames and signed deltas without writing the actor', async t => {
  const f = await fixture(t)
  await addPcAttacks(f)
  const content = await f.load()
  t.after(() => content.dispose())
  for (const [animation, name, fps, action] of [
    [20, 'Attack', 15, 3],
    [21, 'AttackLow', 13, 2],
  ] as const) {
    const aid = (0x28000001 | (animation << 6)) >>> 0,
      clip = api.readOriginalPcAttackArt(content, aid)
    assert.deepEqual(
      {
        animation: clip.animation,
        fps: clip.rawFps,
        frames: clip.framesPerRotation,
        action: clip.actionFrame,
        flags: clip.sourceFlags,
      },
      { animation, fps, frames: 5, action, flags: 0 },
    )
    assert.equal(clip.resolvedResourcePath, `Critter/Human/Male/Underwear/None/Default/${name}`)
    assert.equal(Object.isFrozen(clip), true)
    assert.deepEqual(api.readOriginalPcAttackDelta(content, aid), [animation, -animation])
    for (let rotation = 0; rotation < 8; rotation++)
      for (let frame = 0; frame < 5; frame++) {
        const word = (aid | (rotation << 11) | (frame << 14)) >>> 0
        assert.equal(api.readOriginalPcAttackArt(content, word) === clip, true)
        assert.deepEqual(
          api.readOriginalPcAttackDelta(content, word),
          rotation || frame ? [0, 0] : [animation, -animation],
        )
        assert.equal(Object.isFrozen(api.readOriginalPcAttackDelta(content, word)), true)
      }
  }
  assert.equal(api.readAuthorityOriginalCurrentAid(f.aid, f.player), 0x28002000)
  assert.equal(api.readOriginalPcDeathArt(content, 0x280001c0).animation, 7)
  assert.equal(api.readOriginalPcUnarmedStandArt(content, 0x28002000).rawFps, 9)
  assert.match(f.capture.finish(f.map.id), /^[a-f0-9]{64}$/)
})
test('PC attacks v6 reject foreign disposed body equipment palette animation and frame identities', async t => {
  const f = await fixture(t)
  await addPcAttacks(f)
  const content = await f.load()
  t.after(() => content.dispose())
  for (const word of [0x28000500, 0x28000509, 0x28100501, 0x29000501, 0x28014501, 0x28000001, -1, NaN, 0x100000000]) {
    assert.throws(() => api.readOriginalPcAttackArt(content, word), /captured PC|unavailable|unsigned/)
    assert.throws(() => api.readOriginalPcAttackDelta(content, word), /captured PC|unavailable|unsigned/)
  }
  assert.throws(() => api.readOriginalPcAttackArt({ ...content }, 0x28000501), /foreign|disposed/)
  content.dispose()
  assert.throws(() => api.readOriginalPcAttackDelta(content, 0x28000541), /foreign|disposed/)
})
test('PC attacks v6 require both distinct source clips and an action frame inside the original animation', async t => {
  const f = await fixture(t)
  await addPcAttacks(f)
  delete f.document.clips.attackLow
  await f.write()
  await assert.rejects(f.load(), /exact own declaration/)
  const g = await fixture(t)
  await addPcAttacks(g)
  g.document.clips.attackLow.source = g.document.clips.attack.source
  await g.write()
  await assert.rejects(g.load(), /resolver/)
  const h = await fixture(t)
  await addPcAttacks(h)
  const row = h.document.clips.attack,
    raw = Buffer.from(h.files.get(row.source.path)!)
  raw.writeUInt32LE(5, 28)
  row.source.sha256 = h.put(row.source.path, raw).sha256
  await h.write()
  await assert.rejects(h.load(), /attack action frame/)
})
test('PC attacks v6 verify final palette pixels and raw frame geometry despite updated supplier hashes', async t => {
  const f = await fixture(t)
  await addPcAttacks(f)
  const texture = f.document.clips.attackLow.stages[31].texture
  texture.sha256 = f.put(texture.path, editPng(f.files.get(texture.path)!, 'indices')).sha256
  await f.write()
  await assert.rejects(f.load(), /PNG indices differ/)
  const g = await fixture(t)
  await addPcAttacks(g)
  const stage = g.document.clips.attack.stages[31].stage,
    value = JSON.parse(g.files.get(stage.path)!.toString()),
    key = Object.keys(value.frames)[4]!
  value.frames[key].delta.x++
  stage.sha256 = g.put(stage.path, JSON.stringify(value)).sha256
  await g.write()
  await assert.rejects(g.load(), /Stage native|delta/)
})
test('PC attack timing changes content identity and cannot upgrade prior captures', async t => {
  const f = await fixture(t)
  await addPcUnarmedStand(f)
  const old = await f.load()
  t.after(() => old.dispose())
  assert.throws(() => api.readOriginalPcAttackArt(old, 0x28000501), /unavailable/)
  const g = await fixture(t)
  await addPcAttacks(g)
  const current = await g.load()
  t.after(() => current.dispose())
  const h = await fixture(t)
  await addPcAttacks(h, 1)
  const edited = await h.load()
  t.after(() => edited.dispose())
  assert.notEqual(current.identity, old.identity)
  assert.notEqual(edited.identity, current.identity)
  assert.equal(api.readOriginalPcAttackArt(edited, 0x28000541).rawFps, 14)
  assert.equal(api.readOriginalPcAttackArt(current, 0x28000541).rawFps, 13)
  assert.throws(() => api.readOriginalPcAttackArt(old, 0x28000541), /unavailable/)
})

async function addPcGetUp(f: Awaited<ReturnType<typeof fixture>>, fps = 8): Promise<void> {
  await addPcAttacks(f)
  const raw = pcCombatArt()
  raw.writeUInt32LE(fps, 4)
  const head = 132 + 4 * 1024
  raw.writeInt32LE(8, head + 20)
  raw.writeInt32LE(-8, head + 24)
  const entry = 'art/critter/hmm/hmmuwxai.ART',
    resource = 'Critter/Human/Male/Underwear/None/Unarmed/GetUp',
    built = buildArtAtlases(raw, entry, resource)
  f.document.version = 7
  f.document.clips.getUp = {
    source: { ...f.put('source/OriginalPcMotion/hmmuwxai.ART', raw), sourceEntry: entry },
    meta: f.put(`Gfx/2D/${resource}/Meta.json`, JSON.stringify(built.meta)),
    stages: built.sheets.map(sheet => ({
      palette: sheet.paletteSlot,
      rotation: directions.indexOf(sheet.direction),
      stage: f.put(
        `Gfx/2D/${resource}/${sheet.paletteSlot}/${sheet.direction}/Stage.json`,
        JSON.stringify(sheet.stage),
      ),
      texture: f.put(`Gfx/2D/${resource}/${sheet.paletteSlot}/${sheet.direction}/Sprite.png`, sheet.png),
    })),
  }
  await f.write()
}
test('PC GetUp v7 captures distinct animation8, signed raw motion and all palettes without changing the actor', async t => {
  const f = await fixture(t)
  await addPcGetUp(f)
  const before = api.readAuthorityOriginalCurrentAid(f.aid, f.player),
    content = await f.load()
  t.after(() => content.dispose())
  for (let rotation = 0; rotation < 8; rotation++)
    for (let frame = 0; frame < 5; frame++) {
      const word = (0x28000200 | (rotation << 11) | (frame << 14)) >>> 0,
        clip = api.readOriginalPcGetUpArt(content, word)
      assert.equal(clip.rawFps, 8)
      assert.equal(clip.framesPerRotation, 5)
      assert.equal(clip.resolvedResourcePath, 'Critter/Human/Male/Underwear/None/Unarmed/GetUp')
      assert.deepEqual(api.readOriginalPcGetUpDelta(content, word), rotation || frame ? [0, 0] : [8, -8])
      assert.equal(Object.isFrozen(clip), true)
    }
  assert.equal(api.readOriginalPcDeathArt(content, 0x280001c0).animation, 7)
  assert.equal(api.readOriginalPcAttackArt(content, 0x28000501).animation, 20)
  assert.equal(api.readAuthorityOriginalCurrentAid(f.aid, f.player), before)
  assert.match(f.capture.finish(f.map.id), /^[a-f0-9]{64}$/)
  for (const word of [0x280001c0, 0x28000201, 0x29000200, 0x28014200, NaN, -1])
    assert.throws(() => api.readOriginalPcGetUpArt(content, word), /captured PC|unavailable/)
  assert.throws(() => api.readOriginalPcGetUpArt({ ...content }, 0x28000200), /foreign|disposed/)
})
test('PC GetUp v7 refuses absent declarations and borrowed FallDown source', async t => {
  const f = await fixture(t)
  await addPcGetUp(f)
  delete f.document.clips.getUp
  await f.write()
  await assert.rejects(f.load(), /exact own declaration/)
  const g = await fixture(t)
  await addPcGetUp(g)
  g.document.clips.getUp.source = g.document.clips.fallDown.source
  await g.write()
  await assert.rejects(g.load(), /resolver/)
})
test('PC GetUp v7 authenticates final palette pixels and signed frame motion despite updated supplier hashes', async t => {
  const f = await fixture(t)
  await addPcGetUp(f)
  const texture = f.document.clips.getUp.stages[31].texture
  texture.sha256 = f.put(texture.path, editPng(f.files.get(texture.path)!, 'indices')).sha256
  await f.write()
  await assert.rejects(f.load(), /PNG indices differ/)
  const g = await fixture(t)
  await addPcGetUp(g)
  const stage = g.document.clips.getUp.stages[31].stage,
    value = JSON.parse(g.files.get(stage.path)!.toString()),
    key = Object.keys(value.frames)[4]!
  value.frames[key].delta.x++
  stage.sha256 = g.put(stage.path, JSON.stringify(value)).sha256
  await g.write()
  await assert.rejects(g.load(), /Stage native|delta/)
})
test('PC GetUp v7 changes content identity and cannot upgrade prior captures or disposed content', async t => {
  const f = await fixture(t)
  await addPcAttacks(f)
  const old = await f.load()
  t.after(() => old.dispose())
  assert.throws(() => api.readOriginalPcGetUpArt(old, 0x28000200), /unavailable/)
  const g = await fixture(t)
  await addPcGetUp(g)
  const current = await g.load()
  t.after(() => current.dispose())
  const h = await fixture(t)
  await addPcGetUp(h, 9)
  const edited = await h.load()
  t.after(() => edited.dispose())
  assert.notEqual(current.identity, old.identity)
  assert.notEqual(current.identity, edited.identity)
  assert.equal(api.readOriginalPcGetUpArt(edited, 0x28000200).rawFps, 9)
  assert.throws(() => api.readOriginalPcGetUpArt(old, 0x28000200), /unavailable/)
  current.dispose()
  assert.throws(() => api.readOriginalPcGetUpDelta(current, 0x28000200), /foreign|disposed/)
})

test('PC knockdown retains raw weapon1 while filename normalization resolves the captured Unarmed FallDown/GetUp', async t => {
  const f = await fixture(t)
  await addPcGetUp(f)
  const content = await f.load()
  t.after(() => content.dispose())
  for (const animation of [7, 8])
    for (let rotation = 0; rotation < 8; rotation++)
      for (let frame = 0; frame < 5; frame++) {
        const raw = (0x28000000 | (animation << 6) | (rotation << 11) | (frame << 14) | 1) >>> 0,
          asset = (raw & ~1) >>> 0
        assert.equal(
          api.readOriginalPcKnockdownArt(content, raw) === api.readOriginalPcKnockdownArt(content, asset),
          true,
          'same admitted immutable clip',
        )
        assert.deepEqual(
          api.readOriginalPcKnockdownDelta(content, raw),
          api.readOriginalPcKnockdownDelta(content, asset),
        )
      }
  for (const raw of [0x280001c2, 0x28080201, 0x29000201, 0x28000001])
    assert.throws(() => api.readOriginalPcKnockdownArt(content, raw), /captured PC/)
  assert.throws(() => api.readOriginalPcDeathArt(content, 0x280001c1), /captured PC/)
  assert.throws(() => api.readOriginalPcGetUpArt(content, 0x28000201), /captured PC/)
  assert.throws(() => api.readOriginalPcKnockdownArt({ ...content }, 0x28000201), /foreign|disposed/)
})

async function addPcVault(f: Awaited<ReturnType<typeof fixture>>, fps = 8): Promise<void> {
  await addPcGetUp(f)
  const raw = pcCombatArt(),
    head = 132 + 4 * 1024
  raw.writeUInt32LE(2, 0)
  raw.writeUInt32LE(fps, 4)
  raw.writeUInt32LE(2, 28)
  for (let rotation = 0; rotation < 8; rotation++)
    for (let frame = 0; frame < 5; frame++) {
      const at = head + (rotation * 5 + frame) * 28
      raw.writeInt32LE(rotation * 10 + frame, at + 20)
      raw.writeInt32LE(-frame, at + 24)
    }
  const entry = 'art/critter/hmm/hmmuwxan.ART',
    resource = 'Critter/Human/Male/Underwear/None/Unarmed/Vault',
    built = buildArtAtlases(raw, entry, resource)
  f.document.version = 8
  f.document.clips.vault = {
    source: { ...f.put('source/OriginalPcMotion/hmmuwxan.ART', raw), sourceEntry: entry },
    meta: f.put(`Gfx/2D/${resource}/Meta.json`, JSON.stringify(built.meta)),
    stages: built.sheets.map(sheet => ({
      palette: sheet.paletteSlot,
      rotation: directions.indexOf(sheet.direction),
      stage: f.put(
        `Gfx/2D/${resource}/${sheet.paletteSlot}/${sheet.direction}/Stage.json`,
        JSON.stringify(sheet.stage),
      ),
      texture: f.put(`Gfx/2D/${resource}/${sheet.paletteSlot}/${sheet.direction}/Sprite.png`, sheet.png),
    })),
  }
  await f.write()
}
test('PC Vault v8 captures all motion frames and palettes while retaining raw weapon0/1 and the genuine actor word', async t => {
  const f = await fixture(t)
  await addPcVault(f)
  const before = api.readAuthorityOriginalCurrentAid(f.aid, f.player),
    content = await f.load()
  t.after(() => content.dispose())
  for (const weapon of [0, 1])
    for (let palette = 0; palette < 4; palette++)
      for (let rotation = 0; rotation < 8; rotation++)
        for (let frame = 0; frame < 5; frame++) {
          const word = (0x28000340 | weapon | (palette << 4) | (rotation << 11) | (frame << 14)) >>> 0,
            clip = api.readOriginalPcVaultArt(content, word)
          assert.equal(clip.animation, 13)
          assert.equal(clip.sourceFlags, 2)
          assert.equal(clip.framesPerRotation, 5)
          assert.equal(clip.rawFps, 8)
          assert.equal(clip.actionFrame, 2)
          assert.equal(clip.resolvedResourcePath, 'Critter/Human/Male/Underwear/None/Unarmed/Vault')
          assert.equal(Object.isFrozen(clip), true)
          assert.deepEqual(api.readOriginalPcVaultDelta(content, word), [rotation * 10 + frame, -frame | 0])
        }
  assert.equal(api.readAuthorityOriginalCurrentAid(f.aid, f.player), before)
  assert.match(f.capture.finish(f.map.id), /^[a-f0-9]{64}$/)
  for (const word of [0x28000000, 0x28000342, 0x29000340, 0x28014340, NaN, -1])
    assert.throws(() => api.readOriginalPcVaultArt(content, word), /captured PC|unavailable/)
  assert.throws(() => api.readOriginalPcVaultArt({ ...content }, 0x28000340), /foreign|disposed/)
})
test('PC Vault v8 rejects absent declarations borrowed GetUp art and stationary source flags', async t => {
  const f = await fixture(t)
  await addPcVault(f)
  delete f.document.clips.vault
  await f.write()
  await assert.rejects(f.load(), /exact own declaration/)
  const g = await fixture(t)
  await addPcVault(g)
  g.document.clips.vault.source = g.document.clips.getUp.source
  await g.write()
  await assert.rejects(g.load(), /resolver/)
  const h = await fixture(t)
  await addPcVault(h)
  const source = h.document.clips.vault.source,
    raw = Buffer.from(h.files.get(source.path)!)
  raw.writeUInt32LE(0, 0)
  source.sha256 = h.put(source.path, raw).sha256
  await h.write()
  await assert.rejects(h.load(), /animation ART/)
})
test('PC Vault v8 authenticates final palette pixels and motion even when edited suppliers have new hashes', async t => {
  const f = await fixture(t)
  await addPcVault(f)
  const texture = f.document.clips.vault.stages[31].texture
  texture.sha256 = f.put(texture.path, editPng(f.files.get(texture.path)!, 'indices')).sha256
  await f.write()
  await assert.rejects(f.load(), /PNG indices differ/)
  const g = await fixture(t)
  await addPcVault(g)
  const stage = g.document.clips.vault.stages[31].stage,
    value = JSON.parse(g.files.get(stage.path)!.toString()),
    key = Object.keys(value.frames)[4]!
  value.frames[key].delta.y--
  stage.sha256 = g.put(stage.path, JSON.stringify(value)).sha256
  await g.write()
  await assert.rejects(g.load(), /Stage native|delta/)
})
test('PC Vault v8 changes content identity and leaves older or disposed captures without Vault content', async t => {
  const f = await fixture(t)
  await addPcGetUp(f)
  const old = await f.load()
  t.after(() => old.dispose())
  assert.throws(() => api.readOriginalPcVaultArt(old, 0x28000340), /unavailable/)
  const g = await fixture(t)
  await addPcVault(g)
  const current = await g.load()
  t.after(() => current.dispose())
  const h = await fixture(t)
  await addPcVault(h, 9)
  const edited = await h.load()
  t.after(() => edited.dispose())
  assert.notEqual(current.identity, old.identity)
  assert.notEqual(current.identity, edited.identity)
  assert.equal(api.readOriginalPcVaultArt(edited, 0x28000341).rawFps, 9)
  current.dispose()
  assert.throws(() => api.readOriginalPcVaultArt(current, 0x28000340), /foreign|disposed/)
})
test('Vault Walk fallback reads the parsed movement action frame without inventing a trigger or changing Source', async t => {
  const f = await fixture(t),
    walk = f.document.clips.walk,
    raw = Buffer.from(f.files.get(walk.source.path)!)
  raw.writeUInt32LE(1, 28)
  walk.source.sha256 = f.put(walk.source.path, raw).sha256
  const meta = JSON.parse(f.files.get(walk.meta.path)!.toString())
  meta.triggerFrame = 1
  walk.meta.sha256 = f.put(walk.meta.path, JSON.stringify(meta)).sha256
  await f.write()
  const before = api.readAuthorityOriginalCurrentAid(f.aid, f.player),
    content = await f.load()
  t.after(() => content.dispose())
  for (const [animation, key] of [
    [1, 'walk'],
    [6, 'run'],
  ] as const) {
    const expected = JSON.parse(f.files.get(f.document.clips[key].meta.path)!.toString())
    for (let rotation = 0; rotation < 8; rotation++) {
      const art = api.readOriginalPcMovementArt(content, (0x28000000 | (animation << 6) | (rotation << 11)) >>> 0)
      assert.deepEqual(art, {
        rawFps: expected.frameRate,
        actionFrame: expected.triggerFrame,
        framesPerRotation: expected.frameCount,
      })
      assert.equal(Object.isFrozen(art), true)
    }
  }
  assert.equal(api.readAuthorityOriginalCurrentAid(f.aid, f.player), before)
  for (const word of [0x28000000, 0x28000340, 0x38000040, 0x2807c040, -1, NaN])
    assert.throws(() => api.readOriginalPcMovementArt(content, word), /movement|metadata|frame/)
  assert.throws(() => api.readOriginalPcMovementArt({ ...content }, 0x28000040), /foreign|disposed/)
  content.dispose()
  assert.throws(() => api.readOriginalPcMovementArt(content, 0x28000040), /foreign|disposed/)
})

test('PC dagger v9 admits the original low-strike fallback and validates frame bounds', async t => {
  const f = await fixture(t)
  await addPcVault(f)
  const raw = pcCombatArt(),
    entry = 'art/critter/hmm/hmmuwxcu.ART',
    resource = 'Critter/Human/Male/Underwear/None/Dagger/Attack'
  const built = buildArtAtlases(raw, entry, resource)
  const missing = Buffer.from(f.files.get(f.document.missingArt.path)!)
  missing.writeUInt32LE(missing.readUInt32LE(4) | (1 << 5), 4)
  missing.writeUInt32LE(missing.readUInt32LE(8) | (1 << 5), 8)
  f.document.missingArt.sha256 = f.put(f.document.missingArt.path, missing).sha256
  f.document.version = 9
  f.document.clips.daggerAttack = {
    source: { ...f.put('source/OriginalPcMotion/hmmuwxcu.ART', raw), sourceEntry: entry },
    meta: f.put(`Gfx/2D/${resource}/Meta.json`, JSON.stringify(built.meta)),
    stages: built.sheets.map(sheet => {
      const directory = `Gfx/2D/${resource}/${sheet.paletteSlot}/${sheet.direction}`
      return {
        palette: sheet.paletteSlot,
        rotation: directions.indexOf(sheet.direction),
        stage: f.put(directory + '/Stage.json', JSON.stringify(sheet.stage)),
        texture: f.put(directory + '/Sprite.png', sheet.png),
      }
    }),
  }
  await f.write()
  const content = await f.load()
  t.after(() => content.dispose())
  assert.equal(api.hasOriginalPcDaggerAttackArt(content), true)
  for (const animation of [20, 21]) {
    const word = (0x28000002 | (animation << 6) | (3 << 14) | (7 << 11)) >>> 0
    const art = api.readOriginalPcAttackArt(content, word)
    assert.equal(art.animation, animation)
    assert.equal(art.actionFrame, built.meta.triggerFrame)
    assert.equal(art.resolvedResourcePath, resource)
    assert.deepEqual(api.readOriginalPcAttackDelta(content, word), [0, 0])
  }
  assert.throws(() => api.readOriginalPcAttackArt(content, 0x28014502), /unavailable/)
})
