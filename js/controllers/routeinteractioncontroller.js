class RouteInteractionController {
  constructor(viewer, routeModel) {
    this.viewer = viewer;
    this.routeModel = routeModel;
    this.draggedId = null;

    const handler = new Cesium.ScreenSpaceEventHandler(viewer.scene.canvas);

    handler.setInputAction(e => {
      const picked = viewer.scene.pick(e.position);
      if (picked?.id?.properties?.waypointId) {
        this.draggedId = picked.id.properties.waypointId.getValue();
        viewer.scene.screenSpaceCameraController.enableInputs = false;
      }
    }, Cesium.ScreenSpaceEventType.LEFT_DOWN);

    handler.setInputAction(e => {
      if (!this.draggedId) return;
      const ray = viewer.camera.getPickRay(e.endPosition);
      const cartesian = viewer.scene.globe.pick(ray, viewer.scene);
      if (!cartesian) return;

      const c = Cesium.Cartographic.fromCartesian(cartesian);
      this.routeModel.moveWaypoint(this.draggedId, {
        longitude: Cesium.Math.toDegrees(c.longitude),
        latitude: Cesium.Math.toDegrees(c.latitude),
        height: c.height
      });
    }, Cesium.ScreenSpaceEventType.MOUSE_MOVE);

    handler.setInputAction(() => {
      this.draggedId = null;
      viewer.scene.screenSpaceCameraController.enableInputs = true;
    }, Cesium.ScreenSpaceEventType.LEFT_UP);
  }
}