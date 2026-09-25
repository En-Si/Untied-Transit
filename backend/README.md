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

## Tests

Run the Express health endpoint tests:

```sh
npm test
```

Database credentials and other secrets belong in `.env`. Never commit that file.
