#!/usr/bin/env node
'use strict'

// Select this reviewed, bundled module without loading arbitrary content paths.
process.env.OPENARCANUM_MODULE = 'perception-workshop'
require('./electron-launch.cts')
