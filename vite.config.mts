import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import { extensions, classicEmberSupport, ember } from '@embroider/vite'
import { babel } from '@rollup/plugin-babel'

const root = path.dirname(fileURLToPath(import.meta.url))
const browserShims = path.join(root, '@openarcanum/agate/src/client/browser-shims')

export default defineConfig({
  resolve: {
    alias: {
      'node:util': path.join(browserShims, 'util.ts'),
      'node:crypto': path.join(browserShims, 'crypto.ts'),
      'node:path': path.join(browserShims, 'path.ts'),
    },
  },
  plugins: [classicEmberSupport(), ember(), babel({ babelHelpers: 'runtime', extensions })],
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
