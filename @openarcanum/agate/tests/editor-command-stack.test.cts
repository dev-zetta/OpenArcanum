// SPDX-License-Identifier: GPL-3.0-or-later
const assert: typeof import('node:assert/strict') = require('node:assert/strict')
const { test } = require('node:test') as typeof import('node:test')
const path = require('node:path') as typeof import('node:path')
const { EditorCommandStack } = require(
  path.join(__dirname, '../src/client/editor/EditorCommandStack.ts'),
) as typeof import('../src/client/editor/EditorCommandStack')

test('EditorCommandStack supports execute, undo, redo, and dirty tracking', () => {
  const stack = new EditorCommandStack(20)
  let value = 0

  stack.execute({
    id: 'c1',
    label: 'Set 10',
    dirtyPaths: ['MapA/Sector/0/0/Sector.json'],
    execute: () => {
      value = 10
    },
    undo: () => {
      value = 0
    },
  })

  assert.equal(value, 10)
  assert.equal(stack.canUndo, true)
  assert.equal(stack.canRedo, false)
  assert.equal(stack.dirtyCount, 1)
  assert.deepEqual(stack.getDirtyPaths(), ['MapA/Sector/0/0/Sector.json'])

  const undone = stack.undo()
  assert.equal(undone?.label, 'Set 10')
  assert.equal(value, 0)
  assert.equal(stack.canUndo, false)
  assert.equal(stack.canRedo, true)

  const redone = stack.redo()
  assert.equal(redone?.label, 'Set 10')
  assert.equal(value, 10)
  assert.equal(stack.canUndo, true)
  assert.equal(stack.canRedo, false)

  stack.clearDirty()
  assert.equal(stack.dirtyCount, 0)
})
