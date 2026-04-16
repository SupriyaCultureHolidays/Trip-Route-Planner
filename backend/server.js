require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { getPool } = require('./config/db');
const routeRoutes = require('./routes/route.routes');

const app = express();
const PORT = process.env.PORT || 3000;
const CORS_ORIGINS = (process.env.CORS_ORIGINS || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);

// Allow frontend (port 5173 for Vite, 3001 fallback)
app.use(cors({
  origin: CORS_ORIGINS.length > 0 ? CORS_ORIGINS : false,
  methods: ['GET', 'POST'],
}));

app.use(express.json());

// Request logger
app.use((req, _res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  next();
});

app.use('/api', routeRoutes);

app.get('/health', (_req, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }));

app.use((_req, res) => res.status(404).json({ error: 'Route not found' }));

app.use((err, _req, res, _next) => {
  console.error('[Server] Unhandled error:', err.message);
  res.status(500).json({ error: 'Internal server error' });
});

(async () => {
  try {
    await getPool();
    app.listen(PORT, () => {
      console.log(`[Server] Backend running on http://localhost:${PORT}`);
      console.log(`[Server] POST http://localhost:${PORT}/api/best-route`);
    });
  } catch (err) {
    console.error('[Server] Failed to connect to DB:', err.message);
    process.exit(1);
  }
})();
