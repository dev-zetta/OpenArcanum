import type { WidgetDefinition } from '../../../types/widgets'
import { setComponentTemplate } from '@ember/component'
import template from './layout.hbs'
/* global AGate */

import GuiWidget from '../gui-widget'

import { action } from '@ember/object'
import { scheduleOnce } from '@ember/runloop'

class GuiVideo extends GuiWidget {
  player?: HTMLVideoElement
  declare autoplay: boolean
  declare controls: boolean
  declare fluid: boolean
  declare language: string
  declare loop: boolean
  declare muted: boolean
  declare playbackRate: number
  declare poster: string
  declare src: string
  declare volume: number
  default: WidgetDefinition = {
    type: `video`,
    size: [300, 200],
  }

  setup = {
    autoplay: false,
    controls: true,
    fluid: true,
  }

  preload = `auto`

  /**
   * Properties which will be bound to the video.js player.
   *
   * @property playerAttributeBindings
   * @type Array
   * @private
   */
  playerAttributeBindings: (keyof GuiVideo & string)[] = [
    `autoplay`,
    `controls`,
    `fluid`,
    `language`,
    `loop`,
    `muted`,
    `playbackRate`,
    `poster`,
    `src`,
    `volume`,
  ]

  /**
   * Set up property bindings for each property defined in
   * `playerAttributeBindings`.
   *
   * @method setupPlayerAttributeBindings
   */
  setupPlayerAttributeBindings() {
    this.get(`playerAttributeBindings`).forEach(property => {
      this.bindPropertyToPlayer(property)
    })
  }

  /**
   * The set of video.js player events (and associated actions) to be set up
   * inside `didInsertElement`. If you need to respond to custom video.js
   * player events, such as those emitted by a plugin, you should do so by
   * calling `sendActionOnPlayerEvent` inside your `ready` handler.
   *
   * ```javascript
   * import Ember from 'ember';
   *
   * export default Ember.Controller.extend({
   *   actions: {
   *     ready(player, component) {
   *       component.sendActionOnPlayerEvent(player, 'actionName', 'eventName');
   *     }
   *   }
   * });
   * ```
   *
   * The above would send the `actionName` action in response to an `eventName`
   * event from the player.
   *
   * @property playerEvents
   * @type Object
   * @private
   */
  playerEvents: Record<string, string> = {
    abort: `abort`,
    canplay: `canplay`,
    canplaythrough: `canplaythrough`,
    durationchange: `durationchange`,
    emptied: `emptied`,
    ended: `ended`,
    error: `error`,
    loadeddata: `loadeddata`,
    loadedmetadata: `loadedmetadata`,
    loadstart: `loadstart`,
    pause: `pause`,
    play: `play`,
    playing: `playing`,
    progress: `progress`,
    ratechange: `ratechange`,
    resize: `resize`,
    seeked: `seeked`,
    seeking: `seeking`,
    stalled: `stalled`,
    suspend: `suspend`,
    timeupdate: `timeupdate`,
    useractive: `useractive`,
    userinactive: `userinactive`,
    volumechange: `volumechange`,
    waiting: `waiting`,
  }

  /*constructor() {
    super()
  }*/

  didReceiveAttrs() {
    super.didReceiveAttrs()

    this.set(`src`, this.getOption(`src`))
  }

  /**
   * Sets up a (one-way) binding for a property from this component to the
   * video.js player. If the property is changed, it will be propagated to the
   * video.js player (via `setPlayerProperty`).
   *
   * @method bindPropertyToPlayer
   * @param {Player} player the video.js player instance
   * @param {String} property the component property to bind
   * @param {String} playerProperty the video.js player property
   * @see {#setPlayerProperty}
   */
  bindPropertyToPlayer(property: keyof GuiVideo & string, playerProperty = property) {
    const observer = function (this: GuiVideo) {
      this.setPlayerProperty(playerProperty, this.get(property))
    }

    const scheduledObserver = function (this: GuiVideo) {
      scheduleOnce(`render`, this, observer)
    }

    this._addPlayerObserver(property, this, scheduledObserver)

    // Invoke the observer once to set the initial value on the player.
    observer.call(this)
  }

  /**
   * Initializes the video.js player, sets up event listeners defined in
   * `playerEvents`, and sends the `ready` action.
   *
   * @method didInsertElement
   */
  didInsertElement(): this {
    super.didInsertElement()

    const element = this.get(`element`)
    const video = element?.getElementsByClassName(`video-js`)[0] as HTMLVideoElement | undefined
    if (!video) return this

    this.player = video
    video.autoplay = Boolean(this.setup.autoplay)
    video.controls = Boolean(this.setup.controls)
    if (this.setup.fluid) {
      video.style.width = '100%'
      video.style.height = '100%'
    }

    const listeners: Array<[string, EventListener]> = []
    const playerEvents = this.get(`playerEvents`)
    if (playerEvents) {
      for (const key of Object.keys(playerEvents)) {
        const eventName = playerEvents[key]!
        const handler: EventListener = event => {
          const callback: unknown = Reflect.get(this, key)
          if (typeof callback === 'function') Reflect.apply(callback, this, [event])
        }
        video.addEventListener(eventName, handler)
        listeners.push([eventName, handler])
      }
    }

    this.one(`willDestroyElement`, () => {
      for (const [eventName, handler] of listeners) {
        video.removeEventListener(eventName, handler)
      }
      video.pause()
      video.removeAttribute('src')
      video.load()
      this.player = undefined
    })

    this.ready()

    return this
  }

  /**
   * Sets the value of a property on the native HTMLVideoElement player.
   */
  setPlayerProperty(playerProperty: string, value: unknown) {
    const video = this.player
    if (!video || value === undefined) return
    switch (playerProperty) {
      case 'autoplay':
      case 'controls':
      case 'loop':
      case 'muted':
        video[playerProperty] = Boolean(value)
        break
      case 'playbackRate':
      case 'volume':
        if (typeof value === 'number' && Number.isFinite(value)) video[playerProperty] = value
        break
      case 'poster':
      case 'src':
        if (typeof value === 'string') video[playerProperty] = value
        break
      case 'language':
        if (typeof value === 'string') video.lang = value
        break
      case 'fluid':
        video.style.width = value ? '100%' : ''
        video.style.height = value ? '100%' : ''
        break
    }
  }

  _addPlayerObserver(property: keyof GuiVideo & string, target: GuiVideo, observer: () => void) {
    if (this.isDestroying) {
      return
    }

    this.addObserver(property, target, observer)

    this.one(`willDestroyElement`, this, function (this: GuiVideo) {
      this.removeObserver(property, target, observer)
    })
  }

  click() {
    return false
  }

  @action
  ready(...args: unknown[]) {
    this.setupPlayerAttributeBindings()

    //this.player.start()
    //this.ready(player, component, ...args);
  }

  @action
  abort() {}

  @action
  canplay() {}

  @action
  canplaythrough() {}

  @action
  durationchange() {}

  @action
  emptied() {}

  @action
  ended() {}

  @action
  error() {}

  @action
  loadeddata() {}

  @action
  loadedmetadata() {}

  @action
  loadstart() {}

  @action
  pause() {}

  @action
  play() {}

  @action
  playing() {}

  @action
  progress() {}

  @action
  ratechange() {}

  @action
  resize() {}

  @action
  seeked() {}

  @action
  seeking() {}

  @action
  stalled() {}

  @action
  suspend() {}

  @action
  timeupdate() {}

  @action
  useractive() {}

  @action
  userinactive() {}

  @action
  volumechange() {}

  @action
  waiting() {}
}

setComponentTemplate(template, GuiVideo)
export default GuiVideo
