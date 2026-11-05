import React, { useState } from "react";
import {
  Alert,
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
import {
  AlertTriangle,
  Bus,
  Clock3,
  Footprints,
  Timer,
  TrainFront,
  Wrench,
  Car,
  Flame,
} from "lucide-react";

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
  if (type.includes("subway") || type.includes("train") || type.includes("line")) {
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
  alerts = [], 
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

  const getMatchingAlerts = (segment) => {
    if (!alerts || alerts.length === 0) return [];
    
    const mode = (segment.transportType || segment.mode || "").toLowerCase();
    const fromText = (segment.from || "").toLowerCase();
    const toText = (segment.to || "").toLowerCase();

    return alerts.filter((alert) => {
      const alertLine = (alert.line || "").toLowerCase();
      const alertTitle = (alert.title || "").toLowerCase();
      const alertDesc = (alert.description || "").toLowerCase();
      const lineMatch = alertLine && mode.includes(alertLine);
      const stationMatch =
        (fromText && (alertTitle.includes(fromText) || alertDesc.includes(fromText))) ||
        (toText && (alertTitle.includes(toText) || alertDesc.includes(toText)));

      return lineMatch || stationMatch;
    });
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
                      borderColor: selected
                        ? "var(--mantine-color-red-6)"
                        : undefined,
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

              const matchedAlerts = getMatchingAlerts(segment);
              const hasAlerts = matchedAlerts.length > 0;
              const hasAccident = matchedAlerts.some(a => (a.type || '').toLowerCase().includes('accident'));
              const hasCongestion = matchedAlerts.some(a => (a.type || '').toLowerCase().includes('congestion'));
              
              let bulletColor = color;
              if (hasAccident) bulletColor = "red";
              else if (hasCongestion) bulletColor = "yellow";
              else if (hasAlerts) bulletColor = "orange";

              return (
                <Timeline.Item
                  key={index}
                  color={bulletColor}
                  bullet={
                    <ThemeIcon
                      color={bulletColor}
                      size={32}
                      radius="xl"
                    >
                      {hasAccident ? <Flame size={16} /> : hasCongestion ? <Car size={16} /> : hasAlerts ? <AlertTriangle size={16} /> : <Icon size={16} />}
                    </ThemeIcon>
                  }
                  title={
                    <Group gap="xs">
                      <Text fw={700}>{mode}</Text>
                      {hasAlerts && (
                        <Badge 
                          color={hasAccident ? "red" : hasCongestion ? "yellow" : "orange"} 
                          size="xs" 
                          variant="filled" 
                          leftSection={hasAccident ? <Flame size={10} /> : hasCongestion ? <Car size={10} /> : <Wrench size={10} />}
                        >
                          {hasAccident ? "Accident Notice" : hasCongestion ? "Traffic Delay" : "Service Notice"}
                        </Badge>
                      )}
                    </Group>
                  }
                >
                  <Text size="sm">
                    {segment.from || "Origin"} → {segment.to || "Destination"}
                  </Text>
                  <Text size="sm" c="dimmed">
                    {segment.duration || "Duration unavailable"}
                    {departure && arrival ? ` · ${departure} – ${arrival}` : ""}
                  </Text>

                  {matchedAlerts.map((alert, aIdx) => {
                    const alertType = (alert.type || 'construction').toLowerCase();
                    let alertColor = 'orange';
                    let titlePrefix = '⚠️ Construction: ';
                    let alertIcon = <AlertTriangle size={14} />;

                    if (alertType.includes('accident')) {
                      alertColor = 'red';
                      titlePrefix = '🚨 Accident Alert: ';
                      alertIcon = <Flame size={14} />;
                    } else if (alertType.includes('congestion') || alertType.includes('traffic')) {
                      alertColor = 'yellow';
                      titlePrefix = '🚗 Traffic Congestion: ';
                      alertIcon = <Car size={14} />;
                    }

                    return (
                      <Alert
                        key={aIdx}
                        color={alertColor}
                        variant="light"
                        size="xs"
                        p="xs"
                        mt="xs"
                        radius="md"
                        icon={alertIcon}
                        title={`${titlePrefix}${alert.title}`}
                      >
                        <Text size="xs" c="dark.4">
                          {alert.description}
                        </Text>
                      </Alert>
                    );
                  })}

                  {nextDepartureNotice && (
                    <Text size="sm" c="blue" fw={600} mt={4}>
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