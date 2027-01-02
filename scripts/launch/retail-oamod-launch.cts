#!/usr/bin/env node
'use strict'

const path = require('node:path') as typeof import('node:path')
process.env.OPENARCANUM_DATA_PATH =
  process.env.OPENARCANUM_DATA_PATH || path.resolve(__dirname, '../..', 'local-data', 'modules', 'arcanum-1074')
delete process.env.OPENARCANUM_MODULE
require('./electron-launch.cts')
