# Best Travel Route - Project Flow

## Overview

Best Travel Route is a hybrid travel planner for messy itinerary data.

- The user selects a city from the database
- Then selects an available duration row for that city
- The description text for that row is shown
- The backend extracts hidden places from the description
- Those places are mapped to real locations and merged into the route plan

The goal is to turn unstructured travel descriptions into a practical, optimized route.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 19 + Vite |
| Backend | Node.js + Express |
| Database | Microsoft SQL Server via `mssql` |
| Geocoding | Nominatim (OpenStreetMap) |
| Road Routing | OSRM |
| AI / NLP | Ollama + heuristic matching |
| Caching | In-memory `Map` plus `node-cache` for DB lookups |

## Frontend Flow

### App.jsx

- Holds result, loading, and error state
- Sends selected itinerary rows to `POST /api/intelligent-route`
- Passes selected rows into the result view

### CityInput.jsx

- Loads city options from `GET /api/itinerary-cities`
- When the user selects a city, loads matching rows from `GET /api/itinerary-durations/:city`
- Shows a duration dropdown for that city
- Displays the matching description text for the selected duration row
- Sends selected rows as:
  - `items`
  - `cities`
  - `itineraryRows`
  - `itineraryText`
  - `descriptions`

### RouteResult.jsx

Renders:

- selected itinerary rows
- selected descriptions
- extracted place mentions
- extraction decision table
- best route timeline
- avoid route comparison
- summary notes

## Backend Flow

### server.js

- Loads environment variables
- Sets up Express and CORS
- Mounts API routes under `/api`

### Routes

| Method | Path | Handler |
|---|---|---|
| POST | `/api/best-route` | `bestRoute` |
| POST | `/api/intelligent-route` | `intelligentRoute` |
| POST | `/api/refresh-cache` | `refreshCache` |
| GET | `/api/itinerary-cities` | `itineraryCities` |
| GET | `/api/itinerary-durations/:city?` | `itineraryDurations` |
| POST | `/api/trip-transitions` | `tripTransitions` |

### DB Service - `itinerary.service.js`

- Reads distinct cities from `tbl_Itn_CitiesAndDuration`
- Reads all active rows for a selected city
- Returns `Id`, `PackageId`, `City`, `Duration`, `Description`, and audit fields
- Caches DB responses for faster repeat lookups

### Controller - `route.controller.js`

- `itineraryCities` returns cities for the first dropdown
- `itineraryDurations` returns the duration rows for a selected city
- `bestRoute` and `intelligentRoute` both feed the hybrid route pipeline
- `tripTransitions` still handles day-to-day transitions

### Route Service - `route.service.js`

`getHybridRoute(payload)`:

1. Reads selected cities and selected itinerary rows
2. Collects description text from the rows
3. Extracts locations using:
   - Ollama JSON extraction if available
   - heuristic place matching and a travel knowledge base
4. Geocodes the extracted places
5. Maps them to the nearest city
6. Filters them by a distance threshold
7. Merges extracted cities with the user-selected cities
8. Reuses `getBestRoute()` for optimization

`getBestRoute(places, start)`:

1. Normalizes and deduplicates names
2. Geocodes each place
3. Builds a road distance matrix with OSRM or Haversine fallback
4. Optimizes the order with nearest-neighbor plus 2-opt
5. Builds an avoid route with farthest-neighbor
6. Fetches route geometry
7. Generates a human-readable summary

## Data Flow

```text
User selects city
        |
CityInput.jsx -> GET /api/itinerary-durations/:city
        |
User selects duration row
        |
CityInput.jsx -> selected row description
        |
User submits rows
        |
App.jsx -> POST /api/intelligent-route
        |
route.controller.js
        |
route.service.js
  -> normalize rows
  -> extract places from descriptions
  -> geocode places
  -> map places to cities
  -> filter by distance
  -> merge with selected cities
  -> optimize route
        |
RouteResult.jsx
```

## Graceful Degradation

| Failure | Fallback |
|---|---|
| OSRM unavailable | Haversine distance |
| Nominatim unavailable | Hardcoded city coordinates |
| Ollama unavailable | Heuristic-only extraction |
| DB lookup unavailable | Fallback city list and error message |

## Key Design Decisions

- The database is the source of itinerary rows, not the route engine
- Text extraction is hybrid: LLM first, heuristics second
- Duration rows are selectable so the exact description text is known
- Extracted places are mapped and filtered before route optimization
