// SPDX-License-Identifier: GPL-3.0-or-later
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {createHash} from 'node:crypto'
import {createReadStream} from 'node:fs'
import {chmod, cp, mkdir, mkdtemp, readFile, readdir, rm, symlink, writeFile} from 'node:fs/promises'
import {createRequire} from 'node:module'
import {tmpdir} from 'node:os'
import path from 'node:path'
import {parseArgs} from 'node:util'
import {build} from 'esbuild'

const root = path.dirname(import.meta.dirname)
const load = createRequire(import.meta.url)
const json = (value: unknown) => JSON.stringify(value, null, 2) + '\n'
const importCommands = ['import-alpha-world', 'stage-alpha-source', 'convert-alpha-region', 'import-alpha-scripts',
  'build-game-scripts', 'assemble-alpha-world', 'assemble-alpha-melee']
const modules = ['workerpool', 'esbuild', '@esbuild/linux-x64', '@typescript/typescript-linux-x64', '@types/node', 'undici-types']

async function hash(filename: string) {
  const digest = createHash('sha256')
  for await (const chunk of createReadStream(filename)) digest.update(chunk)
  return digest.digest('hex')
}

async function run(command: string, args: string[], env = process.env) {
  await new Promise<void>((resolve, reject) => {
    const child = spawn(command, args, {cwd: root, env, stdio: 'inherit'})
    child.once('error', reject)
    child.once('close', (code, signal) => code === 0 ? resolve() : reject(new Error(`${command} failed (${signal ?? code})`)))
  })
}

async function copy(from: string, to: string) {
  await mkdir(path.dirname(to), {recursive: true})
  await cp(from, to, {recursive: true, dereference: true, errorOnExist: true, force: false,
    filter: source => !source.endsWith('.map')})
}

const {values} = parseArgs({options: {out: {type: 'string'}, help: {type: 'boolean'}}})
if (values.help) console.info('Build the application first, then run npm run package:linux-alpha -- --out <new directory>')
else {
  assert.ok(values.out && process.platform === 'linux' && process.arch === 'x64', 'Choose --out on a Linux x86_64 build host')
  const project = JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8')) as {version: string; devDependencies: {electron: string}}
  assert.match(project.version, /^\d+\.\d+\.\d+$/)
  const electron = load('electron') as string
  assert.equal((load('electron/package.json') as {version: string}).version, project.devDependencies.electron)
  const output = path.resolve(values.out)
  await mkdir(path.dirname(output), {recursive: true})
  await mkdir(output, {mode: 0o700})
  const work = await mkdtemp(path.join(tmpdir(), 'openarcanum-linux-alpha-'))
  try {
    const payload = path.join(work, 'payload'), runtime = path.join(payload, 'runtime'), app = path.join(runtime, 'resources', 'app')
    for (const entry of await readdir(path.dirname(electron))) {
      if (entry !== 'resources') await copy(path.join(path.dirname(electron), entry), path.join(runtime, entry))
    }
    for (const entry of await readdir(path.join(path.dirname(electron), 'resources'))) {
      if (entry !== 'default_app.asar') await copy(path.join(path.dirname(electron), 'resources', entry), path.join(runtime, 'resources', entry))
    }
    await copy(path.join(root, 'packaging/linux/openarcanum.sh'), path.join(payload, 'openarcanum'))
    await chmod(path.join(payload, 'openarcanum'), 0o755)
    for (const entry of ['config.json', 'config/project.js', 'dist', 'dist-electron', 'LICENSE', 'THIRD_PARTY_NOTICES.md',
      '@openarcanum/agate/package.json', '@openarcanum/agate/dist', '@openarcanum/agate/dist-types',
      'examples/inventory-workshop/module.json', 'examples/inventory-workshop/data']) {
      await copy(path.join(root, entry), path.join(app, entry))
    }
    for (const module of modules) await copy(path.join(root, 'node_modules', module), path.join(app, 'node_modules', module))
    await mkdir(path.join(app, 'node_modules/@openarcanum'), {recursive: true})
    await symlink('../../@openarcanum/agate', path.join(app, 'node_modules/@openarcanum/agate'))
    await writeFile(path.join(app, 'package.json'), json({name: 'openarcanum', productName: 'OpenArcanum', version: project.version,
      license: 'GPL-3.0-or-later', main: 'dist-electron/main.cjs'}))
    const packageInfo = {format: 'openarcanum-linux-alpha', version: 1, electron: project.devDependencies.electron,
      packageLockSha256: await hash(path.join(root, 'package-lock.json'))}
    await writeFile(path.join(app, 'alpha-package.json'), json(packageInfo))
    await build({absWorkingDir: root, entryPoints: Object.fromEntries(importCommands.map(name => [name, `scripts/${name}.mts`])),
      outdir: path.join(app, 'scripts'), outExtension: {'.js': '.mjs'}, bundle: true, platform: 'node', format: 'esm', target: 'node24',
      external: ['esbuild'], banner: {js: "import {createRequire as createPackageRequire} from 'node:module'; const require=createPackageRequire(import.meta.url);"}})
    const rpm = `openarcanum-alpha-${project.version}-0.1.alpha.x86_64.rpm`
    await run('rpmbuild', ['-bb', '--define', `_topdir ${work}`, '--define', `_tmppath ${work}`, '--define', `alpha_version ${project.version}`,
      path.join(root, 'packaging/linux/openarcanum-alpha.spec')], {...process.env, OPENARCANUM_RPM_PAYLOAD: payload})
    const artifact = path.join(output, rpm)
    await cp(path.join(work, 'RPMS', 'x86_64', rpm), artifact, {force: false, errorOnExist: true})
    await writeFile(path.join(output, 'SHA256SUMS'), `${await hash(artifact)}  ${rpm}\n`, {flag: 'wx'})
    await writeFile(path.join(output, 'build.json'), json({...packageInfo, rpm,
      hashes: {electron: await hash(electron), main: await hash(path.join(app, 'dist-electron/main.cjs')),
        preload: await hash(path.join(app, 'dist-electron/preload.cjs')), ui: await hash(path.join(app, 'dist/index.html')),
        authority: await hash(path.join(app, '@openarcanum/agate/dist/authority.cjs'))}}), {flag: 'wx'})
    console.info(`Built Linux alpha ${artifact}`)
  } finally { await rm(work, {recursive: true, force: true}) }
}
