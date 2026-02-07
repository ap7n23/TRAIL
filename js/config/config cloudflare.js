/**
 * Application Configuration
 * Stores all configuration data including API tokens, terrain URLs, and layer metadata
 */

const config = {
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
    longitude: -3.0849198,
    latitude: 54.4796606,
    height: 15000,
    heading: 0,
    pitch: -45,
    roll: 0
  },

  // Terrain data configuration
  terrain: {
    url: "https://pub-b7549539ef594022a5eac2c4bcf45c02.r2.dev/merged_uk_standard/",
    requestVertexNormals: true,
    requestWaterMask: false
  },

  // OS Imagery configuration
  osImagery: {
    url: "https://pub-b7549539ef594022a5eac2c4bcf45c02.r2.dev/os_lake_district/{z}/{x}/{reverseY}.png",
    bounds: {
      west: -3.554970,
      south: 54.205947,
      east: -2.614862,
      north: 54.753338
    },
    minimumLevel: 14,
    maximumLevel: 18
  },

  // Path network configuration
pathNetwork: {
  url: 'https://pub-b7549539ef594022a5eac2c4bcf45c02.r2.dev/data/lake_district_paths_filtered.geojson',
  color: {
    footpath: '#FF6B6B',              // Red
    bridleway: '#4ECDC4',             // Cyan
    restrictedByway: '#F39C12',       // Orange
    byway: '#9B59B6',                 // Purple
    permissivePath: '#95E1D3',        // Light green
    permissiveBridleway: '#38ADA9',   // Teal
    publicAccess: '#F8B500',          // Gold
    normalUse: '#AAAAAA',             // Grey
    none: '#666666',                  // Dark grey
    default: '#FFE66D'                // Yellow
  },
  width: 2
}

};


formsUrl:'https://forms.office.com/Pages/ResponsePage.aspx?id=-XhTSvQpPk2-iWadA62p2Lo-JJf2VXtCmNRCgKPDNepUOTNCTThIWTFDTk9CM0FUNzZPUDdaVzZRMC4u'

export default config;
