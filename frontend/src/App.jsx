import { useState } from 'react';
import CityInput from './components/CityInput';
import Loader from './components/Loader';
import RouteResult from './components/RouteResult';
import './App.css';

function buildApiBase() {
  const raw = import.meta.env.VITE_API_URL || '';
  const cleaned = raw.trim().replace(/\/+$/, '');
  if (!cleaned) return '';
  return cleaned.replace(/\/api\/(?:best-route|intelligent-route)$/, '').replace(/\/api$/, '');
}

const API_BASE = buildApiBase();
const ROUTE_ENDPOINT = API_BASE ? `${API_BASE}/api/intelligent-route` : '/api/intelligent-route';

export default function App() {
  const [selectedRows, setSelectedRows] = useState([]);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(payload) {
    const items = Array.isArray(payload?.items) ? payload.items : [];
    setSelectedRows(items);
    setError('');
    setResult(null);
    setLoading(true);

    try {
      const res = await fetch(ROUTE_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items,
          itineraryRows: items,
          cities: items.map((item) => item.city),
          places: items.map((item) => item.city),
          start: items[0]?.city || '',
          itineraryText: payload?.itineraryText || '',
          descriptions: payload?.descriptions || [],
          days: payload?.days || [],
          maxDistanceKm: payload?.maxDistanceKm || 300,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Route calculation failed');
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="app">
      <header className="app-header">
        <div className="header-logo">TR</div>
        <div>
          <p className="header-title">Best Route Finder</p>
          <p className="header-sub">Optimized travel routes from messy itinerary data</p>
        </div>
      </header>

      <main className="route-shell">
        <section className="route-input-panel">
          <div className="panel-copy">
            <p className="section-label">DB Route Lab</p>
            <h1>Select city, duration, then route the description</h1>
            <p className="panel-text">
              Choose a city from your database, pick the matching duration row, and let the backend read the description text to extract hidden places and build the best route.
            </p>
          </div>
          <CityInput onSubmit={handleSubmit} loading={loading} />
        </section>

        <section className="route-output-panel">
          {error && (
            <div className="error-bar">
              <span>⚠️</span> <span><strong>Error:</strong> {error}</span>
            </div>
          )}

          {loading && <Loader />}

          {!loading && !result && !error && (
            <div className="empty-state">
              <div className="empty-icon">✦</div>
              <h3>Ready when you are</h3>
              <p>Pick one city, then a duration from the database. The route will be built from the selected row descriptions and the extracted locations.</p>
            </div>
          )}

          {result && !loading && (
            <RouteResult result={result} inputPlaces={selectedRows} />
          )}
        </section>
      </main>
    </div>
  );
}
