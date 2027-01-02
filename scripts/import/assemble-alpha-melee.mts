// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { lstat, mkdir, readFile, readdir, realpath, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { parseArgs } from 'node:util'
import { originalDatPath } from '@openarcanum/original-formats/maps/OriginalDatDirectory'
import {
  parseOriginalObject,
  parseOriginalPrototype,
  type OriginalObject,
} from '@openarcanum/original-formats/maps/OriginalObject'
import { resolveOriginalEntityFields } from '@openarcanum/original-formats/maps/OriginalEntityProjection'
import { readOriginalNativeGroundCensus } from '@openarcanum/original-formats/maps/OriginalNativeGroundCensus'
import { resolveOriginalVisualArt } from '@openarcanum/original-formats/art/OriginalVisualArt'
import { ART_ATLAS_DIRECTIONS, buildArtAtlases } from '../../@openarcanum/asset-converter/dist/src/art/ArtAtlas.cjs'
import {
  prepareOriginalSocialCatalog,
  type OriginalSocialActorInput,
  type OriginalSocialRegistryEntry,
} from '../../@openarcanum/asset-converter/dist/src/maps/OriginalSocialCatalog.cjs'
import type { OriginalConversationContentDocument } from '../../@openarcanum/agate/dist-types/server/dialogue/OriginalConversationContent'
import type { ScriptManifest } from '../../@openarcanum/agate/src/shared/scripting/NodeScriptLoader'
import { alphaGroundSourceKey, alphaRegions, alphaSourceProfile } from './alpha-source-profile.mts'
import { openAlphaStage } from './alpha-source-stage.mts'

const town = alphaRegions.town.name
const opponent = town + '/Sector/1315/1409/Npc/AB557CA0-158F-11D4-8F1D-00E02920220C.json'
const sogg = town + '/Sector/1315/1409/Npc/AFD80937-0F1B-4C5D-A3F3-9D39E314F538.json'
const spawn = [84163, 90219] as const
const groundDagger = town + '/Sector/1315/1409/Weapon/2D8A5F6F-1C74-41E3-A7EB-14BFBD8A10D1.json'
const daggerSpawn = [84209, 90231] as const
const combatScripts = new Set(['arcanum:1329', 'arcanum:2816'])
const soggAttachments = [
  ['9', 'arcanum:1644'],
  ['31', 'arcanum:2102'],
] as const
const rules = [
  'CharacterSkills',
  'ItemSpellExecution',
  'OriginalAreas',
  'OriginalCalendar',
  'OriginalCampaign',
  'OriginalConversations',
  'OriginalDialogueText',
  'OriginalGenerators',
  'OriginalGnomeBowAssets',
  'OriginalGnomeDefaultStandAssets',
  'OriginalInventoryRecipes',
  'OriginalInventorySources',
  'OriginalItemBirthTerrain',
  'OriginalItemSpells',
  'OriginalMapLighting',
  'OriginalMerchantInventory',
  'OriginalNames',
  'OriginalNamesModule',
  'OriginalNpcBodies',
  'OriginalNpcCombatArt',
  'OriginalNpcRotation',
  'OriginalObjectLights',
  'OriginalPcMotion',
  'OriginalPortalArt',
  'OriginalRaceReactions',
  'OriginalRangedAssets',
  'OriginalSpellEyeCandy',
  'OriginalSpellGoals',
  'OriginalStartup',
  'Progression',
]
const subtrees = [
  'Gfx',
  'Prototypes',
  'source',
  'rules/campaign',
  'rules/dialogues',
  'rules/generators',
  'rules/inventory-recipes-runtime',
  'rules/inventory-sources',
  'rules/merchant-inventory',
  'rules/startup',
]
const hash = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
const json = (value: unknown) => Buffer.from(JSON.stringify(value, null, 2) + '\n')
type Pin = { path: string; sha256: string }
type WorldManifest = {
  format: string
  version: number
  sourceProfile: string
  sourceManifestSha256: string
  files: (Pin & { bytes: number })[]
}
type RawRow = { bytes: Buffer; record: OriginalObject }
type Member = { sourceId: string; facts: Pin; source: Pin; runtime: Pin }

async function read(root: string, name: string) {
  assert.ok(!name.includes('\\'), 'Melee input requires a canonical relative path')
  originalDatPath(name)
  const target = path.join(root, name),
    info = await lstat(target)
  assert.ok(
    info.isFile() && info.size <= 64 * 1024 * 1024 && (await realpath(target)) === target,
    'Invalid melee input ' + name,
  )
  const bytes = await readFile(target)
  assert.equal(bytes.length, info.size, 'Melee input changed ' + name)
  return bytes
}

async function assemble(
  baseDirectory: string,
  sourceDirectory: string,
  contentDirectory: string,
  output: string,
  daggerDirectory?: string,
) {
  const base = await realpath(baseDirectory),
    content = await realpath(contentDirectory),
    stage = openAlphaStage(sourceDirectory)
  const daggerContent = daggerDirectory && (await realpath(daggerDirectory))
  const manifestBytes = await read(base, 'alpha-world-manifest.json')
  const manifest: WorldManifest = JSON.parse(manifestBytes.toString())
  assert.equal(manifest.format, 'openarcanum-alpha-world')
  assert.equal(manifest.version, 1)
  assert.equal(manifest.sourceProfile, alphaSourceProfile)
  assert.equal(manifest.sourceManifestSha256, stage.manifestSha256)
  assert.ok(Array.isArray(manifest.files) && manifest.files.length <= 20000)
  const files = new Map<string, Pin & { bytes: number }>()
  output = path.join(await realpath(path.dirname(output)), path.basename(output))
  for (const directory of [base, content, stage.root, ...(daggerContent ? [daggerContent] : [])]) {
    assert.ok(
      output !== directory && !output.startsWith(directory + path.sep),
      'Melee output must be outside the inputs',
    )
  }
  await mkdir(output, { mode: 0o700 })
  const write = async (name: string, bytes: Buffer, replace = false) => {
    assert.ok(!name.includes('\\'), 'Melee output requires a canonical relative path')
    const key = originalDatPath(name)
    const previous = files.get(key)
    assert.ok(!previous || (replace && previous.path === name), 'Melee payload already has ' + name)
    const file = path.join(output, name)
    await mkdir(path.dirname(file), { recursive: true })
    await writeFile(file, bytes, { flag: replace ? 'w' : 'wx', mode: 0o600 })
    const sha256 = hash(bytes)
    files.set(key, { path: name, bytes: bytes.length, sha256 })
    return sha256
  }
  const data = async <T,>(name: string, root = output): Promise<T> => JSON.parse((await read(root, name)).toString())
  const save = (name: string, value: unknown) => write(name, json(value), true)
  const fingerprint = (name: string) => {
    const pin = files.get(originalDatPath(name))
    assert.ok(pin?.path === name, 'Melee payload missing ' + name)
    return pin.sha256
  }
  const copy = async (name: string) => {
    if (!files.has(originalDatPath(name))) await write(name, await read(content, name))
  }
  const copyTree = async (name: string) => {
    if (name.startsWith('source/OriginalGround/')) return
    for (const entry of await readdir(path.join(content, name), { withFileTypes: true })) {
      const relative = name + '/' + entry.name
      if (entry.isDirectory()) await copyTree(relative)
      else if (entry.isFile()) await copy(relative)
      else throw Error('Invalid melee donor entry ' + relative)
    }
  }
  try {
    for (const row of manifest.files) {
      const bytes = await read(base, row.path)
      assert.ok(bytes.length === row.bytes && hash(bytes) === row.sha256, 'Clean alpha payload changed ' + row.path)
      await write(row.path, bytes)
    }
    for (const name of rules) {
      const filename = 'rules/' + name + '.json'
      await write(filename, await read(content, filename), name === 'OriginalCalendar')
    }
    for (const name of subtrees) await copyTree(name)
    const readRaw = (name: string) => read(base, 'source/alpha/' + alphaGroundSourceKey(name))
    const pcSource = 'proto/016086 - pc.pro',
      pc = parseOriginalPrototype(await readRaw(pcSource), pcSource)
    const registry: OriginalSocialRegistryEntry[] = [
      {
        mapId: town,
        sourcePath: '16086.json',
        role: 'controlled-prototype',
        type: pc.type,
        prototype: pc.prototype,
        originalId: pc.serializedId,
      },
    ]
    const actors: OriginalSocialActorInput[] = [{ mapId: town, sourcePath: '16086.json', record: pc, prototype: pc }]
    const mobiles = new Map<string, RawRow>(),
      sectors = new Map<string, Pin & { sourceEntry: string }>()
    for (const region of Object.values(alphaRegions)) {
      const census = readOriginalNativeGroundCensus(await data(region.name + '/OriginalGroundCensus.json', base))
      assert.equal(census.mobileAggregate.sha256, region.aggregate.sha256)
      const source = new Map<string, Buffer>(),
        prototypes = new Map<number, OriginalObject>()
      for (const row of [census.mobileAggregate, ...census.sectors])
        source.set(row.sourceEntry, await readRaw(row.sourceEntry))
      for (const row of census.sectors)
        sectors.set(row.sourceEntry.toLowerCase(), {
          path: 'source/alpha/' + alphaGroundSourceKey(row.sourceEntry),
          sourceEntry: row.sourceEntry,
          sha256: row.sha256,
        })
      for (const row of census.prototypes)
        if (row.typeId === 16) {
          prototypes.set(row.prototypeId, parseOriginalPrototype(await readRaw(row.sourceEntry), row.sourceEntry))
        }
      for (const row of census.objects) {
        const bytes = source.get(row.sourceEntry)?.subarray(row.source.offset, row.source.offset + row.source.length)
        assert.ok(bytes && hash(bytes) === row.sourceSha256, 'Invalid alpha record ' + row.relativePath)
        const record = parseOriginalObject(bytes, { storage: row.storage, sourceEntry: row.sourceEntry })
        registry.push({
          mapId: region.name,
          sourcePath: row.relativePath,
          role: 'source',
          type: record.type,
          prototype: record.prototype,
          originalId: record.serializedId,
        })
        if (row.storage === 'mobile') mobiles.set(row.relativePath, { bytes, record })
        if (record.type === 'Npc') {
          const prototype = prototypes.get(record.prototype)
          assert.ok(prototype)
          actors.push({ mapId: region.name, sourcePath: row.relativePath, record, prototype })
        }
      }
    }
    const mes = (name: string) => ({ sourceEntry: name, bytes: stage.read(name) })
    const social = prepareOriginalSocialCatalog({
      sourceProfile: alphaSourceProfile,
      registry,
      actors,
      aiPackets: mes('rules/ai_params.mes'),
      effectRules: mes('rules/effect.mes'),
    })
    await write(social.descriptor.catalog, social.bytes)
    const socialHash = await save('rules/OriginalSocialModule.json', social.descriptor)
    const conversationName = 'rules/OriginalConversations.json'
    const conversation = await data<OriginalConversationContentDocument>(conversationName)
    const soggSource = daggerContent ? actors.find(actor => actor.sourcePath === sogg) : undefined
    const targets = conversation.targets.filter(
      row => row.id === opponent || (Boolean(daggerContent) && row.id === sogg),
    )
    assert.equal(targets.filter(row => row.id === opponent).length, 1)
    if (daggerContent) {
      const recruits = targets.filter(row => row.id === sogg)
      assert.equal(recruits.length, 1)
      assert.equal(recruits[0]!.scriptId, soggAttachments[0][1])
      assert.ok(
        soggSource?.record.type === 'Npc' && soggSource.record.prototype === 17256,
        'Missing the reviewed Sogg source allocation',
      )
      for (const [, scriptId] of soggAttachments)
        assert.equal(
          conversation.programs.filter(row => row.scriptId === scriptId).length,
          1,
          'Missing the reviewed Sogg dialogue program ' + scriptId,
        )
    }
    await save(conversationName, {
      ...conversation,
      targets,
      social: social.descriptor,
      ...(daggerContent ? { sourceProfile: 'reviewed-alpha-william-sogg-dialogue-v1' } : {}),
    })
    const namesName = 'rules/OriginalNames.json'
    const names = await data<{ pcPlayerName: { source: unknown } }>(namesName)
    names.pcPlayerName.source = social.catalog.actors.find(actor => actor.role === 'controlled-prototype')!.source
    await save(namesName, names)
    for (const name of ['rules/OriginalCampaign.json', 'rules/OriginalStartup.json']) {
      const row = await data<{ socialModule: Pin }>(name)
      assert.equal(row.socialModule.path, 'rules/OriginalSocialModule.json')
      row.socialModule.sha256 = socialHash
      await save(name, row)
    }
    const start = daggerContent ? daggerSpawn : spawn
    const player = await data<{ Base: { location: number[] }; Critter: { progressionSupported?: boolean } }>(
      '16086.json',
    )
    player.Base.location = [...start]
    player.Critter.progressionSupported = true
    await save('16086.json', player)
    const townMapName = town + '/Map.json'
    const townMap = await data<{ startLocation: number[] }>(townMapName)
    await save(townMapName, { ...townMap, startLocation: [...start] })
    const itemExecutionName = 'rules/ItemSpellExecution.json'
    const execution = await data<{ actorId: string; targetId: string; profile: string }>(itemExecutionName)
    assert.equal(execution.actorId, '16086.json')
    assert.equal(execution.targetId, opponent)
    assert.equal(execution.profile, 'selected-editor-source-realtime-salve-v1')
    execution.profile = 'selected-alpha-aggregate-realtime-salve-v1'
    await save(itemExecutionName, execution)

    // Resolve the runtime joins to the installed aggregate records and SECs.
    // The authority independently validates the reconstructed facts and projections.
    for (const name of ['rules/OriginalObjectLights.json', 'rules/OriginalItemBirthTerrain.json']) {
      const doc = await data<{
        sectors: { source?: Pin & { sourceEntry: string }; sector?: Pin & { sourceEntry: string } }[]
        owners?: { converted: Pin }[]
      }>(name)
      for (const row of doc.sectors) {
        const slot = row.source ? 'source' : 'sector',
          next = sectors.get(row[slot]!.sourceEntry.toLowerCase())
        assert.ok(next, 'Melee terrain sector is absent from the clean world')
        row[slot] = next
      }
      for (const owner of doc.owners ?? []) owner.converted.sha256 = fingerprint(owner.converted.path)
      await save(name, doc)
    }
    const target = actors.find(actor => actor.sourcePath === opponent)
    assert.ok(target && target.record.prototype === 17190)
    const body = await data<{ actorIds: string[]; damageActorIds: string[] }>('rules/OriginalNpcBodies.json')
    assert.deepEqual(body.actorIds, [opponent])
    assert.deepEqual(body.damageActorIds, [opponent])
    type ArtSource = Pin & { sourceEntry: string; bytes?: number }
    const bindArtFallback = async (source: ArtSource) => {
      assert.equal(source.sourceEntry, 'art/missing.dat')
      const bytes = stage.read(source.sourceEntry)
      source.sha256 = await write(source.path, bytes, true)
      if (source.bytes !== undefined) source.bytes = bytes.length
    }
    for (const name of ['rules/OriginalNpcRotation.json', 'rules/OriginalNpcCombatArt.json']) {
      const doc = await data<{
        actors: { actorId: string; sourceSha256: string; prototypeSha256: string; missingArt: ArtSource }[]
      }>(name)
      const byId: Map<string, OriginalSocialActorInput> = new Map([[opponent, target]])
      if (soggSource && name === 'rules/OriginalNpcRotation.json') byId.set(sogg, soggSource)
      doc.actors = doc.actors.filter(row => byId.has(row.actorId))
      assert.equal(doc.actors.length, byId.size)
      assert.equal(new Set(doc.actors.map(row => row.actorId)).size, byId.size)
      for (const row of doc.actors) {
        const source = byId.get(row.actorId)!
        row.sourceSha256 = source.record.sourceSha256
        row.prototypeSha256 = source.prototype.sourceSha256
        await bindArtFallback(row.missingArt)
      }
      await save(name, doc)
    }
    type MotionClip = {
      source: ArtSource
      meta: Pin
      stages: { stage: Pin; texture: Pin; palette?: number; rotation: number }[]
    }
    type Motion = { version: number; prototypeSha256: string; missingArt: ArtSource; clips: Record<string, MotionClip> }
    const motionName = 'rules/OriginalPcMotion.json',
      motion = await data<Motion>(motionName)
    if (daggerContent) {
      const fixed = await data<{
        Base: { prototype: number; location: number[]; flags: string[] }
        Item: { parent: unknown }
      }>(groundDagger)
      assert.equal(fixed.Base.prototype, 6049)
      assert.deepEqual(fixed.Base.location, [84210, 90231])
      assert.equal(fixed.Item.parent, null)
      assert.ok(!fixed.Base.flags.includes('Inventory'))
      const copyPin = async (pin: Pin) => {
        const bytes = await read(daggerContent, pin.path)
        assert.equal(hash(bytes), pin.sha256, 'Dagger supplier changed ' + pin.path)
        if (files.has(originalDatPath(pin.path))) assert.equal(fingerprint(pin.path), pin.sha256)
        else await write(pin.path, bytes)
      }
      const donorMotion = await data<Motion>(motionName, daggerContent)
      assert.equal(donorMotion.version, 9)
      assert.equal(donorMotion.prototypeSha256, motion.prototypeSha256)
      for (const name of ['vault', 'daggerAttack']) {
        const clip = donorMotion.clips[name]
        assert.ok(clip)
        for (const pin of [clip.source, clip.meta, ...clip.stages.flatMap(row => [row.stage, row.texture])])
          await copyPin(pin)
        motion.clips[name] = clip
      }
      // The staged installation resolves a distinct low strike even though
      // the older donor used a missing-ART fallback to the high strike.
      const missingArt = stage.read(motion.missingArt.sourceEntry)
      const low = resolveOriginalVisualArt((0x28002000 | (21 << 6) | 2) >>> 0, { mes: new Map(), missingArt })
      assert.equal(low.visual.weapon, 'Dagger')
      assert.equal(low.visual.animation, 'AttackLow')
      const art = stage.read(low.sourceEntry)
      const atlas = buildArtAtlases(art, low.sourceEntry, low.resourcePath)
      const prefix = 'Gfx/2D/' + atlas.resourcePath
      const pin = async (name: string, bytes: Buffer) => ({ path: name, sha256: await write(name, bytes) })
      const stages: MotionClip['stages'] = []
      for (const sheet of atlas.sheets) {
        const base = prefix + '/' + sheet.paletteSlot + '/' + sheet.direction
        stages.push({
          palette: sheet.paletteSlot,
          rotation: ART_ATLAS_DIRECTIONS.indexOf(sheet.direction),
          stage: await pin(base + '/Stage.json', json(sheet.stage)),
          texture: await pin(base + '/Sprite.png', Buffer.from(sheet.png)),
        })
      }
      motion.clips.daggerAttackLow = {
        source: {
          ...(await pin('source/OriginalPcMotion/' + path.posix.basename(low.sourceEntry), art)),
          sourceEntry: low.sourceEntry,
        },
        meta: await pin(prefix + '/Meta.json', json(atlas.meta)),
        stages,
      }
      motion.version = 10
      const inventoryName = 'rules/OriginalPcDaggerInventory.json'
      const inventoryArt = await data<{ names: ArtSource; art: ArtSource }>(inventoryName, daggerContent)
      for (const source of [inventoryArt.names, inventoryArt.art]) {
        assert.ok(source.sourceEntry.toLowerCase().startsWith('art/item/'))
        source.sha256 = await write(source.path, stage.read(source.sourceEntry), true)
      }
      await write(inventoryName, json(inventoryArt))
      const effectsName = 'rules/OriginalWeaponEyeCandy.json'
      const effects = await data<{ source: Pin & { bytes: number } }>(effectsName, daggerContent)
      assert.equal(effects.source.path, 'source/rules/WeaponEyeCandy.mes')
      const effectBytes = stage.read('rules/weaponeyeCandy.mes')
      effects.source.bytes = effectBytes.length
      effects.source.sha256 = await write(effects.source.path, effectBytes, true)
      await write(effectsName, json(effects))
      const equipmentName = 'rules/Equipment.json'
      const equipment = await data<{ items: { id: string; weapon: { subtype: string } }[] }>(
        equipmentName,
        daggerContent,
      )
      assert.equal(equipment.items.length, 1)
      assert.equal(equipment.items[0]!.weapon.subtype, 'Dagger')
      equipment.items[0]!.id = groundDagger
      await write(equipmentName, json(equipment))
      // Native drops return whole items to a source-backed junk pile. The
      // verified dagger profile shares that ownership and decay service.
      const containersName = 'rules/OriginalContainerBirths.json'
      const containers = await data<{
        prototype: { source: Pin; facts: Pin }
        visualSources: { container: Pin; arts: { file: Pin }[] }
      }>(containersName, daggerContent)
      for (const pin of [
        containers.prototype.source,
        containers.prototype.facts,
        containers.visualSources.container,
        ...containers.visualSources.arts.map(art => art.file),
      ])
        await copyPin(pin)
      await write(containersName, json(containers))
    }
    await bindArtFallback(motion.missingArt)
    await save(motionName, motion)
    function checkOriginalInputs(value: unknown): void {
      if (!value || typeof value !== 'object') return
      if ('sourceEntry' in value && 'sha256' in value) {
        assert.equal(typeof value.sourceEntry, 'string')
        const entry = originalDatPath(value.sourceEntry as string)
        assert.equal(stage.references.get(entry)?.sha256, value.sha256, 'Melee artwork source changed ' + entry)
      }
      for (const child of Object.values(value)) checkOriginalInputs(child)
    }
    for (const name of [
      motionName,
      'rules/OriginalNpcRotation.json',
      'rules/OriginalNpcCombatArt.json',
      'rules/OriginalMapLighting.json',
      'rules/OriginalSpellEyeCandy.json',
    ])
      checkOriginalInputs(await data(name))
    const rebindMember = async (member: Member) => {
      const original = mobiles.get(member.sourceId)
      assert.ok(original && member.runtime.path === member.sourceId)
      const facts = await data<{ mobile: OriginalObject; prototype: OriginalObject; effectiveFields: unknown }>(
        member.facts.path,
      )
      facts.mobile = parseOriginalObject(original.bytes, { storage: 'mobile', sourceEntry: facts.mobile.sourceEntry })
      facts.effectiveFields = resolveOriginalEntityFields(facts.mobile, facts.prototype)
      member.source.sha256 = await write(member.source.path, original.bytes, true)
      member.facts.sha256 = await save(member.facts.path, facts)
      member.runtime.sha256 = fingerprint(member.runtime.path)
    }
    const generatorsName = 'rules/OriginalGenerators.json',
      inventoryName = 'rules/OriginalInventorySources.json'
    const generators = await data<{ seed: Member; children: Member[]; reviewedUnlistedItems: Member[] }>(generatorsName)
    const inventory = await data<{ owners: Member[] }>(inventoryName)
    for (const member of [
      generators.seed,
      ...generators.children,
      ...generators.reviewedUnlistedItems,
      ...inventory.owners,
    ])
      await rebindMember(member)
    const merchantName = 'rules/OriginalMerchantInventory.json'
    const merchant = await data<{ generators: Pin; inventorySources: Pin }>(merchantName)
    merchant.generators.sha256 = await save(generatorsName, generators)
    merchant.inventorySources.sha256 = await save(inventoryName, inventory)
    await save(merchantName, merchant)
    const scriptDirectory = 'scripts/alpha',
      scriptManifest = scriptDirectory + '/manifest.json'
    const scripts = await data<ScriptManifest>(scriptManifest)
    const donorScripts = await data<ScriptManifest>('scripts/arcanum/manifest.json', content)
    const routeScripts = daggerContent
      ? new Set([...combatScripts, ...soggAttachments.map(([, scriptId]) => scriptId)])
      : combatScripts
    const selected = donorScripts.scripts.filter(row => routeScripts.has(row.id))
    assert.equal(selected.length, routeScripts.size)
    assert.equal(new Set(selected.map(row => row.id)).size, routeScripts.size)
    for (const row of selected) {
      assert.ok(
        row.realm === 'server' &&
          row.original &&
          hash(stage.read(row.original.sourceEntry.toLowerCase())) === row.original.sha256,
        'Alpha route script source differs from the original installation ' + row.id,
      )
      for (const [name, sha256] of [
        [row.source, row.sourceSha256],
        [row.compiled, row.sha256],
      ] as const) {
        const bytes = await read(content, 'scripts/arcanum/' + name)
        assert.equal(hash(bytes), sha256, 'Melee script content changed ' + row.id)
        await write(scriptDirectory + '/' + name, bytes)
      }
    }
    await save(scriptManifest, { ...scripts, scripts: [...scripts.scripts, ...selected] })
    type Slots = Record<string, { scriptId: string }>
    const bindingsName = 'rules/ScriptBindings.json'
    const bindings = await data<{ objects: Record<string, Slots> }>(bindingsName)
    const recovered = await data<{ objects: Record<string, Slots> }>('region-source-bindings.json')
    for (const [name, slots] of Object.entries(recovered.objects)) {
      const added = Object.fromEntries(Object.entries(slots).filter(([, slot]) => combatScripts.has(slot.scriptId)))
      if (Object.keys(added).length) bindings.objects[name] = { ...bindings.objects[name], ...added }
    }
    if (daggerContent) {
      const source = recovered.objects[sogg]
      assert.ok(source, 'Missing the recovered Sogg attachment table')
      const attachments = Object.fromEntries(
        soggAttachments.map(([slot, scriptId]) => {
          const attachment = source[slot]
          assert.ok(attachment?.scriptId === scriptId, 'Sogg source attachment differs at slot ' + slot)
          return [slot, attachment]
        }),
      )
      bindings.objects[sogg] = { ...bindings.objects[sogg], ...attachments }
    }
    await save(bindingsName, bindings)
    const attackManifest = {
      ...manifest,
      baseWorldSha256: hash(manifestBytes),
      melee: { opponent, spawn: start, ...(daggerContent ? { dagger: groundDagger, sogg } : {}) },
      files: [...files.values()].sort((a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0)),
    }
    await writeFile(path.join(output, 'alpha-world-manifest.json'), json(attackManifest), { flag: 'wx', mode: 0o600 })
    console.info(`Assembled ${files.size} verified alpha melee files in ${output}`)
  } catch (error) {
    await rm(output, { recursive: true, force: true })
    throw error
  }
}

const { values } = parseArgs({
  options: {
    base: { type: 'string' },
    source: { type: 'string' },
    content: { type: 'string' },
    out: { type: 'string' },
    'dagger-content': { type: 'string' },
  },
})
assert.ok(
  values.base && values.source && values.content && values.out,
  'Use --base <alpha world> --source <alpha stage> --content <verified melee donor> --out <new world> [--dagger-content <verified dagger donor>]',
)
await assemble(values.base, values.source, values.content, path.resolve(values.out), values['dagger-content'])
