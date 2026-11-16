'use strict'

const path = require('node:path') as typeof import('node:path')
const projectRoot = path.resolve(__dirname, '..')
const configured = require('../config.json') as import('../ember-electron/desktop-contracts.cjs').ProjectConfig

module.exports = function projectConfig() {
  const moduleId = process.env.OPENARCANUM_MODULE
  if (moduleId === 'potion-expedition') {
    const directory = path.join(projectRoot, 'local-data/workshops/potion-expedition')
    return Object.assign({}, configured, {moduleId, authoredGui: false, developmentMap: 'Travel camp',
      moduleManifestPath: path.join(directory, 'module.json'), dataPath: path.join(directory, 'data'),
      checkpointPath: path.join(projectRoot, 'local-data/saves/potion-expedition.json'),
      scriptManifestPath: path.join(directory, 'data/scripts/manifest.json'), scriptsPath: path.resolve(projectRoot, configured.scriptsPath)})
  }
  if (moduleId === 'economy-workshop') {
    const directory = path.join(projectRoot, 'local-data/owned-economy-workshop')
    return Object.assign({}, configured, { moduleId, authoredGui: false, developmentMap: 'Inventory workshop',
      moduleManifestPath: path.join(directory, 'module.json'), dataPath: path.join(directory, 'data'),
      checkpointPath: path.join(projectRoot, 'local-data/saves/economy-workshop.json'),
      scriptManifestPath: path.join(directory, 'data/scripts/manifest.json'), scriptsPath: path.resolve(projectRoot, configured.scriptsPath) })
  }
  if (moduleId && moduleId !== 'inventory-workshop' && moduleId !== 'perception-workshop' && moduleId !== 'combat-workshop' && moduleId !== 'travel-workshop' && moduleId !== 'creation-workshop') throw new Error(`Unknown bundled module: ${moduleId}`)
  if (moduleId === 'inventory-workshop' || moduleId === 'perception-workshop' || moduleId === 'combat-workshop' || moduleId === 'travel-workshop' || moduleId === 'creation-workshop') {
    // This is one reviewed, bundled data module, not a path or script loader.
    return Object.assign({}, configured, {
      moduleId,
      authoredGui: false,
      developmentMap: moduleId === 'inventory-workshop' ? 'Inventory workshop' : moduleId === 'perception-workshop' ? 'Perception workshop' : (moduleId === 'travel-workshop' || moduleId === 'creation-workshop') ? 'Travel camp' : 'Combat workshop',
      moduleManifestPath: path.join(projectRoot, 'examples', moduleId, 'module.json'),
      dataPath: path.join(projectRoot, 'examples', moduleId, 'data'),
      checkpointPath: path.join(projectRoot, 'local-data/saves', `${moduleId}.json`),
      scriptManifestPath: moduleId === 'inventory-workshop' || moduleId === 'travel-workshop' || moduleId === 'creation-workshop' ? path.join(projectRoot, 'examples', moduleId, 'data/scripts/manifest.json') : undefined,
      scriptsPath: path.resolve(projectRoot, configured.scriptsPath)
    })
  }
  const developmentMap = process.env.OPENARCANUM_DEVELOPMENT_MAP || configured.developmentMap
  if (developmentMap && (developmentMap.length > 255 || /[/\\\x00-\x1f\x7f]/.test(developmentMap) ||
      developmentMap.trim() !== developmentMap || developmentMap === '.' || developmentMap === '..')) throw new Error('Invalid development map name')
  return Object.assign({}, configured, {
    developmentMap,
    dataPath: path.resolve(projectRoot, process.env.OPENARCANUM_DATA_PATH || configured.dataPath),
    scriptManifestPath: path.resolve(projectRoot, process.env.OPENARCANUM_SCRIPT_MANIFEST ||
      configured.scriptManifestPath || 'local-data/scripts/arcanum/dist/manifest.json'),
    scriptsPath: path.resolve(projectRoot, configured.scriptsPath)
  })
}
