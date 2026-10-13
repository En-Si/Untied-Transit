import React, { useState } from "react";
import {
  Alert,
  AppShell,
  Badge,
  Container,
  Group,
  Loader,
  SimpleGrid,
  Text,
  Title,
} from "@mantine/core";
import { AlertCircle, BusFront } from "lucide-react";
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
            <Badge color="red" variant="filled">
              Toronto / GTA
            </Badge>
          </Group>
        </Container>
      </AppShell.Header>

      <AppShell.Main>
        <Container size="lg" py="md">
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
          />
        </Container>
      </AppShell.Main>
    </AppShell>
  );
}

export default App;
