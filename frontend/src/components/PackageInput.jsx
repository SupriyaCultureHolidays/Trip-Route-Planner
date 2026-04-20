import { useEffect, useState } from 'react';

const API_BASE = import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_URL?.replace('/best-route', '');

export default function PackageInput({
  onSubmit,
  loading,
  cities = [],
  citiesLoading = false,
  citiesError = '',
}) {
  const [packages, setPackages] = useState([]);
  const [fetching, setFetching] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [startLocation, setStartLocation] = useState('');

  useEffect(() => {
    async function load() {
      try {
        const res = await fetch(`${API_BASE}/packages`);
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to load packages');
        setPackages(data.packages || []);
      } catch (err) {
        setFetchError(err.message);
      } finally {
        setFetching(false);
      }
    }

    load();
  }, []);

  const selectedPkg = packages.find((p) => String(p.packageId) === String(selectedId));

  const activeDays = selectedPkg
    ? selectedPkg.days.filter((d) => d.location && !d.location.toLowerCase().includes('departure'))
    : [];

  const locationChanges = [];
  for (let i = 0; i < activeDays.length - 1; i++) {
    if (activeDays[i].location.toLowerCase() !== activeDays[i + 1].location.toLowerCase()) {
      locationChanges.push(`${activeDays[i].location} -> ${activeDays[i + 1].location}`);
    }
  }

  function handleSubmit() {
    if (!selectedId) return;
    onSubmit(selectedId, startLocation);
  }

  if (fetching) {
    return <div className="pkg-loading">Loading packages...</div>;
  }

  if (fetchError) {
    return <div className="pkg-error">⚠️ {fetchError}</div>;
  }

  return (
    <div className="city-input-card">
      <h2>Select Package</h2>

      {(citiesError || citiesLoading) && (
        <div className="pkg-error">
          {citiesError ? `⚠️ ${citiesError}` : 'Loading cities from the database...'}
        </div>
      )}

      <div className="city-picker-field">
        <label className="city-picker-label">
          <span className="step-num">1</span>
          Package
        </label>
        <select
          className="city-picker-select"
          value={selectedId}
          onChange={(e) => {
            setSelectedId(e.target.value);
            setStartLocation('');
          }}
          disabled={loading}
        >
          <option value="">Choose a package...</option>
          {packages.map((pkg) => (
            <option key={pkg.packageId} value={pkg.packageId}>
              Package {pkg.packageId} - {pkg.days.length} days
            </option>
          ))}
        </select>
      </div>

      {selectedPkg && (
        <>
          <div className="city-picker-field">
            <label className="city-picker-label">
              <span className="step-num">2</span>
              Your Starting Location
            </label>
            <select
              className="city-picker-select"
              value={startLocation}
              onChange={(e) => setStartLocation(e.target.value)}
              disabled={loading || citiesLoading || cities.length === 0}
            >
              <option value="">Select a starting city...</option>
              {cities.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
          </div>

          <div className="pkg-itinerary">
            <div className="timeline-label">Day-wise Itinerary</div>
            {selectedPkg.days.map((day) => {
              const isDeparture = day.location?.toLowerCase().includes('departure');
              return (
                <div key={day.id} className={`pkg-day-row ${isDeparture ? 'departure' : ''}`}>
                  <div className="pkg-day-badge">{day.day}</div>
                  <div className="pkg-day-body">
                    <div className="pkg-day-location">{day.city || day.location}</div>
                    {day.description && (
                      <div className="pkg-day-desc">{day.description}</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {locationChanges.length > 0 && (
            <div className="pkg-changes-preview">
              <div className="timeline-label">Location Changes Detected</div>
              {locationChanges.map((change, i) => (
                <span key={i} className="city-tag" style={{ fontSize: '0.75rem' }}>
                  🔀 {change}
                </span>
              ))}
            </div>
          )}
        </>
      )}

      <button
        className="btn-submit"
        onClick={handleSubmit}
        disabled={!selectedId || loading}
      >
        {loading ? '⏳ Calculating...' : '🗺️ Find Best Route for Package'}
      </button>
    </div>
  );
}
