const { getBestRoute, getHybridRoute, getTripTransitions } = require('../services/route.service');
const {
  getItineraryCities,
  getItineraryDurations,
  invalidateCache,
} = require('../services/itinerary.service');

async function bestRoute(req, res) {
  try {
    const { cities, places, items, itineraryRows, selectedRows, start, descriptions, itineraryText, days, maxDistanceKm } = req.body;
    const input = Array.isArray(cities) ? cities : places;
    const rowInput = Array.isArray(items)
      ? items
      : Array.isArray(itineraryRows)
        ? itineraryRows
        : Array.isArray(selectedRows)
          ? selectedRows
          : [];

    const hasText = typeof itineraryText === 'string' && itineraryText.trim().length > 0;
    const hasDescriptions = Array.isArray(descriptions) && descriptions.length > 0;
    const hasDays = Array.isArray(days) && days.some((day) => day && typeof day === 'object');
    const hasRows = rowInput.length > 0;

    if (!Array.isArray(input) && !hasText && !hasDescriptions && !hasDays && !hasRows) {
      return res.status(400).json({
        error: 'Provide cities/places or select itinerary rows with descriptions to calculate a route',
      });
    }

    if ((Array.isArray(input) && input.length > 0) || hasText || hasDescriptions || hasDays || hasRows) {
      const result = await getHybridRoute({
        cities: Array.isArray(input) ? input : [],
        items: rowInput,
        start,
        descriptions,
        itineraryText,
        days,
        maxDistanceKm,
      });
      return res.json(result);
    }

    const result = await getBestRoute(input, start);
    return res.json(result);
  } catch (err) {
    console.error('[Controller] bestRoute error:', err.message);
    return res.status(500).json({ error: 'Internal server error', details: err.message });
  }
}

async function intelligentRoute(req, res) {
  try {
    const result = await getHybridRoute(req.body || {});
    return res.json(result);
  } catch (err) {
    console.error('[Controller] intelligentRoute error:', err.message);
    return res.status(500).json({ error: 'Internal server error', details: err.message });
  }
}

async function itineraryCities(req, res) {
  try {
    const cities = await getItineraryCities();
    return res.json({ cities });
  } catch (err) {
    console.error('[Controller] itineraryCities error:', err.message);
    return res.status(500).json({ error: 'Failed to load itinerary cities', details: err.message });
  }
}

async function itineraryDurations(req, res) {
  try {
    const city = req.query.city || req.params.city;
    if (!city) {
      return res.status(400).json({ error: '"city" query parameter is required' });
    }

    const rows = await getItineraryDurations(city);
    return res.json({ city, rows });
  } catch (err) {
    console.error('[Controller] itineraryDurations error:', err.message);
    return res.status(500).json({ error: 'Failed to load itinerary durations', details: err.message });
  }
}

async function refreshCache(req, res) {
  try {
    invalidateCache();
    return res.json({ message: 'Itinerary cache cleared' });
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

module.exports = {
  bestRoute,
  intelligentRoute,
  itineraryCities,
  itineraryDurations,
  refreshCache,
  tripTransitions,
};
