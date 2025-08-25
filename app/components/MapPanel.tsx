'use client';

import { useEffect, useRef, useState } from 'react';
import type { GeoJSONFeatureCollection } from '../lib/types';

interface MapPanelProps {
  geoData: GeoJSONFeatureCollection | null;
  loading: boolean;
}

export default function MapPanel({ geoData, loading }: MapPanelProps) {
  const mapContainer = useRef<HTMLDivElement>(null);
  const map = useRef<any>(null);
  const [mapLoaded, setMapLoaded] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);

  useEffect(() => {
    if (!mapContainer.current || map.current) return;

    const initMap = async () => {
      try {
        // Dynamic import to avoid SSR issues
        const maplibregl = await import('maplibre-gl');

        map.current = new maplibregl.Map({
          container: mapContainer.current!,
          style: {
            version: 8,
            sources: {
              'osm': {
                type: 'raster',
                tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
                tileSize: 256,
                attribution: '© OpenStreetMap contributors'
              }
            },
            layers: [
              {
                id: 'osm-tiles',
                type: 'raster',
                source: 'osm',
                minzoom: 0,
                maxzoom: 22
              }
            ]
          },
          center: [-98.5795, 39.8283], // Center of US
          zoom: 4
        });

        map.current.on('load', () => {
          setMapLoaded(true);
        });

        map.current.on('error', (e: any) => {
          setMapError('Map failed to load');
          console.error('MapLibre error:', e);
        });
      } catch (error) {
        setMapError('Failed to load map library');
        console.error('MapLibre import error:', error);
      }
    };

    initMap();

    return () => {
      if (map.current) {
        map.current.remove();
        map.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!map.current || !mapLoaded || !geoData) return;

    const updateMap = async () => {
      // Remove existing source and layer if they exist
      if (map.current.getSource('parcels')) {
        map.current.removeLayer('parcels-fill');
        map.current.removeLayer('parcels-outline');
        map.current.removeSource('parcels');
      }

      // Add new source and layers
      map.current.addSource('parcels', {
        type: 'geojson',
        data: geoData
      });

      map.current.addLayer({
        id: 'parcels-fill',
        type: 'fill',
        source: 'parcels',
        paint: {
          'fill-color': '#3b82f6',
          'fill-opacity': 0.3
        }
      });

      map.current.addLayer({
        id: 'parcels-outline',
        type: 'line',
        source: 'parcels',
        paint: {
          'line-color': '#1d4ed8',
          'line-width': 2
        }
      });

      // Fit bounds to the data (simplified to avoid TypeScript issues)
      if (geoData.features.length > 0) {
        try {
          const maplibregl = await import('maplibre-gl');
          const bounds = new maplibregl.LngLatBounds();
          
          // Simple bounds calculation - just use the first feature
          const firstFeature = geoData.features[0];
          if (firstFeature.geometry.type === 'Polygon') {
            const coords = firstFeature.geometry.coordinates[0] as number[][];
            coords.forEach((coord: number[]) => {
              if (coord.length >= 2) {
                bounds.extend([coord[0], coord[1]]);
              }
            });
          }
          
          if (!bounds.isEmpty()) {
            map.current.fitBounds(bounds, {
              padding: 50,
              maxZoom: 16
            });
          }
        } catch (error) {
          console.warn('Failed to fit bounds:', error);
        }
      }
    };

    updateMap();
  }, [geoData, mapLoaded]);

  if (mapError) {
    return (
      <div className="bg-white shadow-sm border border-gray-200 rounded-lg p-6">
        <div className="text-center">
          <div className="text-red-500 text-2xl mb-2">🗺️</div>
          <h3 className="text-lg font-medium text-gray-900 mb-2">Map Unavailable</h3>
          <p className="text-gray-600 mb-4">{mapError}</p>
          <p className="text-sm text-gray-500">
            The map requires MapLibre GL to be available. Check your network connection and try refreshing the page.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white shadow-sm border border-gray-200 rounded-lg">
      <div className="px-6 py-4 border-b border-gray-200">
        <h2 className="text-lg font-medium text-gray-900">Map View</h2>
        {loading && (
          <p className="text-sm text-gray-500 mt-1">Loading map data...</p>
        )}
      </div>
      
      <div className="relative">
        <div 
          ref={mapContainer} 
          className="w-full h-96"
          style={{ minHeight: '384px' }}
        />
        
        {!mapLoaded && (
          <div className="absolute inset-0 bg-gray-100 flex items-center justify-center">
            <div className="text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600 mx-auto mb-2"></div>
              <p className="text-sm text-gray-600">Loading map...</p>
            </div>
          </div>
        )}
        
        {geoData && geoData.features.length === 0 && (
          <div className="absolute inset-0 bg-white bg-opacity-90 flex items-center justify-center">
            <div className="text-center">
              <div className="text-gray-400 text-2xl mb-2">📍</div>
              <p className="text-sm text-gray-600">No geographic data available for current results</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
