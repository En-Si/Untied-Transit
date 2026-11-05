import React, { useEffect, useState, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Tooltip, Polyline, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

const getAlertIcon = (type) => {
  let bg = '#ff9800'; 
  let symbol = '⚠️';
  
  const t = (type || '').toLowerCase();
  if (t.includes('accident') || t.includes('collision') || t.includes('emergency')) {
    bg = '#ef4444'; 
    symbol = '🚨';
  } else if (t.includes('congestion') || t.includes('traffic') || t.includes('delay')) {
    bg = '#eab308'; 
    symbol = '🚗';
  }

  return L.divIcon({
    className: '', 
    html: `<div style="background-color: ${bg}; color: white; width: 32px; height: 32px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 16px; box-shadow: 0 4px 8px rgba(0,0,0,0.4); border: 2px solid white; cursor: pointer;">${symbol}</div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    popupAnchor: [0, -16],
  });
};

const PRECISE_LANDMARKS = {
  "2800 midland": [43.7915, -79.2932],
  "midland avenue": [43.7915, -79.2932],
  "finch": [43.7804, -79.4163],
  "finch station": [43.7804, -79.4163],
  "toronto finch station": [43.7804, -79.4163],
  "zoo": [43.8202, -79.1825],
  "toronto zoo": [43.8202, -79.1825],
  "seneca": [43.7955, -79.3496],
  "polytechnic": [43.7955, -79.3496],
  "yorkdale": [43.7251, -79.4524],
  "eaton": [43.6544, -79.3807],
  "cf toronto eaton centre": [43.6544, -79.3807],
  "centennial": [43.7853, -79.2274],
  "college": [43.7853, -79.2274],
  "pearson": [43.6777, -79.6248],
  "airport": [43.6777, -79.6248],
  "union": [43.6456, -79.3806],
  "tmu": [43.6577, -79.3788],
  "tmu station": [43.6577, -79.3788],
  "ryerson": [43.6577, -79.3788],
  "kennedy": [43.7325, -79.2635],
  "scarborough": [43.7764, -79.2577],
  "scarborough centre": [43.7764, -79.2577],
  "fairview mall": [43.7781, -79.3458],
  "york mills": [43.7441, -79.4066],
  "sheppard-yonge": [43.7615, -79.4109],
  "don mills": [43.7753, -79.3346]
};

const geocodeCache = new Map();

async function fetchCoordinates(placeName) {
  if (!placeName || typeof placeName !== 'string') return [43.6532, -79.3832];
  const lower = placeName.toLowerCase().trim();

  if (geocodeCache.has(lower)) return geocodeCache.get(lower);

  for (const [key, coords] of Object.entries(PRECISE_LANDMARKS)) {
    if (lower.includes(key)) {
      geocodeCache.set(lower, coords);
      return coords;
    }
  }
  
  try {
    const query = encodeURIComponent(`${placeName}, Toronto, ON, Canada`);
    const url = `https://nominatim.openstreetmap.org/search?format=json&q=${query}&addressdetails=1&viewbox=-79.64,43.85,-79.12,43.58&bounded=1&limit=5`;
    const response = await fetch(url);
    const data = await response.json();
    
    if (data && data.length > 0) {
      const preferredMatch = data.find(item => {
        const cat = item.class;
        return cat === 'tourism' || cat === 'amenity' || cat === 'leisure' || cat === 'railway' || cat === 'shop' || cat === 'building' || cat === 'historic' || cat === 'highway';
      });
      const target = preferredMatch || data[0];
      const coords = [parseFloat(target.lat), parseFloat(target.lon)];
      geocodeCache.set(lower, coords);
      return coords;
    }
  } catch (error) {
    console.error("Geocoding fetch error for:", placeName, error);
  }

  let hash = 0;
  for (let i = 0; i < placeName.length; i++) {
    hash = placeName.charCodeAt(i) + ((hash << 5) - hash);
  }
  const fallbackCoords = [43.65 + (Math.abs(hash) % 100) / 300, -79.38 - ((hash >> 3) % 100) / 300];
  geocodeCache.set(lower, fallbackCoords);
  return fallbackCoords;
}

function MapBounds({ allPoints }) {
  const map = useMap();
  const lastPointsRef = useRef(null);

  useEffect(() => {
    if (allPoints && allPoints.length > 0) {
      const pointsKey = JSON.stringify(allPoints);
      if (lastPointsRef.current !== pointsKey) {
        lastPointsRef.current = pointsKey;
        const validCoords = allPoints.map(p => p.coords).filter(c => Array.isArray(c) && c.length === 2);
        if (validCoords.length > 0) {
          const bounds = L.latLngBounds(validCoords);
          map.fitBounds(bounds, { padding: [50, 50], maxZoom: 14 });
        }
      }
    }
  }, [allPoints, map]);

  return null;
}

function extractMetric(obj, keys) {
  if (!obj) return null;
  for (const key of keys) {
    if (obj[key] !== undefined && obj[key] !== null) {
      const val = obj[key];
      if (typeof val === 'number') return val;
      if (typeof val === 'string') {
        const matched = val.match(/\d+/);
        if (matched) return parseInt(matched[0], 10);
      }
    }
  }
  return null;
}

function getTransfersFromItinerary(itinerary) {
  if (!itinerary) return 0;

  const commonNames = [
    'totalTransfers', 'transfers', 'total_transfers', 'numTransfers', 
    'transferCount', 'totalTransfer', 'transfer_count', 'numberOfTransfers'
  ];
  
  for (const name of commonNames) {
    if (itinerary[name] !== undefined && itinerary[name] !== null) {
      const val = parseInt(itinerary[name], 10);
      if (!isNaN(val)) return val;
    }
  }

  const keysToSearch = Object.keys(itinerary);
  for (const key of keysToSearch) {
    const lowerKey = key.toLowerCase();
    if (lowerKey.includes('transfer')) {
      const val = parseInt(itinerary[key], 10);
      if (!isNaN(val)) return val;
    }
  }

  const segments = itinerary.segments || itinerary.legs || [];
  if (segments.length > 0) {
    const transitSegments = segments.filter(s => {
      const mode = (s.mode || s.type || '').toLowerCase();
      if (!mode) return true;
      return !mode.includes('walk') && !mode.includes('layover') && !mode.includes('wait') && !mode.includes('stopover');
    });
    return Math.max(0, transitSegments.length - 1);
  }

  return 0;
}

function geometryForItinerary(itinerary) {
  const segments = itinerary?.segments || [];
  const line = [];
  const points = [];

  segments.forEach((segment, index) => {
    const coordinates = Array.isArray(segment.coordinates)
      ? segment.coordinates.filter(
          (point) =>
            Array.isArray(point) &&
            point.length === 2 &&
            Number.isFinite(point[0]) &&
            Number.isFinite(point[1]),
        )
      : [];

    if (coordinates.length === 0) {
      return;
    }

    coordinates.forEach((point) => {
      const previous = line[line.length - 1];
      if (!previous || previous[0] !== point[0] || previous[1] !== point[1]) {
        line.push(point);
      }
    });

    const fromName =
      typeof segment.from === "string" ? segment.from : segment.from?.name;
    const toName = typeof segment.to === "string" ? segment.to : segment.to?.name;
    const transportType = String(segment.transportType || "").toLowerCase();
    const isLayover =
      transportType.includes("layover") || transportType.includes("stopover");

    const nextSegment = segments[index + 1];
    const nextTransport = String(nextSegment?.transportType || "").toLowerCase();
    const nextIsLayover =
      nextTransport.includes("layover") || nextTransport.includes("stopover");

    if (index === 0 && fromName) {
      points.push({ name: fromName, coords: coordinates[0], type: "origin" });
    }

    if (nextIsLayover) {
      const stopName =
        typeof nextSegment.from === "string" ? nextSegment.from : toName;
      if (stopName) {
        points.push({
          name: stopName,
          coords: coordinates[coordinates.length - 1],
          type: "stop",
        });
      }
    }

    if (!isLayover && index === segments.length - 1 && toName) {
      points.push({
        name: toName,
        coords: coordinates[coordinates.length - 1],
        type: "destination",
      });
    }
  });

  if (line.length < 2) {
    return null;
  }

  return { line, points };
}

export default function MapView({ result, selectedOptionIndex = 0, alerts = [] }) {
  const [resolvedItineraries, setResolvedItineraries] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const isMountedRef = useRef(true);

  const itineraries = result && result.itineraries && result.itineraries.length > 0 
    ? result.itineraries 
    : (result ? [result] : []);

  useEffect(() => {
    isMountedRef.current = true;

    async function resolveAllRoutes() {
      if (!result || itineraries.length === 0) {
        if (isMountedRef.current) {
          setIsLoading(false);
          setResolvedItineraries([]);
        }
        return;
      }

      if (isMountedRef.current) setIsLoading(true);

      const processed = await Promise.all(
        itineraries.map(async (itinerary, optIdx) => {
          const segments = itinerary?.segments || itinerary?.legs || [];
          const geometry = geometryForItinerary(itinerary);
          const duration = extractMetric(itinerary, ['totalEstimatedTime', 'duration', 'time', 'totalTime']) ?? 'N/A';
          const transfers = getTransfersFromItinerary(itinerary);
          const latOffset = optIdx === 0 ? 0 : (optIdx === 1 ? 0.00035 : -0.00035 * optIdx);
          const lngOffset = optIdx === 0 ? 0 : (optIdx === 1 ? -0.00035 : 0.00035 * optIdx);

          if (geometry) {
            const shiftedLine = geometry.line.map(([lat, lng]) => [lat + latOffset, lng + lngOffset]);
            const shiftedPoints = geometry.points.map(pt => ({
              ...pt,
              coords: [pt.coords[0] + latOffset, pt.coords[1] + lngOffset]
            }));

            return {
              optionIndex: optIdx,
              duration,
              transfers,
              points: shiftedPoints,
              line: shiftedLine,
              segmentSignature: "geometry",
            };
          }

          let rawPoints = [];

          if (segments.length > 0) {
            segments.forEach((seg, sIdx) => {
              const fromName = typeof seg.from === 'string' ? seg.from : (seg.from?.name || seg.fromName);
              const toName = typeof seg.to === 'string' ? seg.to : (seg.to?.name || seg.toName);

              if (sIdx === 0 && fromName) rawPoints.push({ name: fromName, type: 'origin' });
              if (toName) {
                const isLast = sIdx === segments.length - 1;
                rawPoints.push({ name: toName, type: isLast ? 'destination' : 'stop' });
              }
            });
          }

          if (rawPoints.length === 0) {
            const startName = itinerary.startingLocation || itinerary.from || result.startingLocation || result.from || "Starting Location";
            const endName = itinerary.finalDestination || itinerary.to || result.finalDestination || result.to || "Final Destination";
            rawPoints.push({ name: startName, type: 'origin' });
            rawPoints.push({ name: endName, type: 'destination' });
          }

          const uniqueRawPoints = [];
          rawPoints.forEach(pt => {
            if (uniqueRawPoints.length === 0 || uniqueRawPoints[uniqueRawPoints.length - 1].name.toLowerCase() !== pt.name.toLowerCase()) {
              uniqueRawPoints.push(pt);
            }
          });

          const evaluated = await Promise.all(
            uniqueRawPoints.map(async (p) => {
              const baseCoords = await fetchCoordinates(p.name);
              return { ...p, coords: [baseCoords[0] + latOffset, baseCoords[1] + lngOffset] };
            })
          );

          return {
            optionIndex: optIdx,
            duration,
            transfers,
            points: evaluated,
            segmentSignature: segments.map(s => (s.mode || s.type || '').toLowerCase()).join('|')
          };
        })
      );

      if (isMountedRef.current) {
        setResolvedItineraries(processed);
        setIsLoading(false);
      }
    }

    resolveAllRoutes();

    return () => { isMountedRef.current = false; };
  }, [result]);

  const alertMarkers = React.useMemo(() => {
    if (!alerts || alerts.length === 0) return [];

    const currentItin = resolvedItineraries[selectedOptionIndex] || resolvedItineraries[0];
    const routeLine = currentItin?.line || [];
    const usedIndices = [];

    return alerts.map((alert, index) => {
      const alertText = `${alert.line || ''} ${alert.title || ''} ${alert.description || ''}`.toLowerCase();
      let markerCoords = null;

      for (const [key, coords] of Object.entries(PRECISE_LANDMARKS)) {
        if (alertText.includes(key)) {
          markerCoords = [...coords];
          break;
        }
      }

      if (routeLine.length > 0) {
        if (!markerCoords) {
          const step = Math.max(1, Math.floor(routeLine.length / (alerts.length + 1)));
          let targetIndex = Math.min((index + 1) * step, routeLine.length - 2);
          while (usedIndices.includes(targetIndex) && targetIndex < routeLine.length - 1) {
            targetIndex++;
          }
          usedIndices.push(targetIndex);
          markerCoords = [...routeLine[targetIndex]];
        } else {
          let closestPoint = routeLine[0];
          let minDst = Infinity;
          routeLine.forEach(pt => {
            const dst = Math.pow(pt[0] - markerCoords[0], 2) + Math.pow(pt[1] - markerCoords[1], 2);
            if (dst < minDst) {
              minDst = dst;
              closestPoint = pt;
            }
          });
          markerCoords = [...closestPoint];
        }
      } else {
        markerCoords = [43.7804, -79.4163];
      }

      markerCoords[0] += (index * 0.00005);
      markerCoords[1] += (index * 0.00005);

      return {
        id: `dynamic-alert-${index}`,
        coords: markerCoords,
        type: alert.type || 'construction', 
        line: alert.line || "TTC Service Notice",
        title: alert.title || "Service Disruption",
        description: alert.description || "Active road condition update."
      };
    });
  }, [alerts, resolvedItineraries, selectedOptionIndex]);

  if (!result) {
    return (
      <div className="map-placeholder" style={{ height: '400px', width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#edf2f7', borderRadius: '8px', color: '#4a5568' }}>
        <p>🗺️ Map route visualization will appear here after calculation.</p>
      </div>
    );
  }

  if (isLoading || resolvedItineraries.length === 0) {
    return (
      <div className="map-placeholder" style={{ height: '450px', width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#edf2f7', borderRadius: '8px', color: '#4a5568' }}>
        <p>🔍 Locating multiple route paths on map...</p>
      </div>
    );
  }

  const allResolvedPoints = resolvedItineraries.flatMap((itin) => [
    ...itin.points,
    ...(itin.line || []).map((coords) => ({ coords })),
  ]);
  const centerCoord = allResolvedPoints[0]?.coords || [43.6532, -79.3832];
  const routeColors = ['#1d4ed8', '#7e22ce', '#c2410c', '#0f766e'];

  const uniqueLocationsMap = new Map();
  resolvedItineraries.forEach(itin => {
    itin.points.forEach((pt, ptIdx) => {
      const key = `${pt.name.toLowerCase().trim()}`;
      if (!uniqueLocationsMap.has(key)) {
        uniqueLocationsMap.set(key, {
          ...pt,
          isOrigin: ptIdx === 0,
          isDestination: ptIdx === itin.points.length - 1
        });
      }
    });
  });

  const uniqueMarkers = Array.from(uniqueLocationsMap.values());
  const sortedItineraries = [...resolvedItineraries].sort((a, b) => {
    const aSelected = a.optionIndex === selectedOptionIndex;
    const bSelected = b.optionIndex === selectedOptionIndex;
    return (aSelected === bSelected) ? 0 : aSelected ? 1 : -1;
  });

  return (
    <div className="map-view-container" style={{ height: '100%', width: '100%', minHeight: '420px', marginTop: 0, borderRadius: '12px', overflow: 'hidden' }}>
      <MapContainer key="leaflet-map-container" center={centerCoord} zoom={13} style={{ height: '100%', width: '100%' }}>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        
        <MapBounds allPoints={allResolvedPoints} />

        {sortedItineraries.map((itin) => {
          const isSelected = itin.optionIndex === selectedOptionIndex;
          const polylineCoords = itin.line?.length > 1
            ? itin.line
            : itin.points.map((point) => point.coords);
          const color = routeColors[itin.optionIndex % routeColors.length];

          return (
            <Polyline 
              key={`poly-${itin.optionIndex}-${isSelected ? 'selected' : 'unselected'}`}
              positions={polylineCoords} 
              color={color} 
              weight={isSelected ? 7 : 4.5}                     
              opacity={isSelected ? 1.0 : 0.9}                      
              dashArray={isSelected ? "" : "5, 8"}             
            />
          );
        })}

        {alertMarkers.map((alertMarker) => {
          const isAccident = alertMarker.type.includes('accident');
          const isCongestion = alertMarker.type.includes('congestion');
          const symbol = isAccident ? '🚨' : isCongestion ? '🚗' : '⚠️';
          const titleColor = isAccident ? '#ef4444' : isCongestion ? '#eab308' : '#c2410c';

          return (
            <Marker 
              key={alertMarker.id} 
              position={alertMarker.coords} 
              icon={getAlertIcon(alertMarker.type)}
            >
              <Popup>
                <div style={{ fontSize: '13px', lineHeight: '1.5', maxWidth: '220px' }}>
                  <strong style={{ color: titleColor, fontSize: '14px' }}>
                    {symbol} {alertMarker.line}
                  </strong>
                  <div style={{ fontWeight: 'bold', margin: '4px 0' }}>{alertMarker.title}</div>
                  <div style={{ color: '#4b5563', fontSize: '12px' }}>{alertMarker.description}</div>
                </div>
              </Popup>
              <Tooltip direction="top" offset={[0, -15]}>
                <span style={{ fontWeight: 'bold', color: titleColor }}>
                  {symbol} {alertMarker.line} Notice
                </span>
              </Tooltip>
            </Marker>
          );
        })}

        {uniqueMarkers.map((point, index) => {
          const isOrigin = point.isOrigin;
          const isDestination = point.isDestination;

          let labelType = `🔄 Intermediate Stop`;
          if (isOrigin) labelType = '📍 Starting Location (Origin)';
          else if (isDestination) labelType = '🏁 Final Destination';

          const latFormatted = point.coords[0].toFixed(4);
          const lngFormatted = point.coords[1].toFixed(4);

          return (
            <Marker key={`marker-${point.name}-${index}`} position={point.coords}>
              <Tooltip permanent direction="right" offset={[10, 0]}>
                {isOrigin ? (
                  <div style={{ background: '#fff', padding: '6px 10px', borderRadius: '6px', boxShadow: '0 2px 8px rgba(0,0,0,0.35)', border: '1px solid #dadce0', textAlign: 'left', minWidth: '200px' }}>
                    <div style={{ fontSize: '12px', fontWeight: 'bold', color: '#202124', marginBottom: '4px', borderBottom: '1px solid #eee', paddingBottom: '2px' }}>
                      📍 {point.name}
                    </div>
                    {resolvedItineraries.map((itin) => {
                      const isSelected = itin.optionIndex === selectedOptionIndex;
                      const color = routeColors[itin.optionIndex % routeColors.length];
                      return (
                        <div key={itin.optionIndex} style={{ fontSize: '12px', fontWeight: isSelected ? 'bold' : 'normal', color: color, margin: '4px 0' }}>
                          🚇 Route {itin.optionIndex + 1}: {itin.duration} mins (Transfers: {itin.transfers}) {isSelected ? '✓' : ''}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <span style={{ fontSize: '12px', fontWeight: 'bold', color: '#202124' }}>
                    {point.name}
                  </span>
                )}
              </Tooltip>

              <Popup>
                <div style={{ fontSize: '13px', lineHeight: '1.5' }}>
                  <strong style={{ fontSize: '14px', color: '#1a73e8' }}>{point.name}</strong> <br />
                  <span>{labelType}</span><br />
                  <span style={{ color: '#5f6368', fontSize: '12px' }}>
                    📌 Coordinates: <code>{latFormatted}, {lngFormatted}</code>
                  </span>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
}