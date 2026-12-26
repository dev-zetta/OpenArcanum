import Executor = require('./src/GlobalConveterExecutor.cjs')
import * as art from './src/art/BinaryArt.cjs'
import * as atlases from './src/art/ArtAtlas.cjs'
import * as critters from './src/art/CritterArtId.cjs'
import * as monsters from './src/art/MonsterArtId.cjs'
import * as artworkRecovery from './src/art/CritterArtworkRecovery.cjs'
import * as monsterArtworkRecovery from './src/art/MonsterArtworkRecovery.cjs'
import * as actorTextureAtlas from './src/art/ActorTextureAtlas.cjs'
import * as groundTileMegaAtlas from './src/art/GroundTileMegaAtlas.cjs'
import * as worldTextureAtlas from './src/art/WorldTextureAtlas.cjs'
import * as maps from './src/maps/OriginalMap.cjs'
export = {
  executor: Executor,
  art: {
    ...art,
    ...atlases,
    ...critters,
    ...monsters,
    ...artworkRecovery,
    ...monsterArtworkRecovery,
    ...actorTextureAtlas,
    ...groundTileMegaAtlas,
    ...worldTextureAtlas,
  },
  maps,
}
