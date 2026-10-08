import React, { useState } from 'react';
import './TripResult.css';

export default function TripResult({ result }) {
  // State to switch between different route options (Option 1, Option 2, Option 3)
  const [selectedOptionIndex, setSelectedOptionIndex] = useState(0);

  if (!result) {
    return (
      <div className="trip-result placeholder">
        <p>🗺️ Your route itinerary and transit details will appear here after calculation.</p>
      </div>
    );
  }

  // Handle multiple route options: prioritize the itineraries array returned by the backend, fallback to single result
  const itineraries = result.itineraries && result.itineraries.length > 0 
    ? result.itineraries 
    : [result];

  const currentItinerary = itineraries[selectedOptionIndex] || result;
  const segments = currentItinerary.segments || currentItinerary.legs || [];

  // Helper function: format ISO timestamps into readable local clock time (e.g., 10:41 AM)
  const formatClockTime = (isoString) => {
    if (!isoString) return '';
    try {
      const date = new Date(isoString);
      if (isNaN(date.getTime())) return isoString; // Return as-is if already a short string
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return isoString;
    }
  };

  // Helper function: return dynamic emojis based on the segment transport type or mode
  const getTransportEmoji = (transportType) => {
    const type = (transportType || "").toLowerCase();
    
    if (type.includes("walk")) {
      return "🚶‍♂️"; // Walking
    } else if (type.includes("bus")) {
      return "🚌"; // Bus
    } else if (type.includes("subway") || type.includes("train")) {
      return "🚇"; // Subway / Train
    } else if (type.includes("layover") || type.includes("stopover")) {
      return "⏱️"; // Layover / Stopover
    }
    
    return "🚌"; // Default fallback icon
  };

  return (
    <div className="trip-result">
      <h3>Itinerary Results</h3>

      {/* Multiple route option tabs selector */}
      {itineraries.length > 1 && (
        <div className="itinerary-options-tabs" style={{ marginBottom: '16px', display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {itineraries.map((_, index) => (
            <button
              key={index}
              onClick={() => setSelectedOptionIndex(index)}
              style={{
                padding: '6px 14px',
                borderRadius: '6px',
                border: '1px solid #cbd5e0',
                background: selectedOptionIndex === index ? '#2b6cb0' : '#f7fafc',
                color: selectedOptionIndex === index ? '#fff' : '#2d3748',
                cursor: 'pointer',
                fontWeight: 'bold',
                transition: 'all 0.2s'
              }}
            >
              Route Option {index + 1}
            </button>
          ))}
        </div>
      )}

      <p><strong>Total Estimated Time:</strong> {currentItinerary.totalTime || 'N/A'}</p>
      
      {currentItinerary.transfersCount !== undefined && (
        <p><strong>Total Transfers:</strong> {currentItinerary.transfersCount}</p>
      )}

      <div className="legs-container">
        <h4>Route Segments:</h4>
        {segments.length === 0 ? (
          <p className="no-segments">No detailed segments available.</p>
        ) : (
          <ul className="segments-list">
            {segments.map((segment, index) => {
              const depTime = formatClockTime(segment.departureTime);
              const arrTime = formatClockTime(segment.arrivalTime);
              // Format actual departure and arrival time range
              const timeRange = depTime && arrTime ? ` (${depTime} - ${arrTime})` : '';

              // Automatically detect layover/stopover segments and find the next segment's departure time
              let nextDepartureNotice = segment.nextVehicleInfo;
              const modeLower = (segment.transportType || segment.mode || "").toLowerCase();
              if (!nextDepartureNotice && (modeLower.includes("layover") || modeLower.includes("stopover"))) {
                const nextSegment = segments[index + 1];
                if (nextSegment && nextSegment.departureTime) {
                  const nextDepFormatted = formatClockTime(nextSegment.departureTime);
                  if (nextDepFormatted) {
                    nextDepartureNotice = `Next vehicle departs / connects at: ${nextDepFormatted}`;
                  }
                }
              }

              return (
                <li key={index} className="segment-item" style={{ marginBottom: '12px', paddingBottom: '8px', borderBottom: '1px solid #edf2f7' }}>
                  <span className="transport-icon" style={{ marginRight: '8px', fontSize: '1.2em' }}>
                    {getTransportEmoji(segment.transportType || segment.mode)}
                  </span>
                  <div>
                    <strong>{segment.from || 'Origin'}</strong> ➔ <strong>{segment.to || 'Destination'}</strong>
                    <p style={{ margin: '4px 0' }}>
                      Mode: {segment.transportType || segment.mode || 'Transit'} | 
                      Duration: {segment.duration || 'N/A'}
                      {/* Display exact schedule/clock times for each segment */}
                      {timeRange && (
                        <span style={{ color: '#2b6cb0', fontWeight: '600', marginLeft: '6px' }}>
                          {timeRange}
                        </span>
                      )}
                    </p>
                    
                    {nextDepartureNotice && (
                      <p style={{ color: '#2b6cb0', fontWeight: 'bold', marginTop: '4px', fontSize: '0.95em' }}>
                        🕒 {nextDepartureNotice}
                      </p>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}