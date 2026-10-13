const API_BASE_URL = "http://localhost:3000/api";

export async function calculateRoute(tripData) {
  const response = await fetch(`${API_BASE_URL}/transit/plan`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(tripData),
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "The route could not be planned.");
  }

  return data;
}

export async function suggestPlaces(query) {
  const trimmedQuery = query.trim();

  if (trimmedQuery.length < 2) {
    return [];
  }

  const url = new URL(`${API_BASE_URL}/transit/suggest`);
  url.searchParams.set("q", trimmedQuery);

  const response = await fetch(url);

  if (!response.ok) {
    return [];
  }

  const data = await response.json();

  return Array.isArray(data.suggestions) ? data.suggestions : [];
}
