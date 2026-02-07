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
   // if (config.pathNetwork?.url && !config.pathNetwork.url.includes('workers.dev')) {
   if (config.pathNetwork?.url) {
        console.log('[App] Starting background preload...');
        assetPreloader.startPreloadPathNetwork(config.pathNetwork.url)
            .catch(() => {
                // Silently fail - will load normally when needed
                console.log('[App] Preload failed, will load on demand');
            });
    }welcomeView.hide();   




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

    this.testController = null;

    // interaction state
    this.routeMode = null; // 'plot' | 'edit' | null
    this.isMovingMap = false;

    // camera state
    this._saved3DCamera = null; // persists across 3D view switching
  }

 


  async init() {

    


    try {
      this.mapView = new MapView('cesiumContainer');
      this.uiView = new UIView();

      // pass terrain config for MapView to use it
      await this.mapView.initialize(config.cesiumToken, config.initialCamera, config.terrain);

      this.uiView.initialize();

      // allow console debugging: window.app.mapView.viewer etc.
      window.app = this;

      // optional slope shading stage (off by default) not used yet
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

      // safe initial UI
      this.uiView.hideRouteControls();
      this.uiView.setRouteStatsVisible(false);
      this.uiView.hideStatusAlert();
      this.uiView.saveGpxBtn.classList.add('hidden');

      //  Show welcome message in evaluation mode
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

      // after loading, go straight into edit mode
      this._enterEditMode();

      this.uiView.showRouteControls();
      this.uiView.setRouteStatsVisible(waypoints.length > 1);
      this.uiView.showStatusAlert(`Loaded GPX: ${waypoints.length} points. Drag to edit.`);
    });

    // move map (blocked during edit mode)
    this.uiView.on('moveMapClicked', () => {
      if (this.routeMode === 'edit') {
        this.uiView.showStatusAlert(
          'Move map is disabled while editing. Click “Return to route plotting” first.'
        );
        return;
      }

      this.isMovingMap = !this.isMovingMap;

      this.routeController.setMoveMapMode(this.isMovingMap);
      this.routeEditor.setEnabled(false);

      this.uiView.setMoveMapButton(this.isMovingMap);

      if (this.isMovingMap) {
       // this.uiView.showStatusAlert(
        //  'Move map mode enabled. Drag/pan/zoom to reposition the view. Press “Return to route plotting” to resume.'
        //);
        this.uiView.showStatusAlert(
          "Move map mode enabled...\n\n" +
          "– to zoom in use scroll wheel or hold down right-click and move mouse\n" +
          "– to move the map around hold left-click and move mouse\n" +
          "– to rotate the map and tilt it, either hold down scroll wheel or cmd+left-click and move mouse\n\n" +
          "Click \"Return to route plotting\" to resume plotting..."
        );

          

      } else {
        //this.uiView.showStatusAlert('Route plotting enabled. Click on the map to add waypoints.');
        this.uiView.showStatusAlert(
          "Try plotting a route from the green “Start” to the red “Finish” - left-click the start point for the first waypoint, then move the mouse and left-click to add waypoints to the route.\n\n" +
          "To move the map, activate the mouse navigation tools by clicking “Move map” in the box at the bottom left. You can move, pan, and tilt in the same way you did earlier.\n\n" +
          "To return to adding waypoints, click “Return to route plotting” and carry on plotting your route.\n\n" +
          "If you want to move, add, or delete waypoints, click “Edit route” and the instructions will appear at the top.\n\n" +
          "You can delete your route at any point and start again by pressing “Practice route plotting” again.\n\n" +
          "When you have plotted your route, click “Finish and Save Route” and it will take you to the first of the two evaluation routes…."
        );
      }
    });

    // edit route toggle
    this.uiView.on('editRouteClicked', () => {
      console.log('[DEBUG] Edit route clicked, current mode:', this.routeMode);
      if (this.routeMode === 'edit') {
        console.log('[DEBUG] Edit route clicked, current mode:', this.routeMode);
        this._enterPlotMode(true);
        //this.uiView.showStatusAlert('Back to route plotting. Click the map to continue adding waypoints.');
        this.uiView.showStatusAlert(
          "Route plotting enabled...\n\n" +
          "– left-click to add new waypoints\n" +
          "– to navigate around map left-click “Move map” in the box at the bottom left\n" +
          "When you have finished plotting your route, click “Finish and Save Route” to proceed to the evaluation routes..."
        );
        return;
      }

      this._enterEditMode();
      //this.uiView.showStatusAlert(
       // 'Route editing enabled. Click on a waypoint and drag it to move • Right click to delete waypoint • Shift+Click to insert on a line between waypoints.\n' +
        //'Click “Return to route plotting” to return to adding more points.'
        this.uiView.showStatusAlert(
          "Route editing enabled...\n\n" +
          "– left-click on a waypoint to drag and move it\n" +
          "– right-click on a waypoint to delete a waypoint\n" +
          "– to insert a new waypoint, shift+left-click on a line between waypoints\n\n" +
          "Click \"Return to route plotting\" to continue adding waypoints to your route..."
        );
     }
  );

    // finish route
    this.uiView.on('finishRouteClicked', () => {
      this.routeController.finishRoute();
    });

    // save GPX
    this.uiView.on('saveGpxClicked', () => {
      const waypoints = this.routeModel.getWaypoints();
      if (!waypoints || waypoints.length < 2) {
        this.uiView.showStatusAlert('Need at least 2 waypoints to export GPX');
        return;
      }

      const gpx = this.routeGpxService.toGpx(waypoints, { name: 'My Route' });
      this.routeGpxService.downloadGpx(gpx, 'route.gpx');
      this.uiView.showStatusAlert('GPX downloaded');
    });

    // delete route
    this.uiView.on('deleteRouteClicked', () => {
       
      this.routeController.deleteRoute();
        this.uiView.showStatusAlert('Route deleted - restart route plotting to create a new route');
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
     

      // only warn during evaluation steps 2 & 3 
      if (this.testController?.isActive?.()) {
        const step = this.testController.step;
       
        if (step !== 2 && step !== 3) return;
      }

      this._warnIfLastLegTooSteepSimple(10); // using 10 for testing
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

      // 2) Clear from screen (model drives the view)
      this.routeModel.clearRoute();        // routeView will update via routeChanged([])
      this._resetRouteStateUI();           // hides controls / resets buttons etc.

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
    
    const cam = this.mapView.viewer.camera;
    const isTopDown = Math.abs(Cesium.Math.toDegrees(cam.pitch) + 90) < 1.0;
    if (isTopDown) return;

    if (this.mapView.isCameraZoomedIn()) {
      this._saved3DCamera = this.mapView.getCurrentCameraState();
    }
  }

  _restore3DCameraOrFlyDefault(duration = 3.0) {
    if (this._saved3DCamera) {
      this.mapView.restoreCameraState(this._saved3DCamera);
      return;
    }
    // First zoom-in target for ALL 3D modes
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

  //console.log('[WARN DEBUG] last leg:', { horizontalM, dh, deg });

  if (deg > maxDeg) {
    if (!config.evaluationMode) { //only works in development mode
        this.uiView.showStatusAlert(` Steep leg: ${deg.toFixed(1)}° (> ${maxDeg}°)`);
    }
  }
}



  /* =========================
     View loaders
  ========================= */

  async loadTerrainView() {
    // preserve current 3D camera before switching
    this._capture3DCameraIfZoomed();

    // hide paths unless in path view
    this.mapView.showPathNetwork(false);

    await this.mapView.loadSatelliteImagery();

    // restore same 3D camera, or use config start on first zoom-in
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
    // OS2D is ALWAYS a fixed point and DOES NOT affect saved 3D camera
    this.mapView.showPathNetwork(false);

    const fixedCenter = config.testEvaluation?.center; 
    await this.mapView.loadOS2DView(config.osImagery, {
      center: fixedCenter,
      height: 30000,
    });
  }

  async loadPathView() {
    // preserve current 3D camera before switching
    this._capture3DCameraIfZoomed();

    await this.mapView.loadSatelliteImagery();

    await this.mapView.ensurePathNetworkLoaded(config.pathNetwork);
    this.mapView.showPathNetwork(true);

    this._restore3DCameraOrFlyDefault(3.0);
  }


}

