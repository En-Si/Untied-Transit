import React, { useState } from 'react';

export default function TripForm({ onSubmitTrip }) {
  const [startLocation, setStartLocation] = useState('');
  const [endLocation, setEndLocation] = useState('');
  
  const [stops, setStops] = useState([{ location: '', layoverDuration: '' }]); 

  const handleAddStop = () => {
    setStops([...stops, { location: '', layoverDuration: '' }]);
  };

  const handleRemoveStop = (index) => {
    const newStops = stops.filter((_, i) => i !== index);
    setStops(newStops);
  };

  const handleStopChange = (index, field, value) => {
    const newStops = [...stops];
    newStops[index][field] = value;
    setStops(newStops);
  };

const handleLoadDefaultRoute = () => {
    setStartLocation('Toronto Union Station');
    setEndLocation('Toronto Pearson International Airport');
    setStops([
      { location: 'Toronto Eaton Centre', layoverDuration: 15 }
    ]);
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    const formattedStops = stops
      .filter(stop => stop.location.trim() !== '')
      .map(stop => ({
        location: stop.location.trim(),
        layoverDuration: stop.layoverDuration !== '' ? Number(stop.layoverDuration) : 0
      }));

    const tripData = {
      startingLocation: startLocation, 
      finalDestination: endLocation,  
      stops: formattedStops, 
    };

    if (onSubmitTrip) {
      onSubmitTrip(tripData);
    }
  };

  return (
    <form className="trip-form" onSubmit={handleSubmit}>
      <h2>Plan Your Multi-Stop Trip</h2>

      <div className="form-group">
        <label>Starting Location:</label>
        <input
          type="text"
          placeholder="e.g., Toronto Union Station"
          value={startLocation}
          onChange={(e) => setStartLocation(e.target.value)}
          required
        />
      </div>

      <div className="stops-section">
        <label>Intermediate Stops & Layover Times (Optional):</label>
        {stops.map((stop, index) => (
          <div key={index} className="stop-item" style={{ display: 'flex', gap: '10px', marginBottom: '10px' }}>
            <input
              type="text"
              placeholder={`Stop ${index + 1} Location`}
              value={stop.location}
              onChange={(e) => handleStopChange(index, 'location', e.target.value)}
              style={{ flex: 2 }}
            />
            <input
              type="number"
              placeholder="Layover (mins)"
              value={stop.layoverDuration}
              onChange={(e) => handleStopChange(index, 'layoverDuration', e.target.value)}
              style={{ flex: 1 }}
              min="0"
            />
            <button 
              type="button" 
              className="remove-btn" 
              onClick={() => handleRemoveStop(index)}
            >
              Remove
            </button>
          </div>
        ))}
        <button type="button" className="add-btn" onClick={handleAddStop}>
          + Add Stop
        </button>
      </div>

      <div className="form-group">
        <label>Final Destination:</label>
        <input
          type="text"
          placeholder="e.g., Toronto Pearson International Airport"
          value={endLocation}
          onChange={(e) => setEndLocation(e.target.value)}
          required
        />
      </div>

      <div className="button-group" style={{ display: 'flex', gap: '10px' }}>
        <button type="submit" className="submit-btn" style={{ flex: 2 }}>
          Calculate Route
        </button>
        <button 
          type="button" 
          className="default-route-btn" 
          onClick={handleLoadDefaultRoute}
          style={{ flex: 1, backgroundColor: '#5a6268', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
        >
          Load Default Route
        </button>
      </div>
    </form>
  );
}