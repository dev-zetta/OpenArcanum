import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import { extensions, classicEmberSupport, ember } from '@embroider/vite'
import { babel } from '@rollup/plugin-babel'
import { buildEmbeddedRuleBundlesModule } from './scripts/build/rule-bundles-manifest.mts'

const root = path.dirname(fileURLToPath(import.meta.url))
const browserShims = path.join(root, '@openarcanum/agate/src/client/browser-shims')
const dataRoot = path.join(root, 'data')

function arcanum1DevStaticPlugin(): Plugin {
  const mimeByExt: Record<string, string> = {
    '.json': 'application/json; charset=utf-8',
    '.gif': 'image/gif',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.png': 'image/png',
    '.mp3': 'audio/mpeg',
    '.webm': 'video/webm',
    '.zip': 'application/zip',
  }
  return {
    name: 'openarcanum-arcanum1-dev-static',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const rawUrl = req.url?.split('?')[0] ?? ''
        if (!rawUrl.startsWith('/arcanum1/')) return next()
        let decoded: string
        try {
          decoded = decodeURIComponent(rawUrl)
        } catch {
          res.statusCode = 400
          res.end('Bad Request')
          return
        }
        const candidate = path.resolve(dataRoot, `.${decoded}`)
        const rel = path.relative(path.join(dataRoot, 'arcanum1'), candidate)
        if (
          rel.startsWith('..') ||
          path.isAbsolute(rel) ||
          !fs.existsSync(candidate) ||
          !fs.statSync(candidate).isFile()
        ) {
          return next()
        }
        const ext = path.extname(candidate).toLowerCase()
        res.setHeader('Content-Type', mimeByExt[ext] ?? 'application/octet-stream')
        res.setHeader('Cache-Control', 'public, max-age=3600')
        fs.createReadStream(candidate).pipe(res)
      })
    },
  }
}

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
    arcanum1DevStaticPlugin(),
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
