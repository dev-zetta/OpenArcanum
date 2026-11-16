import Component from './Component'

export default class Portal extends Component {
  declare lockDifficulty: number
  // Original obj_f_portal_key_id / obj_f_portal_notify_npc are int32 fields.
  // notifyNPC selects an internal NPC NAME, rather than an object handle.
  declare keyID: number
  declare notifyNPC: number


  /**
   *
   */
  constructor() {
    super()
  }

  init(params: { entity: import("../Entity").default }) {
    super.init(params)
  }
}
