// SPDX-License-Identifier: GPL-3.0-or-later
// Owned bytes and genuine world services; no tests or game process on import.
const base =
  require('./original-spell-admission-world.cts') as import('./original-spell-admission-world.cts').OriginalSpellAdmissionWorldFixtures
const masks =
  require('./original-object-lights.cts') as import('./original-object-lights.cts').OwnedOriginalObjectLightsFixtures
interface Settings {
  readonly owned?: boolean
  readonly active?: readonly number[]
  readonly inactiveFlags?: number
  readonly initialRenderWord?: number
}
const pose = (actor: any) => ({
  mapId: actor.map.id,
  location: [actor.base.location.x, actor.base.location.y],
  offset: [actor.base.offset.x, actor.base.offset.y],
})
async function objectLightRemovalWorld(api: any, settings: Settings = {}) {
  const f = await base.originalSpellAdmissionWorld(api, { obstacle: 'none' }),
    maps = f.raw.maps
  let lights: any, content: any, extra: any, seeds: any, art: any, files: Map<string, Buffer> | undefined
  if (settings.owned)
    lights = new api.Lights({
      manager: f.manager,
      maps,
      player: f.player,
      scripts: f.scripts,
      ownedEmpty: {
        profile: 'owned-five-empty-light-slots-v1',
        resources: f.resources,
        bindings: [{ actor: f.player, initialRenderWord: settings.initialRenderWord ?? 0 }],
      },
    })
  else {
    art = masks.createOriginalObjectLightsFixture()
    files = new Map(art.dataFiles)
    const descriptor = {
      format: 'openarcanum-original-object-lights',
      version: 1,
      profile: 'native-object-light-fields-v1',
      prototypes: [art.descriptor.prototypes[0]],
      sectors: [],
      art: art.descriptor.art,
      owners: [
        {
          mapId: f.map.id,
          sourcePath: 'Templates/removal-art.json',
          kind: 'template',
          source: { kind: 'prototype', prototypeId: art.prototypes.pc.record.prototype },
          converted: art.descriptor.prototypes[0].converted,
        },
      ],
    }
    extra = await api.loadOriginalObjectLightContent(descriptor, {
      readBytes: async (path: string) => files!.get(path),
    })
    content = api.captureOriginalObjectLightContent(f.raw.sources, extra)
    const owned = api.loadOwnedObjectLightSeeds({
      format: 'openarcanum-owned-object-light-seeds',
      version: 1,
      declarations: f.modern.map((actor: any) => ({
        kind: 'initial',
        sourcePath: actor.sourcePath,
        templateIdentity: api.ownedInitialObjectLightTemplateIdentity(actor, f.manager),
        slots: [-1, 0, 1, 2, 3].map(slot => ({
          slot,
          aid: actor === f.player && (settings.active ?? [-1, 0]).includes(slot) ? 0x90000000 : 0xffffffff,
          flags:
            actor === f.player && slot === 0 && !(settings.active ?? [-1, 0]).includes(0)
              ? (settings.inactiveFlags ?? 0)
              : 0,
          color: 0x905020,
        })),
      })),
    })
    seeds = new api.Seeds({
      content,
      manager: f.manager,
      maps,
      references: f.references,
      sourceRows: f.raw.initialRows,
      owned,
    })
    lights = new api.Lights({
      content,
      manager: f.manager,
      maps,
      player: f.player,
      scripts: f.scripts,
      initializeOwners: false,
    })
  }
  let join = true,
    lateFault = false,
    lastReferences: any
  const population = (reference: any, options: { draft?: any; operations?: any[]; restore?: any } = {}) => {
    const rows = api.readAuthorityRuntimeReferenceCandidate(
        reference.allocations,
        f.references,
        f.manager,
        f.manager.entities,
      ),
      active = rows.filter((row: any) => row.row.active && row.actor),
      bindings = active.map((row: any) => ({
        actor: row.actor,
        seed: seeds.capture(row.actor, { allocations: reference.allocations, registry: f.manager.entities }),
        initialRenderWord: 0,
        ...pose(row.actor),
      })),
      existing = new Set(lights.snapshot().owners.map((row: any) => row.sourcePath)),
      admissions = bindings
        .filter((row: any) => !existing.has(row.actor.sourcePath))
        .map((row: any) => ({ kind: 'admit', actor: row.actor }))
    return lights.preparePopulation({
      references: f.references,
      allocations: reference.allocations,
      registry: f.manager.entities,
      bindings,
      operations: options.operations ?? admissions,
      ...(options.draft ? { draft: options.draft } : {}),
      ...(options.restore === undefined ? {} : { restore: options.restore }),
    })
  }
  if (!settings.owned) {
    const reference = f.references.prepareUniverse(f.manager.entities, f.mint()),
      light = population(reference),
      initial = api.prepareAuthorityWorldCommit([reference, light])
    initial.preflightApply()
    initial.apply()
    initial.publish()
    initial.discard()
    const refresh = lights.prepareRefresh(f.player)
    refresh.preflightApply()
    refresh.apply()
    refresh.publish()
    refresh.discard()
  }
  f.scripts.engine.host.finalizeDraft = (draft: any) => {
    f.resources.finalizeDraft(draft)
    if (settings.owned && join) lights.finalizeDraft(draft)
  }
  f.scripts.engine.host.prepareFinalizedWorld = (draft: any) => {
    if (settings.owned || !join || !lights.hasOverlayLightOperations(draft)) return undefined
    const reference = f.references.prepareUniverse(f.manager.entities, f.mint()),
      light = population(reference, { draft })
    lastReferences = reference
    return api.prepareAuthorityWorldCommit([
      reference,
      light,
      ...(lateFault
        ? [
            {
              preflightApply() {},
              apply() {
                throw Error('late derived light failure')
              },
              preflightRollback() {},
              rollback() {},
              publish() {},
              discard() {},
            },
          ]
        : []),
    ])
  }
  const q: any = {
    f,
    lights,
    content,
    seeds,
    files,
    population,
    prepare: (action: (draft: any) => void) => f.scripts.engine.prepareDraft(action),
    setJoin(value: boolean) {
      join = value
    },
    setLateFault(value: boolean) {
      lateFault = value
    },
    get lastReferences() {
      return lastReferences
    },
    close() {
      try {
        lights.dispose()
        seeds?.dispose()
        f.close()
      } finally {
        files?.clear()
        art?.dataFiles.clear()
        lastReferences = undefined
        for (const key of Object.keys(q)) delete q[key]
      }
    },
  }
  return q
}
export interface ObjectLightRemovalWorldFixtures {
  objectLightRemovalWorld: typeof objectLightRemovalWorld
}
module.exports = { objectLightRemovalWorld }
