# United Transit Backend

Minimal Express and PostgreSQL foundation for the United Transit API.

## Requirements

- Node.js 20 or newer
- PostgreSQL

## Local setup

1. Create the local database:

   ```sh
   createdb united_transit
   ```

2. Create the environment file and update the connection string if needed:

   ```sh
   cp .env.example .env
   ```

3. Install dependencies:

   ```sh
   npm install
   ```

4. Apply all database migrations:

   ```sh
   npm run migrate:up
   ```

5. Verify the PostgreSQL connection:

   ```sh
   npm run db:check
   ```

6. Start the development server:

   ```sh
   npm run dev
   ```

## Health checks

- `GET /api/health` verifies that the Express service is running.
- `GET /api/health/db` verifies that PostgreSQL is reachable.

The database health endpoint returns HTTP `503` when PostgreSQL is unavailable.

## Transit route API

`POST /api/transit/plan` returns one normalized public-transit route from
Transitous.

Example request:

```json
{
  "startingLocation": "Seneca Newnham",
  "finalDestination": "Union Station",
  "stops": []
}
```

The response includes total travel time, transfer count, and ordered route
segments. Provider failures use stable error codes such as
`LOCATION_NOT_FOUND`, `ROUTE_NOT_FOUND`, `ROUTING_TIMEOUT`, and
`ROUTING_PROVIDER_ERROR`.

## Trip persistence API

`POST /api/trips` stores one trip and its ordered intermediate stops in a
single PostgreSQL transaction.

```json
{
  "deviceId": "browser-device-id",
  "startingLocation": "Seneca Newnham",
  "finalDestination": "Union Station",
  "totalTime": "62 mins",
  "transfersCount": 2,
  "stops": [
    {
      "location": "Finch Station",
      "layoverDuration": 10
    }
  ]
}
```

`GET /api/trips/:tripId` retrieves the trip and returns its stops ordered by
`stopOrder`.

## Tests

Run the Express, database-health, and routing integration tests:

```sh
npm test
```

After applying migrations, run the PostgreSQL storage and retrieval tests:

```sh
npm run test:db
```

Database credentials and other secrets belong in `.env`. Never commit that file.
