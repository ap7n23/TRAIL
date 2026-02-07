import config from "../config/config.js";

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

    // fixed midpoint for now
    this.center = midpoint; // { lon, lat }
   

    this.formsUrl = formsUrl;
    this.testConfig = testConfig;

    this.active = false;
    this.step = 0; // 0=not started, 1..2 routes (was 1..3)

    this.practiceMode = true
    this.practiceStep = 0;

    this.routeNumber = 1;
    //track whcih routes have been completed
    this.completedRoutes = new Set();

    this.referencePoints = null;
  }

  isActive() {
    return this.active;
  }

  start() {

    if (this.practiceMode) {
      this.startPracticeMode();
      return
    }


    this.active = true;
    
    // Determine starting step based on config
    this.step = config.startingView === 2 ? 2 : 1;


    //track presentation order, always start with route 1
    this.routeNumber = 1;

    //generate the reference points ONCE so they never move between steps
    const p = this.testConfig?.points;

    this.referencePoints = [
      { label: 'Start',      lon: p.start.lon,      lat: p.start.lat,      color: Cesium.Color.LIME },
      { label: 'Checkpoint', lon: p.checkpoint.lon, lat: p.checkpoint.lat, color: Cesium.Color.YELLOW },
      { label: 'Finish',     lon: p.finish.lon,     lat: p.finish.lat,     color: Cesium.Color.RED }
    ];

    // Disable the start evaluation button after first press
    this.uiView.setStartEvalEnabled(false);

    // Set UI based on starting step
    
    this.uiView.showStatusAlert('The aim is to plot a route from the green pin “Start” to the red pin “Finish” via the yellow “Checkpoint” pin, which is the shortest route in terms of time, taking into account your judgment of factors such as steepness and terrain. You can move and zoom in to look at the route and go to the start. When you are ready, please click the “Plot route 1” button to start the first evaluation route.');
    this.uiView.setTestPlotLabel(' Plot route 1');
    
    this.uiView.setTestPlotEnabled(true);

    // Ensure clean route state
    this._resetRouteInteractionState();

    // Route stats hidden for step 1, visible for step 2
    this.uiView.setRouteStatsVisible(this.step === 2);

    // Go to appropriate view
    this._goToStepScene();
  }

  startPracticeMode() {
    this.practiceMode = true;
    this.practiceStep = 0;

    document.body.classList.add('os-view');
    
    // Update UI for practice zone
    this.uiView.setPracticePanelVisible(true);
    this.uiView.setPracticePanelTitle('Practice Zone');
    this.uiView.setPracticeButton1Label('Practice Navigation');
    this.uiView.setPracticeButton1Enabled(true);
    this.uiView.setPracticeButton2Label('Practice route plotting');
    this.uiView.setPracticeButton2Enabled(false);
    
    //this.uiView.showStatusAlert('Welcome to the Trail practice zone. Please click "Navigate around map" when you are ready.');
    
    this._resetRouteInteractionState();
}

onPracticeButton1Clicked() {
  if (!this.practiceMode) return;
  
  if (this.practiceStep === 0) {
    this.practiceStep = 1;
    
    // First load the view, THEN move camera
    this.app.loadOSView();
    
    

        
        this.uiView.setPracticeButton1Enabled(false);
        this.uiView.setPracticeButton2Enabled(true);
        this.uiView.showStatusAlert(
          "Moving around the map using your mouse is easy...\n\n" +
          "– to zoom in or out, use scroll wheel or hold down right-click and move mouse\n" +
          "– to move the map around, hold left-click and move mouse\n" +
          "– to rotate the map and tilt it, either hold down scroll wheel or cmd+left-click and move mouse\n\n" +
          "When you are happy with that, press “Practice route plotting” button and we’ll have a go at that..."
        );
    }
}


  onPracticeButton2Clicked() {

      //laod helvellyn view for practice route plotting
        if (!this.practiceMode) return;

        this.mapView.setCameraPosition({
        longitude: -2.89784,
        latitude: 54.546877,
        height: 3534,
        heading: 258,
        pitch: -25,  // Negative for looking down
        roll: 0
      });

      // Show Start and Finish pins for practice route
  this.mapView.showTestReferencePoints([
    { 
      lon: -2.961137, 
      lat: 54.543160, 
      color: Cesium.Color.GREEN, 
      label: 'Start' 
    },
    { 
      lon: -3.018670, 
      lat: 54.527480, 
      color: Cesium.Color.RED, 
      label: 'Finish' 
    }
  ]);
    
    if (this.practiceStep === 1 || this.practiceStep === 2) {
        // Practice route plotting clicked
        this.practiceStep = 2;
        
        // Start plotting mode
        this.app.routeMode = 'plot';
        this.app.isMovingMap = false;
        
        this.routeEditor.setEnabled(false);
        this.routeController.startPlotting();
        
        this.uiView.showRouteControls();
        this.uiView.setMoveMapButton(false);
        this.uiView.setRouteStatsVisible(false);
        
        this.uiView.showStatusAlert(
          "Try plotting a route from the green “Start” to the red “Finish” - left-click the start point for the first waypoint, then move the mouse and left-click to add waypoints to the route.\n\n" +
          "To move the map, activate the mouse navigation tools by clicking “Move map” in the box at the bottom left. You can move, pan, and tilt in the same way you did earlier.\n\n" +
          "To return to adding waypoints, click “Return to route plotting” and carry on plotting your route.\n\n" +
          "If you want to move, add, or delete waypoints, click “Edit route” and the instructions will appear at the top.\n\n" +
          "You can delete your route at any point and start again by pressing “Practice route plotting” again.\n\n" +
         "When you have plotted your route, click “Finish and Save Route” and it will take you to the first of the two evaluation routes…."
        );
    }
}

onPracticeRouteFinished(waypoints) {
    if (!this.practiceMode) return;
    
    // Don't save GPX in practice mode
    console.log('[TEST] Practice route completed, not saving GPX');
    
    // Clear the route
    this.routeModel.clearRoute();
    this._resetRouteInteractionState();
    this.mapView.clearTestReferencePoints();
    
    // Exit practice mode and start real evaluation
    this.practiceMode = false;
    this.start(); // Start the real evaluation
}










  onPlotClicked() {


    console.log('[DEBUG] === onPlotClicked ENTRY ===');
    console.log('[DEBUG] this.active=', this.active);
    console.log('[DEBUG] this.step=', this.step);
    console.trace('[DEBUG] Called from:'); // This shows the call stack


    if (!this.active) {
        console.log('[DEBUG] Returning - not active');
        return;
    }
    if (this.step < 1 || this.step > 2) {
        console.log('[DEBUG] Returning - invalid step');
        return;
    }

    console.log('[TEST] Plot clicked step=', this.step);
    

    // Start plotting
    this.app.routeMode = 'plot';
    this.app.isMovingMap = false;

    this.routeEditor.setEnabled(false);
    this.routeController.startPlotting();

    this.uiView.showRouteControls();
    this.uiView.setMoveMapButton(false);

    // stats only on step 2 (was step 3)
    this.uiView.setRouteStatsVisible(this.step === 2);

    this.uiView.showStatusAlert(`Plotting route ${this.routeNumber}. Click map to add waypoints - click move map button to pan/zoom if needed, or edit route to move or delete waypoints. If you delete the route, click "Plot route ${this.routeNumber}" to restart" plotting. When route is plotted click 'Finish & Save Route' button.`);  }

  async onRouteFinished(waypoints) {
    if (!this.active) return;



    // Download GPX for this test step
    if (waypoints && waypoints.length >= 2) {
        const viewType = this.step === 1 ? '2D' : '3D';
        
        const gpx = this.app.routeGpxService.toGpx(waypoints, {
            name: `Evaluation Route ${this.routeNumber} (${viewType})`,
        });

        const stamp = new Date().toISOString().replace(/[:.]/g, '-');
        const filename = `eval-route-${this.routeNumber}-${viewType}-${stamp}.gpx`;
        
        // 1. Upload to cloud (R2 bucket)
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
            // Continue anyway - local download should still works
        }
        
        // 2. Download locally (user gets a copy)
        this.app.routeGpxService.downloadGpx(gpx, filename);
        
    } else {
        this.uiView.showStatusAlert('Need at least 2 waypoints to save');
        return;
    }




    // Mark this route as completed
    this.completedRoutes.add(this.step);

    // Clear from screen (model drives the polyline)
    this.routeModel.clearRoute(); // triggers routeChanged([]) -> clears render

    console.log('[DEBUG] After clearRoute, step=', this.step);

    console.log(`[TEST] route ${this.step} saved+cleared`);

    // Reset route interaction state (keeps evaluation flow)
    this._resetRouteInteractionState();


    this.routeNumber += 1;

 // Check if both routes are done
    if (this.completedRoutes.size === 2) {
      this.uiView.setTestPlotEnabled(false);
      this.uiView.setTestPlotLabel('✓ Done');
      this.uiView.showStatusAlert('Thanks! Redirecting to questionnaire…');
      if (this.formsUrl) window.location.href = this.formsUrl;
      return;
    }

    // Otherwise, go to the other route
    if (this.step === 1) {
      this.step = 2;
      this.uiView.setTestPlotLabel('Plot route 2');
      this.uiView.setRouteStatsVisible(true);
      this.uiView.showStatusAlert(`aaWhen you are ready please click Plot route ${this.routeNumber} button to start the second evaluation route from the green pin start to the red pin finish via the yellow pin checkpoint.`);
      this._goToStepScene();
      return;
    }

    if (this.step === 2) {
      console.log('[DEBUG] Setting up route 2, routeNumber=', this.routeNumber);
      this.step = 1;
      this.uiView.setTestPlotLabel('Plot route 2');
      this.uiView.setRouteStatsVisible(false);
      this.uiView.showStatusAlert(`bbWhen you are ready please click Plot route ${this.routeNumber} button to start the second evaluation route from the green pin start to the red pin finish via the yellow pin checkpoint.`);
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
      console.log('[TEST] step 2 => path view'); // Was step 3
      await this.app.loadPathView(); // Load path view directly

      if (this.referencePoints) this.mapView.showTestReferencePoints(this.referencePoints);

      return;
    }
  }

  _resetRouteInteractionState() {
    // stop plotting if active
    this.routeController.stopPlotting?.();

    // disable edit
    this.routeEditor.setEnabled(false);

    // restore camera inputs
    this.routeController.setCameraControls(true);

    // keep route controls hidden until user clicks Plot route X
    this.uiView.hideRouteControls();

    // move-map button reset
    this.uiView.setMoveMapButton(false);

    // clear move-map flags in app (if you use them)
    this.app.routeMode = null;
    this.app.isMovingMap = false;
  }
}