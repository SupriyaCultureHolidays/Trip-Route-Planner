import { useState } from 'react';
import CityInput from './components/CityInput';
import Loader from './components/Loader';
import RouteResult from './components/RouteResult';
import './App.css';

const API_URL = import.meta.env.VITE_API_URL;

export default function App() {
  const [selectedCities, setSelectedCities] = useState([]);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(cities) {
    setSelectedCities(cities);
    setError('');
    setResult(null);
    setLoading(true);

    try {
      if (!API_URL) throw new Error('VITE_API_URL is not configured');

      const res = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ places: cities, start: cities[0] }),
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
          <p className="header-sub">Optimized travel routes across India</p>
        </div>
      </header>

      <main className="route-shell">
        <section className="route-input-panel">
          <div className="panel-copy">
            <p className="section-label">Route Planner</p>
            <h1>Plan your perfect journey</h1>
            <p className="panel-text">
              Select cities one by one using the dropdowns below. The first city is your starting location, then add more stops and hit Find Route.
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
              <div className="empty-icon">🗺️</div>
              <h3>Ready when you are</h3>
              <p>Add 2 or more cities and I'll calculate the optimal route for your trip.</p>
            </div>
          )}

          {result && !loading && (
            <RouteResult result={result} inputPlaces={selectedCities} />
          )}
        </section>
      </main>
    </div>
  );
}
