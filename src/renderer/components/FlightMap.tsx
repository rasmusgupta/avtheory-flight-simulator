import React, { useEffect, useRef, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import { LatLngExpression, Icon, DivIcon } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { getAircraftType, getIconRotation } from '../../utils/aircraftUtils';
import aircraftSvg from '../../../assets/images/aircraft.svg';
import heliSvg from '../../../assets/images/heli.svg';

// Fix Leaflet default marker icons
delete (Icon.Default.prototype as any)._getIconUrl;
Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

interface FlightData {
  altitude: number;
  airspeed: number;
  heading: number;
  latitude: number;
  longitude: number;
  verticalSpeed: number;
  aircraft: string;
  groundSpeed: number;
}

interface FlightPathPoint {
  lat: number;
  lng: number;
  altitude: number;
  timestamp: number;
  verticalSpeed: number;
}

interface FlightMapProps {
  flightData: FlightData | null;
  isConnected: boolean;
}

// Custom aircraft marker component
const AircraftMarker: React.FC<{
  position: LatLngExpression;
  heading: number;
  data: FlightData;
}> = ({ position, heading, data }) => {
  // Determine aircraft type and get appropriate icon
  const aircraftInfo = getAircraftType(data.aircraft);
  const rotation = getIconRotation(heading);

  // Get the appropriate SVG based on aircraft type
  const svgIcon = aircraftInfo.type === 'helicopter' ? heliSvg : aircraftSvg;

  // Create custom aircraft icon with SVG
  const aircraftIcon = new DivIcon({
    html: `
      <div style="
        transform: rotate(${rotation}deg);
        width: 24px;
        height: 24px;
        display: flex;
        align-items: center;
        justify-content: center;
        filter: drop-shadow(0 0 3px rgba(0,0,0,0.8));
      ">
        <img src="${svgIcon}" style="width: 20px; height: 20px;" alt="${aircraftInfo.type}" />
      </div>
    `,
    className: 'aircraft-marker',
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  });

  return (
    <Marker position={position} icon={aircraftIcon}>
      <Popup>
        <div style={{ fontSize: '12px', lineHeight: '1.4' }}>
          <strong>Live {aircraftInfo.type === 'helicopter' ? 'Helicopter' : 'Aircraft'} Data</strong><br />
          <strong>Aircraft:</strong> {data.aircraft}<br />
          <strong>Type:</strong> {aircraftInfo.type === 'helicopter' ? 'Helicopter' : 'Fixed-wing Aircraft'}<br />
          <strong>Position:</strong> {data.latitude.toFixed(6)}, {data.longitude.toFixed(6)}<br />
          <strong>Altitude:</strong> {data.altitude} ft<br />
          <strong>Heading:</strong> {data.heading}°<br />
          <strong>Speed:</strong> {data.groundSpeed} kts<br />
          <strong>Vertical Speed:</strong> {data.verticalSpeed} ft/min
        </div>
      </Popup>
    </Marker>
  );
};

// Auto-center map component
const MapController: React.FC<{
  center: LatLngExpression;
  followAircraft: boolean;
}> = ({ center, followAircraft }) => {
  const map = useMap();

  useEffect(() => {
    if (followAircraft) {
      map.setView(center, map.getZoom());
    }
  }, [center, followAircraft, map]);

  return null;
};

export const FlightMap: React.FC<FlightMapProps> = ({ flightData, isConnected }) => {
  const [flightPath, setFlightPath] = useState<FlightPathPoint[]>([]);
  const [followAircraft, setFollowAircraft] = useState(true);
  const lastPositionRef = useRef<{ lat: number; lng: number } | null>(null);
  const [mapCenter, setMapCenter] = useState<LatLngExpression>([0, 0]);
  const [mapZoom, setMapZoom] = useState(16);

  // Calculate distance between two points in meters using Haversine formula
  const calculateDistance = (lat1: number, lng1: number, lat2: number, lng2: number): number => {
    const R = 6371000; // Earth's radius in meters
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
              Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
              Math.sin(dLng/2) * Math.sin(dLng/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
  };

  // Add new flight data point to path
  useEffect(() => {
    if (!flightData || !isConnected) return;

    const newPoint: FlightPathPoint = {
      lat: flightData.latitude,
      lng: flightData.longitude,
      altitude: flightData.altitude,
      timestamp: Date.now(),
      verticalSpeed: flightData.verticalSpeed,
    };

    // Only add point if aircraft has moved at least 10 meters
    const lastPos = lastPositionRef.current;
    if (!lastPos) {
      // First point
      setFlightPath([newPoint]);
      lastPositionRef.current = { lat: newPoint.lat, lng: newPoint.lng };
      setMapCenter([newPoint.lat, newPoint.lng]);
    } else {
      const distanceMoved = calculateDistance(lastPos.lat, lastPos.lng, newPoint.lat, newPoint.lng);

      if (distanceMoved >= 10) { // 10 meters minimum movement
        setFlightPath(prev => {
          // Limit path to last 500 waypoints for performance
          const newPath = [...prev, newPoint];
          return newPath.length > 500 ? newPath.slice(-500) : newPath;
        });

        lastPositionRef.current = { lat: newPoint.lat, lng: newPoint.lng };
      }

      // Always update map center for live tracking
      setMapCenter([newPoint.lat, newPoint.lng]);
    }
  }, [flightData, isConnected]);

  // Get altitude-based color (General Aviation style with smooth transitions)
  const getAltitudeColor = (altitude: number): string => {
    // Clamp altitude to reasonable GA range
    const clampedAlt = Math.max(0, Math.min(altitude, 12000));

    // Define color stops for GA operations
    const colorStops = [
      { alt: 0,    color: [255, 0, 0] },      // Red: Ground level
      { alt: 500,  color: [255, 100, 0] },    // Orange-red: Pattern altitude
      { alt: 1000, color: [255, 165, 0] },    // Orange: Traffic pattern
      { alt: 2000, color: [255, 255, 0] },    // Yellow: Local area
      { alt: 3000, color: [200, 255, 0] },    // Yellow-green: Regional
      { alt: 5000, color: [100, 255, 0] },    // Light green: Cross-country
      { alt: 8000, color: [0, 255, 100] },    // Green: Higher cruise
      { alt: 12000, color: [0, 200, 255] }    // Blue: Max GA altitude
    ];

    // Find the two color stops to interpolate between
    let lowerStop = colorStops[0];
    let upperStop = colorStops[colorStops.length - 1];

    for (let i = 0; i < colorStops.length - 1; i++) {
      if (clampedAlt >= colorStops[i].alt && clampedAlt <= colorStops[i + 1].alt) {
        lowerStop = colorStops[i];
        upperStop = colorStops[i + 1];
        break;
      }
    }

    // Calculate interpolation factor (0 to 1)
    const factor = upperStop.alt === lowerStop.alt
      ? 0
      : (clampedAlt - lowerStop.alt) / (upperStop.alt - lowerStop.alt);

    // Interpolate RGB values
    const r = Math.round(lowerStop.color[0] + (upperStop.color[0] - lowerStop.color[0]) * factor);
    const g = Math.round(lowerStop.color[1] + (upperStop.color[1] - lowerStop.color[1]) * factor);
    const b = Math.round(lowerStop.color[2] + (upperStop.color[2] - lowerStop.color[2]) * factor);

    return `rgb(${r}, ${g}, ${b})`;
  };

  // Generate altitude-colored flight path segments
  const getFlightPathLines = (): React.ReactElement[] => {
    if (flightPath.length < 2) return [];

    const lines: React.ReactElement[] = [];

    for (let i = 1; i < flightPath.length; i++) {
      const prev = flightPath[i - 1];
      const curr = flightPath[i];

      // Use average altitude between two points for color
      const avgAltitude = (prev.altitude + curr.altitude) / 2;
      const color = getAltitudeColor(avgAltitude);

      lines.push(
        <Polyline
          key={`path-${i}`}
          positions={[
            [prev.lat, prev.lng],
            [curr.lat, curr.lng]
          ]}
          color={color}
          weight={4}
          opacity={0.9}
        />
      );
    }

    return lines;
  };

  const clearFlightPath = () => {
    setFlightPath([]);
    lastPositionRef.current = null;
  };

  const toggleFollowAircraft = () => {
    setFollowAircraft(!followAircraft);
  };

  // Default center position (start in the middle of the US if no data)
  const defaultCenter: LatLngExpression = [39.8283, -98.5795];
  const currentCenter = flightData ? [flightData.latitude, flightData.longitude] : defaultCenter;

  return (
    <div style={{ position: 'relative', height: '100%', width: '100%' }}>
      {/* Map Controls */}
      <div style={{
        position: 'absolute',
        top: '10px',
        right: '10px',
        zIndex: 1000,
        display: 'flex',
        flexDirection: 'column',
        gap: '8px'
      }}>
        <button
          onClick={toggleFollowAircraft}
          style={{
            padding: '8px 12px',
            backgroundColor: followAircraft ? '#00ff88' : '#666',
            color: followAircraft ? '#000' : '#fff',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
            fontSize: '12px',
            fontWeight: 'bold',
          }}
        >
          {followAircraft ? '📍 Following' : '📍 Follow Off'}
        </button>
        <button
          onClick={clearFlightPath}
          disabled={flightPath.length === 0}
          style={{
            padding: '8px 12px',
            backgroundColor: flightPath.length > 0 ? '#ff6b6b' : '#666',
            color: '#fff',
            border: 'none',
            borderRadius: '4px',
            cursor: flightPath.length > 0 ? 'pointer' : 'not-allowed',
            fontSize: '12px',
            fontWeight: 'bold',
          }}
        >
          🗑️ Clear Trail
        </button>
      </div>

      {/* Flight Path Stats */}
      {flightPath.length > 0 && (
        <div style={{
          position: 'absolute',
          bottom: '10px',
          left: '10px',
          zIndex: 1000,
          backgroundColor: 'rgba(0,0,0,0.8)',
          color: 'white',
          padding: '8px 12px',
          borderRadius: '4px',
          fontSize: '12px',
          lineHeight: '1.4',
        }}>
          <strong>Flight Path</strong><br />
          Points: {flightPath.length}<br />
          {flightPath.length > 1 && (
            <>
              Started: {new Date(flightPath[0].timestamp).toLocaleTimeString()}<br />
              Duration: {Math.round((Date.now() - flightPath[0].timestamp) / 60000)}m
            </>
          )}
        </div>
      )}

      {/* Map Container */}
      <MapContainer
        center={currentCenter as LatLngExpression}
        zoom={mapZoom}
        style={{ height: '100%', width: '100%' }}
        zoomControl={true}
      >
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        />
        
        {/* Map Controller for auto-centering */}
        <MapController center={currentCenter as LatLngExpression} followAircraft={followAircraft} />

        {/* Flight Path Track */}
        {getFlightPathLines()}

        {/* Aircraft Marker */}
        {flightData && isConnected && (
          <AircraftMarker
            position={[flightData.latitude, flightData.longitude]}
            heading={flightData.heading}
            data={flightData}
          />
        )}
      </MapContainer>

      {/* Connection Status Overlay */}
      {!isConnected && (
        <div style={{
          position: 'absolute',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%)',
          zIndex: 1001,
          backgroundColor: 'rgba(0,0,0,0.9)',
          color: 'white',
          padding: '20px',
          borderRadius: '8px',
          textAlign: 'center',
          fontSize: '16px',
        }}>
          <strong>Map View</strong><br />
          Connect to MSFS24 to see live aircraft tracking
        </div>
      )}
    </div>
  );
};

export default FlightMap;