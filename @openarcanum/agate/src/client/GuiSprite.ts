interface GuiElement {
  css(properties: Record<string, string>): unknown
  addClass(name: string): unknown
  removeClass(name: string): unknown
}
import Utils from '../shared/misc/Utils'

export interface GuiSpriteFrame {
  readonly left: number
  readonly top: number
  readonly width: number
  readonly height: number
}

const DEFAULT_FRAME: GuiSpriteFrame = Object.freeze({ left: 0, top: 0, width: 32, height: 32 })

export default class Sprite {
  declare key: string
  declare type: 'src' | 'class' | 'atlas-url'
  declare url: string | null
  declare frames: GuiSpriteFrame[]

  constructor(key: string, json?: readonly GuiSpriteFrame[] | unknown[], assetUrl?: string) {
    this.key = key
    const parsedFrames: GuiSpriteFrame[] = Array.isArray(json)
      ? json.filter((f): f is GuiSpriteFrame =>
          Boolean(f && typeof f === 'object' && 'width' in f && 'height' in f),
        )
      : []

    if (assetUrl) {
      this.type = 'atlas-url'
      this.url = assetUrl
      this.frames = parsedFrames
    } else if (key.includes('://')) {
      this.type = 'src'
      this.url = key
      this.frames = parsedFrames
    } else {
      this.type = 'class'
      this.url = null
      this.frames = parsedFrames
    }
  }

  get className(): string {
    return Utils.kebabCase(this.key)
  }

  getFrame(index = 0): GuiSpriteFrame {
    return this.frames[index] ?? this.frames[0] ?? DEFAULT_FRAME
  }

  hasFrame(index: number): boolean {
    return index >= 0 && index < this.frames.length
  }

  getFrameCount(): number {
    return this.frames.length
  }

  getLastFrame(): GuiSpriteFrame {
    return this.frames[this.frames.length - 1] ?? DEFAULT_FRAME
  }

  static fromUrl(url: string, frames?: readonly GuiSpriteFrame[]): Sprite {
    return frames && frames.length > 0 ? new Sprite(url, frames, url) : new Sprite(url)
  }

  attachToElement(element: GuiElement): void {
    switch (this.type) {
      case 'atlas-url':
        element.css({
          backgroundImage: `url("${this.url}")`,
          backgroundRepeat: 'no-repeat',
          backgroundPosition: '0px 0px',
        })
        break
      case 'src':
        element.css({
          backgroundImage: `url("${this.key}")`,
          backgroundRepeat: 'no-repeat',
          backgroundPosition: 'center',
        })
        break
      case 'class':
        element.addClass(this.className)
        break
    }
  }

  detachFromElement(element: GuiElement): void {
    switch (this.type) {
      case 'atlas-url':
      case 'src':
        element.css({
          backgroundImage: '',
        })
        break
      case 'class':
        element.removeClass(this.className)
        break
    }
  }
}

