import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const engine = path.join(root, '@openarcanum/agate')
await build({
  absWorkingDir: root,
  entryPoints: {
    index: path.join(engine, 'src/AGate.ts'),
    authority: path.join(engine, 'src/server/authority/entry.ts'),
    'script-api': path.join(engine, 'src/shared/scripting/ScriptApi.ts'),
    microprofiler: path.join(engine, 'src/shared/profiler/index.ts'),
    'microprofiler-export': path.join(engine, 'src/shared/profiler/export-worker.ts'),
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
console.log('Built AGate engine and headless authority for Electron')
