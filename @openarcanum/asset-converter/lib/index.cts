'use strict';

import Executor = require('./src/GlobalConveterExecutor.cjs')
import * as art from './src/art/BinaryArt.cjs'
import * as atlases from './src/art/ArtAtlas.cjs'
export = { executor: Executor, art: { ...art, ...atlases } }
