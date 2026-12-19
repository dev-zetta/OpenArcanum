import type { RenderingTestContext } from '@ember/test-helpers'
import { guiStore, installRuntime } from '../../helpers/gui-types'
import { createBrowserAGate } from '../../../app/lib/runtime'
import type { AGateRuntime } from '../../../app/types/runtime'
import type GuiWidget from '../../../app/pods/components/gui-widget/component'
import type GuiGauge from '../../../app/pods/components/gui-gauge/component'
import type { GuiSprite } from '../../../app/types/widgets'
import {
  readResourcesSnapshot,
  type ResourcesSnapshot,
} from '../../../@openarcanum/agate/src/client/ClientResourcesTypes'
import { module, test } from 'qunit'
import { setupRenderingTest } from 'ember-qunit'
import { render, click, clearRender, settled } from '@ember/test-helpers'
import { hbs } from 'ember-cli-htmlbars'

module('Integration | canonical self resource gauges', function (hooks) {
  setupRenderingTest(hooks)
  let previousRuntime: AGateRuntime | undefined
  hooks.beforeEach(function () {
    previousRuntime = globalThis.AGate
  })
  hooks.afterEach(function () {
    globalThis.AGate = previousRuntime
  })

  function resources(id = '0', hp = 17, maxHp = 30, ft = 24, maxFt = 30): ResourcesSnapshot {
    const result = readResourcesSnapshot({
      epoch: 1,
      clockMs: 0,
      sequence: 0,
      actors: [
        {
          id: 'nearby',
          hitPoints: 99,
          maxHitPoints: 100,
          fatiguePoints: 99,
          maxFatigue: 100,
          life: 'conscious',
          profile: 'original-npc82-68',
          healthSequence: 0,
          fatigueSequence: 0,
        },
        {
          id,
          hitPoints: hp,
          maxHitPoints: maxHp,
          fatiguePoints: ft,
          maxFatigue: maxFt,
          life: hp < 1 ? 'dead' : ft < 1 ? 'unconscious' : 'conscious',
          profile: 'original-pc64',
          healthSequence: 0,
          fatigueSequence: 0,
        },
      ],
    })
    if (!result) throw new Error('Missing resource fixture')
    return result
  }

  function fixture(context: RenderingTestContext, initial: ResourcesSnapshot | null = resources()) {
    const listeners = new Set<(state: ResourcesSnapshot | null) => void>()
    const roots = new Map<string, GuiWidget>()
    const art: GuiSprite = {
      attachToElement() {},
      detachFromElement() {},
      getFrame: () => ({ left: 0, top: 0, width: 20, height: 100 }),
      getLastFrame: () => ({ left: 0, top: 0, width: 20, height: 100 }),
      getFrameCount: () => 2,
      hasFrame: index => index === 0 || index === 1,
    }
    const replacementArt: GuiSprite = { ...art, getLastFrame: () => ({ left: 20, top: 0, width: 20, height: 100 }) }
    const client = {
      player: { id: '0' },
      resourceState: initial,
      events: {
        on(name: string, callback: (state: ResourcesSnapshot | null) => void) {
          if (name === 'Player:ResourcesUpdated') listeners.add(callback)
        },
        off(name: string, callback: (state: ResourcesSnapshot | null) => void) {
          if (name === 'Player:ResourcesUpdated') listeners.delete(callback)
        },
      },
      guiManager: {
        addWidget(widget: GuiWidget) {
          roots.set(widget.getId(), widget)
        },
        findWidget(id: string, children = roots): GuiWidget | undefined {
          const found = children.get(id)
          if (found) return found
          for (const widget of children.values()) {
            const child = this.findWidget(id, widget.children)
            if (child) return child
          }
          return undefined
        },
        getSprite(key: string) {
          return key === 'replacement' ? replacementArt : art
        },
      },
      listenUI() {},
      emitUI() {},
    }
    installRuntime({ Utils: Object.create(createBrowserAGate({}).Utils), engine: { client } })
    const store = guiStore(context.owner)
    const root = store.createRecord('gui-widget', { id: 'bottomWin', name: 'bottomWin', type: 'group' })
    // The real authored definition inserts each gauge before its point label.
    for (const [bar, points] of [
      ['healthBar', 'healthPoints'],
      ['fatigueBar', 'fatiguePoints'],
    ]) {
      store.createRecord('gui-widget', {
        id: `bottomWin.${bar}`,
        name: bar,
        type: 'gauge',
        parent: root,
        sprite: 'vial',
        value: 100,
        animation: { duration: 1000, repeat: -1 },
        options: { min: 0, max: 100, orientation: 'vertical', placeholder: points },
      })
      store.createRecord('gui-widget', {
        id: `bottomWin.${points}`,
        name: points,
        type: 'text',
        parent: root,
        value: 100,
      })
    }
    const dialogue = store.createRecord('gui-widget', {
      id: 'bottomWin.healthPoints2',
      name: 'healthPoints2',
      type: 'text',
      parent: root,
      value: 0,
    })
    context.set('root', root)
    const widget = (name: string) => client.guiManager.findWidget(name)!
    const gauge = (name: string) => widget(name) as GuiGauge
    const emit = (state: ResourcesSnapshot | null) => {
      client.resourceState = state
      for (const callback of listeners) callback(state)
    }
    return { client, listeners, root, dialogue, widget, gauge, emit }
  }

  test('canonical self snapshot replays after widget creation with point labels and ratio fills', async function (this: RenderingTestContext, assert) {
    const q = fixture(this)
    await render(hbs`<GuiGroup @widget={{this.root}} />`)
    assert.strictEqual(q.listeners.size, 2, 'only the two self gauges subscribe')
    assert.dom(q.widget('healthPoints').element).hasText('17', 'HP label shows points, not the fill percentage')
    assert.dom(q.widget('fatiguePoints').element).hasText('24')
    assert.true(Math.abs(q.gauge('healthBar').getValue() - (17 / 30) * 100) < 0.000001)
    assert.strictEqual(q.gauge('fatigueBar').getValue(), 80)
    assert.true(
      Math.abs(
        parseFloat((q.gauge('healthBar').element as HTMLElement).style.backgroundPositionY) - (100 - (17 / 30) * 100),
      ) < 0.001,
    )
    assert.strictEqual((q.gauge('fatigueBar').element as HTMLElement).style.backgroundPositionY, '20px')
    assert.strictEqual(q.dialogue.value, 0, 'the separately scoped dialogue-target display is untouched')
    await click(q.gauge('healthBar').element!)
    await click(q.gauge('fatigueBar').element!)
    assert.dom(q.widget('healthPoints').element).hasText('17')
    assert.dom(q.widget('fatiguePoints').element).hasText('24')
    assert.strictEqual(q.gauge('fatigueBar').getValue(), 80, 'clicking a canonical vial does not run demo mutation')
  })

  test('resource events update canonical points and maxima, and unknown readings never display full defaults', async function (this: RenderingTestContext, assert) {
    const q = fixture(this)
    await render(hbs`<GuiGroup @widget={{this.root}} />`)
    q.emit(resources('0', 7, 40, -2, 50))
    await settled()
    assert.dom(q.widget('healthPoints').element).hasText('7')
    assert
      .dom(q.widget('fatiguePoints').element)
      .hasText('-2', 'native negative fatigue is displayed without inventing zero points')
    assert.strictEqual(q.gauge('healthBar').getValue(), 17.5)
    assert.strictEqual(q.gauge('fatigueBar').getValue(), 0, 'negative points clamp only the fill')
    q.emit(resources('0', 40, 40, 50, 50))
    await settled()
    assert.dom(q.widget('healthPoints').element).hasText('40')
    assert.strictEqual(q.gauge('healthBar').getValue(), 100)
    q.emit(resources('someone-else'))
    await settled()
    assert.dom(q.widget('healthPoints').element).hasText('—', 'a nearby actor is never substituted for self')
    assert.strictEqual(q.gauge('healthBar').getValue(), 0)
    q.emit(null)
    await settled()
    assert.dom(q.widget('fatiguePoints').element).hasText('—')
    q.emit(resources('0', 5, 0, 6, 0))
    await settled()
    assert.dom(q.widget('healthPoints').element).hasText('5')
    assert.strictEqual(q.gauge('healthBar').getValue(), 0, 'zero maxima do not produce a nonfinite ratio')
  })

  test('authored infinite vial animations stay bounded across resource renders and are cancelled on replacement and teardown', async function (this: RenderingTestContext, assert) {
    const q = fixture(this)
    await render(hbs`<GuiGroup @widget={{this.root}} />`)
    const health = q.gauge('healthBar'),
      fatigue = q.gauge('fatigueBar')
    const healthElement = health.element!,
      fatigueElement = fatigue.element!
    const firstHealth = healthElement.getAnimations()[0],
      firstFatigue = fatigueElement.getAnimations()[0]
    assert.strictEqual(
      healthElement.getAnimations().length,
      1,
      'the authored repeat:-1 creates one actual DOM animation',
    )
    assert.strictEqual(fatigueElement.getAnimations().length, 1)
    assert.strictEqual(firstHealth.effect!.getTiming().duration, 1000)
    assert.strictEqual(firstHealth.effect!.getTiming().iterations, Infinity)
    for (let index = 0; index < 16; index++) {
      q.emit(resources())
      await settled()
    }
    assert.true(
      healthElement.getAnimations()[0] === firstHealth,
      'identical canonical snapshots retain the original animation',
    )
    assert.strictEqual(healthElement.getAnimations().length, 1)
    for (let index = 0; index < 12; index++) {
      q.emit(resources('0', index + 1, 30, index + 2, 30))
      await settled()
    }
    assert.dom(q.widget('healthPoints').element).hasText('12')
    assert.dom(q.widget('fatiguePoints').element).hasText('13')
    assert.true(
      healthElement.getAnimations()[0] === firstHealth,
      'changed points rerender without starting another background animation',
    )
    assert.true(fatigueElement.getAnimations()[0] === firstFatigue)
    assert.strictEqual(healthElement.getAnimations().length, 1)
    assert.strictEqual(fatigueElement.getAnimations().length, 1)

    const options = { duration: 600, repeat: -1 }
    health.widget.set('animation', options)
    health.rerender()
    await settled()
    const configured = healthElement.getAnimations()[0]
    assert.strictEqual(
      firstHealth.playState,
      'idle',
      'replacing the authored configuration cancels its previous animation',
    )
    assert.true(configured !== firstHealth)
    assert.strictEqual(healthElement.getAnimations().length, 1)
    assert.strictEqual(configured.effect!.getTiming().duration, 600)
    options.duration = 800
    health.rerender()
    await settled()
    const retimed = healthElement.getAnimations()[0]
    assert.strictEqual(
      configured.playState,
      'idle',
      'timing changes on the same configuration also replace the animation',
    )
    assert.strictEqual(retimed.effect!.getTiming().duration, 800)
    assert.strictEqual(healthElement.getAnimations().length, 1)

    health.setSprite('replacement')
    health.rerender()
    await settled()
    const reskinned = healthElement.getAnimations()[0]
    assert.strictEqual(retimed.playState, 'idle', 'a different real sprite cancels the previous background animation')
    assert.true(reskinned !== retimed)
    assert.strictEqual(healthElement.getAnimations().length, 1)
    health.widget.set('animation', null)
    health.rerender()
    await settled()
    assert.strictEqual(reskinned.playState, 'idle')
    assert.strictEqual(healthElement.getAnimations().length, 0, 'removing the authored animation leaves none active')
    await clearRender()
    assert.strictEqual(firstFatigue.playState, 'idle', 'teardown cancels the retained infinite animation')
    assert.strictEqual(fatigueElement.getAnimations().length, 0)
    assert.strictEqual(q.listeners.size, 0)
  })

  test('teardown revokes resource listeners and a new widget session replays its own controlled actor', async function (this: RenderingTestContext, assert) {
    const q = fixture(this)
    await render(hbs`<GuiGroup @widget={{this.root}} />`)
    const callbacks = [...q.listeners],
      oldHealth = q.gauge('healthBar').widget
    await clearRender()
    assert.strictEqual(q.listeners.size, 0)
    for (const callback of callbacks) callback(resources('0', 1, 30, 1, 30))
    await settled()
    assert.true(
      Math.abs(Number(oldHealth.value) - (17 / 30) * 100) < 0.000001,
      'late callbacks cannot mutate detached widget records',
    )
    q.client.player = { id: 'saved-self' }
    q.client.resourceState = resources('saved-self', 5, 20, 3, 12)
    await render(hbs`<GuiGroup @widget={{this.root}} />`)
    assert.dom(q.widget('healthPoints').element).hasText('5')
    assert.dom(q.widget('fatiguePoints').element).hasText('3')
    assert.strictEqual(q.gauge('healthBar').getValue(), 25)
    assert.strictEqual(q.gauge('fatigueBar').getValue(), 25)
    assert.strictEqual(q.listeners.size, 2, 'the new session owns exactly its live subscriptions')
  })
})
