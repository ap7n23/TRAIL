/**
 * RouteController
 * Handles route plotting interaction (click-to-add), and mode toggles.
 * Does NOT render (RouteView renders from RouteModel.routeChanged).
 */
import EventEmitter from '../utils/eventemitter.js';

class RouteController extends EventEmitter {
    constructor(mapView, routeModel) {
        super();
        this.mapView = mapView;
        this.routeModel = routeModel;
        this.viewer = mapView.viewer;
        this.scene = this.viewer.scene;
        this.camera = this.viewer.camera;
        this.globe = this.scene.globe;
        this.controller = this.scene.screenSpaceCameraController;

        this.isPlotting = false;
        this.isMovingMap = false;
        this._clickHandler = null;
    }

    startPlotting() {
        if (this.isPlotting) return;
        this.isPlotting = true;
        this.isMovingMap = false;
        this.setCameraControls(false);
        this._createClickHandler();
        this.emit('plottingStarted');
    }

    /**
     * Turn move-map mode on/off while plotting.
     * IMPORTANT: does NOT stop plotting or destroy handlers.
     */
    setMoveMapMode(isMoving) {
        if (!this.isPlotting) return;
        this.isMovingMap = !!isMoving;
        // When moving map: camera controls ON
        // When plotting: camera controls OFF
        this.setCameraControls(this.isMovingMap);
        this.emit('moveMapToggled', this.isMovingMap);
    }

    toggleMoveMapMode() {
        this.setMoveMapMode(!this.isMovingMap);
    }

    _createClickHandler() {
        this.destroyClickHandler();
        this._clickHandler = new Cesium.ScreenSpaceEventHandler(this.scene.canvas);

        this._clickHandler.setInputAction(async (click) => {
            if (!this.isPlotting || this.isMovingMap) return;

            const ray = this.camera.getPickRay(click.position);
            const cartesian = this.globe.pick(ray, this.scene);
            
            if (cartesian) {
                await this.addWaypoint(cartesian);
            }
        }, Cesium.ScreenSpaceEventType.LEFT_CLICK);
    }

    /** Add a waypoint to the MODEL only - with real terrain height */
    async addWaypoint(cartesian) {
        const c = Cesium.Cartographic.fromCartesian(cartesian);
        const lon = Cesium.Math.toDegrees(c.longitude);
        const lat = Cesium.Math.toDegrees(c.latitude);
        
        // Sample real terrain height (even if display terrain is flat)
        let height = c.height;
        try {
            const realHeight = await this.mapView.sampleTerrainHeight(lon, lat);
            if (realHeight !== undefined && realHeight !== null) {
                height = realHeight;
            }
        } catch (error) {
            console.warn('[RouteController] Failed to sample terrain height, using cartographic height:', error);
        }

        const position = {
            longitude: lon,
            latitude: lat,
            height: height
        };

        const wp = this.routeModel.addWaypoint(position); // model emits routeChanged
        this.emit('waypointAdded', wp);
    }

    finishRoute() {
        const waypoints = this.routeModel.getWaypoints();
        if (waypoints.length === 0) return;
        this.stopPlotting();
        this.emit('routeFinished', waypoints);
    }

    deleteRoute() {
        this.routeModel.clearRoute(); // model emits routeChanged([])
        this.stopPlotting();
        this.emit('routeDeleted');
    }

    stopPlotting() {
        if (!this.isPlotting && !this._clickHandler) return;
        this.isPlotting = false;
        this.isMovingMap = false;
        this.setCameraControls(true);
        this.destroyClickHandler();
        this.emit('plottingStopped');
    }

    setCameraControls(enabled) {
        this.controller.enableRotate = enabled;
        this.controller.enableTranslate = enabled;
        this.controller.enableZoom = enabled;
        this.controller.enableTilt = enabled;
        this.controller.enableLook = enabled;
    }

    destroyClickHandler() {
        if (this._clickHandler) {
            this._clickHandler.destroy();
            this._clickHandler = null;
        }
    }
}

export default RouteController;