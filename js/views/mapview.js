/**
 * MapView
 * Manages Cesium viewer, terrain, imagery, camera and overlays (OS + paths + test points)
 */
import EventEmitter from '../utils/eventemitter.js';
import { assetPreloader } from '../services/assetpreloader.js';

console.log('[MapView] loaded version=2026-02-05-primitives');

class MapView extends EventEmitter {
  constructor(containerElementId) {
    super();
    this.containerElementId = containerElementId;

    this.viewer = null;

    // imagery
    this.baseImageryLayer = null;
    this.osImageryLayer = null;
    this._osConfigKey = null; // remember what OS config created the layer

    // terrain
    this._terrainConfig = null;

    // paths - using primitives for better performance
    this.pathPrimitives = [];  // Array of GroundPolylinePrimitives
    this._pathNetworkLoadPromise = null;
    this._lastPathConfig = null;

    // test points
    this.testPointsDataSource = null;
    this._pinBuilder = null;
  }

  async initialize(cesiumToken, initialCamera, terrainConfig = null) {
    Cesium.Ion.defaultAccessToken = cesiumToken;
    this._terrainConfig = terrainConfig;

    this.viewer = new Cesium.Viewer(this.containerElementId, {
      terrainProvider: undefined,
      imageryProvider: false,
      baseLayerPicker: false,
      geocoder: false,
      homeButton: false,
      sceneModePicker: false,
      navigationHelpButton: false,
      animation: false,
      timeline: false,
      fullscreenButton: true,
      vrButton: false,
      infoBox: false,        // suppress the entity info box
      selectionIndicator: false, //suppress the green selection marker
      requestRenderMode: true,  // Only render when needed 
      maximumRenderTimeChange: Infinity
    });

    //enable ctrl and left drag rotation
    this.enableCtrlClickRotateAndTilt();

    this._pinBuilder = new Cesium.PinBuilder();

    this.viewer.scene.globe.depthTestAgainstTerrain = true;
    this.setInteractionMode('3d');

    // default view: world imagery + my local terrain
    await this.loadSatelliteImagery();

    // initial globe view
    this.setCameraPosition(initialCamera);
  }

  /* =========================
     Shared helpers
  ========================= */

  setInteractionMode(mode) {
    const c = this.viewer.scene.screenSpaceCameraController;

    if (mode === '2d') {
      c.enableRotate = true;
      c.enableTilt = false;
      c.enableLook = false;
      c.enableTranslate = false; // pan
      c.enableZoom = true;
      return;
    }

    // 3d defaults
    c.enableRotate = true;
    c.enableTilt = true;
    c.enableLook = true;
    c.enableTranslate = true;
    c.enableZoom = true;
  }

  async ensureBaseImagery() {
    if (this.baseImageryLayer) return;
    const provider = await Cesium.IonImageryProvider.fromAssetId(2, {
      maximumLevel: 13  //limit resolution
    });
    this.baseImageryLayer = this.viewer.imageryLayers.addImageryProvider(provider);
    this.viewer.imageryLayers.lowerToBottom(this.baseImageryLayer);
  }

  _osConfigHash(osConfig) {
    // avoids reloads unless OS url/bounds/levels change
    const b = osConfig?.bounds || {};
    return [
      osConfig?.url,
      osConfig?.minimumLevel,
      osConfig?.maximumLevel,
      b.west, b.south, b.east, b.north
    ].join('|');
  }

  async ensureOSImagery(osConfig) {
    const key = this._osConfigHash(osConfig);

    // already loaded with same config
    if (this.osImageryLayer && this._osConfigKey === key) {
      this.osImageryLayer.show = true;
      return;
    }

    // if config changed, remove old and recreate once
    if (this.osImageryLayer) {
      this.viewer.imageryLayers.remove(this.osImageryLayer);
      this.osImageryLayer = null;
    }

    await this.ensureBaseImagery();

    const osProvider = new Cesium.UrlTemplateImageryProvider({
      url: osConfig.url,
      minimumLevel: osConfig.minimumLevel,
      maximumLevel: osConfig.maximumLevel,
      rectangle: Cesium.Rectangle.fromDegrees(
        osConfig.bounds.west,
        osConfig.bounds.south,
        osConfig.bounds.east,
        osConfig.bounds.north
      ),
      tilingScheme: new Cesium.WebMercatorTilingScheme(),
      customTags: {
        reverseY: (imageryProvider, x, y, level) => {
          const yTiles = imageryProvider.tilingScheme.getNumberOfYTilesAtLevel(level);
          return yTiles - y - 1;
        }
      }
    });

    this.osImageryLayer = this.viewer.imageryLayers.addImageryProvider(osProvider);
    this.viewer.imageryLayers.raiseToTop(this.osImageryLayer);
    this._osConfigKey = key;
  }

  async loadLocalTerrain() {

    if (!this._terrainConfig?.url) {
      throw new Error('Terrain config URL is required');
    }
    
    const url = this._terrainConfig.url;
    const requestVertexNormals = this._terrainConfig.requestVertexNormals ?? true;
    const requestWaterMask = this._terrainConfig.requestWaterMask ?? false;

    const terrainProvider = await Cesium.CesiumTerrainProvider.fromUrl(url, {
      requestVertexNormals,
      requestWaterMask
    });

    this.realTerrainProvider = terrainProvider;
    this.viewer.terrainProvider = terrainProvider;
    this.viewer.scene.globe.depthTestAgainstTerrain = true;
  }

  // method to sample heights from local terrain
  async sampleTerrainHeight(lon, lat) {
    if (!this.realTerrainProvider) {
      await this.loadLocalTerrain();
    }
    
    const positions = [Cesium.Cartographic.fromDegrees(lon, lat)];
    await Cesium.sampleTerrainMostDetailed(this.realTerrainProvider, positions);
    return positions[0].height;
  }
  

  /* =========================
     Imagery / Terrain
  ========================= */

  async loadSatelliteImagery() {
    await this.ensureBaseImagery();

    // hide OS overlay (do not remove it; keep cached)
    if (this.osImageryLayer) this.osImageryLayer.show = false;

    this.setInteractionMode('3d');
    await this.loadLocalTerrain();

    this.viewer.scene.requestRender();
  }

  async loadBingImagery() {
    // NOTE: still using Ion assetId 2 here.
    await this.ensureBaseImagery();

    if (this.osImageryLayer) this.osImageryLayer.show = false;

    this.setInteractionMode('3d');

    // world terrain for "Bing" mode
    this.viewer.terrainProvider = await Cesium.createWorldTerrainAsync();
    this.viewer.scene.globe.depthTestAgainstTerrain = true;

    this.viewer.scene.requestRender();
  }

  async loadOSImagery(osConfig) {
    await this.ensureOSImagery(osConfig);

    this.setInteractionMode('3d');
    await this.loadLocalTerrain();

    this.viewer.scene.requestRender();
  }

  async loadOS2DView(osConfig, options = {}) {
    await this.ensureOSImagery(osConfig);

    // Pre-load real terrain for height sampling (reuses config URL with caching)
    if (!this.realTerrainProvider) {
      await this.loadLocalTerrain();
    }
    
    // Use FLAT terrain for 2D view (prevents distortion)
    this.viewer.terrainProvider = new Cesium.EllipsoidTerrainProvider();
    
    const scene = this.viewer.scene;
    const camera = this.viewer.camera;
    
    scene.globe.enableLighting = false;
    scene.globe.depthTestAgainstTerrain = false;
    
    this.setInteractionMode('2d');
    this.showPathNetwork(false);
    
    const height = options.height ?? 30000;
    const lon = options.center?.lon;
    const lat = options.center?.lat;
    const duration = options.duration ?? 0;
    
    camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(lon, lat, height),
      orientation: {
        heading: 0.0,
        pitch: Cesium.Math.toRadians(-90),
        roll: 0.0
      },
      duration: duration
    });
    
    scene.requestRender();
  }

  /* =========================
     Paths - Using GroundPolylinePrimitive for performance
  ========================= */

async ensurePathNetworkLoaded(pathConfig) {
  this._pathNetworkLoadPromise = (async () => {
    console.time('[PathNetwork] total');
    console.log('[MapView] Loading path network as GroundPolylinePrimitives...');

    // ---- 1) Load + parse GeoJSON ----
    console.time('[PathNetwork] load+parse');
    let geojson;
    const preloaded = assetPreloader.getPathNetworkData();

    if (preloaded) {
      console.log('[MapView] Using preloaded path network data!');

      if (typeof preloaded === 'string') {
        console.time('[PathNetwork] JSON.parse (string)');
        geojson = JSON.parse(preloaded);
        console.timeEnd('[PathNetwork] JSON.parse (string)');
      } else if (preloaded instanceof ArrayBuffer) {
        const u8 = new Uint8Array(preloaded);
        const looksGz = u8.length >= 2 && u8[0] === 0x1f && u8[1] === 0x8b;

        if (looksGz) {
          if (!('DecompressionStream' in window)) {
            throw new Error('Gzip data received but DecompressionStream not supported in this browser.');
          }

          console.time('[PathNetwork] gunzip+text');
          const ds = new DecompressionStream('gzip');
          const stream = new Blob([preloaded]).stream().pipeThrough(ds);
          const jsonString = await new Response(stream).text();
          console.timeEnd('[PathNetwork] gunzip+text');

          console.time('[PathNetwork] JSON.parse (gunzipped)');
          geojson = JSON.parse(jsonString);
          console.timeEnd('[PathNetwork] JSON.parse (gunzipped)');
        } else {
          console.time('[PathNetwork] decode+parse (raw bytes)');
          const jsonString = new TextDecoder('utf-8').decode(u8);
          geojson = JSON.parse(jsonString);
          console.timeEnd('[PathNetwork] decode+parse (raw bytes)');
        }
      } else {
        throw new Error(`Unsupported preloaded path network type: ${typeof preloaded}`);
      }
    } else {
      console.log('[MapView] No preloaded data, loading from URL...');

      console.time('[PathNetwork] fetch+json()');
      const response = await fetch(pathConfig.url);
      if (!response.ok) throw new Error(`Path network fetch failed: ${response.status} ${response.statusText}`);
      geojson = await response.json();
      console.timeEnd('[PathNetwork] fetch+json()');
    }
    console.timeEnd('[PathNetwork] load+parse');

    // ---- 2) Build geometry instances ----
    console.time('[PathNetwork] build instances');

    const geometryByStyle = new Map();
    const defaultWidth = pathConfig.defaultStyle?.width || 2;

    for (const feature of geojson.features) {
      if (feature.geometry.type !== 'LineString') continue;

      const rightOfUse = feature.properties?.right_of_use;
      const style = (rightOfUse && pathConfig.styles?.[rightOfUse]) || pathConfig.defaultStyle || {};
      
      // Override colors: Bridleway = green, everything else = red
      let colorHex;
      if (rightOfUse === 'Bridleway') {
        colorHex = '#4CAF50';  // Green
      } else {
        colorHex = '#664eea';  // Purple (Footpaths)
      }
      
      const width = style.width || defaultWidth;

      // Include rightOfUse in the key to group separately
      const styleKey = `${rightOfUse || 'default'}-${colorHex}-${width}`;

      if (!geometryByStyle.has(styleKey)) {
        geometryByStyle.set(styleKey, { 
          rightOfUse, 
          color: colorHex, 
          width, 
          instances: [] 
        });
      }

      const positions = [];
      for (const coord of feature.geometry.coordinates) {
        positions.push(coord[0], coord[1]);
      }

      geometryByStyle.get(styleKey).instances.push(
        new Cesium.GeometryInstance({
          geometry: new Cesium.GroundPolylineGeometry({
            positions: Cesium.Cartesian3.fromDegreesArray(positions),
            width
          }),
          attributes: {
            color: Cesium.ColorGeometryInstanceAttribute.fromColor(
              Cesium.Color.fromCssColorString(colorHex)
            )
          },
          id: feature.properties?.id || feature.id
        })
      );
    }

    console.timeEnd('[PathNetwork] build instances');

    console.log('[MapView] Creating', geometryByStyle.size, 'batched primitives from', geojson.features.length, 'paths');

    // ---- 3) Create + add primitives ----
    console.time('[PathNetwork] create+add primitives');

    for (const [styleKey, data] of geometryByStyle) {
      // All paths use solid color appearance
      const appearance = new Cesium.PolylineColorAppearance();

      const primitive = new Cesium.GroundPolylinePrimitive({
        geometryInstances: data.instances,
        appearance: appearance,
        asynchronous: true,
        show: false
      });

      this.viewer.scene.groundPrimitives.add(primitive);
      this.pathPrimitives.push(primitive);
    }

    console.timeEnd('[PathNetwork] create+add primitives');

    console.log('[MapView] Path network loaded as primitives');

    console.timeEnd('[PathNetwork] total');
    return this.pathPrimitives;
  })();
  
  return this._pathNetworkLoadPromise;
}

  showPathNetwork(show) {
    if (this.pathPrimitives.length === 0) return;
    
    // Show/hide all path primitives
    for (const primitive of this.pathPrimitives) {
      primitive.show = !!show;
    }
    
    // Show/hide the legend
    const legend = document.getElementById('pathLegend');
    if (legend) {
      if (show) {
        legend.classList.remove('hidden');
      } else {
        legend.classList.add('hidden');
      }
    }
    
    this.viewer.scene.requestRender();
  }

  async loadPathNetwork(pathConfig) {
    await this.ensurePathNetworkLoaded(pathConfig);
    this.showPathNetwork(true);
    // Enable ctrl+left-drag rotation in case it was disabled by 2D view
    this.enableCtrlClickRotateAndTilt();

  this.viewer.scene.requestRender();


  }

  removePathNetwork() {
    // keep cached
    this.showPathNetwork(false);
  }

  /* =========================
     Camera helpers
  ========================= */

  setCameraPosition({ longitude, latitude, height, heading = 0, pitch = -90, roll = 0 }) {
    this.viewer.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(longitude, latitude, height),
      duration: 2.0,
      orientation: {
        heading: Cesium.Math.toRadians(heading),
        pitch: Cesium.Math.toRadians(pitch),
        roll: Cesium.Math.toRadians(roll)
      }
    });
  }

  flyToLocation(target, duration = 3.0) {
    const lon = target.longitude ?? target.lon;
    const lat = target.latitude ?? target.lat;

    this.viewer.camera.flyTo({
      destination: Cesium.Cartesian3.fromDegrees(lon, lat, target.height ?? 15000),
      duration,
      orientation: {
        heading: Cesium.Math.toRadians(target.heading ?? 0),
        pitch: Cesium.Math.toRadians(target.pitch ?? -45),
        roll: Cesium.Math.toRadians(target.roll ?? 0)
      }
    });
  }

  getCurrentCameraState() {
    const c = this.viewer.camera;
    return { position: c.position.clone(), heading: c.heading, pitch: c.pitch, roll: c.roll };
  }

  restoreCameraState(state) {
    if (!state?.position) return;
    this.viewer.camera.setView({
      destination: state.position,
      orientation: { heading: state.heading, pitch: state.pitch, roll: state.roll }
    });
  }

  isCameraZoomedIn() {
    return this.viewer.camera.positionCartographic.height < 10000000;
  }

  /* =========================
     Test reference points
  ========================= */

 async showTestReferencePoints(points) {
  if (this.testPointsDataSource) {
    this.viewer.dataSources.remove(this.testPointsDataSource);
  }

  if (!this.realTerrainProvider) {
    await this.loadLocalTerrain();
  }

  const ds = new Cesium.CustomDataSource('test-reference-points');
  const isFlatTerrain = this.viewer.terrainProvider instanceof Cesium.EllipsoidTerrainProvider;

  if (isFlatTerrain) {
    // 2D Mode
    for (const p of points) {
      ds.entities.add({
        id: `test-${p.label.toLowerCase()}`,
        position: Cesium.Cartesian3.fromDegrees(p.lon, p.lat, 0),

        billboard: {
          image: this._pinBuilder.fromColor(p.color, 64).toDataURL(),
          width: 64,
          height: 64,
          verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
          heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
          scaleByDistance: new Cesium.NearFarScalar(100, 1.5, 50000, 0.5),
          disableDepthTestDistance: Number.POSITIVE_INFINITY  // Always visible in 2D
        },

        label: {
          text: p.label,
          font: 'bold 16px "Segoe UI", Arial, sans-serif',
          fillColor: Cesium.Color.WHITE,
          outlineColor: Cesium.Color.BLACK,
          outlineWidth: 3,
          style: Cesium.LabelStyle.FILL_AND_OUTLINE,
          verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
          pixelOffset: new Cesium.Cartesian2(0, -60),
          heightReference: Cesium.HeightReference.CLAMP_TO_GROUND,
          scaleByDistance: new Cesium.NearFarScalar(100, 1.2, 50000, 0.6),
          disableDepthTestDistance: Number.POSITIVE_INFINITY  // Always visible in 2D
        }
      });
    }
  } else {
    // 3D Mode
    const positions = points.map(p => Cesium.Cartographic.fromDegrees(p.lon, p.lat));
    await Cesium.sampleTerrainMostDetailed(this.realTerrainProvider, positions);

    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      const sampledPos = positions[i];
      
      ds.entities.add({
        id: `test-${p.label.toLowerCase()}`,
        position: Cesium.Cartesian3.fromRadians(
          sampledPos.longitude,
          sampledPos.latitude,
          sampledPos.height
        ),

        billboard: {
          image: this._pinBuilder.fromColor(p.color, 64).toDataURL(),
          width: 64,
          height: 64,
          verticalOrigin: Cesium.VerticalOrigin.BOTTOM,
          heightReference: Cesium.HeightReference.NONE,
          scaleByDistance: new Cesium.NearFarScalar(100, 1.5, 50000, 0.5),
          disableDepthTestDistance: 5000  // ← THE FIX: Hide behind mountains when < 5km, always visible when > 5km
        },

        label: {
          text: p.label,
          font: 'bold 16px "Segoe UI", Arial, sans-serif',
          fillColor: Cesium.Color.WHITE,
          outlineColor: Cesium.Color.BLACK,
          outlineWidth: 3,
          style: Cesium.LabelStyle.FILL_AND_OUTLINE,
          verticalOrigin: Cesium.VerticalOrigin.TOP,  
          pixelOffset: new Cesium.Cartesian2(0, -70), 
          heightReference: isFlatTerrain ? Cesium.HeightReference.CLAMP_TO_GROUND : Cesium.HeightReference.NONE,
          disableDepthTestDistance: isFlatTerrain ? Number.POSITIVE_INFINITY : 5000,
          
          
          eyeOffset: new Cesium.Cartesian3(0, 0, -1)  
          }
        });
      }
    }

    this.testPointsDataSource = ds;
    this.viewer.dataSources.add(ds);
    this.viewer.scene.globe.depthTestAgainstTerrain = true;
    this.viewer.scene.requestRender();
  }

    hideTestReferencePoints() {  
    if (!this.testPointsDataSource) return;
    this.viewer.dataSources.remove(this.testPointsDataSource);
    this.testPointsDataSource = null;
  }


  /* =========================
     Misc
  ========================= */

  destroy() {
    if (!this.viewer) return;
    
    // Clean up path primitives
    for (const primitive of this.pathPrimitives) {
      this.viewer.scene.groundPrimitives.remove(primitive);
    }
    this.pathPrimitives = [];
    
    this.viewer.destroy();
    this.viewer = null;
  }

  enableCtrlClickRotateAndTilt() {
    const controller = this.viewer.scene.screenSpaceCameraController;
    
    // Get existing event types 
    const existingTilt = Array.isArray(controller.tiltEventTypes) 
      ? controller.tiltEventTypes.slice() 
      : [];
    
    const existingLook = Array.isArray(controller.lookEventTypes) 
      ? controller.lookEventTypes.slice() 
      : [];
    
    // Add Ctrl+Left-Drag to tilt (in addition to existing middle-drag)
    controller.tiltEventTypes = [
      ...existingTilt,
      {
        eventType: Cesium.CameraEventType.LEFT_DRAG,
        modifier: Cesium.KeyboardEventModifier.CTRL
      }
    ];
    
    // Add Ctrl+Left-Drag to look (in addition to existing middle-drag)
    controller.lookEventTypes = [
      ...existingLook,
      {
        eventType: Cesium.CameraEventType.LEFT_DRAG,
        modifier: Cesium.KeyboardEventModifier.CTRL
      }
    ];
  }
  //removes teh pins from teh practic veiw
  clearTestReferencePoints() {
    if (!this.testPointsDataSource) return;
    this.viewer.dataSources.remove(this.testPointsDataSource);
    this.testPointsDataSource = null;
    this.viewer.scene.requestRender();
  }



}

export default MapView;