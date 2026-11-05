import React, { useState, useEffect } from "react";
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

function App() {
  const [tripResult, setTripResult] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState(null);
  const [selectedOptionIndex, setSelectedOptionIndex] = useState(0);
  const [ttcAlerts, setTtcAlerts] = useState([]);
  const [alertsLoading, setAlertsLoading] = useState(true);

  useEffect(() => {
    async function fetchTtcAlerts() {
      try {
        const response = await fetch("http://localhost:3000/api/alerts");
        const data = await response.json();
        
        if (data && data.alerts) {
          setTtcAlerts(data.alerts);
        }
      } catch (error) {
        console.error("Failed to load live TTC alerts:", error);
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
                {alertsLoading ? "Loading Alerts..." : `${ttcAlerts.length} TTC Alerts Active`}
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
            title="TTC Construction & Service Suspensions Notice"
            icon={<BellRing size={20} />}
            radius="md"
            withBorder
          >
            <Stack gap="xs" mt={6}>
              <Text size="sm">
                Real-time service updates across Toronto transit lines to help you avoid delays:
              </Text>
              {alertsLoading ? (
                <Text size="sm" c="dimmed">Fetching latest TTC operational status...</Text>
              ) : (
                ttcAlerts.map((alert) => (
                  <div key={alert.id || alert.line} style={{ fontSize: '13px', lineHeight: '1.4' }}>
                    <span style={{ fontWeight: 700, color: '#9a3412' }}>[{alert.line}]</span>{" "}
                    <span style={{ fontWeight: 600 }}>{alert.title}:</span>{" "}
                    <span style={{ color: '#4b5563' }}>{alert.description}</span>
                  </div>
                ))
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