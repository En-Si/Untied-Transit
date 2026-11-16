import { useEffect, useState } from "react";
import {
  Alert,
  AppShell,
  Badge,
  Container,
  Group,
  Loader,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from "@mantine/core";
import { AlertCircle, BusFront, Wrench, BellRing } from "lucide-react";
import TripForm from "./components/TripForm";
import TripResult from "./components/TripResult";
import MapView from "./components/MapView";
import { calculateRoute } from "./services/transitService";
import "./App.css";

const ALERT_PREVIEW_LIMIT = 8;

function App() {
  const [tripResult, setTripResult] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);
  const [selectedOptionIndex, setSelectedOptionIndex] = useState(0);
  const [ttcAlerts, setTtcAlerts] = useState([]);
  const [alertsLive, setAlertsLive] = useState(false);
  const [alertsLoading, setAlertsLoading] = useState(true);
  const [alertsError, setAlertsError] = useState(null);

  useEffect(() => {
    async function fetchTtcAlerts() {
      try {
        const response = await fetch("http://localhost:3000/api/alerts");
        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
          setTtcAlerts([]);
          setAlertsLive(false);
          setAlertsError(
            data.message || "Live TTC alerts are temporarily unavailable.",
          );
          return;
        }

        setTtcAlerts(Array.isArray(data.alerts) ? data.alerts : []);
        setAlertsLive(Boolean(data.live));
        setAlertsError(null);
      } catch (error) {
        console.error("Failed to load live TTC alerts:", error);
        setTtcAlerts([]);
        setAlertsLive(false);
        setAlertsError("Live TTC alerts are temporarily unavailable.");
      } finally {
        setAlertsLoading(false);
      }
    }

    fetchTtcAlerts();
  }, []);

  const handleTripSubmit = async (tripData) => {
    setIsLoading(true);
    setErrorMessage(null);
    setTripResult(null);
    setSelectedOptionIndex(0);

    try {
      const resultData = await calculateRoute(tripData);
      setTripResult(resultData);
    } catch (error) {
      console.error("Failed to calculate route:", error);
      setErrorMessage(
        error.message ||
          "Failed to connect to the backend server or calculate route. Please try again later.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  const visibleAlerts = ttcAlerts.slice(0, ALERT_PREVIEW_LIMIT);
  const hiddenAlertCount = Math.max(ttcAlerts.length - visibleAlerts.length, 0);

  return (
    <AppShell header={{ height: 76 }} padding="md" className="app-shell">
      <AppShell.Header className="app-header">
        <Container size="lg" h="100%">
          <Group h="100%" justify="space-between">
            <Group gap="sm">
              <BusFront size={28} />
              <div>
                <Title order={3} c="white">
                  United Transit
                </Title>
                <Text size="sm" c="gray.3">
                  Multi-stop public transit planner
                </Text>
              </div>
            </Group>
            <Group gap="xs">
              <Badge color="yellow" variant="light" leftSection={<Wrench size={12} />}>
                {alertsLoading
                  ? "Loading Alerts..."
                  : alertsLive
                    ? `${ttcAlerts.length} TTC Alerts Active`
                    : "TTC Alerts Unavailable"}
              </Badge>
              <Badge color="red" variant="filled">
                Toronto / GTA
              </Badge>
            </Group>
          </Group>
        </Container>
      </AppShell.Header>

      <AppShell.Main>
        <Container size="lg" py="md">
          <Alert
            mb="lg"
            variant="light"
            color="orange"
            title="TTC Service Alerts"
            icon={<BellRing size={20} />}
            radius="md"
            withBorder
          >
            <Stack gap="xs" mt={6}>
              <Text size="sm">
                {alertsLive
                  ? "Live service updates from TTC for Toronto transit lines:"
                  : "Alert status from TTC:"}
              </Text>
              {alertsLoading ? (
                <Text size="sm" c="dimmed">
                  Fetching latest TTC operational status...
                </Text>
              ) : alertsError ? (
                <Text size="sm" c="dimmed">
                  {alertsError}
                </Text>
              ) : ttcAlerts.length === 0 ? (
                <Text size="sm" c="dimmed">
                  No current TTC alerts were returned.
                </Text>
              ) : (
                <>
                  {visibleAlerts.map((alert) => (
                    <div
                      key={alert.id || `${alert.line}-${alert.title}`}
                      style={{ fontSize: "13px", lineHeight: "1.4" }}
                    >
                      <span style={{ fontWeight: 700, color: "#9a3412" }}>
                        [{alert.line}]
                      </span>{" "}
                      <span style={{ fontWeight: 600 }}>{alert.title}</span>
                      {alert.description ? (
                        <>
                          {": "}
                          <span style={{ color: "#4b5563" }}>
                            {alert.description}
                          </span>
                        </>
                      ) : null}
                    </div>
                  ))}
                  {hiddenAlertCount > 0 ? (
                    <Text size="sm" c="dimmed">
                      {`And ${hiddenAlertCount} more current ${
                        hiddenAlertCount === 1 ? "alert" : "alerts"
                      }.`}
                    </Text>
                  ) : null}
                </>
              )}
            </Stack>
          </Alert>

          <SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg">
            <TripForm onSubmitTrip={handleTripSubmit} isLoading={isLoading} />
            <div className="map-shell">
              {isLoading && (
                <Group justify="center" mb="sm" gap="xs">
                  <Loader size="sm" color="red" />
                  <Text size="sm">Planning your route…</Text>
                </Group>
              )}

              <MapView
                result={tripResult}
                selectedOptionIndex={selectedOptionIndex}
                alerts={ttcAlerts}
              />
            </div>
          </SimpleGrid>

          {errorMessage && (
            <Alert
              mt="lg"
              color="red"
              title="Route could not be planned"
              icon={<AlertCircle size={18} />}
            >
              {errorMessage}
            </Alert>
          )}

          <TripResult
            result={tripResult}
            selectedOptionIndex={selectedOptionIndex}
            onSelectOption={setSelectedOptionIndex}
            alerts={ttcAlerts}
          />
        </Container>
      </AppShell.Main>
    </AppShell>
  );
}

export default App;
