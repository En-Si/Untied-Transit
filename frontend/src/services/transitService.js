// src/services/transitService.js
const API_BASE_URL = "http://localhost:3000/api";

export async function calculateRoute(tripData) {
  try {
    const response = await fetch(`${API_BASE_URL}/transit/plan`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(tripData),
    });

    if (!response.ok) {
      throw new Error("Failed to fetch transit route from server.");
    }

    const data = await response.json();
    return data; 
  } catch (error) {
    console.warn("Backend server not reachable. Returning mock data for frontend testing:", error);
    
    const origin = tripData.startingLocation || "Starting Location";
    const destination = tripData.finalDestination || "Final Destination";
    
    const intermediateStop =
      tripData.stops &&
      tripData.stops.length > 0 &&
      tripData.stops[0]?.location?.trim() !== ""
        ? tripData.stops[0].location
        : "Finch Station";

    return {
      totalTime: "53 mins",
      transfersCount: 1,
      segments: [
        {
          from: origin,
          to: intermediateStop,
          transportType: "Bus 39 Finch East",
          duration: "18 mins"
        },
        {
          from: intermediateStop,
          to: destination,
          transportType: "Subway Line 1 (Yonge-University Southbound)",
          duration: "35 mins"
        }
      ]
    };
  }
}