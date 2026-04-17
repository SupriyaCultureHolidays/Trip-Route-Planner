# Best Travel Route

A full-stack travel route optimization application that calculates the shortest and most efficient travel path between multiple cities using real road distances. It supports both custom city selection and pre-built travel packages.

---

## Table of Contents

- [Overview](#overview)
- [Features](#features)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [How It Works](#how-it-works)
- [API Reference](#api-reference)
- [Environment Variables](#environment-variables)
- [Getting Started](#getting-started)
- [Usage](#usage)

---

## Overview

Best Travel Route solves the classic **Travelling Salesman Problem (TSP)** for real-world travel planning. Given a list of cities, it:

1. Geocodes each city using **Nominatim (OpenStreetMap)**
2. Fetches real road distances via **OSRM (Open Source Routing Machine)**
3. Optimizes the visit order using a **Nearest Neighbor heuristic + 2-Opt improvement**
4. Returns the best route, the worst route to avoid, estimated total distance, and transfer mode suggestions
5. Optionally generates a human-friendly summary using a local **Ollama LLM**

---

## Features

- **City Picker Mode** — Select 2 or more cities and get the optimal travel order
- **Package Mode** — Choose a pre-built travel package and see day-wise route transitions with transfer suggestions
- **Route Optimization** — Nearest Neighbor greedy algorithm improved with 2-Opt local search
- **Avoid Route** — Shows the worst possible route so you know what to avoid
- **Transfer Suggestions** — Recommends Car, Train, or Flight based on distance between stops
- **Geocoding with Fallback** — Uses Nominatim for live geocoding; falls back to a built-in coordinate map
- **Road Distance with Fallback** — Uses OSRM for real road distances; falls back to Haversine (straight-line) distance
- **AI Summary (Optional)** — Integrates with a local Ollama model to generate a natural language route explanation
- **In-memory Caching** — Geocode results cached for 24 hours; route matrices cached for 10 minutes
- **SQL Server Database** — Stores itinerary and package data via Microsoft SQL Server

---

## Tech Stack

| Layer     | Technology                                      |
|-----------|-------------------------------------------------|
| Frontend  | React 19, Vite 8                                |
| Backend   | Node.js, Express 4                              |
| Database  | Microsoft SQL Server (via `mssql`)              |
| Geocoding | Nominatim (OpenStreetMap)                       |
| Routing   | OSRM (Open Source Routing Machine)              |
| AI (opt.) | Ollama (local LLM, e.g. `llama3.1`)             |
| Caching   | In-memory `Map` with TTL                        |

---

## Project Structure

```
Best Travel Route/
├── backend/
│   ├── config/
│   │   └── db.js                  # SQL Server connection pool
│   ├── controllers/
│   │   └── route.controller.js    # Request handlers for all API routes
│   ├── routes/
│   │   └── route.routes.js        # Express route definitions
│   ├── services/
│   │   ├── route.service.js       # Core optimization logic (geocoding, TSP, transitions)
│   │   └── itinerary.service.js   # DB queries for itinerary and package data
│   ├── utils/
│   │   ├── dijkstra.util.js       # Dijkstra's algorithm with binary min-heap
│   │   └── graph.util.js          # City coordinate map and Haversine formula
│   ├── .env                       # Backend environment variables
│   ├── package.json
│   └── server.js                  # Express app entry point
│
└── frontend/
    ├── src/
    │   ├── components/
    │   │   ├── CityInput.jsx          # City search and selection UI
    │   │   ├── PackageInput.jsx       # Package selection UI
    │   │   ├── RouteResult.jsx        # Displays optimized city route result
    │   │   ├── PackageRouteResult.jsx # Displays package day-wise transitions
    │   │   └── Loader.jsx             # Loading spinner
    │   ├── App.jsx                    # Root component with mode switching
    │   ├── App.css
    │   └── main.jsx
    ├── .env                           # Frontend environment variables
    ├── index.html
    └── vite.config.js
```

---

## How It Works

### Route Optimization (City Picker)

1. Input city names are normalized and deduplicated
2. Each city is geocoded to lat/lon coordinates (Nominatim → fallback coordinate map)
3. A full distance matrix is fetched from OSRM (road distances in km)
4. If OSRM is unavailable, Haversine straight-line distances are used as fallback
5. The **Nearest Neighbor** algorithm builds an initial route from the best starting city
6. **2-Opt** local search iteratively swaps route segments to reduce total distance
7. The **worst route** is built using a Farthest Neighbor heuristic for comparison
8. Transfer mode (Car / Train / Flight) is suggested based on segment distance
9. An optional Ollama LLM generates a human-readable summary

### Package Route (Day-wise Transitions)

1. A package is loaded from the database with its day-by-day itinerary
2. For each consecutive day pair, if the location changes, `getBestRoute` is called
3. Each transition includes distance, optimized route, and transfer suggestion
4. A full unique-city best route is also computed across all package days

### Dijkstra's Algorithm

The `dijkstra.util.js` module implements Dijkstra's shortest path with a custom **binary min-heap** priority queue. It is used internally when computing shortest paths between nodes in the city graph loaded from the database.

---

## API Reference

Base URL: `http://localhost:3000/api`

### `POST /best-route`
Find the optimal route for a list of cities.

**Request body:**
```json
{
  "cities": ["Mumbai", "Delhi", "Jaipur", "Agra"],
  "start": "Mumbai"
}
```

**Response:**
```json
{
  "route": ["Mumbai", "Jaipur", "Agra", "Delhi"],
  "totalDistance": 2134,
  "optimized": true,
  "bestStart": "Mumbai",
  "matrixSource": "osrm",
  "avoidRoute": ["Mumbai", "Delhi", "Jaipur", "Agra"],
  "avoidDistance": 3200,
  "humanAnswer": "...",
  "summary": { ... },
  "geometry": { ... }
}
```

---

### `GET /cities`
Returns all available cities from the database graph.

**Response:**
```json
{
  "cities": ["Agra", "Ahmedabad", "Bangalore", ...]
}
```

---

### `GET /packages`
Returns all available travel packages from the database.

**Response:**
```json
{
  "packages": [
    {
      "packageId": 1,
      "name": "Golden Triangle",
      "days": [
        { "dayNumber": 1, "location": "Delhi", "description": "Arrival" },
        { "dayNumber": 2, "location": "Agra", "description": "Taj Mahal visit" }
      ]
    }
  ]
}
```

---

### `POST /package-route`
Get optimized day-wise transitions for a travel package.

**Request body:**
```json
{
  "packageId": 1,
  "startLocation": "Delhi"
}
```

**Response:**
```json
{
  "tripName": "Package 1",
  "days": [...],
  "transitions": [
    {
      "fromDay": 1,
      "toDay": 2,
      "fromLocation": "Delhi",
      "toLocation": "Agra",
      "changed": true,
      "totalDistance": 233,
      "transferSuggestion": {
        "mode": "Train / Car",
        "rationale": "Medium-distance transfer..."
      }
    }
  ],
  "bestRoute": { ... },
  "summary": { "totalDays": 5, "routeChanges": 3, "totalDistance": 890 },
  "packageDays": [...]
}
```

---

### `POST /trip-transitions`
Compute transitions for a custom day-by-day itinerary.

**Request body:**
```json
{
  "tripName": "My Trip",
  "days": [
    { "dayNumber": 1, "location": "Chennai" },
    { "dayNumber": 2, "location": "Bangalore" },
    { "dayNumber": 3, "location": "Mysore" }
  ]
}
```

---

### `POST /refresh-cache`
Invalidates the server-side itinerary cache. The next request will reload data from the database.

---

### `GET /health`
Health check endpoint.

**Response:**
```json
{ "status": "ok", "timestamp": "2025-01-01T00:00:00.000Z" }
```

---

## Environment Variables

### Backend (`backend/.env`)

| Variable             | Description                                              | Example                                      |
|----------------------|----------------------------------------------------------|----------------------------------------------|
| `DB_HOST`            | SQL Server host IP or hostname                           | `160.187.54.134`                             |
| `DB_PORT`            | SQL Server port                                          | `1433`                                       |
| `DB_NAME`            | Database name                                            | `TakeyourBreak_Staging`                      |
| `DB_USER`            | Database username                                        | `Devtake`                                    |
| `DB_PASSWORD`        | Database password                                        | `<your_password>`                            |
| `JWT_SECRET`         | Secret key for JWT signing                               | `<your_jwt_secret>`                          |
| `PORT`               | Port the backend server listens on                       | `3000`                                       |
| `CORS_ORIGINS`       | Comma-separated list of allowed frontend origins         | `http://localhost:5173,http://localhost:3000` |
| `OSRM_BASE_URL`      | Base URL for the OSRM routing API                        | `https://router.project-osrm.org`            |
| `NOMINATIM_BASE_URL` | Base URL for the Nominatim geocoding API                 | `https://nominatim.openstreetmap.org`        |
| `OSM_USER_AGENT`     | User-Agent header sent to Nominatim (required by policy) | `BestTravelRoute/1.0 (local dev)`            |
| `OLLAMA_BASE_URL`    | Base URL for local Ollama LLM server (optional)          | `http://127.0.0.1:11434`                     |
| `OLLAMA_MODEL`       | Ollama model name to use for summaries (optional)        | `llama3.1`                                   |

### Frontend (`frontend/.env`)

| Variable           | Description                        | Example                          |
|--------------------|------------------------------------|----------------------------------|
| `VITE_API_BASE_URL`| Base URL of the backend API        | `http://localhost:3000/api`      |

---

## Getting Started

### Prerequisites

- Node.js 18+
- Access to a Microsoft SQL Server instance
- (Optional) [Ollama](https://ollama.com/) running locally with a model pulled (e.g. `ollama pull llama3.1`)

### 1. Clone the repository

```bash
git clone <repository-url>
cd "Best Travel Route"
```

### 2. Set up the backend

```bash
cd backend
npm install
```

Create a `.env` file in the `backend/` directory using the variables listed above.

```bash
npm run dev       # development with nodemon
# or
npm start         # production
```

The backend will start at `http://localhost:3000`.

### 3. Set up the frontend

```bash
cd frontend
npm install
```

Create a `.env` file in the `frontend/` directory:

```env
VITE_API_BASE_URL=http://localhost:3000/api
```

```bash
npm run dev       # starts Vite dev server at http://localhost:5173
```

---

## Usage

1. Open `http://localhost:5173` in your browser
2. **City Picker mode** — Type and add 2 or more city names, then click "Find Best Route"
3. **Package mode** — Select a travel package from the dropdown and click "Get Package Route"
4. The result panel shows:
   - The optimized route order with total distance
   - The worst route to avoid
   - Transfer mode suggestions for each leg
   - An AI-generated summary (if Ollama is configured)

---

## Transfer Distance Guide

| Distance     | Suggested Mode  |
|--------------|-----------------|
| ≤ 80 km      | Car / Taxi      |
| 81 – 350 km  | Train / Car     |
| 351 – 800 km | Train / Flight  |
| > 800 km     | Flight          |
