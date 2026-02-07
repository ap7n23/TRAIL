class RouteView {
  constructor(viewer) {
    this.viewer = viewer;
    this.markers = new Map();

    this.line = this.viewer.entities.add({
      polyline: {
        positions: [],
        width: 3,
        clampToGround: true
      }
    });
  }

  render(waypoints) {
    // Remove deleted markers
    for (const [id, entity] of this.markers) {
      if (!waypoints.find(w => w.id === id)) {
        this.viewer.entities.remove(entity);
        this.markers.delete(id);
      }
    }

    // Add / update markers
    waypoints.forEach(wp => {
      const position = Cesium.Cartesian3.fromDegrees(
        wp.longitude, wp.latitude, wp.height
      );

      if (!this.markers.has(wp.id)) {
        const entity = this.viewer.entities.add({
          position,
          point: { pixelSize: 10, color: Cesium.Color.RED },
          properties: { waypointId: wp.id }
        });
        this.markers.set(wp.id, entity);
      } else {
        this.markers.get(wp.id).position = position;
      }
    });

    // Update route line
    this.line.polyline.positions = waypoints.map(w =>
      Cesium.Cartesian3.fromDegrees(w.longitude, w.latitude, w.height)
    );
  }

  clear() {
    this.markers.forEach(e => this.viewer.entities.remove(e));
    this.markers.clear();
    this.line.polyline.positions = [];
  }
}

export default RouteView;