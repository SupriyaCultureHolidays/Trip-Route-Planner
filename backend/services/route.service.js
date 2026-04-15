const { getItineraryData } = require('./itinerary.service');
const { dijkstra } = require('../utils/dijkstra.util');
const { getCityDistance } = require('../utils/graph.util');

/**
 * Score an edge: higher frequency + shorter distance = better.
 * score = frequency + (1 / distance)
 */
function edgeScore(graph, from, to) {
  const edge = graph[from]?.[to];
  if (!edge) return 0;
  return edge.frequency + 1 / (edge.distance || 1);
}

/**
 * Greedy nearest-neighbor TSP heuristic.
 * Starts from the city with the best connectivity, always picks
 * the closest unvisited city next.
 *
 * @param {string[]} cities
 * @param {Object} graph
 * @returns {string[]} ordered route
 */
function greedyOrder(cities, graph) {
  if (cities.length <= 1) return [...cities];

  // Pick start: city with highest total edge score to others in the set
  const citySet = new Set(cities);
  let bestStart = cities[0];
  let bestScore = -Infinity;

  for (const city of cities) {
    let score = 0;
    for (const other of cities) {
      if (other !== city) score += edgeScore(graph, city, other);
    }
    if (score > bestScore) {
      bestScore = score;
      bestStart = city;
    }
  }

  const visited = new Set([bestStart]);
  const route = [bestStart];

  while (visited.size < cities.length) {
    const current = route[route.length - 1];
    let nearest = null;
    let minDist = Infinity;

    for (const city of cities) {
      if (visited.has(city)) continue;
      const dist = graph[current]?.[city]?.distance ?? getCityDistance(current, city);
      if (dist < minDist) {
        minDist = dist;
        nearest = city;
      }
    }

    if (!nearest) break;
    visited.add(nearest);
    route.push(nearest);
  }

  return route;
}

/**
 * Detect backtracking: a route backtracks if a later city is geographically
 * closer to the start than an earlier city in the same direction.
 * Simple heuristic: flag if total distance with reversed segment is shorter.
 */
function removeBacktracking(route, graph) {
  if (route.length <= 2) return route;

  let improved = true;
  let current = [...route];

  // 2-opt improvement: try reversing sub-segments to reduce total distance
  while (improved) {
    improved = false;
    for (let i = 0; i < current.length - 2; i++) {
      for (let j = i + 2; j < current.length; j++) {
        const before =
          (graph[current[i]]?.[current[i + 1]]?.distance ?? getCityDistance(current[i], current[i + 1])) +
          (j + 1 < current.length
            ? graph[current[j]]?.[current[j + 1]]?.distance ?? getCityDistance(current[j], current[j + 1])
            : 0);

        const after =
          (graph[current[i]]?.[current[j]]?.distance ?? getCityDistance(current[i], current[j])) +
          (j + 1 < current.length
            ? graph[current[i + 1]]?.[current[j + 1]]?.distance ?? getCityDistance(current[i + 1], current[j + 1])
            : 0);

        if (after < before) {
          // Reverse the segment between i+1 and j
          current = [
            ...current.slice(0, i + 1),
            ...current.slice(i + 1, j + 1).reverse(),
            ...current.slice(j + 1),
          ];
          improved = true;
        }
      }
    }
  }

  return current;
}

/**
 * Expand a greedy-ordered route by inserting intermediate cities
 * found via Dijkstra between each consecutive pair.
 */
function expandWithDijkstra(orderedCities, graph) {
  if (orderedCities.length <= 1) return orderedCities;

  const fullRoute = [orderedCities[0]];

  for (let i = 0; i < orderedCities.length - 1; i++) {
    const from = orderedCities[i];
    const to = orderedCities[i + 1];
    const { path } = dijkstra(graph, from, to);

    // Add intermediate cities (skip first since it's already in fullRoute)
    if (path.length > 1) {
      fullRoute.push(...path.slice(1));
    } else {
      // No path in graph — add destination directly
      fullRoute.push(to);
    }
  }

  return fullRoute;
}

/**
 * Calculate total route distance.
 */
function calcTotalDistance(route, graph) {
  let total = 0;
  for (let i = 0; i < route.length - 1; i++) {
    total += graph[route[i]]?.[route[i + 1]]?.distance ?? getCityDistance(route[i], route[i + 1]);
  }
  return total;
}

function normalizePlaceName(place) {
  if (typeof place !== 'string') return '';
  return place
    .trim()
    .replace(/\s+/g, ' ')
    .split(',')
    .map((part) => part.trim().replace(/\b\w/g, (ch) => ch.toUpperCase()))
    .join(', ');
}

function getTransferSuggestion(distance) {
  if (distance <= 80) {
    return {
      mode: 'Car / Taxi',
      rationale: 'Short transfer, so road travel is usually the fastest and simplest option.',
    };
  }

  if (distance <= 350) {
    return {
      mode: 'Train / Car',
      rationale: 'Medium-distance transfer where a rail or road connection often works best.',
    };
  }

  if (distance <= 800) {
    return {
      mode: 'Train / Flight',
      rationale: 'This is a longer hop, so the best option depends on schedule and connectivity.',
    };
  }

  return {
    mode: 'Flight',
    rationale: 'Long-distance change. A flight is usually the best time-saving choice.',
  };
}

/**
 * Main entry point: compute best route for a list of cities.
 *
 * @param {string[]} inputCities
 * @returns {{ route: string[], totalDistance: number, optimized: boolean, message?: string }}
 */
async function getBestRoute(inputCities) {
  // Edge cases
  if (!inputCities || inputCities.length === 0) {
    return { route: [], totalDistance: 0, optimized: false, message: 'No cities provided' };
  }

  const normalized = [...new Set(inputCities.map((c) => c.trim().replace(/\b\w/g, (ch) => ch.toUpperCase())))];

  if (normalized.length === 1) {
    return { route: normalized, totalDistance: 0, optimized: true };
  }

  const { graph } = await getItineraryData();

  // Warn about unknown cities (not in graph)
  const unknownCities = normalized.filter((c) => !graph[c]);
  if (unknownCities.length > 0) {
    console.warn(`[Route] Unknown cities (not in graph): ${unknownCities.join(', ')}`);
  }

  // Step 1: Greedy ordering to get a good initial sequence
  const greedyRoute = greedyOrder(normalized, graph);

  // Step 2: 2-opt to remove backtracking
  const optimizedOrder = removeBacktracking(greedyRoute, graph);

  // Step 3: Expand with Dijkstra to fill intermediate stops
  const fullRoute = expandWithDijkstra(optimizedOrder, graph);

  // Step 4: Deduplicate consecutive cities
  const dedupedRoute = fullRoute.filter((city, i) => i === 0 || city !== fullRoute[i - 1]);

  const totalDistance = calcTotalDistance(dedupedRoute, graph);

  return {
    route: dedupedRoute,
    totalDistance,
    optimized: true,
    ...(unknownCities.length > 0 && {
      warning: `Cities not found in itinerary data (using coordinate fallback): ${unknownCities.join(', ')}`,
    }),
  };
}

async function getTripTransitions(inputDays, tripName = '') {
  if (!Array.isArray(inputDays) || inputDays.length === 0) {
    return {
      tripName,
      days: [],
      transitions: [],
      summary: {
        totalDays: 0,
        routeChanges: 0,
        totalDistance: 0,
      },
    };
  }

  const days = inputDays
    .map((day, index) => ({
      dayNumber: Number(day.dayNumber) || index + 1,
      location: normalizePlaceName(day.location || day.city || day.place),
      note: typeof day.note === 'string' ? day.note.trim() : '',
    }))
    .filter((day) => day.location);

  days.sort((a, b) => a.dayNumber - b.dayNumber);

  const { graph } = await getItineraryData();
  const transitions = [];
  let totalDistance = 0;

  for (let i = 0; i < days.length - 1; i++) {
    const fromDay = days[i];
    const toDay = days[i + 1];
    const sameLocation = fromDay.location.toLowerCase() === toDay.location.toLowerCase();

    if (sameLocation) {
      transitions.push({
        fromDay: fromDay.dayNumber,
        toDay: toDay.dayNumber,
        fromLocation: fromDay.location,
        toLocation: toDay.location,
        changed: false,
        route: [fromDay.location],
        totalDistance: 0,
        optimized: true,
        transferSuggestion: {
          mode: 'No transfer needed',
          rationale: 'The location stays the same on both days.',
        },
      });
      continue;
    }

    const routeResult = await getBestRoute([fromDay.location, toDay.location]);
    const transferSuggestion = getTransferSuggestion(routeResult.totalDistance);
    totalDistance += routeResult.totalDistance;

    transitions.push({
      fromDay: fromDay.dayNumber,
      toDay: toDay.dayNumber,
      fromLocation: fromDay.location,
      toLocation: toDay.location,
      changed: true,
      route: routeResult.route,
      totalDistance: routeResult.totalDistance,
      optimized: routeResult.optimized,
      warning: routeResult.warning,
      transferSuggestion,
    });
  }

  const routeChanges = transitions.filter((transition) => transition.changed).length;

  return {
    tripName: tripName.trim(),
    days,
    transitions,
    summary: {
      totalDays: days.length,
      routeChanges,
      totalDistance,
    },
  };
}

module.exports = { getBestRoute, getTripTransitions };
