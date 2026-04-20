const { getPool } = require('../config/db');
const { buildGraph } = require('../utils/graph.util');
const NodeCache = require('node-cache');

const cache = new NodeCache({ stdTTL: 600 });

function parseStartDay(daysStr) {
  if (!daysStr) return 999;
  const match = daysStr.match(/Day\s*(\d+)/i);
  return match ? parseInt(match[1], 10) : 999;
}

function normalizeCity(city) {
  if (!city) return null;
  return city.trim().replace(/\b\w/g, (c) => c.toUpperCase());
}

async function getItineraryData() {
  const cached = cache.get('itinerary');
  if (cached) return cached;

  const pool = await getPool();
  const result = await pool.request().query(`
    SELECT PackageId, City, Duration
    FROM tbl_Itn_CitiesAndDuration
    WHERE IsActive = 1
    ORDER BY PackageId, Duration
  `);

  const records = result.recordset;
  const packageMap = new Map();
  for (const row of records) {
    const pid = row.PackageId;
    if (!packageMap.has(pid)) packageMap.set(pid, []);
    packageMap.get(pid).push({
      city: normalizeCity(row.City),
      startDay: parseStartDay(row.Duration),
    });
  }

  const routesByPackage = new Map();
  for (const [pid, entries] of packageMap) {
    entries.sort((a, b) => a.startDay - b.startDay);
    const orderedCities = [];
    for (const { city } of entries) {
      if (!city) continue;
      if (orderedCities[orderedCities.length - 1] !== city) orderedCities.push(city);
    }
    if (orderedCities.length > 0) routesByPackage.set(pid, orderedCities);
  }

  const graph = buildGraph([...routesByPackage.values()]);
  const data = { routesByPackage, graph };
  cache.set('itinerary', data);
  return data;
}

async function getPackages() {
  const cached = cache.get('packages');
  if (cached) return cached;

  const pool = await getPool();
  const result = await pool.request().query(`
    SELECT
      Id,
      PackageId,
      City,
      Duration,
      Description,
      IsActive,
      CreatedBy,
      CreatedDate,
      UpdatedBy,
      UpdatedDate
    FROM tbl_Itn_CitiesAndDuration
    WHERE IsActive = 1
    ORDER BY PackageId, Duration
  `);

  const records = result.recordset;
  const packageMap = new Map();

  for (const row of records) {
    const pid = row.PackageId;
    if (!packageMap.has(pid)) packageMap.set(pid, { packageId: pid, days: [] });
    packageMap.get(pid).days.push({
      id: row.Id,
      packageId: row.PackageId,
      city: normalizeCity(row.City),
      day: row.Duration ? row.Duration.trim() : '',
      dayNumber: parseStartDay(row.Duration),
      location: normalizeCity(row.City),
      description: row.Description ? row.Description.trim() : '',
      isActive: row.IsActive,
      createdBy: row.CreatedBy,
      createdDate: row.CreatedDate,
      updatedBy: row.UpdatedBy,
      updatedDate: row.UpdatedDate,
    });
  }

  const packages = [...packageMap.values()].map((pkg) => ({
    ...pkg,
    days: pkg.days.sort((a, b) => a.dayNumber - b.dayNumber),
  }));

  cache.set('packages', packages);
  return packages;
}

function invalidateCache() {
  cache.del('itinerary');
  cache.del('packages');
}

module.exports = { getItineraryData, getPackages, invalidateCache };
