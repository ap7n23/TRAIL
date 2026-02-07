/**
 * Application Configuration
 * Stores all configuration data including API tokens, terrain URLs, and layer metadata
 */

const config = {

  evaluationMode: true,  // set to false to disable test evaluation mode features
  skipLoginAndInstructions: true,  // set to true to skip welcome/login and instructions screens (for development only)
  startingView: 2,  // 1 = OS 2D first, 2 = 3D path view first


  // Cesium Ion Access Token
  cesiumToken: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJqdGkiOiI4YzliZmRjNS02ZDZkLTRhOTctYmFmOC01ZWU1ZTY3ODJlNWQiLCJpZCI6MzE3MTE1LCJpYXQiOjE3NTEyOTA3MjB9.hNCq10ZUkVH2b0OIf0CvZFWdof4eRVxQPlyQ_dH4WZU",
  
  // Initial camera - static global view
  initialCamera: {
    longitude: 0,
    latitude: 20,
    height: 20000000,  // 20,000 km - shows whole Earth
    heading: 0,
    pitch: -90,
    roll: 0
  },
  
  // Lake District target for zoom -
  lakeDistrictCamera: {
    longitude: -3.28859,
    latitude: 54.35993,
    height: 12000,
    heading: 47,
    pitch: -40,
    roll: 0
  },

  // Terrain data configuration
  terrain: {
   //url: 'https://pub-b7549539ef594022a5eac2c4bcf45c02.r2.dev/merged_uk_standard/',
   url: 'https://tiles.trail-app.com/merged_uk_standard/',
    requestVertexNormals: true,
    requestWaterMask: false
},

  // OS Imagery configuration
  osImagery: {
    //url: 'http://localhost:8083/os_lake_district/{z}/{x}/{reverseY}.png',
     //url: 'https://trail-os-tiles.andy-parker11.workers.dev/os_lake_district/{z}/{x}/{reverseY}.png',
      //url: 'https://pub-b7549539ef594022a5eac2c4bcf45c02.r2.dev/os_lake_district/{z}/{x}/{reverseY}.png',
      url: 'https://tiles.trail-app.com/os_lake_district/{z}/{x}/{reverseY}.png',
    bounds: {
      west: -3.554970,
      south: 54.205947,
      east: -2.614862,
      north: 54.753338
    },
    minimumLevel: 12,
    maximumLevel: 16
  },

  testEvaluation: {
  center: { lon: -2.92466, lat: 54.28189 },  
  center2d: { lon: -3.18591, lat: 54.46080, height: 40000 },
  points: {
    start:      { lon: -3.087762, lat: 54.372912 },
    checkpoint: { lon: -3.185404, lat: 54.462617 },
    finish:     { lon: -3.146242, lat: 54.524621 }
  }
},


  // Path network configuration
pathNetwork: {
  //url: '/data/lake_district_paths_filtered.geojson',
    //url: 'https://trail-path-network.andy-parker11.workers.dev/data/lake_district_paths_filtered.geojson',
    url: 'https://tiles.trail-app.com/data/lake_district_paths_filtered.geojson',

  defaultStyle: {
    width: 2,
    clampToGround: true,
    arcType: 'GEODESIC',
    material: { type: 'solid', color: '#FFE66D' }
  },

  styles: {
    'Footpath': {
      width: 4,
      material: { type: 'dash', color: '#e8111cff', dashLength: 8.0, dashPattern: 255 }
    },
    'Bridleway': {
  width: 4,
      material: { type: 'dash', color: '#4fed8bff', dashLength: 8.0, dashPattern: 255 }
    },

    'Restricted Byway': {
      width: 3,
      material: { type: 'dash', color: '#F39C12', dashLength: 12.0, dashPattern: 255 }
    },

    'Byway Open To All Traffic': {
      width: 3,
      material: { type: 'solid', color: '#9B59B6' }
    },

    'Permissive Path': {
      material: { type: 'dash', color: '#95E1D3', dashLength: 8.0, dashPattern: 255 }
    },
    'Permissive Bridleway': {
      material: { type: 'dash', color: '#38ADA9', dashLength: 10.0, dashPattern: 255 }
    },
    'Other Route With Public Access': {
      material: { type: 'dash', color: '#F8B500', dashLength: 10.0, dashPattern: 255 }
    },
    'Normal Permissible Uses': {
      material: { type: 'solid', color: '#AAAAAA' }
    },
    'None': {
      width: 4,
      material: { type: 'dash', color: '#da9918ff', dashLength: 8.0, dashPattern: 255 }
    }
  }
},

formsUrl: 'https://forms.office.com/Pages/ResponsePage.aspx?id=-XhTSvQpPk2-iWadA62p2Lo-JJf2VXtCmNRCgKPDNepUMUlNQUFCRzRORVo3OTVOMjJCWjNQNlg2Uy4u'

};





export default config;
