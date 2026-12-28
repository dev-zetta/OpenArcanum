import Component from './Component'
import Location from '../../Location'
import WaypointList from '../WaypointList'
import Waypoint from '../Waypoint'

export default class Npc extends Component {
  /** Original numeric AI packet reference; authored profiles use a separate ID. */
  declare aiData?: number
  declare aiProfile?: string
  /** Original shared substitute-stock handle, independent of owned inventory. */
  declare substituteInventoryId?: string | null
  declare expWorth: number
  declare expPool: number
  declare waypointCurrent: number
  declare standpointDay: Location
  declare standpointNight: Location
  declare origin: string
  declare faction: string
  declare priceMul: string
  declare reactionBase: number
  declare socialClass: string
  declare wait: unknown
  declare generatorData: string
  declare damage?: number[]
  declare waypoints: WaypointList
  declare currentWaypoint: number | null | undefined

  /**
   *
   */
  constructor() {
    super()
    this.waypoints = new WaypointList()

    this.standpointDay = new Location()
    this.standpointNight = new Location()
  }

  init(params: { entity: import('../Entity').default }) {
    super.init(params)

    // Components are pooled. An instance-only profile must not opt the next
    // occupant into AI when its data/prototype declares no profile.
    delete this.aiProfile
    delete this.aiData
    delete this.substituteInventoryId
    this.currentWaypoint = null
    //this.waypoints.clear
  }
}
