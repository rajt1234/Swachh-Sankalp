'use client'

import { MapContainer, TileLayer, GeoJSON } from 'react-leaflet'
import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

// Props kept for future marker implementation
interface MapComponentProps {
  hotspotData?: never[]
  binData?: never[]
  selectedHotspot?: never
  setSelectedHotspot?: never
}

const DEFAULT_CENTER = [20.5937, 78.9629] as const
const DEFAULT_ZOOM = 5

// Color mapping for state boundaries
const getStateStyle = (feature: GeoJSON.Feature<GeoJSON.Geometry, GeoJSON.GeoJsonProperties> | undefined) => {
  if (!feature) return {}
  const lgdCode = feature.properties?.state_lgd
  // Generate consistent color based on LGD code
  const hash = String(lgdCode).split('').reduce((acc, char) => acc + char.charCodeAt(0), 0)
  const hue = (hash * 137) % 360
  return {
    weight: 1.5,
    color: `hsl(${hue}, 60%, 40%)`,
    fillColor: `hsl(${hue}, 60%, 55%)`,
    fillOpacity: 0.15,
    opacity: 0.8,
  }
}

// Style for district boundaries
const getDistrictStyle = (feature: GeoJSON.Feature<GeoJSON.Geometry, GeoJSON.GeoJsonProperties> | undefined) => {
  if (!feature) return {}
  return {
    weight: 1,
    color: '#6b7280',
    fillColor: '#9ca3af',
    fillOpacity: 0.08,
    opacity: 0.5,
  }
}

// Highlight style on hover
const highlightStyle = {
  weight: 2.5,
  color: '#FF9933',
  fillOpacity: 0.25,
  opacity: 1,
}

// Reset to default style
const resetStyle = (layer: L.Layer, originalStyle: L.PathOptions) => {
  if ('setStyle' in layer) {
    (layer as L.Path).setStyle(originalStyle)
  }
}

export default function MapComponent() {
  const mapRef = useRef<L.Map | null>(null)
  const [statesData, setStatesData] = useState<GeoJSON.FeatureCollection | null>(null)
  const [districtsData, setDistrictsData] = useState<GeoJSON.FeatureCollection | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const layersRef = useRef<L.GeoJSON[]>([])

  // Load GeoJSON data
  useEffect(() => {
    const loadGeoJSON = async () => {
      try {
        setLoading(true)
        setError(null)

        // Load states GeoJSON
        const statesResponse = await fetch('/soi_india_boundaries_processed/states.geojson')
        if (!statesResponse.ok) {
          throw new Error(`Failed to load states: ${statesResponse.statusText}`)
        }
        const statesJson = await statesResponse.json()

        // Validate GeoJSON structure
        if (statesJson.type !== 'FeatureCollection' || !Array.isArray(statesJson.features)) {
          throw new Error('Invalid states GeoJSON structure')
        }

        setStatesData(statesJson)

        // Optionally load districts (can be heavy - 37 files)
        // For now, we'll load a combined districts file if available, or skip
        // You can uncomment and modify to load districts if needed

        setLoading(false)
      } catch (err) {
        console.error('Failed to load GeoJSON:', err)
        setError(err instanceof Error ? err.message : 'Failed to load geographic data')
        setLoading(false)
      }
    }

    loadGeoJSON()
  }, [])

  // Fit map to states bounds when data loads
  useEffect(() => {
    if (mapRef.current && statesData) {
      const geoJsonLayer = L.geoJSON(statesData)
      const bounds = geoJsonLayer.getBounds()
      if (bounds.isValid()) {
        mapRef.current.fitBounds(bounds, { padding: [20, 20] })
      }
    }
  }, [statesData])

  if (loading) {
    return (
      <MapContainer
        center={[20.5937, 78.9629]}
        zoom={5}
        className="h-full w-full z-0"
        scrollWheelZoom={true}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <div className="flex items-center justify-center h-full w-full">
          <div className="text-center">
            <div className="w-12 h-12 border-4 border-saffron border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-gray-600">Loading geographic data...</p>
          </div>
        </div>
      </MapContainer>
    )
  }

  if (error) {
    return (
      <MapContainer
        center={[20.5937, 78.9629]}
        zoom={5}
        className="h-full w-full z-0"
        scrollWheelZoom={true}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <div className="flex items-center justify-center h-full w-full bg-gray-50">
          <div className="text-center p-4">
            <div className="text-red-600 font-medium mb-2">Failed to load map data</div>
            <p className="text-sm text-gray-500">{error}</p>
          </div>
        </div>
      </MapContainer>
    )
  }

  return (
    <MapContainer
      ref={mapRef}
      center={[20.5937, 78.9629]}
      zoom={5}
      className="h-full w-full z-0"
      scrollWheelZoom={true}
      whenReady={() => {}}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      {/* States GeoJSON Layer */}
      {statesData && (
        <GeoJSON
          data={statesData}
          style={getStateStyle}
          onEachFeature={(feature: GeoJSON.Feature<GeoJSON.Geometry, GeoJSON.GeoJsonProperties>, layer: L.Layer) => {
            // Store original style for reset
            const originalStyle = getStateStyle(feature)
            
            layer.on({
              mouseover: (e) => {
                const layerTarget = e.target
                layerTarget.setStyle(highlightStyle)
                layerTarget.bringToFront()
                
                // Show tooltip with state name
                const stateName = feature.properties?.state_name || 'Unknown'
                const lgdCode = feature.properties?.state_lgd || 'N/A'
                layerTarget.bindTooltip(`${stateName} (LGD: ${lgdCode})`, {
                  sticky: true,
                  direction: 'top',
                  offset: [0, -10],
                  className: 'leaflet-tooltip-custom',
                }).openTooltip()
              },
              mouseout: (e) => {
                const layerTarget = e.target
                resetStyle(layerTarget, getStateStyle(feature))
                layerTarget.unbindTooltip()
              },
              click: (e) => {
                const stateName = feature.properties?.state_name || 'Unknown'
                const lgdCode = feature.properties?.state_lgd || 'N/A'
                console.log('State clicked:', stateName, lgdCode)
              },
            })
          }}
        />
      )}

      {/* Floating Legend */}
      <div className="absolute bottom-4 left-4 z-[1000] w-[170px] bg-white/95 backdrop-blur-sm rounded-lg shadow-lg border border-gray-200 p-3 pointer-events-none">
        <div className="flex items-center gap-2 mb-2 pb-2 border-b border-gray-100">
          <span className="text-xs font-semibold text-navy">Legend</span>
        </div>
        <div className="space-y-2 text-xs text-gray-700">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-red-500 flex-shrink-0" />
            <span>High Severity</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-yellow-500 flex-shrink-0" />
            <span>Medium Severity</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-green-500 flex-shrink-0" />
            <span>Low Severity</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full bg-saffron flex-shrink-0" />
            <span>Fill Level</span>
          </div>
        </div>
      </div>
    </MapContainer>
  )
}