#!/usr/bin/env node
/**
 * Convert Survey of India Shapefiles to GeoJSON with EPSG:4326 transformation
 * Reads State_Boundary.shp and District_Boundary.shp (EPSG:7755)
 * Transforms to EPSG:4326 (WGS84) for Leaflet compatibility
 * Filters out disputed/invalid features
 * Outputs public/india-boundaries.geojson
 */

const shp = require('shapefile');
const proj4 = require('proj4');
const fs = require('fs');
const path = require('path');

// Define EPSG:7755 (Lambert Conformal Conic WGS84) - from PRJ files
proj4.defs('EPSG:7755', '+proj=lcc +lat_1=12.472944 +lat_2=35.172806 +lat_0=24 +lon_0=80 +x_0=4000000 +y_0=4000000 +ellps=WGS84 +datum=WGS84 +units=m +no_defs');

  // Transform coordinates from EPSG:7755 to EPSG:4326 with validation
  function transformCoordinates(coords) {
    return coords.map(([x, y]) => {
      // Skip invalid coordinates
      if (typeof x !== 'number' || typeof y !== 'number' || 
          !isFinite(x) || !isFinite(y) || isNaN(x) || isNaN(y)) {
        return [0, 0]; // Will be filtered out later
      }
      const [lon, lat] = proj4('EPSG:7755', 'EPSG:4326', [x, y]);
      return [lon, lat];
    });
  }

  // Transform geometry (Polygon or MultiPolygon) with coordinate validation
  function transformGeometry(geometry) {
    if (!geometry || !geometry.coordinates) return geometry;
    const transformed = { ...geometry };
    
    if (geometry.type === 'Polygon') {
      transformed.coordinates = geometry.coordinates.map(ring => {
        const validCoords = ring
          .filter(coord => isValidCoordinate(coord))
          .map(coord => {
            try {
              return proj4('EPSG:7755', 'EPSG:4326', coord);
            } catch (e) {
              console.error('Projection failed for coord:', coord, e);
              return [0, 0];
            }
          });
        // If all coordinates were filtered out, return empty ring to avoid proj4 error
        return validCoords.length > 0 ? validCoords : [[0, 0]];
      });
    } else if (geometry.type === 'MultiPolygon') {
      transformed.coordinates = geometry.coordinates.map(polygon =>
        polygon.map(ring => {
          const validCoords = ring
            .filter(coord => isValidCoordinate(coord))
            .map(coord => {
              try {
                return proj4('EPSG:7755', 'EPSG:4326', coord);
              } catch (e) {
                console.error('Projection failed for coord:', coord, e);
                return [0, 0];
              }
            });
          return validCoords.length > 0 ? validCoords : [[0, 0]];
        })
      );
    }
    return transformed;
  }

// Validate coordinate - strict 2D validation
function isValidCoordinate(coord) {
  return Array.isArray(coord) && coord.length === 2 &&
         typeof coord[0] === 'number' && typeof coord[1] === 'number' &&
         isFinite(coord[0]) && isFinite(coord[1]) &&
         !isNaN(coord[0]) && !isNaN(coord[1]);
}

// Check if feature should be excluded
function shouldExcludeState(props) {
  const state = props.STATE || '';
  return state.includes('DISPUTED');
}

function shouldExcludeDistrict(props) {
  const stateLgd = props.STATE_LGD;
  const distLgd = props.DIST_LGD;
  if (!stateLgd || stateLgd === 'NOT AVAILABLE' || stateLgd === 'null') return true;
  if (!props.DIST_LGD || props.DIST_LGD === 'NOT AVAILABLE' || props.DIST_LGD === 'null') return true;
  return false;
}

// Validate geometry
function isValidGeometry(geometry) {
  if (!geometry || !geometry.coordinates) return false;
  if (geometry.type === 'Polygon') {
    return geometry.coordinates.length > 0 && geometry.coordinates[0].length >= 4;
  }
  if (geometry.type === 'MultiPolygon') {
    return geometry.coordinates.length > 0 &&
           geometry.coordinates.every(poly => poly.length > 0 && poly[0].length >= 4);
  }
  return false;
}

function calculateBounds(geometry) {
  let minLon = 180, maxLon = -180, minLat = 90, maxLat = -90;
  function extract(coord) {
    if (Array.isArray(coord[0])) {
      coord.forEach(extract);
    } else {
      if (coord[0] < minLon) minLon = coord[0];
      if (coord[0] > maxLon) maxLon = coord[0];
      if (coord[1] < minLat) minLat = coord[1];
      if (coord[1] > maxLat) maxLat = coord[1];
    }
  }
  if (geometry.type === 'Polygon') {
    geometry.coordinates.forEach(ring => ring.forEach(extract));
  } else if (geometry.type === 'MultiPolygon') {
    geometry.coordinates.forEach(poly => poly.forEach(ring => ring.forEach(extract)));
  }
  return [minLon, minLat, maxLon, maxLat];
}


// Define EPSG:7755 (Lambert Conformal Conic WGS84) - from PRJ files
proj4.defs('EPSG:7755', '+proj=lcc +lat_1=12.472944 +lat_2=35.172806 +lat_0=24 +lon_0=80 +x_0=4000000 +y_0=4000000 +ellps=WGS84 +datum=WGS84 +units=m +no_defs');

async function convertShapefiles() {
  console.log('Converting Survey of India Shapefiles to GeoJSON...');

  const stateFeatures = [];
  const districtFeatures = [];
  const stats = {
    totalStates: 0, validStates: 0, excludedDisputedStates: 0,
    totalDistricts: 0, validDistricts: 0, excludedMissingLGD: 0,
    polygons: 0, multiPolygons: 0, invalidGeometries: 0
  };

  // Process State Boundaries
  console.log('\nProcessing State Boundaries...');
  const stateSource = await require('shapefile').open('temp_extract/State_Boundary.shp');
  let stateResult = await stateSource.read();
  while (!stateResult.done) {
    const feature = stateResult.value;
    const props = feature.properties;
    
    if (shouldExcludeState(props)) {
      console.log(`  Excluded disputed state: ${props.STATE}`);
      stateResult = await stateSource.read();
      continue;
    }
    
    const transformedGeometry = transformGeometry(feature.geometry);
    
    if (!isValidGeometry(transformedGeometry)) {
      stateResult = await stateSource.read();
      continue;
    }
    
    if (transformedGeometry.type === 'Polygon') stats.polygons++;
    else if (transformedGeometry.type === 'MultiPolygon') stats.multiPolygons++;
    
    stateFeatures.push({
      type: 'Feature',
      properties: {
        type: 'state',
        state_name: feature.properties.STATE,
        state_lgd: feature.properties.STATE_LGD || '',
        bounds: calculateBounds(transformedGeometry)
      },
      geometry: transformedGeometry
    });
    
    stats.validStates++;
    stateResult = await stateSource.read();
  }
  
  console.log('\nProcessing District Boundaries...');
  const districtSource = await require('shapefile').open('temp_extract/District_Boundary.shp');
  let districtResult = await districtSource.read();
  while (!districtResult.done) {
    const feature = districtResult.value;
    const props = feature.properties;
    
    if (shouldExcludeDistrict(props)) {
      districtResult = await districtSource.read();
      continue;
    }
    
    const transformedGeometry = transformGeometry(feature.geometry);
    
    if (!isValidGeometry(transformedGeometry)) {
      districtResult = await districtSource.read();
      continue;
    }
    
    if (transformedGeometry.type === 'Polygon') stats.polygons++;
    else if (transformedGeometry.type === 'MultiPolygon') stats.multiPolygons++;
    
    districtFeatures.push({
      type: 'Feature',
      properties: {
        type: 'district',
        state_name: feature.properties.STATE_UT,
        state_lgd: feature.properties.STATE_LGD,
        district_name: feature.properties.DISTRICT,
        district_lgd: feature.properties.DIST_LGD,
        remarks: feature.properties.REMARKS || '',
        romanised: feature.properties.ROMANISED || ''
      },
      geometry: transformedGeometry
    });
    
    stats.validDistricts++;
    districtResult = await districtSource.read();
  }

  // Add bounds to all features
  stateFeatures.forEach(f => {
    f.properties.bounds = calculateBounds(f.geometry);
  });
  
  districtFeatures.forEach(f => {
    f.properties.bounds = calculateBounds(f.geometry);
  });
  
  // Create FeatureCollection
  const outputPath = path.join(__dirname, '..', 'public', 'india-boundaries.geojson');
  
  // Write in chunks to avoid string length issues
  const writeStream = fs.createWriteStream(outputPath);
  writeStream.write('{\n  "type": "FeatureCollection",\n  "features": [\n');
  
  const allFeatures = [...stateFeatures, ...districtFeatures];
  for (let i = 0; i < allFeatures.length; i++) {
    const featureStr = JSON.stringify(allFeatures[i]);
    if (i > 0) writeStream.write(',\n');
    writeStream.write('  ' + featureStr);
  }
  
  writeStream.write('\n  ]\n}');
  writeStream.end();
  
  console.log('\nConversion Complete!');
  console.log('Validation Report:');
  console.log(`  States: ${stateFeatures.length} valid`);
  console.log(`  Districts: ${districtFeatures.length} valid`);
  console.log(`  Polygons: ${stateFeatures.filter(f=>f.geometry.type==='Polygon').length + districtFeatures.filter(f=>f.geometry.type==='Polygon').length}`);
  console.log(`  MultiPolygons: ${stateFeatures.filter(f=>f.geometry.type==='MultiPolygon').length + districtFeatures.filter(f=>f.geometry.type==='MultiPolygon').length}`);
  console.log(`\nOutput written to: ${outputPath}`);
}

function shouldExcludeState(props) {
  return (props.STATE || '').includes('DISPUTED');
}

function shouldExcludeDistrict(props) {
  const stateLgd = props.STATE_LGD;
  const distLgd = props.DIST_LGD;
  if (!stateLgd || stateLgd === 'NOT AVAILABLE' || stateLgd === 'null') return true;
  if (!props.DIST_LGD || props.DIST_LGD === 'NOT AVAILABLE' || props.DIST_LGD === 'null') return true;
  return false;
}

function isValidGeometry(geometry) {
  if (!geometry || !geometry.coordinates) return false;
  if (geometry.type === 'Polygon') {
    return geometry.coordinates.length > 0 && geometry.coordinates[0].length >= 4;
  }
  if (geometry.type === 'MultiPolygon') {
    return geometry.coordinates.length > 0 &&
           geometry.coordinates.every(poly => poly.length > 0 && poly[0].length >= 4);
  }
  return false;
}

function calculateBounds(geometry) {
  let minLon = 180, maxLon = -180, minLat = 90, maxLat = -90;
  function extract(coord) {
    if (Array.isArray(coord[0])) coord.forEach(extract);
    else {
      if (coord[0] < minLon) minLon = coord[0];
      if (coord[0] > maxLon) maxLon = coord[0];
      if (coord[1] < minLat) minLat = coord[1];
      if (coord[1] > maxLat) maxLat = coord[1];
    }
  }
  if (geometry.type === 'Polygon') geometry.coordinates.forEach(ring => ring.forEach(extract));
  else if (geometry.type === 'MultiPolygon') geometry.coordinates.forEach(poly => poly.forEach(ring => ring.forEach(extract)));
  return [minLon, minLat, maxLon, maxLat];
}

proj4.defs('EPSG:7755', '+proj=lcc +lat_1=12.472944 +lat_2=35.172806 +lat_0=24 +lon_0=80 +x_0=4000000 +y_0=4000000 +ellps=WGS84 +datum=WGS84 +units=m +no_defs');

async function main() {
  await convertShapefiles();
}

main().catch(console.error);