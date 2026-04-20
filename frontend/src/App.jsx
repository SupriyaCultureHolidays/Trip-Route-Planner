import { useEffect, useState } from 'react';
import CityInput from './components/CityInput';
import PackageInput from './components/PackageInput';
import Loader from './components/Loader';
import RouteResult from './components/RouteResult';
import PackageRouteResult from './components/PackageRouteResult';
import './App.css';

const API_BASE = import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_URL?.replace('/best-route', '');

function normalizeCityList(cities = []) {
  const seen = new Set();
  const result = [];

  for (const city of cities) {
    const value = typeof city === 'string' ? city.trim() : '';
    if (!value) continue;

    const key = value.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(value);
  }

  return result;
}

export default function App() {
  const [mode, setMode] = useState('city'); // 'city' | 'package'
  const [selectedCities, setSelectedCities] = useState([]);
  const [cities, setCities] = useState([]);
  const [citiesLoading, setCitiesLoading] = useState(true);
  const [citiesError, setCitiesError] = useState('');
  const [result, setResult] = useState(null);
  const [pkgResult, setPkgResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function loadCities() {
      try {
        setCitiesError('');
        const res = await fetch(`${API_BASE}/cities`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to load cities');
        if (!cancelled) {
          setCities(normalizeCityList(data.cities || []));
        }
      } catch (err) {
        if (!cancelled) {
          setCitiesError(err.message);
          setCities([]);
        }
      } finally {
        if (!cancelled) {
          setCitiesLoading(false);
        }
      }
    }

    loadCities();

    return () => {
      cancelled = true;
    };
  }, []);

  async function handleCitySubmit(cities) {
    setSelectedCities(cities);
    setError('');
    setResult(null);
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/best-route`, {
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

  async function handlePackageSubmit(packageId, startLocation) {
    setError('');
    setPkgResult(null);
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/package-route`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ packageId, startLocation }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Package route calculation failed');
      setPkgResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function switchMode(m) {
    setMode(m);
    setError('');
    setResult(null);
    setPkgResult(null);
  }

  return (
    <div className="app">
      <header className="app-header">
        <div className="header-logo">TR</div>
        <div>
          <p className="header-title">Best Route Finder</p>
          <p className="header-sub">Optimized travel routes</p>
        </div>
      </header>

      <main className="route-shell">
        <section className="route-input-panel">
          <div className="panel-copy">
            <p className="section-label">Route Planner</p>
            <h1>Plan your perfect journey</h1>
          </div>

          <div className="mode-tabs">
            <button
              className={`mode-tab ${mode === 'city' ? 'active' : ''}`}
              onClick={() => switchMode('city')}
            >
              🏙️ City Picker
            </button>
            <button
              className={`mode-tab ${mode === 'package' ? 'active' : ''}`}
              onClick={() => switchMode('package')}
            >
              📦 Package
            </button>
          </div>

          {mode === 'city' ? (
            <CityInput
              onSubmit={handleCitySubmit}
              loading={loading}
              cities={cities}
              citiesLoading={citiesLoading}
              citiesError={citiesError}
            />
          ) : (
            <PackageInput
              onSubmit={handlePackageSubmit}
              loading={loading}
              cities={cities}
              citiesLoading={citiesLoading}
              citiesError={citiesError}
            />
          )}
        </section>

        <section className="route-output-panel">
          {error && (
            <div className="error-bar">
              <span>⚠️</span> <span><strong>Error:</strong> {error}</span>
            </div>
          )}

          {loading && <Loader />}

          {!loading && !result && !pkgResult && !error && (
            <div className="empty-state">
              <div className="empty-icon">🗺️</div>
              <h3>Ready when you are</h3>
              <p>
                {mode === 'city'
                  ? 'Add 2 or more cities and I\'ll calculate the optimal route.'
                  : 'Select a package to see day-wise route transitions.'}
              </p>
            </div>
          )}

          {result && !loading && mode === 'city' && (
            <RouteResult result={result} inputPlaces={selectedCities} />
          )}

          {pkgResult && !loading && mode === 'package' && (
            <PackageRouteResult result={pkgResult} />
          )}
        </section>
      </main>
    </div>
  );
}
