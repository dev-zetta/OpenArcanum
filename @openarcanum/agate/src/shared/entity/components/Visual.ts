export interface VisualClass {
  type?: string
  sprite?: import('../../../client/Sprite').default | null
  iso?: { x: number; y: number; z: number }
  name?: string | number
  category?: string
  subcat?: string | number
  number?: number
  race?: string
  gender?: string
  armor?: string
  shield?: string
  weapon?: string
  animation?: string
  version?: number
  side?: number
  stage?: string | number
  frame?: number
  rotation?: number
  /** Historical converted palette hint. Legacy atlases still display slot 0;
   * atlases declaring paletteSlots honor this original slot ID. Roof variant
   * bookkeeping and the global tile atlas remain separate. */
  variant?: number
  /** Explicit original palette slot 0..3, overriding variant. Nonzero slots
   * require an atlas paletteSlots declaration; roofs/tiles currently use 0. */
  palette?: number
  /** Resolved source-art projection. Explicit gender is honored; no fields are
   * decoded or corrected at runtime. Legacy descriptors omit this marker. */
  artIdentityVersion?: 1
  /** Explicit converter-resolved source atlas. Restricted to Original/...;
   * independent of lossy legacy resource-category spelling. */
  resourcePath?: string
  [key: string]: unknown
}
export interface VisualRender {
  alpha?: number
  color?: string | number
  scale?: string | number
  flags: Flags
}
export interface VisualLight {
  color?: string | number
  flags?: string[] | number
  aid?: number
  radius?: number
  [key: string]: unknown
}
export interface VisualArtIds {
  normal?: number
  destroyed?: number
  shadow?: number
}
export interface VisualOverlays {
  fore?: Array<{ slot: number; value: number }>
  back?: Array<{ slot: number; value: number }>
  underlay?: Array<{ slot: number; value: number }>
  lightFlags?: Array<{ slot: number; value: number }>
  lightAid?: Array<{ slot: number; value: number }>
  lightColor?: Array<{ slot: number; value: number }>
}
import Component from './Component'
import Flags from '../../Flags'

export default class Visual extends Component {
  declare classes: Record<string, VisualClass> & { current: VisualClass }
  declare render: VisualRender
  declare light: VisualLight
  declare artIds?: VisualArtIds
  declare overlays?: VisualOverlays

  constructor() {
    super()

    this.render = { flags: new Flags() }
    this.classes = { current: {} }
  }

  /**
   *
   * @returns {null}
   */
  getCurrent() {
    if (!this.classes) {
      return null
    }

    return this.classes.current
  }

  init(params: { entity: import('../Entity').default }) {
    super.init(params)
  }
}
