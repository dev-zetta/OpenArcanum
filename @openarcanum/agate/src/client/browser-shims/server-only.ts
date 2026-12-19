// SPDX-License-Identifier: GPL-3.0-or-later
function disabled(name: string): never {
  throw new Error(`${name} is not available in the isolated browser renderer`)
}

export const existsSync = () => false
export const readFile = () => disabled('fs.readFile')
export const writeFile = () => disabled('fs.writeFile')
export const readFileSync = () => disabled('fs.readFileSync')
export const realpathSync = () => disabled('fs.realpathSync')
export const statSync = () => disabled('fs.statSync')
export const promises = Object.freeze({
  readdir: () => disabled('fs.promises.readdir'),
  mkdir: () => disabled('fs.promises.mkdir'),
  writeFile: () => disabled('fs.promises.writeFile'),
})
export const fileSync = () => disabled('find.fileSync')
export const pool = () => ({ exec: () => disabled('workerpool.exec') })
export const createRequire = () => disabled('module.createRequire')

export class ServerDisabled {
  constructor() {
    disabled('ServerEngine')
  }
}

export default class DisabledModule {
  static existsSync = existsSync
  static readFile = readFile
  static writeFile = writeFile
  static readFileSync = readFileSync
  static realpathSync = realpathSync
  static statSync = statSync
  static promises = promises
  static fileSync = fileSync
  static pool = pool
  static createRequire = createRequire
  constructor() {
    disabled('Node-only runtime module')
  }
}
