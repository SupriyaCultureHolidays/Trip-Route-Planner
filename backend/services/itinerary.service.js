const { getPool } = require('../config/db');
const { buildGraph } = require('../utils/graph.util');
const NodeCache = require('node-cache');

// Cache itinerary data for 10 minutes to avoid repeated DB hits
const cache = new NodeCache({ stdTTL: 600 });

/**
 * Parse the "Days" field and return the starting day number.
 * Handles formats: "Day 1-Day 3", "Day 4", "Day 1 - Day 2", etc.
 */
function parseStartDay(daysStr) {
  if (!daysStr) return 999;
  const match = daysStr.match(/Day\s*(\d+)/i);
  return match ? parseInt(match[1], 10) : 999;
}

/**
 * Normalize city name: trim whitespace, title-case.
 */
function normalizeCity(city) {
  if (!city) return null;
  return city.trim().replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * Fetch all active itinerary records and return:
 * - routesByPackage: Map<packageId, string[]>  (ordered city list)
 * - graph: adjacency map built from all routes
 */
async function getItineraryData() {
  const cached = cache.get('itinerary');
  if (cached) {
    console.log('[Cache] Returning cached itinerary data');
    return cached;
  }

  const pool = await getPool();
  const result = await pool.request().query(`
    SELECT PackageId, City, Duration
    FROM tbl_Itn_CitiesAndDuration
    WHERE IsActive = 1
    ORDER BY PackageId, Duration
  `);

  const records = result.recordset;
  console.log(`[DB] Fetched ${records.length} itinerary records`);

  // Group by PackageId using a Map for O(1) lookups
  const packageMap = new Map();
  for (const row of records) {
    const pid = row.PackageId;
    if (!packageMap.has(pid)) packageMap.set(pid, []);
    packageMap.get(pid).push({
      city: normalizeCity(row.City),
      startDay: parseStartDay(row.Duration),
    });
  }

  // Sort each package's cities by day and deduplicate consecutive duplicates
  const routesByPackage = new Map();
  for (const [pid, entries] of packageMap) {
    entries.sort((a, b) => a.startDay - b.startDay);

    const orderedCities = [];
    for (const { city } of entries) {
      if (!city) continue;
      // Remove consecutive duplicates (e.g., Kochi → Kochi)
      if (orderedCities[orderedCities.length - 1] !== city) {
        orderedCities.push(city);
      }
    }

    if (orderedCities.length > 0) {
      routesByPackage.set(pid, orderedCities);
    }
  }

  const graph = buildGraph([...routesByPackage.values()]);

  const data = { routesByPackage, graph };
  cache.set('itinerary', data);
  console.log(`[Cache] Itinerary data cached (${routesByPackage.size} packages)`);

  return data;
}

/**
 * Invalidate the itinerary cache (call after DB updates).
 */
function invalidateCache() {
  cache.del('itinerary');
}

module.exports = { getItineraryData, invalidateCache };
