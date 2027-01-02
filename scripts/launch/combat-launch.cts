#!/usr/bin/env node
// SPDX-License-Identifier: GPL-3.0-or-later
'use strict'

// Select the reviewed owned module without accepting arbitrary content paths.
process.env.OPENARCANUM_MODULE = 'combat-workshop'
require('./electron-launch.cts')
