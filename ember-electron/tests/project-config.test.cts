'use strict'

const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { mkdtempSync, mkdirSync, rmSync, writeFileSync } = require('node:fs') as typeof import('node:fs')
const { tmpdir } = require('node:os') as typeof import('node:os')
const path = require('node:path') as typeof import('node:path')
const { test } = require('node:test') as typeof import('node:test')
const projectConfig = require('../../config/project')
const configured = require('../../config.json')
const root = path.resolve(__dirname, '../..')

function withEnvironment(values: Record<string, string | undefined>, run: () => void) {
  const previous = Object.fromEntries(Object.keys(values).map(key => [key, process.env[key]]))
  try {
    for (const [key, value] of Object.entries(values)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
    run()
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
  }
}

test('default project configuration preserves the retail data selection and authored GUI', () => {
  withEnvironment({ OPENARCANUM_MODULE: undefined, OPENARCANUM_DATA_PATH: undefined }, () => {
    const config = projectConfig()
    assert.equal(config.dataPath, path.resolve(root, configured.dataPath))
    assert.equal(config.scriptsPath, path.resolve(root, configured.scriptsPath))
    assert.equal(config.moduleId, undefined)
    assert.notEqual(config.authoredGui, false)
  })
  withEnvironment({ OPENARCANUM_MODULE: undefined, OPENARCANUM_DATA_PATH: './custom-retail' }, () => {
    assert.equal(projectConfig().dataPath, path.join(root, 'custom-retail'))
  })
})

test('inventory workshop selects only its bundled data and never inherits a retail data override', () => {
  withEnvironment({ OPENARCANUM_MODULE: 'inventory-workshop', OPENARCANUM_DATA_PATH: '/unrelated-retail' }, () => {
    const config = projectConfig()
    assert.equal(config.moduleId, 'inventory-workshop')
    assert.equal(config.developmentMap, 'Inventory workshop')
    assert.equal(config.dataPath, path.join(root, 'examples/inventory-workshop/data'))
    assert.equal(config.moduleManifestPath, path.join(root, 'examples/inventory-workshop/module.json'))
    assert.equal(config.checkpointPath, path.join(root, 'local-data/saves/inventory-workshop.json'))
    assert.equal(config.authoredGui, false)
  })
})

test('imported alpha worlds get independent persistent slots keyed by their manifest', () => {
  const scratch = mkdtempSync(path.join(tmpdir(), 'alpha-project-config-'))
  const first = path.join(scratch, 'world'),
    second = path.join(scratch, 'melee'),
    importedAgain = path.join(scratch, 'repeat')
  const manifest = '{"format":"openarcanum-alpha-world","version":1}\n'
  const filename = `alpha-${createHash('sha256').update(manifest).digest('hex')}.json`
  try {
    for (const [directory, value] of [
      [first, manifest],
      [second, '{"format":"openarcanum-alpha-world","version":1,"melee":{}}\n'],
      [importedAgain, manifest],
    ]) {
      mkdirSync(directory)
      writeFileSync(path.join(directory, 'alpha-world-manifest.json'), value)
    }
    const read = (directory: string, saves?: string) => {
      let config
      withEnvironment(
        {
          OPENARCANUM_MODULE: undefined,
          OPENARCANUM_DATA_PATH: directory,
          OPENARCANUM_ALPHA_SAVE_DIR: saves,
          OPENARCANUM_DEVELOPMENT_MAP: undefined,
        },
        () => {
          config = projectConfig()
        },
      )
      return config!
    }
    const firstConfig = read(first),
      saves = path.join(scratch, 'private saves')
    assert.equal(firstConfig.developmentMap, 'Arcanum1-024-fixed')
    assert.equal(firstConfig.checkpointPath, path.join(root, 'local-data/saves', filename))
    assert.equal(read(importedAgain).checkpointPath, firstConfig.checkpointPath)
    assert.notEqual(read(second).checkpointPath, firstConfig.checkpointPath)
    assert.equal(read(first, saves).checkpointPath, path.join(saves, filename))
    assert.equal(read(scratch, saves).checkpointPath, configured.checkpointPath)
  } finally {
    rmSync(scratch, { recursive: true, force: true })
  }
})

test('unknown bundled module names and path-like selections fail explicitly', () => {
  for (const moduleId of ['other-module', '../inventory-workshop', '/tmp/module', 'inventory-workshop ']) {
    withEnvironment({ OPENARCANUM_MODULE: moduleId }, () => assert.throws(projectConfig, /Unknown bundled module/))
  }
})

test('currency workshop uses only its generated owned module and disables retail GUI loading', () => {
  withEnvironment(
    {
      OPENARCANUM_MODULE: 'economy-workshop',
      OPENARCANUM_DATA_PATH: '/unrelated-retail',
      OPENARCANUM_SCRIPT_MANIFEST: '/unrelated/scripts/manifest.json',
    },
    () => {
      const config = projectConfig(),
        directory = path.join(root, 'local-data/owned-economy-workshop')
      assert.equal(config.moduleId, 'economy-workshop')
      assert.equal(config.developmentMap, 'Inventory workshop')
      assert.equal(config.dataPath, path.join(directory, 'data'))
      assert.equal(config.moduleManifestPath, path.join(directory, 'module.json'))
      assert.equal(config.scriptManifestPath, path.join(directory, 'data/scripts/manifest.json'))
      assert.equal(config.authoredGui, false)
      assert.equal(config.checkpointPath, path.join(root, 'local-data/saves/economy-workshop.json'))
    },
  )
})

test('potion expedition selects its staged local world and its combined manifest', () => {
  withEnvironment(
    {
      OPENARCANUM_MODULE: 'potion-expedition',
      OPENARCANUM_DATA_PATH: '/unrelated-retail',
      OPENARCANUM_SCRIPT_MANIFEST: '/unrelated/scripts/manifest.json',
      OPENARCANUM_DEVELOPMENT_MAP: 'Other',
    },
    () => {
      const config = projectConfig(),
        directory = path.join(root, 'local-data/workshops/potion-expedition')
      assert.equal(config.moduleId, 'potion-expedition')
      assert.equal(config.developmentMap, 'Travel camp')
      assert.equal(config.dataPath, path.join(directory, 'data'))
      assert.equal(config.moduleManifestPath, path.join(directory, 'module.json'))
      assert.equal(config.scriptManifestPath, path.join(directory, 'data/scripts/manifest.json'))
      assert.equal(config.authoredGui, false)
      assert.equal(config.checkpointPath, path.join(root, 'local-data/saves/potion-expedition.json'))
    },
  )
})

test('an explicit development map preserves its original name while bundled modules keep their own selection', () => {
  const name = 'Shrouded Hills-Panarii Temple Lev 1'
  withEnvironment({ OPENARCANUM_MODULE: undefined, OPENARCANUM_DEVELOPMENT_MAP: name }, () => {
    assert.equal(projectConfig().developmentMap, name)
  })
  withEnvironment({ OPENARCANUM_MODULE: 'travel-workshop', OPENARCANUM_DEVELOPMENT_MAP: name }, () => {
    assert.equal(projectConfig().developmentMap, 'Travel camp')
  })
  for (const name of ['../outside', '/absolute', '.', '..', ' map', 'map\n', 'map\\other']) {
    withEnvironment({ OPENARCANUM_MODULE: undefined, OPENARCANUM_DEVELOPMENT_MAP: name }, () => {
      assert.throws(projectConfig, /Invalid development map name/)
    })
  }
})

test('perception workshop selects its isolated reviewed assets without retail or script overrides', () => {
  withEnvironment(
    {
      OPENARCANUM_MODULE: 'perception-workshop',
      OPENARCANUM_DATA_PATH: '/unrelated-retail',
      OPENARCANUM_SCRIPT_MANIFEST: '/unrelated/scripts/manifest.json',
    },
    () => {
      const config = projectConfig()
      assert.equal(config.moduleId, 'perception-workshop')
      assert.equal(config.developmentMap, 'Perception workshop')
      assert.equal(config.dataPath, path.join(root, 'examples/perception-workshop/data'))
      assert.equal(config.moduleManifestPath, path.join(root, 'examples/perception-workshop/module.json'))
      assert.equal(config.checkpointPath, path.join(root, 'local-data/saves/perception-workshop.json'))
      assert.equal(
        config.scriptManifestPath,
        undefined,
        'the owned perception example does not load retail or external scripts',
      )
      assert.equal(config.authoredGui, false)
    },
  )
})

test('travel workshop selects a reviewed two-map world and only its owned script manifest', () => {
  withEnvironment(
    {
      OPENARCANUM_MODULE: 'travel-workshop',
      OPENARCANUM_DATA_PATH: '/unrelated-retail',
      OPENARCANUM_SCRIPT_MANIFEST: '/unrelated/scripts/manifest.json',
    },
    () => {
      const config = projectConfig()
      assert.equal(config.moduleId, 'travel-workshop')
      assert.equal(config.developmentMap, 'Travel camp')
      assert.equal(config.dataPath, path.join(root, 'examples/travel-workshop/data'))
      assert.equal(config.moduleManifestPath, path.join(root, 'examples/travel-workshop/module.json'))
      assert.equal(config.checkpointPath, path.join(root, 'local-data/saves/travel-workshop.json'))
      assert.equal(config.scriptManifestPath, path.join(root, 'examples/travel-workshop/data/scripts/manifest.json'))
      assert.equal(config.authoredGui, false)
    },
  )
})

test('converted .oamod module directories auto-configure entryMapId, isolated checkpoint slot, and optional script manifest from module.json', () => {
  const scratchRoot = path.join(root, 'local-tmp')
  mkdirSync(scratchRoot, { recursive: true })
  const modDir = mkdtempSync(path.join(scratchRoot, 'oamod-project-config-'))
  try {
    const manifest =
      JSON.stringify(
        {
          format: 'openarcanum-module',
          version: 1,
          id: 'openarcanum:test-oamod',
          entryMapId: 'Inventory workshop',
          contentProfile: 'owned',
          scriptManifest: 'scripts/manifest.json',
        },
        null,
        2,
      ) + '\n'
    mkdirSync(path.join(modDir, 'scripts'), { recursive: true })
    writeFileSync(
      path.join(modDir, 'scripts/manifest.json'),
      '{"format":"openarcanum-script-manifest","version":1,"scripts":[]}\n',
    )
    writeFileSync(path.join(modDir, 'module.json'), manifest)
    let config
    withEnvironment(
      {
        OPENARCANUM_MODULE: undefined,
        OPENARCANUM_DATA_PATH: modDir,
        OPENARCANUM_DEVELOPMENT_MAP: undefined,
        OPENARCANUM_SCRIPT_MANIFEST: undefined,
      },
      () => {
        config = projectConfig()
      },
    )
    assert.equal(config.developmentMap, 'Inventory workshop')
    assert.equal(config.dataPath, modDir)
    assert.equal(config.moduleManifestPath, path.join(modDir, 'module.json'))
    assert.equal(config.scriptManifestPath, path.join(modDir, 'scripts/manifest.json'))
    assert.equal(config.authoredGui, false)
    assert.match(config.checkpointPath, /module-[a-f0-9]{64}\.json$/)
  } finally {
    rmSync(modDir, { recursive: true, force: true })
  }
})
