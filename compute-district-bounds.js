// compute-district-bounds.js
// Run with: node compute-district-bounds.js
// This script computes approximate district bounds by subdividing state bounds

const fs = require('fs');
const path = require('path');

// Read the GeoJSON file to get state bounds
const geojsonPath = path.join(__dirname, 'public', 'india-boundaries.geojson');
const geojsonData = JSON.parse(fs.readFileSync(geojsonPath, 'utf8'));

// Extract state bounds
const stateBounds = {};
geojsonData.features.forEach(feature => {
  if (feature.properties.type === 'state' || feature.properties.type === 'ut') {
    stateBounds[feature.properties.name] = feature.properties.bounds;
  }
});

// Read the districts file
const districtsPath = path.join(__dirname, 'src', 'lib', 'districts.ts');
const districtsContent = fs.readFileSync(districtsPath, 'utf8');

// Parse the districts data - we'll extract the INDIA_STATES_DISTRICTS array
const districtsMatch = districtsContent.match(/export const INDIA_STATES_DISTRICTS: StateDistrict\[\] = (\[[\s\S]*?\]);/);
if (!districtsMatch) {
  console.error('Could not find INDIA_STATES_DISTRICTS in districts.ts');
  process.exit(1);
}

const districtsData = eval(districtsMatch[1]);

// Compute approximate bounds for each district by subdividing state bounds
function computeDistrictBounds(stateName, districts) {
  const stateBound = {
    'Andhra Pradesh': [12.6, 76.8, 19.9, 84.8],
    'Arunachal Pradesh': [26.6, 91.6, 29.5, 97.4],
    'Assam': [24.1, 89.7, 28.0, 96.1],
    'Bihar': [24.3, 83.3, 27.5, 88.3],
    'Chhattisgarh': [17.8, 80.2, 24.1, 84.4],
    'Goa': [14.9, 73.7, 15.8, 74.4],
    'Gujarat': [20.1, 68.2, 24.7, 74.5],
    'Haryana': [27.6, 74.5, 30.9, 77.6],
    'Himachal Pradesh': [30.4, 75.6, 33.3, 79.1],
    'Jharkhand': [21.9, 83.5, 25.4, 88.0],
    'Karnataka': [11.6, 74.1, 18.5, 78.6],
    'Kerala': [8.2, 74.8, 12.8, 77.4],
    'Madhya Pradesh': [21.1, 74.0, 26.9, 82.8],
    'Maharashtra': [15.6, 72.6, 22.0, 80.9],
    'Manipur': [23.8, 93.0, 25.7, 94.8],
    'Meghalaya': [25.1, 89.7, 26.7, 92.9],
    'Mizoram': [21.9, 92.2, 24.6, 93.5],
    'Nagaland': [25.1, 93.2, 27.0, 95.2],
    'Odisha': [17.8, 81.4, 22.6, 87.5],
    'Punjab': [29.5, 73.9, 32.5, 76.9],
    'Rajasthan': [23.0, 69.5, 30.2, 78.3],
    'Sikkim': [27.1, 88.0, 28.1, 88.9],
    'Tamil Nadu': [8.1, 76.2, 13.6, 80.3],
    'Telangana': [15.8, 77.0, 19.9, 81.8],
    'Tripura': [22.9, 91.1, 24.6, 92.6],
    'Uttar Pradesh': [23.9, 77.0, 30.4, 84.6],
    'Uttarakhand': [28.7, 77.5, 31.5, 81.0],
    'West Bengal': [21.5, 85.8, 27.1, 89.9],
    'Andaman and Nicobar Islands': [6.7, 92.2, 13.6, 94.0],
    'Chandigarh': [30.6, 76.6, 30.8, 76.9],
    'Dadra and Nagar Haveli and Daman and Diu': [20.1, 72.8, 20.7, 73.2],
    'Delhi': [28.4, 76.8, 28.9, 77.3],
    'Jammu and Kashmir': [32.3, 73.3, 37.1, 80.3],
    'Ladakh': [32.3, 76.0, 37.1, 79.5],
    'Lakshadweep': [8.3, 71.5, 12.3, 73.7],
    'Puducherry': [11.6, 79.6, 12.0, 79.9],
  };
  
  const bounds = stateBound[stateName];
  if (!bounds) {
    console.warn(`No bounds found for state: ${stateName}`);
    return districts.map(d => ({ ...d, bounds: [0, 0, 0, 0] }));
  }
  
  const [south, west, north, east] = bounds;
  const latRange = north - south;
  const lngRange = east - west;
  const numDistricts = districts.length;
  
  // Calculate grid dimensions (try to make it roughly square)
  const gridCols = Math.ceil(Math.sqrt(numDistricts * lngRange / latRange));
  const gridRows = Math.ceil(numDistricts / gridCols);
  
  const latStep = latRange / gridRows;
  const lngStep = lngRange / gridCols;
  
  return districts.map((district, index) => {
    const row = Math.floor(index / gridCols);
    const col = index % gridCols;
    
    const districtSouth = south + row * latStep;
    const districtWest = west + col * lngStep;
    const districtNorth = Math.min(districtSouth + latStep, north);
    const districtEast = Math.min(districtWest + lngStep, east);
    
    return {
      ...district,
      bounds: [districtSouth, districtWest, districtNorth, districtEast]
    };
  });
}

// Process all states
const updatedStates = districtsData.map(stateDistrict => {
  const updatedDistricts = computeDistrictBounds(stateDistrict.state, stateDistrict.districts);
  return {
    state: stateDistrict.state,
    districts: updatedDistricts
  };
});

// Generate the updated file content
function generateFileContent(updatedStates) {
  let content = `// Indian States and Districts Master Data
// Based on official Local Government Directory (LGD) data
// Source: https://lgdirectory.gov.in/
// NOTE: District bounds are APPROXIMATE (computed by subdividing state bounds)
// For precise boundaries, use actual district polygons from LGD/Survey of India

export interface District {
  id: string;           // LGD code or stable identifier
  name: string;         // Display name
  state: string;        // Parent state name
  lgdCode?: string;     // Official LGD code
  bounds?: [number, number, number, number]; // [south, west, north, east] - APPROXIMATE
}

export interface StateDistrict {
  state: string;
  districts: District[];
}

// Complete Indian States and Districts data
// Source: Local Government Directory (LGD) - Ministry of Panchayati Raj
export const INDIA_STATES_DISTRICTS: StateDistrict[] = [
`;

  updatedStates.forEach((stateDistrict, stateIndex) => {
    content += `  {\n    state: '${stateDistrict.state}',\n    districts: [\n`;
    
    stateDistrict.districts.forEach((district, districtIndex) => {
      const boundsStr = district.bounds 
        ? `[${district.bounds.map(b => b.toFixed(4)).join(', ')}]`
        : 'undefined';
      content += `      { id: '${district.id}', name: '${district.name}', state: '${district.state}'${district.lgdCode ? `, lgdCode: '${district.lgdCode}'` : ''}${district.bounds ? `, bounds: ${boundsStr}` : ''} }${districtIndex < stateDistrict.districts.length - 1 ? ',' : ''}\n`;
    });
    
    content += `    ]\n  }${stateIndex < updatedStates.length - 1 ? ',' : ''}\n`;
  });
  
  content += `];\n`;
  return content;
}

const newContent = generateFileContent(updatedStates);
fs.writeFileSync(districtsPath, newContent);
console.log('Updated districts.ts with approximate district bounds');
console.log('NOTE: These bounds are APPROXIMATE (computed by subdividing state bounds)');
console.log('For precise boundaries, use actual district polygons from LGD/Survey of India');