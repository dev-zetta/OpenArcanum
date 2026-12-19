// SPDX-License-Identifier: GPL-3.0-or-later
// Run through scripts/with-local-tmp.mts. Server and renderer deliberately own
// separate processes/global AGate instances. No session token is a receipt.
const fs = require('node:fs/promises') as typeof import('node:fs/promises')
const path = require('node:path') as typeof import('node:path')
const { createHash } = require('node:crypto') as typeof import('node:crypto')
const { spawn } = require('node:child_process') as typeof import('node:child_process')
const root = path.resolve(__dirname, '../../..')
const check: (value: unknown, detail: string) => asserts value = (value, detail) => {
  if (!value) throw Error(detail)
}
function args() {
  let data: string | undefined,
    output: string | undefined,
    software = false
  for (let index = 2; index < process.argv.length; index++) {
    const flag = process.argv[index]
    if (flag === '--software-rendering') software = true
    else if (flag === '--data' && data === undefined) data = process.argv[++index]
    else if (flag === '--output' && output === undefined) output = process.argv[++index]
    else
      throw Error(
        'Usage: object-light-engine-pixels.cts [--data project-directory] [--output fresh-project-directory] [--software-rendering]',
      )
    check(
      flag === '--software-rendering' || (process.argv[index] && !process.argv[index]!.startsWith('--')),
      'Missing option value',
    )
  }
  return { data, output, software }
}
function contained(filename: string) {
  const resolved = path.resolve(root, filename),
    relative = path.relative(root, resolved)
  check(
    relative &&
      relative !== '..' &&
      !relative.startsWith('..' + path.sep) &&
      !path.isAbsolute(relative) &&
      !relative.split(path.sep).some(part => ['.git', '.codex', '.agents'].includes(part)),
    'Smoke paths must remain inside the project',
  )
  return resolved
}
async function inventory(directory: string) {
  const rows: [string, number, string][] = []
  let total = 0
  const walk = async (current: string) => {
    for (const item of (await fs.readdir(current, { withFileTypes: true })).sort((a, b) =>
      a.name.localeCompare(b.name),
    )) {
      const filename = path.join(current, item.name),
        stat = await fs.lstat(filename)
      check(!stat.isSymbolicLink(), 'Source tree may not contain symbolic links')
      if (stat.isDirectory()) await walk(filename)
      else {
        check(
          stat.isFile() &&
            stat.size <= 64 * 1024 * 1024 &&
            rows.length < 20000 &&
            (total += stat.size) <= 512 * 1024 * 1024,
          'Bounded regular source files required',
        )
        const bytes = await fs.readFile(filename)
        rows.push([path.relative(directory, filename), bytes.length, createHash('sha256').update(bytes).digest('hex')])
      }
    }
  }
  await walk(directory)
  return { files: rows.length, bytes: total, sha256: createHash('sha256').update(JSON.stringify(rows)).digest('hex') }
}
async function main() {
  const options = args(),
    scratchBase = path.join(root, 'local-tmp', 'tests')
  await fs.mkdir(scratchBase, { recursive: true })
  const scratch = await fs.mkdtemp(path.join(scratchBase, 'object-light-engine-'))
  const outputBase = path.join(root, 'local-tmp', 'test-results')
  await fs.mkdir(outputBase, { recursive: true })
  const output = options.output
    ? contained(options.output)
    : await fs.mkdtemp(path.join(outputBase, 'object-light-engine-'))
  if (options.output) await fs.mkdir(output, { recursive: false })
  const directory = path.join(scratch, 'data'),
    checkpointPath = path.join(scratch, 'checkpoint.json')
  let server: any,
    child: import('node:child_process').ChildProcess | undefined,
    token = '',
    sourceBefore: Awaited<ReturnType<typeof inventory>> | undefined
  let sourcePath: string | undefined
  try {
    const owned =
      require('./fixtures/original-object-light-module.cts') as import('./fixtures/original-object-light-module.cts').OwnedOriginalObjectLightModuleFixtures
    const metadata = owned.buildOriginalObjectLightModuleFiles()
    if (options.data) {
      sourcePath = contained(options.data)
      check((await fs.realpath(sourcePath)) === sourcePath, 'Data root may not be a symbolic alias')
      sourceBefore = await inventory(sourcePath)
      await fs.cp(sourcePath, directory, { recursive: true, errorOnExist: true, force: false })
    } else {
      await fs.mkdir(directory)
      await owned.writeOriginalObjectLightModule(directory)
    }
    const { build } = await import('esbuild'),
      common = {
        bundle: true,
        platform: 'node' as const,
        format: 'cjs' as const,
        target: 'node24',
        external: ['electron', 'workerpool'],
        loader: { '.glsl': 'text' as const },
      }
    const serverBundle = path.join(scratch, 'server.cjs'),
      fixture = path.join(scratch, 'fixture.cjs'),
      configuration = path.join(scratch, 'session.json')
    await build({
      ...common,
      stdin: {
        contents: `export {createAuthorityServer} from './@openarcanum/agate/src/server/authority/AuthorityServer'`,
        resolveDir: root,
        sourcefile: 'object-light-engine-server.ts',
      },
      outfile: serverBundle,
    })
    await build({
      ...common,
      stdin: {
        contents: `import AGate from './@openarcanum/agate/src/AGate'; import PIXI from './@openarcanum/agate/src/client/libs/PIXI'; import {runObjectLightEnginePixels} from './@openarcanum/agate/tests/object-light-engine-pixels-fixture.cts'; export const runSmoke=(options:Parameters<typeof runObjectLightEnginePixels>[0])=>runObjectLightEnginePixels(options,{AGate,PIXI});`,
        resolveDir: root,
        sourcefile: 'object-light-engine-renderer.ts',
        loader: 'ts',
      },
      outfile: fixture,
    })
    server = require(serverBundle).createAuthorityServer({
      dataPath: directory,
      mapId: metadata.mapIds[0],
      checkpointPath,
      port: 0,
      tickMs: 50,
      allowPause: true,
    })
    const session = await server.start()
    token = session.ownerToken
    await fs.writeFile(
      configuration,
      JSON.stringify({
        dataPath: directory,
        outputPath: output,
        mapIds: metadata.mapIds,
        outboundId: metadata.outboundId,
        session: { url: session.url, token, protocolVersion: session.version, pid: process.pid },
      }),
      { flag: 'wx', mode: 0o600 },
    )
    const entry = path.join(scratch, 'electron-main.cjs')
    await fs.writeFile(
      entry,
      `const fs=require('node:fs'),path=require('node:path'),{app,BrowserWindow}=require('electron');
const fixture=process.argv[2],config=process.argv[3],software=process.argv.includes('--software-rendering');
app.setPath('userData',path.join(path.dirname(config),'electron-user-data'));
app.commandLine.appendSwitch('force-device-scale-factor','1');
app.commandLine.appendSwitch('js-flags','--max-old-space-size=512 --max-semi-space-size=8');
for(const flag of ['disable-gpu-vsync','disable-frame-rate-limit','disable-background-timer-throttling','disable-renderer-backgrounding','disable-backgrounding-occluded-windows'])app.commandLine.appendSwitch(flag);
if(software){app.commandLine.appendSwitch('use-gl','angle');app.commandLine.appendSwitch('use-angle','swiftshader');}
let done=false,win;const errors=[];const finish=(ok,renderer,error)=>{if(done)return;done=true;clearTimeout(timer);
process.stdout.write('AGATE_OBJECT_LIGHT_ENGINE '+JSON.stringify({ok,renderer,error,errors,electron:process.versions.electron,renderingMode:software?'swiftshader':'default'})+'\\n',()=>app.exit(ok?0:1));};
const timer=setTimeout(()=>finish(false,null,'Actual engine light smoke timed out'),90000);
app.whenReady().then(async()=>{win=new BrowserWindow({width:640,height:480,useContentSize:true,show:false,webPreferences:{nodeIntegration:true,contextIsolation:false,sandbox:false,webSecurity:true,backgroundThrottling:false}});
win.webContents.on('console-message',event=>{if(event.level==='error'&&errors.length<64)errors.push(event.message);});
win.webContents.on('render-process-gone',(_event,details)=>finish(false,null,'Renderer exited: '+details.reason));
await win.loadURL('data:text/html,<html><body style="margin:0"><canvas></canvas></body></html>');
const result=await win.webContents.executeJavaScript('require('+JSON.stringify(fixture)+').runSmoke(JSON.parse(require("node:fs").readFileSync('+JSON.stringify(config)+',"utf8")))');
if(software&&!/swiftshader/i.test(result.gpu))throw Error('Requested SwiftShader was not observed');finish(errors.length===0,result,null);
}).catch(error=>finish(false,null,error.stack||error.message));`,
      { flag: 'wx' },
    )
    const env = { ...process.env }
    delete env.ELECTRON_RUN_AS_NODE
    const childArgs = [entry, fixture, configuration, ...(options.software ? ['--software-rendering'] : [])]
    let stdout = '',
      stderr = '',
      bytes = 0
    const result = await new Promise<{ code: number | null; signal: NodeJS.Signals | null }>((resolve, reject) => {
      child = spawn(require('electron'), childArgs, { cwd: root, env, stdio: ['ignore', 'pipe', 'pipe'] })
      const stop = setTimeout(() => {
        child?.kill('SIGTERM')
        setTimeout(() => child?.kill('SIGKILL'), 3000).unref()
      }, 100000)
      const record = (data: Buffer, error: boolean) => {
        bytes += data.length
        if (bytes > 8 * 1024 * 1024) {
          child?.kill('SIGTERM')
          return
        }
        if (error) stderr += data.toString('utf8')
        else stdout += data.toString('utf8')
      }
      child.stdout!.on('data', data => record(data, false))
      child.stderr!.on('data', data => record(data, true))
      child.once('error', error => {
        clearTimeout(stop)
        reject(error)
      })
      child.once('exit', (code, signal) => {
        clearTimeout(stop)
        resolve({ code, signal })
      })
    })
    const redact = (value: string) => (token ? value.split(token).join('[redacted-session-token]') : value)
    await fs.writeFile(path.join(output, 'electron.log'), redact(stdout + '\n--- stderr ---\n' + stderr), {
      flag: 'wx',
    })
    const line = stdout.split('\n').find(line => line.startsWith('AGATE_OBJECT_LIGHT_ENGINE '))
    const renderer = line ? JSON.parse(redact(line.slice('AGATE_OBJECT_LIGHT_ENGINE '.length))) : null
    check(
      bytes <= 8 * 1024 * 1024 && result.code === 0 && result.signal === null && renderer?.ok === true,
      'Actual engine light GPU smoke failed; inspect its bounded electron.log',
    )
    const sourceAfter = sourcePath ? await inventory(sourcePath) : undefined
    check(JSON.stringify(sourceBefore) === JSON.stringify(sourceAfter), 'Supplied input data changed during smoke')
    await server.stop()
    check(server.stopped === true && server.timer == null, 'Authority teardown did not complete')
    const report = {
      ok: true,
      actualServer: true,
      serverStopped: true,
      renderer,
      input: sourceBefore ?? null,
      inputUnchanged: true,
      output: path.relative(root, output),
      sourceScope: options.data ? 'Fresh private copy of explicit input' : 'Fresh owned module writer output',
    }
    await fs.writeFile(path.join(output, 'report.json'), JSON.stringify(report, null, 2) + '\n', { flag: 'wx' })
    console.log('OBJECT_LIGHT_ENGINE_PIXELS ' + JSON.stringify(report))
  } finally {
    if (child?.pid && child.exitCode === null && child.signalCode === null) {
      const live = child
      await new Promise<void>((resolve, reject) => {
        const hard = setTimeout(() => live.kill('SIGKILL'), 3000)
        const failed = setTimeout(() => reject(Error('Owned Electron child did not terminate')), 6000)
        live.once('exit', () => {
          clearTimeout(hard)
          clearTimeout(failed)
          resolve()
        })
        live.kill('SIGTERM')
      })
    }
    if (server) await server.stop()
    if (sourcePath && sourceBefore)
      check(
        JSON.stringify(await inventory(sourcePath)) === JSON.stringify(sourceBefore),
        'Supplied input data guard failed during cleanup',
      )
    await fs.rm(scratch, { recursive: true, force: true })
  }
}
main().catch(error => {
  console.error(error instanceof Error ? error.message : String(error))
  process.exitCode = 1
})
