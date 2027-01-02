// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { createHash } from 'node:crypto'
import { constants, createReadStream } from 'node:fs'
import {
  access,
  chmod,
  cp,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  realpath,
  rm,
  stat,
  symlink,
  writeFile,
} from 'node:fs/promises'
import { createRequire } from 'node:module'
import path from 'node:path'
import { parseArgs } from 'node:util'
import { build } from 'esbuild'

const root = path.dirname(import.meta.dirname)
const load = createRequire(import.meta.url)
const json = (value: unknown) => JSON.stringify(value, null, 2) + '\n'
const importCommands = [
  'import-alpha-world',
  'stage-alpha-source',
  'convert-alpha-region',
  'import-alpha-scripts',
  'build-game-scripts',
  'assemble-alpha-world',
  'assemble-alpha-melee',
]
const modules = [
  'workerpool',
  'esbuild',
  '@esbuild/linux-x64',
  '@typescript/typescript-linux-x64',
  '@types/node',
  'undici-types',
]
const usage =
  'Build the application first, then run npm run package:linux-alpha -- --out <new directory> --appimagetool <official x86-64 AppImage> --runtime <official type-2 x86-64 runtime>'

async function hash(filename: string) {
  const digest = createHash('sha256')
  for await (const chunk of createReadStream(filename)) digest.update(chunk)
  return digest.digest('hex')
}

async function run(command: string, args: string[], env = process.env) {
  await new Promise<void>((resolve, reject) => {
    const child = spawn(command, args, { cwd: root, env, stdio: 'inherit' })
    child.once('error', reject)
    child.once('close', (code, signal) =>
      code === 0 ? resolve() : reject(new Error(`${command} failed (${signal ?? code})`)),
    )
  })
}

async function copy(from: string, to: string) {
  await mkdir(path.dirname(to), { recursive: true })
  await cp(from, to, {
    recursive: true,
    dereference: true,
    errorOnExist: true,
    force: false,
    mode: constants.COPYFILE_FICLONE,
    filter: source => !source.endsWith('.map'),
  })
}

const { values } = parseArgs({
  options: {
    out: { type: 'string' },
    appimagetool: { type: 'string' },
    runtime: { type: 'string' },
    help: { type: 'boolean' },
  },
})
if (values.help) console.info(usage)
else {
  assert.ok(process.platform === 'linux' && process.arch === 'x64', 'Build the AppImage on Linux x86_64')
  assert.ok(values.out && values.appimagetool && values.runtime, usage)
  const tool = await realpath(values.appimagetool),
    appImageRuntime = await realpath(values.runtime)
  assert.ok(
    (await stat(tool)).isFile() && (await stat(appImageRuntime)).isFile(),
    'Provide the AppImage tool and runtime as files',
  )
  await access(tool, constants.X_OK)
  const toolHash = await hash(tool),
    appImageRuntimeHash = await hash(appImageRuntime)
  const project = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8')) as {
    version: string
    devDependencies: { electron: string }
  }
  assert.match(project.version, /^\d+\.\d+\.\d+$/)
  const electron = load('electron') as string
  assert.equal((load('electron/package.json') as { version: string }).version, project.devDependencies.electron)
  const output = path.resolve(values.out)
  await mkdir(path.dirname(output), { recursive: true })
  await mkdir(output, { mode: 0o700 })
  const scratchBase = path.join(root, 'local-tmp')
  await mkdir(scratchBase, { recursive: true })
  const work = await mkdtemp(path.join(scratchBase, 'openarcanum-linux-alpha-'))
  try {
    const appDir = path.join(work, 'OpenArcanum.AppDir'),
      runtime = path.join(appDir, 'runtime'),
      app = path.join(runtime, 'resources', 'app')
    for (const entry of await readdir(path.dirname(electron))) {
      if (entry !== 'resources') await copy(path.join(path.dirname(electron), entry), path.join(runtime, entry))
    }
    for (const entry of await readdir(path.join(path.dirname(electron), 'resources'))) {
      if (entry !== 'default_app.asar')
        await copy(path.join(path.dirname(electron), 'resources', entry), path.join(runtime, 'resources', entry))
    }
    await copy(path.join(root, 'packaging/linux/openarcanum.sh'), path.join(appDir, 'openarcanum'))
    await chmod(path.join(appDir, 'openarcanum'), 0o755)
    await symlink('openarcanum', path.join(appDir, 'AppRun'))
    for (const entry of ['openarcanum.desktop', 'openarcanum.png'])
      await copy(path.join(root, 'packaging/linux', entry), path.join(appDir, entry))
    await copy(path.join(root, 'packaging/linux/appimage-runtime.LICENSE'), path.join(app, 'LICENSE.AppImageRuntime'))
    await symlink('openarcanum.png', path.join(appDir, '.DirIcon'))
    for (const entry of [
      'config.json',
      'config/project.js',
      'data',
      'dist',
      'dist-electron',
      'LICENSE',
      'THIRD_PARTY_NOTICES.md',
      '@openarcanum/agate/package.json',
      '@openarcanum/agate/dist',
      '@openarcanum/agate/dist-types',
      '@openarcanum/original-formats/package.json',
      '@openarcanum/original-formats/dist',
      '@openarcanum/asset-converter/package.json',
      '@openarcanum/asset-converter/dist',
      'examples/inventory-workshop/module.json',
      'examples/inventory-workshop/data',
    ]) {
      await copy(path.join(root, entry), path.join(app, entry))
    }
    for (const module of modules)
      await copy(path.join(root, 'node_modules', module), path.join(app, 'node_modules', module))
    await mkdir(path.join(app, 'node_modules/@openarcanum'), { recursive: true })
    await symlink('../../@openarcanum/agate', path.join(app, 'node_modules/@openarcanum/agate'))
    await writeFile(
      path.join(app, 'package.json'),
      json({
        name: 'openarcanum',
        productName: 'OpenArcanum',
        version: project.version,
        license: 'GPL-3.0-or-later',
        main: 'dist-electron/main.cjs',
      }),
    )
    const packageInfo = {
      format: 'openarcanum-linux-desktop',
      version: 1,
      releaseVersion: `${project.version}-rc.1`,
      electron: project.devDependencies.electron,
      packageLockSha256: await hash(path.join(root, 'package-lock.json')),
    }
    await writeFile(path.join(app, 'alpha-package.json'), json(packageInfo))
    await build({
      absWorkingDir: root,
      entryPoints: Object.fromEntries(importCommands.map(name => [name, `scripts/${name}.mts`])),
      outdir: path.join(app, 'scripts'),
      outExtension: { '.js': '.mjs' },
      bundle: true,
      platform: 'node',
      format: 'esm',
      target: 'node24',
      external: ['esbuild'],
      banner: {
        js: "import {createRequire as createPackageRequire} from 'node:module'; const require=createPackageRequire(import.meta.url);",
      },
    })
    const appImage = `OpenArcanum-${project.version}-rc.1-linux-x86_64.AppImage`
    const built = path.join(work, appImage),
      artifact = path.join(output, appImage)
    await run(
      tool,
      [
        '--no-appstream',
        '--runtime-file',
        appImageRuntime,
        '--mksquashfs-opt=-processors',
        '--mksquashfs-opt=2',
        '--mksquashfs-opt=-mem',
        '--mksquashfs-opt=256M',
        appDir,
        built,
      ],
      { ...process.env, APPIMAGE_EXTRACT_AND_RUN: '1', ARCH: 'x86_64', VERSION: project.version },
    )
    await cp(built, artifact, { force: false, errorOnExist: true, mode: constants.COPYFILE_FICLONE })
    await chmod(artifact, 0o755)
    const artifactHash = await hash(artifact)
    await writeFile(path.join(output, 'SHA256SUMS'), `${artifactHash}  ${appImage}\n`, { flag: 'wx' })
    await writeFile(
      path.join(output, 'build.json'),
      json({
        ...packageInfo,
        appImage,
        hashes: {
          appImage: artifactHash,
          appimagetool: toolHash,
          appImageRuntime: appImageRuntimeHash,
          electron: await hash(electron),
          main: await hash(path.join(app, 'dist-electron/main.cjs')),
          preload: await hash(path.join(app, 'dist-electron/preload.cjs')),
          ui: await hash(path.join(app, 'dist/index.html')),
          authority: await hash(path.join(app, '@openarcanum/agate/dist/authority.cjs')),
        },
      }),
      { flag: 'wx' },
    )
    console.info(`Built Linux alpha ${artifact}`)
  } finally {
    await rm(work, { recursive: true, force: true })
  }
}
