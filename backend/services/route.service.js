const { getCityCoords, haversine } = require('../utils/graph.util');
const {
  collectTextSources,
  extractPlaceMentionsFromSources,
} = require('../utils/place-intelligence.util');

const OSRM_BASE_URL = process.env.OSRM_BASE_URL;
const NOMINATIM_BASE_URL = process.env.NOMINATIM_BASE_URL;
const DEFAULT_USER_AGENT = process.env.OSM_USER_AGENT;
const GEO_CACHE_TTL_MS = 1000 * 60 * 60 * 24;
const ROUTE_CACHE_TTL_MS = 1000 * 60 * 10;

const geocodeCache = new Map();
const routeCache = new Map();
const PLACE_ALIASES = {
  channai: 'Chennai',
  chenai: 'Chennai',
  chennai: 'Chennai',
  kasmir: 'Srinagar',
  kashmir: 'Srinagar',
  up: 'Lucknow',
};

function normalizePlaceName(place) {
  if (typeof place !== 'string') return '';
  const compact = place.trim().toLowerCase();
  if (PLACE_ALIASES[compact]) return PLACE_ALIASES[compact];
  return place
    .trim()
    .replace(/\s+/g, ' ')
    .split(',')
    .map((part) => part.trim().replace(/\b\w/g, (ch) => ch.toUpperCase()))
    .join(', ');
}

function mergeUniquePlaces(...lists) {
  const seen = new Set();
  const merged = [];

  for (const list of lists) {
    for (const place of list || []) {
      const name = normalizePlaceName(place);
      if (!name) continue;
      const key = name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(name);
    }
  }

  return merged;
}

function dedupePlaces(places) {
  const seen = new Set();
  const normalized = [];

  for (const place of places) {
    const name = normalizePlaceName(place);
    if (!name) continue;
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    normalized.push(name);
  }

  return normalized;
}

function getCachedValue(cache, key) {
  const item = cache.get(key);
  if (!item) return null;
  if (Date.now() > item.expiresAt) {
    cache.delete(key);
    return null;
  }
  return item.value;
}

function setCachedValue(cache, key, value, ttlMs) {
  cache.set(key, { value, expiresAt: Date.now() + ttlMs });
}

async function fetchJson(url, options = {}) {
  const timeoutMs = options.timeoutMs || 5000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'User-Agent': DEFAULT_USER_AGENT,
        Accept: 'application/json',
        ...(options.headers || {}),
      },
    });

    if (!response.ok) {
      throw new Error(`Request failed with status ${response.status}`);
    }

    return response.json();
  } finally {
    clearTimeout(timer);
  }
}

async function geocodePlace(place) {
  const normalized = normalizePlaceName(place);
  if (!normalized) return null;

  const cacheKey = normalized.toLowerCase();
  const cached = getCachedValue(geocodeCache, cacheKey);
  if (cached) return cached;

  const fallback = getCityCoords(normalized);
  if (fallback) {
    const result = { name: normalized, lat: fallback.lat, lon: fallback.lon, source: 'fallback' };
    setCachedValue(geocodeCache, cacheKey, result, GEO_CACHE_TTL_MS);
    return result;
  }

  if (!NOMINATIM_BASE_URL) return null;

  const candidates = [normalized, `${normalized}, India`];

  for (const query of candidates) {
    const url = `${NOMINATIM_BASE_URL}/search?format=jsonv2&limit=1&q=${encodeURIComponent(query)}`;
    const matches = await fetchJson(url, { timeoutMs: 3500 });
    if (Array.isArray(matches) && matches.length > 0) {
      const hit = matches[0];
      const result = {
        name: normalized,
        lat: Number(hit.lat),
        lon: Number(hit.lon),
        displayName: hit.display_name,
        source: 'nominatim',
      };
      setCachedValue(geocodeCache, cacheKey, result, GEO_CACHE_TTL_MS);
      return result;
    }
  }

  return null;
}

async function geocodePlaces(places) {
  const results = [];
  const missing = [];

  for (const place of places) {
    const geo = await geocodePlace(place);
    if (geo) {
      results.push(geo);
    } else {
      missing.push(normalizePlaceName(place));
    }
  }

  return { geocoded: results, missing };
}

function buildFallbackMatrix(points) {
  const matrix = points.map(() => points.map(() => Infinity));

  for (let i = 0; i < points.length; i += 1) {
    matrix[i][i] = 0;
    for (let j = i + 1; j < points.length; j += 1) {
      const dist = haversine(
        { lat: points[i].lat, lon: points[i].lon },
        { lat: points[j].lat, lon: points[j].lon }
      );
      matrix[i][j] = dist;
      matrix[j][i] = dist;
    }
  }

  return { matrix, units: 'km', source: 'fallback' };
}

async function getRoadMatrix(points) {
  if (points.length <= 1) {
    return { matrix: [[0]], units: 'km', source: 'single' };
  }

  if (!OSRM_BASE_URL) {
    return buildFallbackMatrix(points);
  }

  const coords = points.map((p) => `${p.lon},${p.lat}`).join(';');
  const cacheKey = coords;
  const cached = getCachedValue(routeCache, `matrix:${cacheKey}`);
  if (cached) return cached;

  const url = `${OSRM_BASE_URL}/table/v1/driving/${coords}?annotations=distance,duration&sources=all&destinations=all`;

  try {
    const payload = await fetchJson(url, { timeoutMs: 5000 });
    if (!payload.distances) {
      throw new Error('OSRM table response missing distances');
    }

    const matrix = payload.distances.map((row) =>
      row.map((value) => (Number.isFinite(value) ? value / 1000 : Infinity))
    );

    const result = { matrix, units: 'km', source: 'osrm' };
    setCachedValue(routeCache, `matrix:${cacheKey}`, result, ROUTE_CACHE_TTL_MS);
    return result;
  } catch (err) {
    return buildFallbackMatrix(points);
  }
}

async function getRouteGeometry(points) {
  if (points.length <= 1) return null;
  if (!OSRM_BASE_URL) return null;

  const coords = points.map((p) => `${p.lon},${p.lat}`).join(';');
  const cacheKey = coords;
  const cached = getCachedValue(routeCache, `route:${cacheKey}`);
  if (cached) return cached;

  const url = `${OSRM_BASE_URL}/route/v1/driving/${coords}?overview=full&geometries=geojson&steps=false`;

  try {
    const payload = await fetchJson(url, { timeoutMs: 5000 });
    const route = payload.routes?.[0];
    if (!route) throw new Error('OSRM route response missing routes');

    const result = {
      distanceKm: route.distance / 1000,
      durationMinutes: route.duration / 60,
      geometry: route.geometry,
    };
    setCachedValue(routeCache, `route:${cacheKey}`, result, ROUTE_CACHE_TTL_MS);
    return result;
  } catch (err) {
    return null;
  }
}

function routeDistance(order, matrix) {
  let total = 0;
  for (let i = 0; i < order.length - 1; i += 1) {
    const segment = matrix[order[i]]?.[order[i + 1]];
    total += Number.isFinite(segment) ? segment : Infinity;
  }
  return total;
}

function nearestNeighborFromStart(startIndex, matrix) {
  const n = matrix.length;
  const visited = new Set([startIndex]);
  const order = [startIndex];

  while (visited.size < n) {
    const current = order[order.length - 1];
    let bestNext = null;
    let bestDistance = Infinity;

    for (let candidate = 0; candidate < n; candidate += 1) {
      if (visited.has(candidate)) continue;
      const distance = matrix[current]?.[candidate];
      if (!Number.isFinite(distance)) continue;
      if (distance < bestDistance) {
        bestDistance = distance;
        bestNext = candidate;
      }
    }

    if (bestNext === null) {
      for (let candidate = 0; candidate < n; candidate += 1) {
        if (!visited.has(candidate)) {
          bestNext = candidate;
          break;
        }
      }
    }

    if (bestNext === null) break;
    visited.add(bestNext);
    order.push(bestNext);
  }

  return order;
}

function twoOptImprove(order, matrix) {
  if (order.length <= 3) return order;

  let improved = true;
  let current = [...order];

  while (improved) {
    improved = false;

    for (let i = 0; i < current.length - 2; i += 1) {
      for (let j = i + 2; j < current.length; j += 1) {
        const a = current[i];
        const b = current[i + 1];
        const c = current[j];
        const d = current[j + 1];

        const before = (matrix[a]?.[b] ?? Infinity) + (d !== undefined ? (matrix[c]?.[d] ?? Infinity) : 0);
        const after = (matrix[a]?.[c] ?? Infinity) + (d !== undefined ? (matrix[b]?.[d] ?? Infinity) : 0);

        if (after < before) {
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

function findRoute(start, places, matrix) {
  const route = [start];
  const remaining = new Set(places.filter((_, idx) => idx !== start));

  while (remaining.size) {
    const current = route[route.length - 1];
    let nearest = null;
    let nearestDistance = Infinity;

    for (const candidate of remaining) {
      const distance = matrix[current]?.[candidate] ?? Infinity;
      if (distance < nearestDistance) {
        nearestDistance = distance;
        nearest = candidate;
      }
    }

    if (nearest === null) break;
    route.push(nearest);
    remaining.delete(nearest);
  }

  return route;
}

function formatRoute(points, order) {
  return order.map((index) => points[index].name);
}

function farthestNeighborFromStart(startIndex, matrix) {
  const n = matrix.length;
  const visited = new Set([startIndex]);
  const order = [startIndex];

  while (visited.size < n) {
    const current = order[order.length - 1];
    let worstNext = null;
    let worstDistance = -1;

    for (let candidate = 0; candidate < n; candidate += 1) {
      if (visited.has(candidate)) continue;
      const distance = matrix[current]?.[candidate];
      if (!Number.isFinite(distance)) continue;
      if (distance > worstDistance) {
        worstDistance = distance;
        worstNext = candidate;
      }
    }

    if (worstNext === null) {
      for (let candidate = 0; candidate < n; candidate += 1) {
        if (!visited.has(candidate)) {
          worstNext = candidate;
          break;
        }
      }
    }

    if (worstNext === null) break;
    visited.add(worstNext);
    order.push(worstNext);
  }

  return order;
}

function buildAvoidRoute(points, matrix) {
  let worstOrder = null;
  let worstDistance = -1;

  for (let startIndex = 0; startIndex < points.length; startIndex += 1) {
    const candidate = farthestNeighborFromStart(startIndex, matrix);
    const distance = routeDistance(candidate, matrix);
    if (distance > worstDistance) {
      worstDistance = distance;
      worstOrder = candidate;
    }
  }

  return {
    order: worstOrder || points.map((_, index) => index),
    route: formatRoute(points, worstOrder || points.map((_, index) => index)),
    totalDistance: Number.isFinite(worstDistance) ? worstDistance : 0,
  };
}

function buildHumanSummary({ route, avoidRoute, totalDistance, matrixSource }) {
  const finalLine = `Final Route: ${route.join(' -> ')}`;
  const avoidLine = `Avoid Route: ${avoidRoute.join(' -> ')}`;
  const reason = route.length > 2
    ? 'This order reduces zig-zag travel by moving through nearby stops first and saving longer jumps for later.'
    : 'This is the shortest direct connection between the selected places.';
  const sourceLine = matrixSource === 'osrm'
    ? 'Road distance was calculated with OSRM using OpenStreetMap data.'
    : 'Road distance was estimated from coordinates because live OSRM data was unavailable.';

  return {
    title: 'Best Route',
    finalLine,
    avoidLine,
    reason,
    sourceLine,
    distanceLine: `Estimated total distance: ${Math.round(totalDistance)} km`,
  };
}

async function generateOllamaSummary(prompt) {
  const baseUrl = process.env.OLLAMA_BASE_URL;
  const model = process.env.OLLAMA_MODEL;

  if (!baseUrl || !model) return null;

  try {
    const payload = await fetchJson(`${baseUrl.replace(/\/$/, '')}/api/generate`, {
      method: 'POST',
      timeoutMs: 8000,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        prompt,
        stream: false,
      }),
    });

    return typeof payload.response === 'string' ? payload.response.trim() : null;
  } catch (err) {
    return null;
  }
}

async function generateOllamaExtraction(prompt) {
  const baseUrl = process.env.OLLAMA_BASE_URL;
  const model = process.env.OLLAMA_MODEL;

  if (!baseUrl || !model) return null;

  try {
    const payload = await fetchJson(`${baseUrl.replace(/\/$/, '')}/api/generate`, {
      method: 'POST',
      timeoutMs: 8000,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        prompt,
        stream: false,
      }),
    });

    const raw = typeof payload.response === 'string' ? payload.response.trim() : '';
    if (!raw) return null;

    const jsonStart = raw.indexOf('[');
    const jsonEnd = raw.lastIndexOf(']');
    if (jsonStart === -1 || jsonEnd === -1 || jsonEnd < jsonStart) return null;

    const parsed = JSON.parse(raw.slice(jsonStart, jsonEnd + 1));
    return Array.isArray(parsed) ? parsed : null;
  } catch (err) {
    return null;
  }
}

async function optimizeRoute(points, forcedStart = '') {
  const matrixResult = await getRoadMatrix(points);
  const matrix = matrixResult.matrix;

  if (points.length <= 1) {
    return {
      order: points.map((_, index) => index),
      route: points.map((point) => point.name),
      totalDistance: 0,
      optimized: true,
      matrixSource: matrixResult.source,
    };
  }

  const candidateStarts = forcedStart
    ? [points.findIndex((point) => point.name.toLowerCase() === forcedStart.toLowerCase())].filter((index) => index >= 0)
    : points.map((_, index) => index);

  const startsToEvaluate = candidateStarts.length > 0 ? candidateStarts : points.map((_, index) => index);

  let bestOrder = null;
  let bestDistance = Infinity;

  for (const startIndex of startsToEvaluate) {
    const greedyOrder = findRoute(startIndex, points.map((_, index) => index), matrix);
    const improvedOrder = twoOptImprove(greedyOrder, matrix);
    const distance = routeDistance(improvedOrder, matrix);

    if (distance < bestDistance) {
      bestDistance = distance;
      bestOrder = improvedOrder;
    }
  }

  if (!bestOrder) {
    bestOrder = points.map((_, index) => index);
    bestDistance = routeDistance(bestOrder, matrix);
  }

  const route = formatRoute(points, bestOrder);
  const geometry = await getRouteGeometry(bestOrder.map((index) => points[index]));

  return {
    order: bestOrder,
    route,
    bestStart: route[0] || '',
    totalDistance: Number.isFinite(bestDistance) ? bestDistance : 0,
    optimized: true,
    matrixSource: matrixResult.source,
    geometry,
  };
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

function parseMaxDistanceKm(value, fallback = 300) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed <= 0) return fallback;
  return Math.max(50, Math.min(1000, parsed));
}

async function geocodeManyPlaces(placeNames) {
  const geocoded = [];
  const missing = [];

  for (const place of placeNames) {
    const geo = await geocodePlace(place);
    if (geo) {
      geocoded.push(geo);
    } else {
      missing.push(normalizePlaceName(place));
    }
  }

  return { geocoded, missing };
}

async function getHybridRoute(input = {}) {
  const itemCities = Array.isArray(input.items)
    ? input.items.map((item) => item && (item.city || item.City)).filter(Boolean)
    : [];
  const basePlaces = mergeUniquePlaces(
    input.cities,
    input.places,
    input.selectedCities,
    itemCities
  );
  const textSources = collectTextSources(input);
  const heuristicMentions = extractPlaceMentionsFromSources(textSources);
  const aiMentions = [];

  if (textSources.length > 0) {
    const extractionPrompt = [
      'Extract travel places from the text below.',
      'Return only a JSON array of objects with this shape:',
      '[{"place":"Chocolate Hills","mappedCity":"Bohol","confidence":0.95}]',
      'Rules:',
      '- Return only actual locations, attractions, cities, islands, rivers, beaches, temples, viewpoints, or tour destinations.',
      '- Prefer canonical names over shorthand.',
      '- If you can map a place to a city, include "mappedCity". Otherwise use an empty string.',
      '- Confidence is a number from 0 to 1.',
      '- Do not include any prose.',
      '',
      `Text: ${textSources.join(' | ')}`,
    ].join('\n');

    const parsed = await generateOllamaExtraction(extractionPrompt);
    if (Array.isArray(parsed)) {
      for (const item of parsed) {
        if (!item || typeof item !== 'object') continue;
        const place = normalizePlaceName(item.place || item.location || item.name);
        if (!place) continue;
        aiMentions.push({
          place,
          mappedCity: normalizePlaceName(item.mappedCity || item.city || ''),
          confidence: Number(item.confidence) || 0.6,
          source: 'ai',
          rawText: textSources.join(' | '),
        });
      }
    }
  }

  const allMentions = [];
  const seenMentions = new Set();
  for (const mention of [...aiMentions, ...heuristicMentions]) {
    const key = mention.place.toLowerCase();
    if (seenMentions.has(key)) continue;
    seenMentions.add(key);
    allMentions.push(mention);
  }

  const maxDistanceKm = parseMaxDistanceKm(input.maxDistanceKm, 300);
  const candidateCities = mergeUniquePlaces(
    basePlaces,
    allMentions.map((item) => item.mappedCity).filter(Boolean)
  );
  const candidatePool = candidateCities.length > 0 ? candidateCities : basePlaces;

  const [baseGeo, candidateGeo, mentionGeo] = await Promise.all([
    geocodeManyPlaces(basePlaces),
    geocodeManyPlaces(candidatePool),
    geocodeManyPlaces(allMentions.map((item) => item.mappedCity || item.place)),
  ]);

  const candidateGeocoded = candidateGeo.geocoded.map((item) => ({
    name: item.name,
    lat: item.lat,
    lon: item.lon,
  }));

  const extractionDetails = allMentions.map((mention, index) => {
    const geo = mentionGeo.geocoded[index] || null;
    let resolvedCity = mention.mappedCity || '';
    let distanceKm = null;
    let included = false;
    let reason = 'No city mapping was resolved.';

    if (geo && candidateGeocoded.length > 0) {
      let bestCity = null;
      let minDistance = Infinity;

      for (const city of candidateGeocoded) {
        const dist = haversine(
          { lat: geo.lat, lon: geo.lon },
          { lat: city.lat, lon: city.lon }
        );
        if (dist < minDistance) {
          minDistance = dist;
          bestCity = city.name;
        }
      }

      if (bestCity) {
        resolvedCity = bestCity;
        distanceKm = minDistance;
        included = minDistance <= maxDistanceKm;
        reason = included
          ? `Mapped within ${Math.round(minDistance)} km of ${bestCity}.`
          : `Mapped to ${bestCity}, but it is outside the ${maxDistanceKm} km filter.`;
      }
    } else if (geo) {
      resolvedCity = mention.mappedCity || mention.place;
      included = true;
      reason = 'No anchor city was available, so the extracted place was used directly.';
    } else if (resolvedCity) {
      included = true;
      reason = `Using mapped city ${resolvedCity}.`;
    }

    return {
      ...mention,
      resolvedCity: resolvedCity || mention.place,
      distanceKm: distanceKm === null ? null : Number(distanceKm.toFixed(2)),
      included,
      reason,
    };
  });

  const finalPlaces = mergeUniquePlaces(
    basePlaces,
    extractionDetails.filter((item) => item.included).map((item) => item.resolvedCity)
  );

  const routeInput = finalPlaces.length > 0 ? finalPlaces : basePlaces;
  const route = await getBestRoute(routeInput, input.start || routeInput[0] || '');

  return {
    ...route,
    pipeline: {
      mode: 'hybrid',
      maxDistanceKm,
      selectedCities: basePlaces,
      extractedPlaces: extractionDetails,
      includedPlaces: extractionDetails.filter((item) => item.included),
      skippedPlaces: extractionDetails.filter((item) => !item.included),
      finalPlaces,
      aiEnabled: aiMentions.length > 0,
      textSources,
      baseGeocoded: baseGeo.geocoded,
    },
  };
}

async function getBestRoute(inputPlaces, start = '') {
  if (!Array.isArray(inputPlaces) || inputPlaces.length === 0) {
    return { route: [], totalDistance: 0, optimized: false };
  }

  const normalized = dedupePlaces(inputPlaces);
  if (normalized.length === 0) {
    return { route: [], totalDistance: 0, optimized: false };
  }

  if (normalized.length === 1) {
    return {
      route: normalized,
      totalDistance: 0,
      optimized: true,
      bestStart: normalized[0],
    };
  }

  const { geocoded, missing } = await geocodePlaces(normalized);
  if (geocoded.length === 0) {
    return {
      route: normalized,
      totalDistance: 0,
      optimized: false,
      warning: 'No locations could be geocoded. Showing the submitted order instead.',
    };
  }

  const optimized = await optimizeRoute(geocoded, normalizePlaceName(start));
  const matrixResult = await getRoadMatrix(geocoded);
  const avoidRoute = buildAvoidRoute(geocoded, matrixResult.matrix);
  const summary = buildHumanSummary({
    route: optimized.route,
    avoidRoute: avoidRoute.route,
    totalDistance: optimized.totalDistance,
    matrixSource: optimized.matrixSource,
  });

  const ollamaPrompt = [
    'You are a friendly travel assistant.',
    'Explain the best route in 3 short bullet points.',
    `Final route: ${summary.finalLine}`,
    `Avoid route: ${summary.avoidLine}`,
    `Why: ${summary.reason}`,
    'Keep it simple, human, and concise. Mention zig-zag travel if relevant.',
  ].join('\n');
  const humanAnswer = (await generateOllamaSummary(ollamaPrompt)) || [
    summary.finalLine,
    summary.avoidLine,
    summary.reason,
    summary.sourceLine,
    summary.distanceLine,
  ].join('\n');

  return {
    route: optimized.route,
    totalDistance: optimized.totalDistance,
    optimized: true,
    bestStart: optimized.bestStart,
    matrixSource: optimized.matrixSource,
    geometry: optimized.geometry,
    avoidRoute: avoidRoute.route,
    avoidDistance: avoidRoute.totalDistance,
    humanAnswer,
    summary,
    ...(missing.length > 0 && {
      warning: `No geocode found for: ${missing.join(', ')}. Those places were skipped.`,
    }),
  };
}

function normalizeDayInput(day, index) {
  return {
    dayNumber: Number(day.dayNumber) || index + 1,
    location: normalizePlaceName(day.location || day.city || day.place),
    note: typeof day.note === 'string' ? day.note.trim() : '',
  };
}

async function getTripTransitions(inputDays, tripName = '') {
  if (!Array.isArray(inputDays) || inputDays.length === 0) {
    return {
      tripName,
      days: [],
      transitions: [],
      bestRoute: { route: [], totalDistance: 0, optimized: false },
      summary: {
        totalDays: 0,
        routeChanges: 0,
        totalDistance: 0,
      },
    };
  }

  const days = inputDays
    .map(normalizeDayInput)
    .filter((day) => day.location);

  days.sort((a, b) => a.dayNumber - b.dayNumber);

  const transitions = [];
  let totalDistance = 0;

  for (let i = 0; i < days.length - 1; i += 1) {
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

    const routeResult = await getBestRoute([fromDay.location, toDay.location], fromDay.location);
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
  const bestRoute = await getBestRoute([...new Set(days.map((day) => day.location))]);

  return {
    tripName: tripName.trim(),
    days,
    transitions,
    bestRoute,
    summary: {
      totalDays: days.length,
      routeChanges,
      totalDistance,
    },
  };
}

module.exports = {
  getBestRoute,
  getHybridRoute,
  getTripTransitions,
  getTransferSuggestion,
  normalizePlaceName,
  parseMaxDistanceKm,
};
