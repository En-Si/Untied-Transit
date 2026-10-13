import React, { useState } from "react";
import {
  ActionIcon,
  Button,
  Group,
  NumberInput,
  Paper,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import { MapPin, Navigation, Plus, Route, Timer, Trash2 } from "lucide-react";
import PlaceInput from "./PlaceInput";

export default function TripForm({ onSubmitTrip, isLoading = false }) {
  const [startLocation, setStartLocation] = useState("");
  const [endLocation, setEndLocation] = useState("");
  const [stops, setStops] = useState([{ location: "", layoverDuration: "" }]);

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

  const handleLoadDefaultRoute = () => {
    setStartLocation("Toronto Union Station");
    setEndLocation("Toronto Pearson International Airport");
    setStops([{ location: "Toronto Eaton Centre", layoverDuration: 15 }]);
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
    });
  };

  return (
    <Paper component="form" onSubmit={handleSubmit} p="lg" radius="lg" shadow="sm" withBorder>
      <Stack gap="md">
        <div>
          <Title order={4}>Plan your trip</Title>
          <Text size="sm" c="dimmed">
            Add a start, optional stops, and a destination.
          </Text>
        </div>

        <PlaceInput
          label="Starting location"
          placeholder="e.g., Toronto Union Station"
          leftSection={<Navigation size={16} />}
          value={startLocation}
          onChange={setStartLocation}
          required
        />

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

        <PlaceInput
          label="Final destination"
          placeholder="e.g., Toronto Pearson International Airport"
          leftSection={<MapPin size={16} />}
          value={endLocation}
          onChange={setEndLocation}
          required
        />

        <Group grow>
          <Button type="submit" loading={isLoading} leftSection={<Route size={16} />}>
            Calculate route
          </Button>
          <Button type="button" variant="default" onClick={handleLoadDefaultRoute}>
            Load default
          </Button>
        </Group>
      </Stack>
    </Paper>
  );
}
