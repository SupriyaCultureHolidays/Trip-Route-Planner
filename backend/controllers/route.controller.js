const { getBestRoute, getTripTransitions } = require('../services/route.service');
const { invalidateCache, getItineraryData } = require('../services/itinerary.service');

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
    const { graph } = await getItineraryData();
    const cities = Object.keys(graph).sort();
    return res.json({ cities });
  } catch (err) {
    return res.status(500).json({ error: err.message });
  }
}

module.exports = { bestRoute, refreshCache, tripTransitions, getCities };
