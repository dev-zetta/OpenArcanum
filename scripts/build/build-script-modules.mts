import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
function build(args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, ['scripts/build/build-game-scripts.mts', ...args], { cwd: root, stdio: 'inherit' })
    child.once('error', reject)
    child.once('exit', code => (code === 0 ? resolve() : reject(new Error(`Script build failed (${code})`))))
  })
}
await build(['--source', 'examples/inventory-workshop/scripts', '--output', 'examples/inventory-workshop/data/scripts'])
await build(['--source', 'examples/travel-workshop/scripts', '--output', 'examples/travel-workshop/data/scripts'])
await build(['--source', 'examples/creation-workshop/scripts', '--output', 'examples/creation-workshop/data/scripts'])
await build(['--source', 'examples/combat-workshop/scripts', '--output', 'examples/combat-workshop/data/scripts'])
try {
  await fs.access(path.join(root, 'local-data/scripts/arcanum/src'))
  await build([])
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
}
