/**
 * UIView
 * Manages UI elements (buttons, panels) and emits events on user interaction
 */
import EventEmitter from '../utils/eventemitter.js';

class UIView extends EventEmitter {
  constructor() {
    super();


    // View buttons
    this.bingBtn = null;
    this.terrainBtn = null;
    this.osBtn = null;
    this.os2DBtn = null;
    this.pathBtn = null;

    // Route buttons/panels
    this.plotRouteBtn = null;
    this.loadGpxBtn = null;
    this.gpxFileInput = null;

    this.routeControls = null;
    this.moveMapBtn = null;
    this.editRouteBtn = null;
    this.finishRouteBtn = null;
    this.saveGpxBtn = null;
    this.deleteRouteBtn = null;

    // Status
    this.statusAlert = null;
    this.statusAlertText = null;
    this.statusElement = null;

    // Panels
    this.routeStats = null;
    this.testPanel = null;

    // Test buttons
    this.startEvalBtn = null;
    this.testPlotBtn = null;
  }

  /**
   * Initialize UI elements and attach event listeners
   */
  initialize() {
    // Cache DOM elements
    this.bingBtn = document.getElementById('terrainBingBtn');
    this.terrainBtn = document.getElementById('terrainViewerBtn');
    this.osBtn = document.getElementById('osViewerBtn');
    this.os2DBtn = document.getElementById('os2DViewerBtn');
    this.pathBtn = document.getElementById('pathViewerBtn');

    this.plotRouteBtn = document.getElementById('plotRouteBtn');
    this.loadGpxBtn = document.getElementById('loadGpxBtn');
    this.gpxFileInput = document.getElementById('gpxFileInput');

    this.routeControls = document.getElementById('routeControls');
    this.moveMapBtn = document.getElementById('moveMapBtn');
    this.editRouteBtn = document.getElementById('editRouteBtn');
    this.finishRouteBtn = document.getElementById('finishRouteBtn');
    this.saveGpxBtn = document.getElementById('saveGpxBtn');
    this.deleteRouteBtn = document.getElementById('deleteRouteBtn');

    this.statusAlert = document.getElementById('statusAlert');
    this.statusAlertText = document.getElementById('statusAlertText');

    this.routeStats = document.getElementById('routeStats');
    this.testPanel = document.getElementById('testPanel');

    this.startEvalBtn = document.getElementById('startEvalBtn');
    this.testPlotBtn = document.getElementById('testPlotBtn');

    // Attach listeners safely
    this._onClick(this.bingBtn, 'bingViewSelected');
    this._onClick(this.terrainBtn, 'terrainViewSelected');
    this._onClick(this.osBtn, 'osViewSelected');
    this._onClick(this.os2DBtn, 'os2DViewSelected');
    this._onClick(this.pathBtn, 'pathViewSelected');

    this._onClick(this.plotRouteBtn, 'plotRouteSelected');

    if (this.loadGpxBtn && this.gpxFileInput) {
      this.loadGpxBtn.addEventListener('click', () => {
        this.gpxFileInput.value = ''; // allow re-loading same file
        this.gpxFileInput.click();
      });

      this.gpxFileInput.addEventListener('change', () => {
        const file = this.gpxFileInput.files?.[0];
        if (file) this.emit('loadGpxSelected', file);
      });
    }

    this._onClick(this.moveMapBtn, 'moveMapClicked');
    this._onClick(this.editRouteBtn, 'editRouteClicked');
    this._onClick(this.finishRouteBtn, 'finishRouteClicked');
    this._onClick(this.saveGpxBtn, 'saveGpxClicked');
    this._onClick(this.deleteRouteBtn, 'deleteRouteClicked');

    this._onClick(this.startEvalBtn, 'startEvaluationClicked');
    this._onClick(this.testPlotBtn, 'testPlotClicked');
  }

  _onClick(el, eventName) {
    if (!el) return;
    
    // Store the handler so can remove it later
    if (!el._clickHandler) {
        el._clickHandler = () => this.emit(eventName);
    }
    
    // Remove old listener before adding new one
    el.removeEventListener('click', el._clickHandler);
    el.addEventListener('click', el._clickHandler);
}

  /**
   * Update active view button state
   * @param {string} activeView - 'terrain' | 'os' | 'os2d' | 'path' | 'bing'
   */
  setActiveButton(activeView) {
    const btns = [this.terrainBtn, this.osBtn, this.os2DBtn, this.pathBtn, this.bingBtn];
    btns.forEach(b => b && b.classList.remove('active'));

    if (activeView === 'terrain') this.terrainBtn?.classList.add('active');
    else if (activeView === 'os') this.osBtn?.classList.add('active');
    else if (activeView === 'os2d') this.os2DBtn?.classList.add('active');
    else if (activeView === 'path') this.pathBtn?.classList.add('active');
    else if (activeView === 'bing') this.bingBtn?.classList.add('active');
  }

  setOS2DToggle(is2D) {
    if (!this.os2DBtn) return;
    this.os2DBtn.textContent = is2D ? 'Back to 3D' : '2D OS Map';
    this.os2DBtn.classList.toggle('active', !!is2D);
  }

  showRouteControls() {
    this.routeControls?.classList.remove('hidden');
    this.plotRouteBtn?.classList.add('active');
  }

  hideRouteControls() {
    this.routeControls?.classList.add('hidden');
    this.plotRouteBtn?.classList.remove('active');
  }

  /**
   * Update move map button state
   */
  setMoveMapButton(isMoving) {
    if (!this.moveMapBtn) return;
    this.moveMapBtn.textContent = isMoving ? 'Return to route plotting' : 'Move map';
    this.moveMapBtn.classList.toggle('active', !!isMoving);
  }

  /**
   * Update edit route button state
   */
  setEditRouteButton(isEditing) {
    if (!this.editRouteBtn) return;
    this.editRouteBtn.textContent = isEditing ? 'Return to route plotting' : 'Edit Route';
    this.editRouteBtn.classList.toggle('active', !!isEditing);
  }

  // Route stats panel
  setRouteStatsVisible(visible) {
    this.routeStats?.classList.toggle('hidden', !visible);
  }

  renderRouteStats({ distanceM, ascentM, timeMinutes }) {
    const distEl = document.getElementById('statDistance');
    const ascEl = document.getElementById('statAscent');
    const timeEl = document.getElementById('statTime');
    if (!distEl || !ascEl || !timeEl) return;

    distEl.textContent = `${(distanceM / 1000).toFixed(2)} km`;
    ascEl.textContent = `${Math.round(ascentM)} m`;

    const mins = Math.round(timeMinutes);
    const hh = Math.floor(mins / 60);
    const mm = mins % 60;
    timeEl.textContent = `${hh}:${String(mm).padStart(2, '0')}`;
  }

  showStatusAlert(message) {
    if (!this.statusAlert || !this.statusAlertText) return;
    this.statusAlertText.textContent = message;
    this.statusAlert.classList.remove('hidden');
  }

  hideStatusAlert() {
    this.statusAlert?.classList.add('hidden');
  }

  showStatus(message) {
    if (!this.statusElement) {
      this.statusElement = document.createElement('div');
      this.statusElement.className = 'statusMessage';
      document.body.appendChild(this.statusElement);
    }
    this.statusElement.textContent = message;
    this.statusElement.style.display = 'block';
  }

  hideStatus() {
    if (this.statusElement) this.statusElement.style.display = 'none';
  }

  // Test panel helpers
  setTestPlotLabel(text) {
    if (this.testPlotBtn) this.testPlotBtn.textContent = text;
  }

  setTestPlotEnabled(enabled) {
    if (this.testPlotBtn) this.testPlotBtn.disabled = !enabled;
  }

  hideTestPanel() {
    this.testPanel?.classList.add('hidden');
  }

  setStartEvalEnabled(enabled) {
    if (!this.startEvalBtn) return;
    this.startEvalBtn.disabled = !enabled;
    
    if (enabled) {
        this.startEvalBtn.classList.remove('disabled');
    } else {
        this.startEvalBtn.classList.add('disabled');
    }
  }

   setPracticePanelVisible(visible) {
        if (!this.testPanel) return;
        this.testPanel.style.display = visible ? 'block' : 'none';
    }

    setPracticePanelTitle(title) {
        const titleEl = this.testPanel.querySelector('h3');
        if (titleEl) titleEl.textContent = title;
    }

    setPracticeButton1Label(label) {
        if (this.startEvalBtn) this.startEvalBtn.textContent = label;
    }

    setPracticeButton1Enabled(enabled) {
        if (this.startEvalBtn) this.startEvalBtn.disabled = !enabled;
    }

    setPracticeButton2Label(label) {
        if (this.testPlotBtn) this.testPlotBtn.textContent = label;
    }

    setPracticeButton2Enabled(enabled) {
        if (this.testPlotBtn) this.testPlotBtn.disabled = !enabled;
    }   







}

export default UIView;