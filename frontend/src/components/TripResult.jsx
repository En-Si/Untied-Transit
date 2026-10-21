import React, { useState } from "react";
import {
  Badge,
  Group,
  Paper,
  SimpleGrid,
  Stack,
  Text,
  ThemeIcon,
  Timeline,
  Title,
  UnstyledButton,
} from "@mantine/core";
import { Bus, Clock3, Footprints, Timer, TrainFront } from "lucide-react";

function formatClockTime(isoString) {
  if (!isoString) return "";

  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;

  return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function transportMeta(transportType) {
  const type = (transportType || "").toLowerCase();

  if (type.includes("walk")) {
    return { Icon: Footprints, color: "gray", label: "Walk" };
  }
  if (type.includes("subway") || type.includes("train")) {
    return { Icon: TrainFront, color: "blue", label: "Transit" };
  }
  if (type.includes("layover") || type.includes("stopover")) {
    return { Icon: Timer, color: "orange", label: "Layover" };
  }

  return { Icon: Bus, color: "red", label: "Bus" };
}

export default function TripResult({
  result,
  selectedOptionIndex = 0,
  onSelectOption,
}) {
  const [localIndex, setLocalIndex] = useState(0);
  const selectedIndex = onSelectOption ? selectedOptionIndex : localIndex;

  if (!result) {
    return (
      <Paper mt="lg" p="xl" radius="lg" withBorder>
        <Stack align="center" gap="xs">
          <ThemeIcon size="lg" radius="xl" variant="light" color="red">
            <Clock3 size={18} />
          </ThemeIcon>
          <Text fw={600}>Your itinerary will appear here</Text>
          <Text size="sm" c="dimmed" ta="center">
            Plan a trip to see clock times, transfers, and each leg.
          </Text>
        </Stack>
      </Paper>
    );
  }

  const itineraries =
    result.itineraries && result.itineraries.length > 0
      ? result.itineraries
      : [result];
  const currentItinerary = itineraries[selectedIndex] || result;
  const segments = currentItinerary.segments || currentItinerary.legs || [];

  const selectOption = (index) => {
    if (onSelectOption) {
      onSelectOption(index);
      return;
    }
    setLocalIndex(index);
  };

  return (
    <Paper mt="lg" p="lg" radius="lg" shadow="sm" withBorder>
      <Stack gap="md">
        <div>
          <Title order={4}>Itinerary</Title>
          <Text size="sm" c="dimmed">
            Compare route options, then follow the timeline.
          </Text>
        </div>

        {itineraries.length > 1 && (
          <SimpleGrid cols={{ base: 1, sm: Math.min(itineraries.length, 3) }}>
            {itineraries.map((itinerary, index) => {
              const selected = selectedIndex === index;

              return (
                <UnstyledButton key={index} onClick={() => selectOption(index)}>
                  <Paper
                    p="sm"
                    radius="md"
                    withBorder
                    bg={selected ? "red.0" : "white"}
                    style={{
                      borderColor: selected ? "var(--mantine-color-red-6)" : undefined,
                    }}
                  >
                    <Text size="sm" fw={700}>
                      Option {index + 1}
                    </Text>
                    <Text size="lg" fw={700}>
                      {itinerary.totalTime || "N/A"}
                    </Text>
                    <Text size="xs" c="dimmed">
                      {itinerary.transfersCount ?? 0} transfers
                    </Text>
                  </Paper>
                </UnstyledButton>
              );
            })}
          </SimpleGrid>
        )}

        <Group gap="xs">
          <Badge color="red" variant="light">
            {currentItinerary.totalTime || "Time unavailable"}
          </Badge>
          {currentItinerary.transfersCount !== undefined && (
            <Badge color="blue" variant="light">
              {currentItinerary.transfersCount} transfers
            </Badge>
          )}
        </Group>

        {segments.length === 0 ? (
          <Text c="dimmed">No detailed segments available.</Text>
        ) : (
          <Timeline active={segments.length} bulletSize={32} lineWidth={2}>
            {segments.map((segment, index) => {
              const mode = segment.transportType || segment.mode || "Transit";
              const { Icon, color } = transportMeta(mode);
              const departure = formatClockTime(segment.departureTime);
              const arrival = formatClockTime(segment.arrivalTime);
              const modeLower = mode.toLowerCase();
              let nextDepartureNotice = segment.nextVehicleInfo;

              if (
                !nextDepartureNotice &&
                (modeLower.includes("layover") || modeLower.includes("stopover"))
              ) {
                const nextSegment = segments[index + 1];
                const nextDeparture = formatClockTime(nextSegment?.departureTime);

                if (nextDeparture && nextSegment) {
                  const nextMode = (
                    nextSegment.transportType || 
                    nextSegment.mode || 
                    ""
                  ).toLowerCase();

                  const isNextWalk = nextMode.includes("walk");

                  nextDepartureNotice = isNextWalk
                    ? `Start next task at ${nextDeparture}`
                    : `Next vehicle departs at ${nextDeparture}`;
                }
              }

              return (
                <Timeline.Item
                  key={index}
                  color={color}
                  bullet={
                    <ThemeIcon color={color} size={32} radius="xl">
                      <Icon size={16} />
                    </ThemeIcon>
                  }
                  title={mode}
                >
                  <Text size="sm">
                    {segment.from || "Origin"} → {segment.to || "Destination"}
                  </Text>
                  <Text size="sm" c="dimmed">
                    {segment.duration || "Duration unavailable"}
                    {departure && arrival ? ` · ${departure} – ${arrival}` : ""}
                  </Text>
                  {nextDepartureNotice && (
                    <Text size="sm" c="blue" fw={600}>
                      {nextDepartureNotice}
                    </Text>
                  )}
                </Timeline.Item>
              );
            })}
          </Timeline>
        )}
      </Stack>
    </Paper>
  );
}