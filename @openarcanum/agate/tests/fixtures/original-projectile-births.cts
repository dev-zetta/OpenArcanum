// SPDX-License-Identifier: GPL-3.0-or-later
// Independently authored complete PRO/MES/ART, never retail Source permission.
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { native } =
  require('./original-generators.cts') as import('./original-generators.cts').OwnedOriginalGeneratorsFixtures
const { artwork } = require('./original-startup.cts') as import('./original-startup.cts').OwnedOriginalStartupFixtures
function originalProjectileBirthFixture(api: any) {
  const files = new Map<string, Buffer>(),
    put = (path: string, value: unknown) => {
      const b = Buffer.isBuffer(value) ? Buffer.from(value) : Buffer.from(JSON.stringify(value))
      files.set(path, b)
      return { path, sha256: createHash('sha256').update(b).digest('hex') }
    },
    source = native('Projectile', 5048, 'proto/005048 - Owned Projectile.pro', 'prototype', {
      CURRENT_AID: 0x40000000,
      AID: 0x40000000,
      LOCATION: null,
      OFFSET_X: 0,
      OFFSET_Y: 0,
      FLAGS: 0x430,
      SPELL_FLAGS: 0,
      SHADOW: -1,
      DESTROYED_AID: -1,
      LIGHT_AID: -1,
      SCRIPTS_IDX: null,
      PROJECTILE_PARENT_WEAPON: null,
      PROJECTILE_FLAGS_COMBAT: 0,
      PROJECTILE_FLAGS_COMBAT_DAMAGE: 0,
      PROJECTILE_HIT_LOC: 0,
      BLIT_COLOR: 0xffffff,
      BLIT_ALPHA: 255,
      BLIT_SCALE: 100,
      NAME: 1980,
      DESCRIPTION: 5028,
    }),
    scenery = Buffer.from('{0}{owned-arrow.ART}\n'),
    art = artwork(
      Array.from({ length: 8 }, () => ({ width: 5, height: 3 })),
      { rotations: 8, palettes: [0] },
    ),
    resolved = api.resolveOriginalVisualArt(0x40000000, {
      mes: new Map([['art/scenery/scenery.mes', api.parseOriginalMes(scenery)]]),
    }),
    parsed = api.parseArt(art, 'art/scenery/owned-arrow.ART', { trailingData: 'preserve' }),
    visual = api.applyOriginalVisualArtPresentation(resolved, {
      sourceFlags: parsed.header.flags,
      storedRotations: parsed.storedRotations,
      framesPerRotation: parsed.header.framesPerRotation,
      paletteSlots: parsed.palettes.map((p: any) => p.slot),
      sourceSha256: parsed.sha256,
    }).visual,
    runtime = api.projectOriginalEntity(source.record, source.record, {
      mapName: 'ProjectileBirths',
      prototype: true,
      resolveArt: () => visual,
    }).document,
    descriptor = {
      format: 'openarcanum-original-projectile-birth-content',
      version: 1,
      profile: 'native-projectile5028-v1',
      prototype: {
        basicPrototypeId: 5028,
        prototypeId: 5048,
        source: put('source/projectile.pro', source.bytes),
        facts: put('facts/projectile.json', source.record),
        runtime: put('Prototypes/Projectile/5048.json', runtime),
      },
      visual: {
        scenery: put('source/scenery.mes', scenery),
        arts: [{ rawId: 0x40000000, sourceEntry: 'art/scenery/owned-arrow.ART', file: put('source/arrow.ART', art) }],
      },
    },
    reader = {
      async readBytes(path: string) {
        const b = files.get(path)
        return b && Buffer.from(b)
      },
      async readJson(path: string) {
        return JSON.parse(files.get(path)!.toString('utf8'))
      },
    }
  return {
    files,
    source,
    runtime,
    descriptor,
    reader,
    async load() {
      const v = await api.loadOriginalProjectileBirthContent(descriptor, reader)
      if (!v) throw Error('expected owned projectile catalog')
      return v
    },
  }
}
module.exports = { originalProjectileBirthFixture }
export type OwnedOriginalProjectileBirthFixtures = {
  originalProjectileBirthFixture: typeof originalProjectileBirthFixture
}
