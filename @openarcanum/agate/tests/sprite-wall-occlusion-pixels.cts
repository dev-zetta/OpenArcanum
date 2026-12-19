// SPDX-License-Identifier: GPL-3.0-or-later
const path = require('node:path') as typeof import('node:path')
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const { spawn } = require('node:child_process') as typeof import('node:child_process')
const root = path.resolve(__dirname, '../../..')

async function main() {
  const output = await fs.mkdtemp(path.join(root, 'local-tmp', 'owned-wall-occlusion-pixels-'))
  const fixture = path.join(output, 'fixture.cjs')
  try {
    const { build } = await import('esbuild')
    await build({
      stdin: {
        contents: [
          "import {runWallOcclusionPixelFixture} from './@openarcanum/agate/tests/sprite-wall-occlusion-pixels-fixture.cts'",
          "import Sprite from './@openarcanum/agate/src/client/Sprite'",
          "import Projector from './@openarcanum/agate/src/client/isometric/Projector'",
          "import Spritesheet from './@openarcanum/agate/src/client/isometric/Spritesheet'",
          "import LightLayer from './@openarcanum/agate/src/client/LightLayer'",
          "import PIXI from './@openarcanum/agate/src/client/libs/PIXI'",
          'export const runSmoke = () => runWallOcclusionPixelFixture({Sprite,Projector,Spritesheet,LightLayer,PIXI})',
        ].join('\n'),
        resolveDir: root,
        sourcefile: 'owned-wall-occlusion-pixels-entry.ts',
      },
      bundle: true,
      platform: 'node',
      format: 'cjs',
      target: 'node24',
      outfile: fixture,
    })
    const env = { ...process.env }
    delete env.ELECTRON_RUN_AS_NODE
    const args = [path.join(root, '@openarcanum/agate/tests/renderer-smoke-electron.cts'), fixture]
    if (process.argv.includes('--software-rendering')) args.push('--software-rendering')
    const code = await new Promise<number>((resolve, reject) => {
      const child = spawn(require('electron'), args, { cwd: root, env, stdio: 'inherit' })
      child.once('error', reject)
      child.once('exit', (code, signal) =>
        signal ? reject(new Error(`Owned wall pixels exited with ${signal}`)) : resolve(code ?? 1),
      )
    })
    process.exitCode = code
  } finally {
    await fs.rm(output, { recursive: true, force: true })
  }
}
main().catch(error => {
  console.error(error)
  process.exitCode = 1
})
