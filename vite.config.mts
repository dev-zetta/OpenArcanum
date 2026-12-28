import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import { extensions, classicEmberSupport, ember } from '@embroider/vite'
import { babel } from '@rollup/plugin-babel'
import { buildEmbeddedRuleBundlesModule } from './scripts/rule-bundles-manifest.mts'

const root = path.dirname(fileURLToPath(import.meta.url))
const browserShims = path.join(root, '@openarcanum/agate/src/client/browser-shims')

function defaultRuleBundlesVitePlugin(): Plugin {
  const virtualId = '\0openarcanum-default-rule-bundles'
  return {
    name: 'openarcanum-default-rule-bundles',
    enforce: 'pre',
    resolveId(source) {
      if (/browser-shims[\\/]default-rule-bundles(?:\.ts)?$/.test(source)) {
        return virtualId
      }
      return null
    },
    load(id) {
      const cleanId = id.split('?')[0]!
      if (cleanId !== virtualId && !/browser-shims[\\/]default-rule-bundles\.ts$/.test(cleanId)) {
        return null
      }
      return buildEmbeddedRuleBundlesModule(root, absFilePath => {
        this.addWatchFile(absFilePath)
      })
    },
  }
}

export default defineConfig({
  resolve: {
    alias: {
      'node:util': path.join(browserShims, 'util.ts'),
      'node:crypto': path.join(browserShims, 'crypto.ts'),
      'node:path': path.join(browserShims, 'path.ts'),
    },
  },
  plugins: [
    defaultRuleBundlesVitePlugin(),
    classicEmberSupport(),
    ember(),
    babel({ babelHelpers: 'runtime', extensions }),
  ],
  css: {
    preprocessorOptions: {
      scss: {
        loadPaths: ['node_modules'],
        // Bootstrap 5 still ships its supported legacy Sass imports.
        quietDeps: true,
        silenceDeprecations: ['import'],
      },
    },
  },
})
