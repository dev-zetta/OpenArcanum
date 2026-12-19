// SPDX-License-Identifier: GPL-3.0-or-later
import Engine, { assertScriptHostEventDispatch, type ScriptSnapshot } from '../../shared/scripting/ScriptEngine'
import type { ScriptNewspaperEvent, ScriptTransactionDraft } from '../../shared/scripting/ScriptApi'
import Campaign from './OriginalCampaignState'
import Calendar, { ORIGINAL_DAY_MILLISECONDS } from './OriginalCalendar'
import { assertOriginalNewspaperContent, type OriginalNewspaperContent } from './OriginalNewspaperContent'

const current = Campaign.prototype.newspaperQueue,
  publish = Campaign.prototype.publishNewspaper,
  calendarSnapshot = Calendar.prototype.snapshot
const event: ScriptNewspaperEvent = Object.freeze({ kind: 'original-newspaper', nativeType: 27, holderId: null })
/** World-owned TimeEvent27 service. It uses the existing authoritative saved
 * game-time queue, independently of actor movement and animation slot banks. */
export default class AuthorityOriginalNewspapers {
  #closed = false
  constructor(
    readonly content: OriginalNewspaperContent,
    readonly engine: Engine,
    readonly campaign: Campaign,
    readonly calendar: Calendar,
  ) {
    assertOriginalNewspaperContent(content)
    if (
      !(engine instanceof Engine) ||
      engine.randomProfile !== 'original-lcg15-v1' ||
      !(campaign instanceof Campaign) ||
      !(calendar instanceof Calendar) ||
      calendar.content.identity !== content.calendarIdentity
    )
      throw Error('Newspapers require their actual native-RNG campaign, engine and calendar')
  }
  #live(draft?: ScriptTransactionDraft): void {
    if (this.#closed) throw Error('Newspaper owner disposed')
    if (draft) this.engine.assertDraft(draft)
  }
  initialize(draft: ScriptTransactionDraft): void {
    this.#live(draft)
    if (draft.gameClockMs() !== 0 || calendarSnapshot.call(this.calendar).clockGameMs !== 0)
      throw Error('Newspaper startup requires a fresh module clock')
    // Native5414CB uses the configured start hour (45AD70), not a later clock.
    const delay = ORIGINAL_DAY_MILLISECONDS - this.calendar.content.startHour * 3600000
    draft.enqueueHostEvent(event, delay || 1)
  }
  dispatch(selected: Readonly<ScriptNewspaperEvent>, draft: ScriptTransactionDraft): void {
    this.#live(draft)
    assertScriptHostEventDispatch(this.engine, draft, selected)
    draft.guard(() => {
      if (selected.kind !== event.kind || selected.nativeType !== 27 || selected.holderId !== null)
        throw Error('Actual global newspaper event required')
      const before = current.call(this.campaign, draft),
        generic =
          before.count === 5
            ? this.content.genericArticles[draft.random(0, this.content.genericArticles.length - 1)]!
            : undefined
      publish.call(this.campaign, generic, draft)
      // Late dispatch schedules from actual current game time, with no catchup
      // loop or drift back to the original planned deadline.
      draft.enqueueHostEvent(event, ORIGINAL_DAY_MILLISECONDS)
    })
  }
  validateQueue(image: Pick<ScriptSnapshot, 'clockMs' | 'scheduled'>): void {
    this.#live()
    const calls = image.scheduled.filter(call => call.event?.kind === event.kind)
    if (
      calls.length !== 1 ||
      calls[0]!.event!.holderId !== null ||
      calls[0]!.dueMs <= image.clockMs ||
      calls[0]!.dueMs > image.clockMs + ORIGINAL_DAY_MILLISECONDS
    )
      throw Error('Newspaper checkpoint requires its one pending bounded world event')
  }
  validateFinalizingQueue(draft: ScriptTransactionDraft): void {
    this.#live()
    this.engine.assertFinalizingDraft(draft)
    const image = this.engine.readFinalizingNewspaperEvents(draft)
    this.validateQueue({ clockMs: image.clockMs, scheduled: image.events })
  }
  dispose(): void {
    this.#closed = true
  }
}
