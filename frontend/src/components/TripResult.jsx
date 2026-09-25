import React from 'react';
import './TripResult.css';

export default function TripResult({ result }) {
  if (!result) {
    return (
      <div className="trip-result placeholder">
        <p>🗺️ Your route itinerary and transit details will appear here after calculation.</p>
      </div>
    );
  }

  const segments = result.segments || result.legs || [];

  return (
    <div className="trip-result">
      <h3>Itinerary Results</h3>
      <p><strong>Total Estimated Time:</strong> {result.totalTime || 'N/A'}</p>
      
      {result.transfersCount !== undefined && (
        <p><strong>Total Transfers:</strong> {result.transfersCount}</p>
      )}

      <div className="legs-container">
        <h4>Route Segments:</h4>
        {segments.length === 0 ? (
          <p className="no-segments">No detailed segments available.</p>
        ) : (
          <ul className="segments-list">
            {segments.map((segment, index) => (
              <li key={index} className="segment-item">
                <span className="transport-icon">🚌</span>
                <div>
                  <strong>{segment.from || 'Origin'}</strong> ➔ <strong>{segment.to || 'Destination'}</strong>
                  <p>Mode: {segment.transportType || segment.mode || 'Transit'} | Duration: {segment.duration || 'N/A'}</p>
                  
                  {segment.nextVehicleInfo && (
                    <p style={{ color: '#2b6cb0', fontWeight: 'bold', marginTop: '4px', fontSize: '0.95em' }}>
                      🕒 {segment.nextVehicleInfo}
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}