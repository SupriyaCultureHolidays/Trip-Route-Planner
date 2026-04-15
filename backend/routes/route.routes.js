const express = require('express');
const router = express.Router();
const { bestRoute, refreshCache, tripTransitions, getCities } = require('../controllers/route.controller');

router.post('/best-route', bestRoute);
router.post('/refresh-cache', refreshCache);
router.post('/trip-transitions', tripTransitions);
router.get('/cities', getCities);

module.exports = router;
