import { useState, useEffect } from "react";
import {
  ActionIcon,
  Button,
  Group,
  Modal,
  NumberInput,
  Paper,
  SegmentedControl,
  Stack,
  Text,
  TextInput,
  Title,
  Menu,
  Badge,
  Tooltip,
} from "@mantine/core";
import {
  Clock,
  MapPin,
  Navigation,
  Plus,
  Route,
  Timer,
  Trash2,
  Star,
  BookmarkPlus,
  FolderOpen,
} from "lucide-react";
import PlaceInput from "./PlaceInput";
import { saveTrip, getSavedTrips, deleteTrip } from "../services/tripService";

const FAVORITES_STORAGE_KEY = "ttc_favourite_locations";

function localDateTimeValue(date = new Date()) {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
}

function loadFavorites() {
  try {
    const saved = localStorage.getItem(FAVORITES_STORAGE_KEY);
    if (!saved) {
      return [];
    }

    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed.filter(
      (favorite) =>
        favorite &&
        typeof favorite.label === "string" &&
        typeof favorite.address === "string",
    );
  } catch {
    return [];
  }
}

export default function TripForm({ onSubmitTrip, isLoading = false }) {
  const [startLocation, setStartLocation] = useState("");
  const [endLocation, setEndLocation] = useState("");
  const [stops, setStops] = useState([{ location: "", layoverDuration: "" }]);
  const [departureOption, setDepartureOption] = useState("now");
  const [departureTime, setDepartureTime] = useState(localDateTimeValue);

  const [savedTrips, setSavedTrips] = useState([]);
  const [favorites, setFavorites] = useState(loadFavorites);
  const [isSavedTripsModalOpen, setIsSavedTripsModalOpen] = useState(false);
  const [tripNameInput, setTripNameInput] = useState("");

  const loadSavedTrips = async () => {
    try {
      const trips = await getSavedTrips();
      setSavedTrips(trips);
    } catch (error) {
      console.error("Failed to load saved trips:", error);
    }
  };

  
  
  useEffect(() => {
    let cancelled = false;
    getSavedTrips()
      .then((trips) => {
        if (!cancelled) {
          setSavedTrips(trips);
        }
      })
      .catch((error) => {
        console.error("Failed to load saved trips:", error);
      });

    return () => {
      cancelled = true;
    };
  }, []);


  const persistFavorites = (updatedFavs) => {
    setFavorites(updatedFavs);
    localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(updatedFavs));
  };

  const handleAddStop = () => {
    setStops([...stops, { location: "", layoverDuration: "" }]);
  };

  const handleRemoveStop = (index) => {
    setStops(stops.filter((_, i) => i !== index));
  };

  const handleStopChange = (index, field, value) => {
    const nextStops = [...stops];
    nextStops[index][field] = value;
    setStops(nextStops);
  };

  
  const handleSaveCurrentTrip = async () => {
    if (!startLocation.trim() || !endLocation.trim()) {
      alert("Please fill in both Starting Location and Final Destination before saving.");
      return;
    }

    const defaultName = `${startLocation.split(",")[0]} ➔ ${endLocation.split(",")[0]}`;
    const name = tripNameInput.trim() || defaultName;

    const newTrip = {
      name,
      startLocation,
      finalDestination: endLocation,
      stops: stops
        .filter((s) => s.location.trim() !== "")
        .map((s) => ({
          location: s.location,
          layoverDuration: s.layoverDuration === "" ? 0 : Number(s.layoverDuration),
        })),
    };

    try {
      await saveTrip(newTrip);
      await loadSavedTrips();
      setTripNameInput("");
      alert(`Trip "${name}" saved successfully!`);
    } catch (error) {
      console.error("Failed to save trip:", error);
      alert(error.message || "Failed to save trip.");
    }
  };


  
  const handleLoadTrip = (trip) => {
    setStartLocation(trip.startLocation);
    setEndLocation(trip.finalDestination);

    setStops(
      trip.stops?.length > 0
        ? trip.stops.map((stop) => ({
            location: stop.location,
            layoverDuration:
              stop.layoverMinutes ?? stop.layoverDuration ?? 0,
          }))
        : [{ location: "", layoverDuration: "" }]
    );

    setDepartureOption("now");
    setIsSavedTripsModalOpen(false);
  };
  
  const handleDeleteTrip = async (tripId) => {
    try {
      await deleteTrip(tripId);
      await loadSavedTrips();
    } catch (error) {
      console.error("Failed to delete trip:", error);
      alert(error.message || "Failed to delete trip.");
    }
  };


  const handleAddFavorite = (address) => {
    if (!address.trim()) return;
    const isAlreadyFav = favorites.some((f) => f.address === address);
    if (isAlreadyFav) {
      alert("This location is already in your favorites!");
      return;
    }
    const label = prompt("Enter a label for this favorite location (e.g. Work, Gym):", address.split(",")[0]);
    if (label) {
      const updated = [...favorites, { label, address }];
      persistFavorites(updated);
    }
  };

  const handleDeleteFavorite = (indexToDelete) => {
    const updated = favorites.filter((_, index) => index !== indexToDelete);
    persistFavorites(updated);
  };

  const handleSubmit = (event) => {
    event.preventDefault();

    const formattedStops = stops
      .filter((stop) => stop.location.trim() !== "")
      .map((stop) => ({
        location: stop.location.trim(),
        layoverDuration:
          stop.layoverDuration !== "" ? Number(stop.layoverDuration) : 0,
      }));

    onSubmitTrip?.({
      startingLocation: startLocation,
      finalDestination: endLocation,
      stops: formattedStops,
      departureTime:
        departureOption === "now"
          ? new Date().toISOString()
          : new Date(departureTime).toISOString(),
    });
  };

  const renderFavoriteMenu = (onSelect, currentLocation) => (
    <Menu shadow="md" width={260} position="bottom-end">
      <Menu.Target>
        <Tooltip label="Select or Add Favourite">
          <ActionIcon variant="subtle" color="yellow" size="sm">
            <Star size={16} fill={favorites.some((f) => f.address === currentLocation) ? "gold" : "none"} />
          </ActionIcon>
        </Tooltip>
      </Menu.Target>

      <Menu.Dropdown>
        <Menu.Label>Saved Favourites</Menu.Label>
        {favorites.length === 0 ? (
          <Menu.Item disabled>
            <Text size="xs" c="dimmed">No favorite locations saved</Text>
          </Menu.Item>
        ) : (
          favorites.map((fav, i) => (
            <Menu.Item
              key={i}
              onClick={() => onSelect(fav.address)}
              rightSection={
                <ActionIcon
                  size="xs"
                  color="red"
                  variant="subtle"
                  aria-label={`Remove ${fav.label}`}
                  onClick={(e) => {
                    e.stopPropagation(); 
                    handleDeleteFavorite(i);
                  }}
                >
                  <Trash2 size={12} />
                </ActionIcon>
              }
            >
              <div>
                <Text size="sm" fw={500}>{fav.label}</Text>
                <Text size="xs" c="dimmed" style={{ maxWidth: 130 }} truncate>{fav.address}</Text>
              </div>
            </Menu.Item>
          ))
        )}

        {currentLocation.trim() && !favorites.some((f) => f.address === currentLocation) && (
          <>
            <Menu.Divider />
            <Menu.Item
              leftSection={<Plus size={14} />}
              onClick={() => handleAddFavorite(currentLocation)}
            >
              Save current location
            </Menu.Item>
          </>
        )}
      </Menu.Dropdown>
    </Menu>
  );

  return (
    <Paper component="form" onSubmit={handleSubmit} p="lg" radius="lg" shadow="sm" withBorder>
      <Stack gap="md">
        <Group justify="space-between" align="flex-start">
          <div>
            <Title order={4}>Plan your trip</Title>
            <Text size="sm" c="dimmed">
              Add a start, optional stops, departure time, and a destination.
            </Text>
          </div>
          <Button
            size="xs"
            variant="light"
            color="gray"
            leftSection={<FolderOpen size={14} />}
            onClick={() => setIsSavedTripsModalOpen(true)}
          >
            Saved Trips ({savedTrips.length})
          </Button>
        </Group>

        <Group align="flex-end" wrap="nowrap" gap="xs">
          <div style={{ flex: 1 }}>
            <PlaceInput
              label="Starting location"
              placeholder="e.g., Toronto Union Station"
              leftSection={<Navigation size={16} />}
              value={startLocation}
              onChange={setStartLocation}
              required
            />
          </div>
          <div style={{ marginBottom: 4 }}>
            {renderFavoriteMenu(setStartLocation, startLocation)}
          </div>
        </Group>

        <Stack gap="xs">
          <Text size="sm" fw={600}>
            Intermediate stops
          </Text>
          {stops.map((stop, index) => (
            <Group key={index} align="flex-end" wrap="nowrap">
              <PlaceInput
                style={{ flex: 2 }}
                placeholder={`Stop ${index + 1} location`}
                leftSection={<MapPin size={16} />}
                value={stop.location}
                onChange={(location) => handleStopChange(index, "location", location)}
              />
              <NumberInput
                style={{ flex: 1 }}
                placeholder="Layover"
                min={0}
                leftSection={<Timer size={16} />}
                value={stop.layoverDuration}
                onChange={(value) =>
                  handleStopChange(index, "layoverDuration", value ?? "")
                }
              />
              <ActionIcon
                variant="light"
                color="red"
                size="lg"
                aria-label={`Remove stop ${index + 1}`}
                onClick={() => handleRemoveStop(index)}
              >
                <Trash2 size={16} />
              </ActionIcon>
            </Group>
          ))}
          <Button
            type="button"
            variant="light"
            leftSection={<Plus size={16} />}
            onClick={handleAddStop}
          >
            Add stop
          </Button>
        </Stack>

        <Stack gap="xs">
          <Text size="sm" fw={600}>
            Departure Time
          </Text>
          <SegmentedControl
            value={departureOption}
            onChange={setDepartureOption}
            data={[
              { label: "Leave Now", value: "now" },
              { label: "Depart At", value: "custom" },
            ]}
            fullWidth
          />

          {departureOption === "custom" && (
            <TextInput
              type="datetime-local"
              leftSection={<Clock size={16} />}
              value={departureTime}
              onChange={(e) => setDepartureTime(e.currentTarget.value)}
              required
            />
          )}
        </Stack>

        <Group align="flex-end" wrap="nowrap" gap="xs">
          <div style={{ flex: 1 }}>
            <PlaceInput
              label="Final destination"
              placeholder="e.g., Toronto Pearson International Airport"
              leftSection={<MapPin size={16} />}
              value={endLocation}
              onChange={setEndLocation}
              required
            />
          </div>
          <div style={{ marginBottom: 4 }}>
            {renderFavoriteMenu(setEndLocation, endLocation)}
          </div>
        </Group>

        <Group grow>
          <Button type="submit" loading={isLoading} leftSection={<Route size={16} />}>
            Calculate route
          </Button>
          <Button
            type="button"
            variant="light"
            color="blue"
            leftSection={<BookmarkPlus size={16} />}
            onClick={handleSaveCurrentTrip}
          >
            Save Trip
          </Button>
        </Group>
      </Stack>

      <Modal
        opened={isSavedTripsModalOpen}
        onClose={() => setIsSavedTripsModalOpen(false)}
        title="Your Saved Trips"
        centered
        radius="md"
      >
        <Stack gap="sm">
          {savedTrips.length === 0 ? (
            <Text c="dimmed" size="sm" align="center" py="lg">
              No saved trips yet. Fill in your locations and click "Save Trip" to store one here!
            </Text>
          ) : (
            savedTrips.map((trip) => (
              <Paper key={trip.id} p="sm" withBorder radius="md">
                <Group justify="space-between" align="flex-start" wrap="nowrap">
                  <div>
                    <Text fw={600} size="sm">{trip.name}</Text>
                    <Text size="xs" c="dimmed">{trip.startLocation.split(",")[0]} ➔ {trip.finalDestination.split(",")[0]}</Text>
                    {trip.stops.length > 0 && (
                      <Badge size="xs" color="gray" mt={4}>
                        {trip.stops.length} intermediate stop(s)
                      </Badge>
                    )}
                  </div>
                  <Group gap={4} wrap="nowrap">
                    <Button size="xs" variant="light" onClick={() => handleLoadTrip(trip)}>
                      Load
                    </Button>
                    <ActionIcon
                      variant="subtle"
                      color="red"
                      size="sm"
                      onClick={() => handleDeleteTrip(trip.id)}
                    >
                      <Trash2 size={14} />
                    </ActionIcon>
                  </Group>
                </Group>
              </Paper>
            ))
          )}
        </Stack>
      </Modal>
    </Paper>
  );
}