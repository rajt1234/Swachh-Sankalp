import type { Feature, FeatureCollection, Geometry } from 'geojson';

export interface BoundaryFeature extends Feature {
  properties: {
    name?: string;
    lgd_code?: string;
    type: 'state' | 'ut' | 'district' | 'country';
    state?: string;
    state_name?: string;
    state_lgd?: string;
    district_name?: string;
    district_lgd?: string;
    bounds: [number, number, number, number];
    remarks?: string;
    romanised?: string;
  };
}

export interface BoundariesData extends FeatureCollection {
  features: BoundaryFeature[];
}

let boundariesCache: BoundaryFeature[] | null = null;
let stateNameToLgdCache: Map<string, string> | null = null;
let districtsCache: { name: string; lgd_code: string; bounds: [number, number, number, number]; state: string; stateLgd: string }[] | null = null;
let districtFilesCache: Map<string, GeoJSON.FeatureCollection> = new Map();
let stateBoundsCache: Map<string, [number, number, number, number]> = new Map();

const DISTRICT_FILES_BASE = '/soi_india_boundaries_processed/districts';
const STATES_FILE = '/soi_india_boundaries_processed/states.geojson';

const STATE_NAME_ALIASES: Record<string, string> = {
  'DADRA & NAGAR HAVELI & DAMAN & DIU': 'Dadra and Nagar Haveli and Daman and Diu',
  'ANDAMAN & NICOBAR': 'Andaman and Nicobar Islands',
  'KERALAM': 'Kerala',
  'JAMMU AND KASHMIR': 'Jammu and Kashmir',
};

function normalizeStateName(name: string): string {
  return STATE_NAME_ALIASES[name] || name;
}

async function loadStateNameToLgdMapping(): Promise<Map<string, string>> {
  if (stateNameToLgdCache) {
    return stateNameToLgdCache;
  }

  const mapping = new Map<string, string>();
  
  try {
    const response = await fetch(STATES_FILE, {
      headers: { 'Accept': 'application/json' }
    });
    
    if (!response.ok) {
      throw new Error(`Failed to load state boundaries: ${response.statusText}`);
    }
    
    const data = await response.json() as { type: 'FeatureCollection', features: BoundaryFeature[] };
    
    for (const feature of data.features) {
      const stateName = feature.properties.state_name;
      const stateLgd = feature.properties.state_lgd;
      if (stateName && stateLgd) {
        const normalized = normalizeStateName(stateName);
        mapping.set(normalized.toUpperCase(), stateLgd);
      }
    }
    
    stateNameToLgdCache = mapping;
    return mapping;
  } catch (error) {
    console.warn('Failed to load state LGD mapping:', error);
    stateNameToLgdCache = mapping;
    return mapping;
  }
}

export async function getStateLgd(stateName: string): Promise<string | null> {
  const mapping = await loadStateNameToLgdMapping();
  return mapping.get(normalizeStateName(stateName).toUpperCase()) || null;
}

async function loadDistrictFile(stateLgd: string): Promise<GeoJSON.FeatureCollection | null> {
  if (districtFilesCache.has(stateLgd)) {
    return districtFilesCache.get(stateLgd)!;
  }

  try {
    const paddedLgd = stateLgd.padStart(2, '0');
    const response = await fetch(`${DISTRICT_FILES_BASE}/${paddedLgd}.geojson`, {
      headers: { 'Accept': 'application/json' }
    });
    
    if (!response.ok) {
      console.warn(`Failed to load district file for state LGD ${stateLgd}: ${response.statusText}`);
      return null;
    }
    
    const data = await response.json() as GeoJSON.FeatureCollection;
    districtFilesCache.set(stateLgd, data);
    return data;
  } catch (error) {
    console.warn(`Failed to load district file for state LGD ${stateLgd}:`, error);
    return null;
  }
}

export async function loadStateBoundaries(): Promise<BoundaryFeature[]> {
  if (boundariesCache) {
    return boundariesCache.filter(f => f.properties.type === 'state' || f.properties.type === 'ut');
  }

  try {
    const response = await fetch(STATES_FILE, {
      headers: { 'Accept': 'application/json' }
    });
    
    if (!response.ok) {
      throw new Error(`Failed to load state boundaries: ${response.statusText}`);
    }
    
    const data = await response.json() as { type: 'FeatureCollection', features: BoundaryFeature[] };
    const stateFeatures = data.features.filter(f => f.properties.type === 'state' || f.properties.type === 'ut');
    boundariesCache = data.features;
    
    for (const feature of stateFeatures) {
      if (feature.properties.state_name && feature.geometry) {
        const bounds = calculateBounds(feature.geometry);
        stateBoundsCache.set(feature.properties.state_name.toUpperCase(), bounds);
      }
    }
    
    return stateFeatures;
  } catch (error) {
    console.warn('Failed to load state boundaries:', error);
    return [];
  }
}

export async function preloadBoundaries(): Promise<void> {
  try {
    await loadBoundaries();
  } catch (error) {
    console.warn('Failed to preload boundaries:', error);
  }
}

export async function loadBoundaries(): Promise<BoundaryFeature[]> {
  if (boundariesCache) {
    return boundariesCache;
  }

  try {
    const stateFeatures = await loadStateBoundaries();
    boundariesCache = [...stateFeatures];
    return boundariesCache;
  } catch (error) {
    console.warn('Failed to load boundaries from new dataset:', error);
    boundariesCache = [];
    return boundariesCache;
  }
}

export async function loadDistrictBoundariesForState(stateLgd: string): Promise<BoundaryFeature[]> {
  const districtFile = await loadDistrictFile(stateLgd);
  if (!districtFile) return [];
  
  return districtFile.features.map(feature => ({
    ...feature,
    properties: {
      ...feature.properties,
      type: 'district' as const
    }
  })) as BoundaryFeature[];
}

export async function loadAllDistrictBoundaries(): Promise<BoundaryFeature[]> {
  const allFeatures: BoundaryFeature[] = [];
  const stateLgdCodes = ['01','02','03','04','05','06','07','08','09','10',
    '11','12','13','14','15','17','18','19','20','21','22',
    '23','24','26','27','28','29','30','31','32','33','34','35',
    '36','37'];
  
  for (const stateLgd of stateLgdCodes) {
    try {
      const features = await loadDistrictBoundariesForState(stateLgd);
      allFeatures.push(...features);
    } catch (error) {
      console.warn(`Failed to load district boundaries for state LGD ${stateLgd}:`, error);
    }
  }
  
  return allFeatures;
}

export async function loadDistricts(): Promise<{ name: string; lgd_code: string; bounds: [number, number, number, number]; state: string; stateLgd: string }[]> {
  if (districtsCache) {
    return districtsCache;
  }
  
  const allDistricts: { name: string; lgd_code: string; bounds: [number, number, number, number]; state: string; stateLgd: string }[] = [];
  const stateLgdCodes = ['01','02','03','04','05','06','07','08','09','10',
    '11','12','13','14','15','17','18','19','20','21','22',
    '23','24','26','27','28','29','30','31','32','33','34','35',
    '36','37'];
  
  for (const stateLgd of stateLgdCodes) {
    try {
      const districtFile = await loadDistrictFile(stateLgd);
      if (!districtFile) continue;
      
      const stateName = districtFile.features[0]?.properties?.state_name;
      if (!stateName) continue;
      
      for (const feature of districtFile.features) {
        const props = feature.properties;
        if (!props || props.type !== 'district') continue;
        
        const districtName = props.district_name;
        const districtLgd = props.district_lgd;
        
        if (!districtName || !districtLgd) continue;
        
        const bounds = props.bounds || (feature.geometry ? calculateBounds(feature.geometry) : [0, 0, 0, 0]);
        
        allDistricts.push({
          name: districtName,
          lgd_code: districtLgd,
          bounds,
          state: stateName,
          stateLgd
        });
      }
    } catch (error) {
      console.warn(`Failed to load districts for state LGD ${stateLgd}:`, error);
    }
  }
  
  districtsCache = allDistricts;
  return districtsCache;
}

export async function getStateBounds(stateName: string): Promise<[number, number, number, number] | null> {
  const normalized = normalizeStateName(stateName).toUpperCase();
  
  if (stateBoundsCache.has(normalized)) {
    return stateBoundsCache.get(normalized)!;
  }
  
  try {
    const stateFeatures = await loadStateBoundaries();
    const feature = stateFeatures.find(f => 
      normalizeStateName(f.properties?.state_name || '').toUpperCase() === normalized
    );
    
    if (feature?.geometry) {
      const bounds = calculateBounds(feature.geometry);
      stateBoundsCache.set(normalized, bounds);
      return bounds;
    }
    
    if (feature?.properties?.bounds) {
      stateBoundsCache.set(normalized, feature.properties.bounds);
      return feature.properties.bounds;
    }
  } catch (error) {
    console.warn('Failed to get state bounds from dataset:', error);
  }
  
  return null;
}

async function getDistrictFeatureByLgd(stateLgd: string, districtLgd: string): Promise<GeoJSON.Feature | null> {
  const districtFile = await loadDistrictFile(stateLgd);
  if (!districtFile) return null;
  
  return districtFile.features.find(f => 
    f.properties?.district_lgd === districtLgd
  ) || null;
}

async function getDistrictFeatureByName(stateLgd: string, districtName: string): Promise<GeoJSON.Feature | null> {
  const districtFile = await loadDistrictFile(stateLgd);
  if (!districtFile) return null;
  
  const normalizedName = districtName.toUpperCase();
  return districtFile.features.find(f => 
    f.properties?.district_name?.toUpperCase() === normalizedName
  ) || null;
}

export async function getDistrictBounds(stateName: string, districtName: string): Promise<[number, number, number, number] | null> {
  const stateLgd = await getStateLgd(stateName);
  if (!stateLgd) {
    console.warn(`State LGD not found for: ${stateName}`);
    return null;
  }
  
  let feature = await getDistrictFeatureByName(stateLgd, districtName);
  
  if (!feature) {
    console.warn(`District not found by name: ${districtName} in state ${stateName} (LGD: ${stateLgd})`);
    return null;
  }
  
  if (feature.geometry) {
    return calculateBounds(feature.geometry);
  }
  
  if (feature.properties?.bounds) {
    return feature.properties.bounds;
  }
  
  return null;
}

export async function getDistrictPolygon(stateName: string, districtName: string): Promise<GeoJSON.Feature | null> {
  const stateLgd = await getStateLgd(stateName);
  if (!stateLgd) {
    console.warn(`State LGD not found for: ${stateName}`);
    return null;
  }
  
  const feature = await getDistrictFeatureByName(stateLgd, districtName);
  
  if (!feature) {
    console.warn(`District polygon not found: ${districtName} in state ${stateName} (LGD: ${stateLgd})`);
    return null;
  }
  
  return {
    ...feature,
    properties: {
      ...feature.properties,
      type: 'district'
    }
  } as GeoJSON.Feature;
}

export async function getDistrictBoundsByLgd(stateLgd: string, districtLgd: string): Promise<[number, number, number, number] | null> {
  const feature = await getDistrictFeatureByLgd(stateLgd, districtLgd);
  
  if (!feature) {
    console.warn(`District not found by LGD: ${districtLgd} in state LGD ${stateLgd}`);
    return null;
  }
  
  if (feature.geometry) {
    return calculateBounds(feature.geometry);
  }
  
  if (feature.properties?.bounds) {
    return feature.properties.bounds;
  }
  
  return null;
}

export async function getAllIndiaBounds(): Promise<[number, number, number, number]> {
  return [6.7, 68.1, 37.1, 97.4];
}

export async function getAllStates(): Promise<{ name: string; lgd_code: string; type: 'state' | 'ut' }[]> {
  const stateFeatures = await loadStateBoundaries();
  
  const uts = new Set([
    'Andaman and Nicobar Islands',
    'Chandigarh',
    'Dadra and Nagar Haveli and Daman and Diu',
    'Delhi',
    'Jammu and Kashmir',
    'Ladakh',
    'Lakshadweep',
    'Puducherry'
  ]);
  
  const states = stateFeatures.map(f => ({
    name: normalizeStateName(f.properties?.state_name || ''),
    lgd_code: f.properties?.state_lgd || '',
    type: uts.has(normalizeStateName(f.properties?.state_name || '')) ? 'ut' as const : 'state' as const
  })).filter(s => s.name && s.lgd_code);
  
  return states.sort((a, b) => a.name.localeCompare(b.name));
}

export async function getDistrictsForState(stateName: string): Promise<{ name: string; lgd_code: string; bounds: [number, number, number, number] }[]> {
  const stateLgd = await getStateLgd(stateName);
  if (!stateLgd) {
    console.warn(`State LGD not found for: ${stateName}`);
    return [];
  }
  
  const districtFile = await loadDistrictFile(stateLgd);
  if (!districtFile) {
    console.warn(`District file not found for state LGD: ${stateLgd}`);
    return [];
  }
  
  const districts = districtFile.features
    .filter(f => f.properties?.type === 'district')
    .map(f => ({
      name: f.properties?.district_name || '',
      lgd_code: f.properties?.district_lgd || '',
      bounds: f.properties?.bounds || (f.geometry ? calculateBounds(f.geometry) : [0, 0, 0, 0])
    }))
    .filter(d => d.name && d.lgd_code)
    .sort((a, b) => a.name.localeCompare(b.name));
  
  return districts;
}

export async function getBoundsForFilter(state: string, district: string): Promise<[number, number, number, number] | null> {
  if (state === 'all') {
    return getAllIndiaBounds();
  }
  
  if (district !== 'all') {
    return getDistrictBounds(state, district);
  }
  
  return getStateBounds(state);
}

function calculateBounds(geometry: Geometry): [number, number, number, number] {
  let minLon = 180, maxLon = -180, minLat = 90, maxLat = -90;
  
  function extract(coord: unknown): void {
    if (Array.isArray(coord)) {
      if (Array.isArray(coord[0])) {
        coord.forEach(extract);
      } else if (coord.length >= 2) {
        const [lon, lat] = coord as [number, number];
        if (lon < minLon) minLon = lon;
        if (lon > maxLon) maxLon = lon;
        if (lat < minLat) minLat = lat;
        if (lat > maxLat) maxLat = lat;
      }
    }
  }
  
  if (geometry.type === 'Polygon') {
    geometry.coordinates.forEach(ring => ring.forEach(extract));
  } else if (geometry.type === 'MultiPolygon') {
    geometry.coordinates.forEach(poly => poly.forEach(ring => ring.forEach(extract)));
  }
  
  return [minLat, minLon, maxLat, maxLon];
}