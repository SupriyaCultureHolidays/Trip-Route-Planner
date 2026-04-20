const { getBestRoute, getTripTransitions } = require('../services/route.service');
const { invalidateCache, getPackages } = require('../services/itinerary.service');
const { getPool } = require('../config/db');

async function bestRoute(req, res) {
  try {
    const { cities, places, start } = req.body;
    const input = Array.isArray(cities) ? cities : places;

    if (!Array.isArray(input)) {
      return res.status(400).json({ error: '"cities" or "places" must be an array of place names' });
    }

    if (input.length === 0) {
      return res.status(400).json({ error: '"cities" or "places" array cannot be empty' });
    }

    const result = await getBestRoute(input, start);
    return res.json(result);
  } catch (err) {
    console.error('[Controller] bestRoute error:', err.message);
    return res.status(500).json({ error: 'Internal server error', details: err.message });
  }
}

// Admin endpoint to refresh the itinerary cache
async function refreshCache(req, res) {
  try {
    invalidateCache();
    return res.json({ message: 'Cache invalidated. Next request will reload from DB.' });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}

async function tripTransitions(req, res) {
  try {
    const { tripName, days } = req.body;

    if (!Array.isArray(days)) {
      return res.status(400).json({ error: '"days" must be an array of day objects' });
    }

    const result = await getTripTransitions(days, tripName);
    return res.json(result);
  } catch (err) {
    console.error('[Controller] tripTransitions error:', err.message);
    return res.status(500).json({ error: 'Internal server error', details: err.message });
  }
}

async function getCities(req, res) {
  try {
    const pool = await getPool();
    const result = await pool.request().query(`
      SELECT DISTINCT City
      FROM tbl_Itn_CitiesAndDuration
      WHERE IsActive = 1
        AND City IS NOT NULL
      AND LTRIM(RTRIM(City)) <> ''
      ORDER BY City
    `);

    const seen = new Set();
    const cities = [];
    for (const row of result.recordset) {
      const city = typeof row.City === 'string' ? row.City.trim() : '';
      if (!city) continue;
      const key = city.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      cities.push(city);
    }

    return res.json({ cities });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}

async function listPackages(req, res) {
  try {
    const packages = await getPackages();
    return res.json({ packages });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}

async function packageRoute(req, res) {
  try {
    const { packageId, startLocation } = req.body;
    if (!packageId) return res.status(400).json({ error: '"packageId" is required' });

    const packages = await getPackages();
    const pkg = packages.find((p) => String(p.packageId) === String(packageId));
    if (!pkg) return res.status(404).json({ error: 'Package not found' });

    // Build day objects for getTripTransitions using location field
    const days = pkg.days
      .filter((d) => d.location && !d.location.toLowerCase().includes('departure'))
      .map((d) => ({
        dayNumber: d.dayNumber,
        location: d.location,
        note: d.description,
      }));

    const result = await getTripTransitions(days, `Package ${packageId}`, startLocation);
    return res.json({ ...result, packageDays: pkg.days });
  } catch (err) {
    console.error('[Controller] packageRoute error:', err.message);
    return res.status(500).json({ error: 'Internal server error', details: err.message });
  }
}

module.exports = { bestRoute, refreshCache, tripTransitions, getCities, listPackages, packageRoute };
