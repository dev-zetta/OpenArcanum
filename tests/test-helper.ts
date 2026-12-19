import 'ember-testing'
import 'qunit/qunit/qunit.css'
import Application from '../app/app'
import config from 'open-arcanum/config/environment'
import { setApplication } from '@ember/test-helpers'
import { start as qunitStart, setupEmberOnerrorValidation } from 'ember-qunit'
import { setup } from 'qunit-dom'
import * as QUnit from 'qunit'
import type { DesktopBridge, QUnitFailureRecord, QUnitTestCounts } from '../ember-electron/desktop-contracts.cjs'

export function start(discoveredModuleCount: number) {
  if (discoveredModuleCount === 0) throw new Error('No application test modules were discovered')
  setApplication(Application.create({ ...config.APP }))
  setup(QUnit.assert)
  setupEmberOnerrorValidation()
  const desktop = globalThis.openArcanumDesktop as DesktopBridge | undefined
  if (desktop?.reportUiTestsDone) {
    const failures: QUnitFailureRecord[] = []
    let testCounts: QUnitTestCounts | null = null
    const qunitEvents = QUnit as unknown as {
      on(event: 'runEnd', callback: (details: { testCounts: QUnitTestCounts }) => void): void
    }
    qunitEvents.on('runEnd', details => {
      testCounts = { ...details.testCounts }
    })
    QUnit.log(details => {
      if (!details.result && failures.length < 100) {
        failures.push({
          test: details.name ? String(details.name) : null,
          module: details.module ? String(details.module) : null,
          message: String(details.message || 'Failed assertion'),
          actual: String(details.actual),
          expected: String(details.expected),
          source: details.source ? String(details.source) : null,
        })
      }
    })
    QUnit.done(details => {
      desktop.reportUiTestsDone!({
        qunit: {
          passed: details.passed,
          failed: details.failed,
          total: details.total,
          runtime: details.runtime,
          testCounts,
          failures,
        },
        hasAGate: Boolean(globalThis.AGate),
        title: document.title,
        location: window.location.href,
      })
    })
  }
  qunitStart()
}
