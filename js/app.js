// js/app.js
import config from './config/config.js';
import MapView from './views/mapview.js';
import UIView from './views/uiview.js';
import RouteModel from './models/routemodel.js';
import RouteController from './controllers/routecontroller.js';
import RouteView from './views/routeview.js';
import RouteStoreLocal from './services/routestorelocal.js';
import RouteEditor from './controllers/routeeditor.js';
import { createSlopeShadingStage } from './services/slopeshading.js';
import RouteStatsService from './services/routestats.js';
import RouteGpxService from './services/routegpxservice.js';
import { parseGpxToWaypoints } from './services/gpxparser.js';
import TestController from './controllers/testcontroller.js';
import { WelcomeView } from './views/WelcomeView.js';
import { AuthController } from './controllers/AuthController.js';
import { InstructionsView } from './views/InstructionsView.js';
import { assetPreloader } from './services/assetpreloader.js';
import StatusAlertService from './services/statusalertservice.js';

// Apply evaluation/development mode 
if (config.evaluationMode) {
    document.body.classList.add('evaluation-mode');
} else {
    document.body.classList.add('development-mode');
}

// Declare at top level so accessible in event listeners
let instructionsView;

if (config.skipLoginAndInstructions) {
    // Skip login/instructions - go straight to app
    document.addEventListener('DOMContentLoaded', () => {
        const app = new App();
        app.init();
    });
} else {
    // Normal flow with login and instructions
    const welcomeView = new WelcomeView();
    const authController = new AuthController(welcomeView);
    instructionsView = new InstructionsView();

    // Listen for successful login 
    document.addEventListener('userLoggedIn', (e) => {
        console.log(`User ${e.detail.username} logged in`);
        instructionsView.show();

        // Start preloading immediately while user reads instructions
        if (config.pathNetwork?.url) {
            console.log('[App] Starting background preload...');
            assetPreloader.startPreloadPathNetwork(config.pathNetwork.url)
                .catch(() => {
                    console.log('[App] Preload failed, will load on demand');
                });
        }
        welcomeView.hide();
    });

    // Listen for start evaluation button
    document.addEventListener('click', (e) => {
        if (e.target.id === 'start-evaluation-btn') {
            instructionsView.hide();
            const app = new App();
            app.init();
        }
    });
}

class App {
  constructor() {
    this.mapView = null;
    this.uiView = null;

    this.routeModel = null;
    this.routeView = null;
    this.routeController = null;
    this.routeEditor = null;

    this.routeStore = new RouteStoreLocal();
    this.routeStatsService = new RouteStatsService({ speedKmh: 4, naismithMinPer100m: 10 });
    this.routeGpxService = new RouteGpxService();
    this.statusAlertService = new StatusAlertService();

    this.testController = null;

    // interaction state
    this.routeMode = null; // 'plot' | 'edit' | null
    this.isMovingMap = false;

    // camera state
    this._saved3DCamera = null;
  }

  async init() {
    try {
      this.mapView = new MapView('cesiumContainer');
      this.uiView = new UIView();

      await this.mapView.initialize(config.cesiumToken, config.initialCamera, config.terrain);

      this.uiView.initialize();

      window.app = this;

      this.slopeStage = createSlopeShadingStage(this.mapView.viewer, { thresholdGrade: 0.30 });
      this.slopeStage.enabled = false;

      // route components
      this.routeModel = new RouteModel();
      this.routeView = new RouteView(this.mapView.viewer);
      this.routeController = new RouteController(this.mapView, this.routeModel, this.routeView);

      this.routeEditor = new RouteEditor(this.mapView.viewer, this.routeModel);
      this.routeEditor.setEnabled(false);

      // test controller
      const b = config.osImagery.bounds;
      const midpoint = { lon: (b.west + b.east) / 2, lat: (b.south + b.north) / 2 };

      this.testController = new TestController({
        app: this,
        mapView: this.mapView,
        uiView: this.uiView,
        routeController: this.routeController,
        routeModel: this.routeModel,
        routeView: this.routeView,
        routeEditor: this.routeEditor,
        osConfig: config.osImagery,
        midpoint,
        formsUrl: config.formsUrl,
        testConfig: config.testEvaluation,
      });

      this._wireEvents();

      this.uiView.hideRouteControls();
      this.uiView.setRouteStatsVisible(false);
      this.uiView.hideStatusAlert();
      this.uiView.saveGpxBtn.classList.add('hidden');

      if (config.evaluationMode) {
        this.testController.start();
        this.uiView.showStatusAlert('When you are ready to start the practice navigation please click the "Practice Navigation" button on the left.');
      }

    } catch (e) {
      console.error('[App] init failed:', e);
    }
  }

  /* =========================
     Event wiring
  ========================= */
  _wireEvents() {
    // view switching
    this.uiView.on('bingViewSelected', async () => {
      document.body.classList.remove('os-view');
      await this.loadBingView();
      this.uiView.setActiveButton('bing');
    });

    this.uiView.on('terrainViewSelected', async () => {
      document.body.classList.remove('os-view');
      await this.loadTerrainView();
      this.uiView.setActiveButton('terrain');
    });

    this.uiView.on('osViewSelected', async () => {
      document.body.classList.add('os-view');
      await this.loadOSView();
      this.uiView.setActiveButton('os');
    });

    this.uiView.on('os2DViewSelected', async () => {
      document.body.classList.add('os-view');
      await this.loadOS2DView();
      this.uiView.setActiveButton('os2d');
    });

    this.uiView.on('pathViewSelected', async () => {
      document.body.classList.remove('os-view');
      await this.loadPathView();
      this.uiView.setActiveButton('path');
    });

    // plot route (normal mode)
    this.uiView.on('plotRouteSelected', () => {
      this._enterPlotMode(true);
    });

    // GPX load
    this.uiView.on('loadGpxSelected', async (file) => {
      const gpxText = await file.text();
      const waypoints = parseGpxToWaypoints(gpxText);

      this.routeModel.clearRoute();
      waypoints.forEach(wp => this.routeModel.addWaypoint(wp));

      this._enterEditMode();

      this.uiView.showRouteControls();
      this.uiView.setRouteStatsVisible(waypoints.length > 1);
      this.uiView.showStatusAlert(`Loaded GPX: ${waypoints.length} points. Drag to edit.`);
    });

    // move map (blocked during edit mode)
    this.uiView.on('moveMapClicked', () => {
      if (this.routeMode === 'edit') {
        this.uiView.showStatusAlert(this.statusAlertService.getMoveMapDisabledInEditMessage());
        return;
      }

      this.isMovingMap = !this.isMovingMap;

      this.routeController.setMoveMapMode(this.isMovingMap);
      this.routeEditor.setEnabled(false);

      this.uiView.setMoveMapButton(this.isMovingMap);

      if (this.isMovingMap) {
        // Move map mode enabled
        this.uiView.showStatusAlert(this.statusAlertService.getMoveMapEnabledMessage());
      } else {
        // Returning to plot mode from move map
        const isPracticeMode = this.testController?.practiceMode;
        const isEvaluationMode = this.testController?.active && this.testController?.step >= 1;
        
        if (isPracticeMode) {
          this.uiView.showStatusAlert(this.statusAlertService.getPracticePlotStartMessage());
        } else if (isEvaluationMode) {
          this.uiView.showStatusAlert(
            this.statusAlertService.getEvaluationPlotMessage(this.testController.routeNumber)
          );
        }
      }
    });

    // edit route toggle
    this.uiView.on('editRouteClicked', () => {
      const isPracticeMode = this.testController?.practiceMode;
      const isEvaluationMode = this.testController?.active && this.testController?.step >= 1;
      
      if (this.routeMode === 'edit') {
        // Returning to plot mode from edit
        this._enterPlotMode(true);
        
        if (isPracticeMode) {
          // Practice zone - use practice message
          this.uiView.showStatusAlert(this.statusAlertService.getPracticePlotStartMessage());
        } else if (isEvaluationMode) {
          // Evaluation mode - use detailed evaluation message
          this.uiView.showStatusAlert(
            this.statusAlertService.getEvaluationPlotMessage(this.testController.routeNumber)
          );
        }
        return;
      }
      
      // Entering edit mode - same message for both
      this._enterEditMode();
      this.uiView.showStatusAlert(this.statusAlertService.getEditModeMessage());
    });
    // finish route
    this.uiView.on('finishRouteClicked', () => {
      this.routeController.finishRoute();
    });

    // save GPX
    this.uiView.on('saveGpxClicked', () => {
      const waypoints = this.routeModel.getWaypoints();
      if (!waypoints || waypoints.length < 2) {
        this.uiView.showStatusAlert(this.statusAlertService.getNotEnoughWaypointsMessage());
        return;
      }

      const gpx = this.routeGpxService.toGpx(waypoints, { name: 'My Route' });
      this.routeGpxService.downloadGpx(gpx, 'route.gpx');
      this.uiView.showStatusAlert('GPX downloaded');
    });

    // delete route
    this.uiView.on('deleteRouteClicked', () => {
      this.routeController.deleteRoute();
      this.uiView.showStatusAlert(this.statusAlertService.getRouteDeletedMessage());
    });

    // model -> render + stats
    this.routeModel.on('routeChanged', (waypoints) => {
      this.routeView.render(waypoints);

      const stats = this.routeStatsService.compute(waypoints);
      this.uiView.setRouteStatsVisible(waypoints.length > 1);
      this.uiView.renderRouteStats(stats);

      this.mapView.viewer.scene.requestRender(); 
    });

    // controller events
    this.routeController.on('routeDeleted', () => {
      this._resetRouteStateUI();
    });

    this.routeController.on('waypointAdded', (wp) => {
  // Restore appropriate message after adding waypoint (clears error messages)
      if (this.testController?.practiceMode) {
        this.uiView.showStatusAlert(this.statusAlertService.getPracticePlotStartMessage());
      } else if (this.testController?.active) {
        const message = this.testController.getCurrentContextMessage();
        if (message) {
          this.uiView.showStatusAlert(message);
        }
      }

      // Steep warning (only in evaluation mode on certain steps)
      if (this.testController?.isActive?.()) {
        const step = this.testController.step;
        if (step !== 2 && step !== 3) return;
      }

      this._warnIfLastLegTooSteepSimple(10);
    });

    this.routeController.on('routeFinished', (waypoints) => {
      if (this.testController && this.testController.practiceMode) {
        this.testController.onPracticeRouteFinished(waypoints);
        return;
      }
      
      if (this.testController && this.testController.isActive()) {
        this.testController.onRouteFinished(waypoints);
        return;
      }

      const gpx = this.routeGpxService.toGpx(waypoints, { name: 'My Route' });

      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      this.routeGpxService.downloadGpx(gpx, `route-${stamp}.gpx`);

      this.routeModel.clearRoute();
      this._resetRouteStateUI();

      this.uiView.showStatusAlert('GPX downloaded and route cleared.');
    });

    this.routeController.on('plottingStopped', () => {
      this.isMovingMap = false;
      this.uiView.setMoveMapButton(false);
    });

    // test panel
    this.uiView.on('startEvaluationClicked', () => {
      if (this.testController.practiceMode) {
        this.testController.onPracticeButton1Clicked();
      } else {
        this.testController.start();
      }
    });

    this.uiView.on('testPlotClicked', () => {
      if (this.testController.practiceMode) {
        this.testController.onPracticeButton2Clicked();
      } else {
        this.testController.onPlotClicked();
      }
    });
  }

  /* =========================
     Route mode helpers
  ========================= */
  _enterPlotMode(showStats) {
    this.routeMode = 'plot';
    this.isMovingMap = false;

    this.routeController.setMoveMapMode(false);
    this.routeController.setCameraControls(false);

    this.routeEditor.setEnabled(false);
    this.routeController.startPlotting();

    this.uiView.showRouteControls();
    this.uiView.setEditRouteButton(false);
    this.uiView.setMoveMapButton(false);
    this.uiView.setRouteStatsVisible(!!showStats);
  }

  _enterEditMode() {
    this.routeMode = 'edit';
    this.isMovingMap = false;

    this.routeController.setMoveMapMode(false);
    this.routeController.stopPlotting();

    this.routeEditor.setEnabled(true);
    this.routeController.setCameraControls(false);

    this.uiView.showRouteControls();
    this.uiView.setEditRouteButton(true);
    this.uiView.setMoveMapButton(false);
  }

  _resetRouteStateUI() {
    this.routeMode = null;
    this.isMovingMap = false;

    this.routeEditor.setEnabled(false);
    this.routeController.setMoveMapMode(false);
    this.routeController.setCameraControls(true);

    this.uiView.setEditRouteButton(false);
    this.uiView.setMoveMapButton(false);

    this.uiView.hideRouteControls();
    this.uiView.setRouteStatsVisible(false);
    this.uiView.hideStatusAlert();
  }

  /* =========================
     Camera state helpers
  ========================= */

  _capture3DCameraIfZoomed() {
    // in eval don't keep same 3d view
    if (config.evaluationMode) return;

    const cam = this.mapView.viewer.camera;
    const isTopDown = Math.abs(Cesium.Math.toDegrees(cam.pitch) + 90) < 1.0;
    if (isTopDown) return;

    if (this.mapView.isCameraZoomedIn()) {
      this._saved3DCamera = this.mapView.getCurrentCameraState();
    }
  }

  _restore3DCameraOrFlyDefault(duration = 3.0) {
    // in eval mode always fly to default view 
    if (config.evaluationMode) {
      this._saved3DCamera = null; 
      this.mapView.flyToLocation(config.lakeDistrictCamera, duration);
      return;
    }

    // Normal behaviour (keep camera across 3D views)
    if (this._saved3DCamera) {
      this.mapView.restoreCameraState(this._saved3DCamera);
      return;
    }

    this.mapView.flyToLocation(config.lakeDistrictCamera, duration);
  }

  _warnIfLastLegTooSteepSimple(maxDeg = 30) {
    const wps = this.routeModel.getWaypoints();
    if (!wps || wps.length < 2) {
      console.log('[WARN DEBUG] not enough waypoints');
      return;
    }

    const a = wps[wps.length - 2];
    const b = wps[wps.length - 1];

    const ca = Cesium.Cartographic.fromDegrees(a.longitude, a.latitude);
    const cb = Cesium.Cartographic.fromDegrees(b.longitude, b.latitude);

    const g = new Cesium.EllipsoidGeodesic(ca, cb);
    const horizontalM = g.surfaceDistance;

    if (!horizontalM || horizontalM < 0.01) return;

    const dh = (b.height ?? 0) - (a.height ?? 0);
    const deg = Cesium.Math.toDegrees(Math.atan2(Math.abs(dh), horizontalM));

    if (deg > maxDeg) {
      if (!config.evaluationMode) {
        this.uiView.showStatusAlert(`Steep leg: ${deg.toFixed(1)}° (> ${maxDeg}°)`);
      }
    }
  }

  /* =========================
     View loaders
  ========================= */

  async loadTerrainView() {
    this._capture3DCameraIfZoomed();

    this.mapView.showPathNetwork(false);

    await this.mapView.loadSatelliteImagery();

    this._restore3DCameraOrFlyDefault(3.0);
  }

  async loadBingView() {
    this._capture3DCameraIfZoomed();

    this.mapView.showPathNetwork(false);

    await this.mapView.loadBingImagery();

    this._restore3DCameraOrFlyDefault(2.5);
  }

  async loadOSView() {
    this._capture3DCameraIfZoomed();

    this.mapView.showPathNetwork(false);

    await this.mapView.loadOSImagery(config.osImagery);

    this._restore3DCameraOrFlyDefault(3.0);
  }

  async loadOS2DView() {
    this.mapView.showPathNetwork(false);

    const fixedCenter = config.testEvaluation?.center; 
    await this.mapView.loadOS2DView(config.osImagery, {
      center: fixedCenter,
      height: 30000,
    });
  }

  async loadPathView() {
    this._capture3DCameraIfZoomed();

    await this.mapView.loadSatelliteImagery();

    await this.mapView.ensurePathNetworkLoaded(config.pathNetwork);
    this.mapView.showPathNetwork(true);

    this._restore3DCameraOrFlyDefault(3.0);
  }
}

