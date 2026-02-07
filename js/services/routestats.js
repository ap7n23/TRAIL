export default class RouteStatsService {
  constructor(options = {}) {
    this.speedKmh = options.speedKmh ?? 4;          // walking speed
    this.naismithMinsPer100m = options.naismithMinsPer100m ?? 10;
  }

  compute(waypoints) {
    if (!Array.isArray(waypoints) || waypoints.length < 2) {
      return { distanceM: 0, ascentM: 0, timeMinutes: 0 };
    }

    let distanceM = 0;
    let ascentM = 0;

    for (let i = 1; i < waypoints.length; i++) {
      const a = waypoints[i - 1];
      const b = waypoints[i];

      // Distance along ellipsoid surface (meters)
      const geodesic = new Cesium.EllipsoidGeodesic(
        Cesium.Cartographic.fromDegrees(a.longitude, a.latitude),
        Cesium.Cartographic.fromDegrees(b.longitude, b.latitude)
      );
      distanceM += geodesic.surfaceDistance;

      // Ascent only (ignore downhill)
      const dh = (b.height ?? 0) - (a.height ?? 0);
      if (dh > 0) ascentM += dh;
    }

    // Time: base from speed + Naismith ascent penalty
    const metersPerMinute = (this.speedKmh * 1000) / 60;
    const baseMinutes = distanceM / metersPerMinute;
    const climbMinutes = (ascentM / 100) * this.naismithMinsPer100m;

    return {
      distanceM,
      ascentM,
      timeMinutes: baseMinutes + climbMinutes
    };
  }
}