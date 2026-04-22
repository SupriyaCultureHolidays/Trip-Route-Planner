const express = require('express');
const router = express.Router();
const {
  bestRoute,
  intelligentRoute,
  itineraryCities,
  itineraryDurations,
  refreshCache,
  tripTransitions,
} = require('../controllers/route.controller');

router.post('/best-route', bestRoute);
router.post('/intelligent-route', intelligentRoute);
router.post('/refresh-cache', refreshCache);
router.post('/trip-transitions', tripTransitions);
router.get('/itinerary-cities', itineraryCities);
router.get('/itinerary-durations/:city?', itineraryDurations);

module.exports = router;
