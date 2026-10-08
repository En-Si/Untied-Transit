import React, { useState } from 'react';
import TripForm from './components/TripForm';
import TripResult from './components/TripResult';
import MapView from './components/MapView';
import { calculateRoute } from './services/transitService';
import './App.css';

function App() {
  const [tripResult, setTripResult] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);

  const handleTripSubmit = async (tripData) => {
    console.log("User submitted trip data:", tripData);
    
    setIsLoading(true);
    setErrorMessage(null);
    setTripResult(null);

    try {
      const resultData = await calculateRoute(tripData);
      setTripResult(resultData);
    } catch (error) {
      console.error("Failed to calculate route:", error);
      setErrorMessage("Failed to connect to the backend server or calculate route. Please try again later.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="app-container">
      <header className="app-header">
        <h1>United Transit</h1>
        <p>Multi-Stop Public Transit Optimization System</p>
      </header>
      
      <main className="main-content">
        <TripForm onSubmitTrip={handleTripSubmit} />
        
        {isLoading && <p className="loading-text">🔄 Calculating optimal route, please wait...</p>}
        
        {errorMessage && <p className="error-text" style={{ color: 'red' }}>{errorMessage}</p>}
        
        <TripResult result={tripResult} />
        
        {/* Map visualization component rendering route markers and polyline */}
        <MapView result={tripResult} />
      </main>
    </div>
  );
}

export default App;