import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build, type Plugin } from 'esbuild'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const engine = path.join(root, '@openarcanum/agate')
const shims = path.join(engine, 'src/client/browser-shims')
const guiScriptsRoot = path.join(root, '@openarcanum/asset-db/scripts/client/gui')

function listGuiScripts(directory: string): string[] {
  if (!fs.existsSync(directory)) return []
  const files: string[] = []
  for (const entry of fs.readdirSync(directory, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    const full = path.join(directory, entry.name)
    if (entry.isDirectory()) files.push(...listGuiScripts(full))
    else if (entry.isFile() && /\.(?:cts|ts)$/i.test(entry.name)) files.push(full)
  }
  return files
}

function browserShimsPlugin(): Plugin {
  const guiFiles = listGuiScripts(guiScriptsRoot)
  const serverOnlyNames = new Set([
    'node:fs',
    'fs',
    'node:module',
    'module',
    'node:console',
    'console',
    'node:process',
    'process',
    'node:zlib',
    'zlib',
    'node-stream-zip',
    'workerpool',
    'find',
    'socket.io',
  ])
  return {
    name: 'openarcanum-browser-shims',
    setup(pluginBuild) {
      pluginBuild.onResolve({ filter: /^(?:node:)?crypto$/ }, () => ({ path: path.join(shims, 'crypto.ts') }))
      pluginBuild.onResolve({ filter: /^(?:node:)?util$/ }, () => ({ path: path.join(shims, 'util.ts') }))
      pluginBuild.onResolve({ filter: /^(?:node:)?path$/ }, () => ({ path: path.join(shims, 'path.ts') }))
      pluginBuild.onResolve(
        { filter: /^(?:node:)?(?:fs|module|console|process|zlib)$|^(?:node-stream-zip|workerpool|find|socket\.io)$/ },
        args => {
          if (serverOnlyNames.has(args.path)) return { path: path.join(shims, 'server-only.ts') }
          return null
        },
      )
      pluginBuild.onResolve({ filter: /(?:^|\/)ServerEngine(?:\.ts)?$/ }, args => {
        if (args.importer.includes(`${path.sep}@openarcanum${path.sep}agate${path.sep}src${path.sep}`)) {
          return { path: path.join(shims, 'server-only.ts') }
        }
        return null
      })
      pluginBuild.onResolve({ filter: /(?:^|\/)NodeScriptLoader(?:\.ts)?$/ }, args => {
        if (args.importer.includes(`${path.sep}@openarcanum${path.sep}agate${path.sep}src${path.sep}`)) {
          return { path: path.join(shims, 'server-only.ts') }
        }
        return null
      })
      pluginBuild.onResolve({ filter: /browser-shims\/gui-scripts(?:\.ts)?$/ }, () => ({
        path: 'openarcanum-static-gui-scripts',
        namespace: 'openarcanum-virtual',
      }))
      pluginBuild.onLoad({ filter: /^openarcanum-static-gui-scripts$/, namespace: 'openarcanum-virtual' }, () => {
        const lines: string[] = []
        const entries: string[] = []
        guiFiles.forEach((file, index) => {
          const id = `guiScript${index}`
          const name = path.basename(file, path.extname(file))
          lines.push(`import ${id} from ${JSON.stringify(file)}`)
          entries.push(`[${JSON.stringify(name)}, ${id}]`)
        })
        lines.push(`export const staticGuiScripts = [${entries.join(', ')}]`)
        return { contents: lines.join('\n'), loader: 'ts', resolveDir: root }
      })
      pluginBuild.onResolve({ filter: /browser-shims\/default-rule-bundles(?:\.ts)?$/ }, () => ({
        path: 'openarcanum-default-rule-bundles',
        namespace: 'openarcanum-virtual',
      }))
      pluginBuild.onLoad({ filter: /^openarcanum-default-rule-bundles$/, namespace: 'openarcanum-virtual' }, () => {
        const rulesDir = path.join(root, 'data', 'rules')
        const readJsonText = (fileName: string) => fs.readFileSync(path.join(rulesDir, fileName), 'utf8').trim()
        const contents = [
          `const BUNDLES = Object.freeze({`,
          `  questXp: ${readJsonText('quest_xp.json')},`,
          `  quests: ${readJsonText('quests.json')},`,
          `  followerMorality: ${readJsonText('follower_morality.json')},`,
          `  randomQuestTemplates: ${readJsonText('random_quest_templates.json')},`,
          `  overlandLocations: ${readJsonText('overland_locations.json')},`,
          `  overlandEncounters: ${readJsonText('overland_encounters.json')},`,
          `})`,
          `export function loadDefaultModdableRuleBundles() { return BUNDLES }`,
        ].join('\n')
        return { contents, loader: 'ts', resolveDir: root }
      })
    },
  }
}

await build({
  absWorkingDir: root,
  entryPoints: {
    index: path.join(engine, 'src/AGate.ts'),
    authority: path.join(engine, 'src/server/authority/entry.ts'),
    'script-api': path.join(engine, 'src/shared/scripting/ScriptApi.ts'),
    microprofiler: path.join(engine, 'src/shared/profiler/index.ts'),
    'microprofiler-export': path.join(engine, 'src/shared/profiler/export-worker.ts'),
    'host-services': path.join(engine, 'src/shared/host/index.ts'),
  },
  outdir: path.join(engine, 'dist'),
  outExtension: { '.js': '.cjs' },
  bundle: true,
  platform: 'node',
  format: 'cjs',
  target: 'node24',
  loader: { '.glsl': 'text' },
  sourcemap: true,
  external: ['electron', 'workerpool'],
})

await build({
  absWorkingDir: root,
  entryPoints: {
    browser: path.join(engine, 'src/AGateBrowser.ts'),
  },
  outdir: path.join(engine, 'dist'),
  outExtension: { '.js': '.mjs' },
  bundle: true,
  platform: 'browser',
  format: 'esm',
  target: 'chrome130',
  loader: { '.glsl': 'text' },
  define: { global: 'globalThis' },
  inject: [path.join(shims, 'buffer.ts')],
  plugins: [browserShimsPlugin()],
  sourcemap: true,
})

console.log('Built AGate engine, browser renderer bundle, host services, and headless authority for Electron')
