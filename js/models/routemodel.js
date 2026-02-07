/**
 * 
 * RouteModel class to 
 * Stores and manage route waypoints
 *  */
import EventEmitter from '../utils/eventemitter.js';

let NEXT_ID = 1;

class RouteModel extends EventEmitter {
  constructor() {
    super();
    this.waypoints = [];
  }

  addWaypoint(position) {
    const wp = { id: NEXT_ID++, ...position };
    this.waypoints.push(wp);
    this.emit('routeChanged', this.waypoints);
    return wp;
  }

  moveWaypoint(id, position) {
    const wp = this.waypoints.find(w => w.id === id);
    if (!wp) return;
    Object.assign(wp, position);
    this.emit('routeChanged', this.waypoints);
  }

  insertWaypointAt(index, position) {
  const wp = { id: NEXT_ID++, ...position };
  this.waypoints.splice(index, 0, wp);
  this.emit('routeChanged', this.waypoints);
  return wp;
}



  removeWaypoint(id) {
    const before = this.waypoints.length;
    this.waypoints = this.waypoints.filter(w => w.id !== id);

    if (this.waypoints.length !== before) {
      this.emit('routeChanged', this.waypoints);
    }
  }

  clearRoute() {
    this.waypoints = [];
    this.emit('routeChanged', this.waypoints);
  }

  getWaypoints() {
    return this.waypoints;
  }
}

export default RouteModel;