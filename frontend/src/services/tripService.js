const API_BASE_URL = "http://localhost:3000/api";
const DEVICE_ID_KEY = "united_transit_device_id";

export function getDeviceId() {
  let deviceId = localStorage.getItem(DEVICE_ID_KEY);

  if (!deviceId) {
    deviceId = crypto.randomUUID();
    localStorage.setItem(DEVICE_ID_KEY, deviceId);
  }

  return deviceId;
}

async function handleResponse(response) {
  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "Trip request failed.");
  }

  return data;
}

export async function saveTrip(trip) {
  const response = await fetch(`${API_BASE_URL}/trips`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      ...trip,
      deviceId: getDeviceId(),
    }),
  });

  const data = await handleResponse(response);
  return data.trip;
}

export async function getSavedTrips() {
  const deviceId = encodeURIComponent(getDeviceId());

  const response = await fetch(
    `${API_BASE_URL}/trips?deviceId=${deviceId}`
  );

  const data = await handleResponse(response);
  return data.trips;
}

export async function deleteTrip(tripId) {
  const deviceId = encodeURIComponent(getDeviceId());

  const response = await fetch(
    `${API_BASE_URL}/trips/${tripId}?deviceId=${deviceId}`,
    { method: "DELETE" }
  );

  return handleResponse(response);
}
