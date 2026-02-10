import config from "../config/config.js";
import StatusAlertService from "../services/statusalertservice.js";

export default class TestController {
  constructor({ app, mapView, uiView, routeController, routeModel, routeView, routeEditor, osConfig, midpoint, formsUrl, testConfig }) {
    this.app = app;
    this.mapView = mapView;
    this.uiView = uiView;

    this.routeController = routeController;
    this.routeModel = routeModel;
    this.routeView = routeView;
    this.routeEditor = routeEditor;

    this.osConfig = osConfig;
    this.center = midpoint;
    this.formsUrl = formsUrl;
    this.testConfig = testConfig;

    this.statusAlertService = new StatusAlertService();

    this.active = false;
    this.step = 0;

    this.practiceMode = true;
    this.practiceStep = 0;

    this.routeNumber = 1;
    this.completedRoutes = new Set();

    this.referencePoints = null;
  }

  isActive() {
    return this.active;
  }

  start() {
    if (this.practiceMode) {
      this.startPracticeMode();
      return;
    }

    this.active = true;
    this.step = config.startingView === 2 ? 2 : 1;
    this.routeNumber = 1;

    const p = this.testConfig?.points;
    this.referencePoints = [
      { label: 'Start',      lon: p.start.lon,      lat: p.start.lat,      color: Cesium.Color.LIME },
      { label: 'Checkpoint', lon: p.checkpoint.lon, lat: p.checkpoint.lat, color: Cesium.Color.YELLOW },
      { label: 'Finish',     lon: p.finish.lon,     lat: p.finish.lat,     color: Cesium.Color.RED }
    ];

    this.uiView.setStartEvalEnabled(false);
    this.uiView.showStatusAlert(this.statusAlertService.getEvaluationStartMessage());
    this.uiView.setTestPlotLabel(' Plot route 1');
    this.uiView.setTestPlotEnabled(true);

    this._resetRouteInteractionState();
    this.uiView.setRouteStatsVisible(this.step === 2);
    this._goToStepScene();
  }

  startPracticeMode() {
    this.practiceMode = true;
    this.practiceStep = 0;

    document.body.classList.add('os-view');
    
    this.uiView.setPracticePanelVisible(true);
    this.uiView.setPracticePanelTitle('Practice Zone');
    this.uiView.setPracticeButton1Label('Practice Navigation');
    this.uiView.setPracticeButton1Enabled(true);
    this.uiView.setPracticeButton2Label('Practice route plotting');
    this.uiView.setPracticeButton2Enabled(false);
    
    this._resetRouteInteractionState();
  }

  onPracticeButton1Clicked() {
    if (!this.practiceMode) return;
    
    if (this.practiceStep === 0) {
      this.practiceStep = 1;
      
      this.app.loadOSView();
      
      this.uiView.setPracticeButton1Enabled(false);
      this.uiView.setPracticeButton2Enabled(true);
      this.uiView.showStatusAlert(this.statusAlertService.getPracticeNavigationMessage());
    }
  }

  onPracticeButton2Clicked() {
    if (!this.practiceMode) return;

    this.mapView.setCameraPosition({
      longitude: -2.89784,
      latitude: 54.546877,
      height: 3534,
      heading: 258,
      pitch: -25,
      roll: 0
    });

    this.mapView.showTestReferencePoints([
      { lon: -2.961137, lat: 54.543160, color: Cesium.Color.GREEN, label: 'Start' },
      { lon: -3.018670, lat: 54.527480, color: Cesium.Color.RED, label: 'Finish' }
    ]);
    
    if (this.practiceStep === 1 || this.practiceStep === 2) {
      this.practiceStep = 2;
      
      this.app.routeMode = 'plot';
      this.app.isMovingMap = false;
      
      this.routeEditor.setEnabled(false);
      this.routeController.startPlotting();
      
      this.uiView.showRouteControls();
      this.uiView.setMoveMapButton(false);
      this.uiView.setRouteStatsVisible(false);
      
      this.uiView.showStatusAlert(this.statusAlertService.getPracticePlotStartMessage());
    }
  }

  onPracticeRouteFinished(waypoints) {
    if (!this.practiceMode) return;
    
    // Require at least 3 waypoints
    if (!waypoints || waypoints.length < 3) {
      this.uiView.showStatusAlert(this.statusAlertService.getNotEnoughWaypointsMessage());
      
      // Restart plotting so user can add more waypoints
      this.app.routeMode = 'plot';
      this.app.isMovingMap = false;
      this.routeEditor.setEnabled(false);
      this.routeController.startPlotting();
      this.uiView.setMoveMapButton(false);
      
      return;
    }
    
    console.log('[TEST] Practice route completed, not saving GPX');
    
    this.routeModel.clearRoute();
    this._resetRouteInteractionState();
    this.mapView.clearTestReferencePoints();
    
    this.practiceMode = false;
    this.start();
  }

  onPlotClicked() {
    if (!this.active) return;
    if (this.step < 1 || this.step > 2) return;

    console.log('[TEST] Plot clicked step=', this.step);
    
    this.app.routeMode = 'plot';
    this.app.isMovingMap = false;

    this.routeEditor.setEnabled(false);
    this.routeController.startPlotting();

    this.uiView.showRouteControls();
    this.uiView.setMoveMapButton(false);
    this.uiView.setRouteStatsVisible(this.step === 2);

    this.uiView.showStatusAlert(this.statusAlertService.getEvaluationPlotMessage(this.routeNumber));
  }

  async onRouteFinished(waypoints) {
    if (!this.active) return;

    // Require at least 3 waypoints (start, checkpoint, finish)
    if (!waypoints || waypoints.length < 3) {
      this.uiView.showStatusAlert(this.statusAlertService.getNotEnoughWaypointsMessage());
      // Restart plotting so user can add more waypoints
      this.app.routeMode = 'plot';
      this.app.isMovingMap = false;
      this.routeEditor.setEnabled(false);
      this.routeController.startPlotting();
      this.uiView.setMoveMapButton(false);
    
      return;
    }


    if (waypoints && waypoints.length >= 2) {
      const viewType = this.step === 1 ? '2D' : '3D';
      
      const gpx = this.app.routeGpxService.toGpx(waypoints, {
        name: `Evaluation Route ${this.routeNumber} (${viewType})`,
      });

      const stamp = new Date().toISOString().replace(/[:.]/g, '-');
      const filename = `eval-route-${this.routeNumber}-${viewType}-${stamp}.gpx`;
      
      const username = sessionStorage.getItem('currentUser');
      try {
        const response = await fetch('https://trail-auth.andy-parker11.workers.dev/api/upload-gpx', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            username: username,
            filename: filename,
            gpxData: gpx
          })
        });
        
        const result = await response.json();
        if (result.success) {
          console.log('GPX uploaded to cloud:', filename);
        } else {
          console.error('GPX upload failed:', result.error);
        }
      } catch (error) {
        console.error('Failed to upload GPX:', error);
      }
      
      this.app.routeGpxService.downloadGpx(gpx, filename);
    } else {
      this.uiView.showStatusAlert(this.statusAlertService.getNotEnoughWaypointsMessage());
      return;
    }

    this.completedRoutes.add(this.step);
    this.routeModel.clearRoute();

    console.log(`[TEST] route ${this.step} saved+cleared`);

    this._resetRouteInteractionState();
    this.routeNumber += 1;

    if (this.completedRoutes.size === 2) {
      this.uiView.setTestPlotEnabled(false);
      this.uiView.setTestPlotLabel('✓ Done');
      this.uiView.showStatusAlert(this.statusAlertService.getCompletionMessage());
      if (this.formsUrl) window.location.href = this.formsUrl;
      return;
    }

    if (this.step === 1) {
      this.step = 2;
      this.uiView.setTestPlotLabel('Plot route 2');
      this.uiView.setRouteStatsVisible(true);
      this.uiView.showStatusAlert(this.statusAlertService.getEvaluationTransitionMessage(this.routeNumber));
      this._goToStepScene();
      return;
    }

    if (this.step === 2) {
      this.step = 1;
      this.uiView.setTestPlotLabel('Plot route 2');
      this.uiView.setRouteStatsVisible(false);
      this.uiView.showStatusAlert(this.statusAlertService.getEvaluationTransitionMessage(this.routeNumber));
      this._goToStepScene();
      return;
    }
  }

  async _goToStepScene() {
    const { lon, lat } = this.center;

    if (this.step === 1) {
      console.log('[TEST] step 1 => OS 2D');
      document.body.classList.add('os-view');

      const { lon, lat, height } = this.testConfig.center2d;

      await this.mapView.loadOS2DView(this.osConfig, {
        center: { lon, lat },
        height,
        duration: 3.0
      });

      if (this.referencePoints) {
        this.mapView.showTestReferencePoints(this.referencePoints);
      }

      return;
    }

    if (this.step === 2) {
      console.log('[TEST] step 2 => path view');

      await this.app.loadPathView();

      if (this.referencePoints) this.mapView.showTestReferencePoints(this.referencePoints);
      return;
    }
  }

  _resetRouteInteractionState() {
    this.routeController.stopPlotting?.();
    this.routeEditor.setEnabled(false);
    this.routeController.setCameraControls(true);
    this.uiView.hideRouteControls();
    this.uiView.setMoveMapButton(false);
    this.app.routeMode = null;
    this.app.isMovingMap = false;
  }

  getCurrentContextMessage() {
  if (!this.active) return null;
  
  // Determine which message to show based on current state
  if (this.routeController.isPlotting) {
    return this.statusAlertService.getEvaluationPlotMessage(this.routeNumber);
  }
  
  return null;
}


}