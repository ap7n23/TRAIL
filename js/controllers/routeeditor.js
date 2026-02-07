import EventEmitter from "../utils/eventemitter.js";

class RouteEditor extends EventEmitter {
  constructor(viewer, routeModel) {
    super();
    this.viewer = viewer;  // to pick entities and read teh globe
    this.routeModel = routeModel; // to update waypoints

    this.enabled = false; // is editing mode active
    this.draggingId = null; // the id of the waypoint being dragged

    this.handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas); // cesium inpiut handler for mouse events

    viewer.scene.canvas.addEventListener('contextmenu', e => e.preventDefault()); // disable context menu so right click can be used

    // Mouse down event to start dragging a waypoint  
    this.handler.setInputAction(e => {
      if (!this.enabled) return; //if edititng not enable d do nothing

      const picked = viewer.scene.pick(e.position); // pick the entity under the mouse
      const waypointId = picked?.id?.properties?.waypointId?.getValue?.(); // get the waypoint info from the entity properties

      if (waypointId !=null) {
        this.draggingId = waypointId; // set the dragged id
        viewer.scene.screenSpaceCameraController.enableInputs = false; // disable camera movement while dragging
        this.emit('editStarted', waypointId); // emit event
      }
    }, Cesium.ScreenSpaceEventType.LEFT_DOWN);

    // Mouse move event to drag the waypoint
    this.handler.setInputAction(e => {
      if (!this.enabled || this.draggingId == null) return; // if not editing or not dragging do nothing
      
      const ray = viewer.camera.getPickRay(e.endPosition); //mouse psoition in pixesls

      const cartesian = viewer.scene.globe.pick(ray, viewer.scene);
      if (!cartesian) return; // if no valid position do nothing

      const c = Cesium.Cartographic.fromCartesian(cartesian);
      this.routeModel.moveWaypoint(this.draggingId, {
        longitude: Cesium.Math.toDegrees(c.longitude),
        latitude: Cesium.Math.toDegrees(c.latitude),
        height: c.height
      });  

      this.viewer.scene.requestRender();
    }, Cesium.ScreenSpaceEventType.MOUSE_MOVE);

    // Left Mouse up event to stop dragging
    this.handler.setInputAction(() => {
      if (!this.draggingId == null) return; // if not editing or not dragging do nothing

      this.draggingId = null; // clear the dragged id
      viewer.scene.screenSpaceCameraController.enableInputs = true; // re-enable camera movement
      this.emit('editEnded'); // emit event
    }, Cesium.ScreenSpaceEventType.LEFT_UP);


    // Right click to delete waypoint
    this.handler.setInputAction((e) => {
  if (!this.enabled) return;
  
  this.viewer.scene.render(); 
  
  const picked = viewer.scene.pick(e.position);
  if (!Cesium.defined(picked) || !picked.id) return;

  const waypointId = picked.id.properties?.waypointId?.getValue?.();
  if (waypointId == null) return;

  this.routeModel.removeWaypoint(waypointId);
  this.emit('waypointDeleted', waypointId);
  
  this.viewer.scene.requestRender(); 
  
}, Cesium.ScreenSpaceEventType.RIGHT_CLICK);

//Shift and clice handlerto insert waypoint
    this.handler.setInputAction((e) => {
      if (!this.enabled) return; // if not editing do nothing
      

      const ray = this.viewer.camera.getPickRay(e.position);
      const cartesian = this.viewer.scene.globe.pick(ray, this.viewer.scene);
      if (!cartesian) return; // if no valid position do nothing
      
      const c = Cesium.Cartographic.fromCartesian(cartesian);
      const position = {
        longitude: Cesium.Math.toDegrees(c.longitude),
        latitude: Cesium.Math.toDegrees(c.latitude),
        height: c.height
      };  
      
      const index = this._findInsertIndex(position);
      this.routeModel.insertWaypointAt(index, position); // insert at index
      this.emit('waypointInserted', index); // emit event

      this.viewer.scene.requestRender();

    }, Cesium.ScreenSpaceEventType.LEFT_CLICK, Cesium.KeyboardEventModifier.SHIFT);
  }


  //helper method to find insert index based on closest segment
  _findInsertIndex(position) {
    const waypoints = this.routeModel.getWaypoints();
    if (waypoints.length < 2) return waypoints.length; // if less than 2 waypoints insert at end

    const p = Cesium.Cartesian3.fromDegrees(
      position.longitude, position.latitude, position.height ?? 0
    );

    let minDist = Infinity;
    let insertIndex = waypoints.length;

    for (let i = 0; i < waypoints.length - 1; i++) {
      const a = Cesium.Cartesian3.fromDegrees(
        waypoints[i].longitude, waypoints[i].latitude, waypoints[i].height);
      const b = Cesium.Cartesian3.fromDegrees(
        waypoints[i + 1].longitude, waypoints[i + 1].latitude, waypoints[i + 1].height);
    

      const mid = Cesium.Cartesian3.midpoint(a, b, new Cesium.Cartesian3());
      const dist = Cesium.Cartesian3.distance(p, mid);

      if (dist < minDist) {
        minDist = dist;
        insertIndex = i + 1;
      } 
    }
  

    return insertIndex;
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    if (!enabled) {
      this.draggingId = null;
    this.viewer.scene.screenSpaceCameraController.enableInputs = true;
    }


  }


  destroy() {
    this.handler?.destroy();
  }
}

export default RouteEditor;
  
