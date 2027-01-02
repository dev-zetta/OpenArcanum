// SPDX-License-Identifier: GPL-3.0-or-later
const path = require('node:path') as typeof import('node:path')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const { spawn } = require('node:child_process') as typeof import('node:child_process')
const root = path.resolve(__dirname, '../..')
async function main() {
  const output = await fs.mkdtemp(path.join(root, 'local-tmp', 'owned-script-eye-candy-pixels-')),
    fixture = path.join(output, 'fixture.cjs')
  try {
    const { build } = await import('esbuild')
    // Node's strip-only loader erases these type-only exports before requiring
    // their CommonJS fixtures. Match that behavior for these two exact files;
    // leaving `export interface` in esbuild marks them as runtime ESM instead.
    const commonJsFixtures = new Set(
      ['original-script-eye-candy.cts', 'original-selected-icons.cts'].map(name =>
        path.join(root, '@openarcanum/agate/tests/fixtures', name),
      ),
    )
    await build({
      stdin: {
        contents: [
          "import {runScriptEyeCandyPixelFixture} from './ember-electron/smoke/scripts-eye-candy-pixels-fixture.cts'",
          "import Controller from './@openarcanum/agate/src/client/ClientScriptEyeCandy'",
          "import {createScriptEyeCandyResourceLoader as createLoader} from './@openarcanum/agate/src/client/ClientScriptEyeCandyResources'",
          "import {createScriptEyeCandySpriteGroups as createGroups} from './@openarcanum/agate/src/client/ClientScriptEyeCandySprites'",
          "import {loadOriginalScriptEyeCandyContent as loadContent} from './@openarcanum/agate/src/server/authority/OriginalScriptEyeCandyContent'",
          "const {createScriptEyeCandyFixture} = require('./@openarcanum/agate/tests/fixtures/original-script-eye-candy.cts')",
          "import PIXI from './@openarcanum/agate/src/client/libs/PIXI'",
          'export const runSmoke = () => runScriptEyeCandyPixelFixture({Controller,createLoader,createGroups,loadContent,createFixture:createScriptEyeCandyFixture,PIXI})',
        ].join('\n'),
        resolveDir: root,
        sourcefile: 'owned-script-eye-candy-pixels.ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      outfile: fixture,
      plugins: [
        {
          name: 'owned-commonjs-fixture-types',
          setup(builder) {
            builder.onLoad({ filter: /original-(?:script-eye-candy|selected-icons)\.cts$/ }, async args => {
              if (!commonJsFixtures.has(args.path)) return undefined
              const source = await fs.readFile(args.path, 'utf8')
              if ((source.match(/\bexport\s+interface\b/g) ?? []).length !== 1 || !source.includes('module.exports ='))
                throw new Error('Owned CommonJS fixture declaration changed')
              return {
                contents: source.replace(/\bexport(?=\s+interface\b)/, ''),
                loader: 'ts',
                resolveDir: path.dirname(args.path),
              }
            })
          },
        },
      ],
    })
    const env = { ...process.env }
    delete env.ELECTRON_RUN_AS_NODE
    const args = [path.join(root, '@openarcanum/agate/tests/renderer-smoke-electron.cts'), fixture]
    if (process.argv.includes('--software-rendering')) args.push('--software-rendering')
    let stdout = ''
    const code = await new Promise<number>((resolve, reject) => {
      const child = spawn(require('electron'), args, { cwd: root, env, stdio: ['ignore', 'pipe', 'inherit'] })
      child.stdout.on('data', (bytes: Buffer) => {
        process.stdout.write(bytes)
        stdout += bytes.toString()
        if (stdout.length > 2 * 1024 * 1024) {
          child.kill('SIGTERM')
          reject(new Error('EyeCandy report exceeded bound'))
        }
      })
      child.once('error', reject)
      child.once('exit', (value, signal) =>
        signal ? reject(new Error(`Owned EyeCandy pixels exited ${signal}`)) : resolve(value ?? 1),
      )
    })
    const flag = process.argv.indexOf('--report')
    if (flag !== -1) {
      const destination = process.argv[flag + 1],
        row = stdout.split('\n').find(row => row.startsWith('AGATE_RENDERER_SMOKE '))
      if (!destination || !row) throw new Error('Missing EyeCandy report destination/output')
      const resolved = path.resolve(root, destination),
        allowed = path.join(root, 'local-data', 'test-results') + path.sep
      if (!resolved.startsWith(allowed)) throw new Error('EyeCandy report must be a fresh local-data/test-results file')
      await fs.mkdir(path.dirname(resolved), { recursive: true })
      await fs.writeFile(
        resolved,
        JSON.stringify(JSON.parse(row.slice('AGATE_RENDERER_SMOKE '.length)), null, 2) + '\n',
        { flag: 'wx' },
      )
    }
    process.exitCode = code
  } finally {
    await fs.rm(output, { recursive: true, force: true })
  }
}
main().catch(error => {
  console.error(error)
  process.exitCode = 1
})
