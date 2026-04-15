import { useCallback, useEffect, useMemo, useState } from 'react';
import Loader from './components/Loader';
import './App.css';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000/api/trip-transitions';
const CITIES_URL = 'http://localhost:3000/api/cities';

const TRIP_PRESETS = {
  custom: {
    label: 'Custom Trip',
    tripName: 'My Custom Trip',
    days: [
      { location: 'Delhi', note: 'Arrival day' },
      { location: 'Kolkata', note: 'Next destination' },
    ],
  },
  heritage: {
    label: 'Heritage Trail',
    tripName: 'Heritage Trail',
    days: [
      { location: 'Delhi', note: '' },
      { location: 'Agra', note: 'Taj Mahal visit' },
      { location: 'Jaipur', note: 'Pink City stay' },
      { location: 'Udaipur', note: 'Lake city finale' },
    ],
  },
  south: {
    label: 'South India Escape',
    tripName: 'South India Escape',
    days: [
      { location: 'Bangalore', note: '' },
      { location: 'Mysore', note: 'Palace day' },
      { location: 'Ooty', note: 'Hill station' },
      { location: 'Coorg', note: 'Coffee country' },
    ],
  },
  coast: {
    label: 'Coastal Escape',
    tripName: 'Coastal Escape',
    days: [
      { location: 'Kochi', note: '' },
      { location: 'Alleppey', note: 'Backwaters' },
      { location: 'Varkala', note: 'Cliffside beach' },
      { location: 'Kovalam', note: 'Final stop' },
    ],
  },
};

function createDay(dayNumber, values = {}) {
  return {
    id: `${dayNumber}-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    dayNumber,
    location: values.location || '',
    note: values.note || '',
  };
}

function buildDaysFromPreset(key) {
  const preset = TRIP_PRESETS[key] || TRIP_PRESETS.custom;
  return preset.days.map((day, i) => createDay(i + 1, day));
}

function getDayChanges(days) {
  return days.reduce((acc, day, i) => {
    if (i === 0) return acc;
    const prev = days[i - 1];
    const from = prev.location.trim().toLowerCase();
    const to = day.location.trim().toLowerCase();
    if (from && to && from !== to) acc.push({ fromDay: prev.dayNumber, toDay: day.dayNumber });
    return acc;
  }, []);
}

function summarizeTransitions(transitions = []) {
  return transitions.reduce(
    (s, t) => {
      s.totalDistance += Number(t.totalDistance || 0);
      if (t.changed) s.routeChanges += 1;
      return s;
    },
    { routeChanges: 0, totalDistance: 0 }
  );
}

export default function App() {
  const [presetKey, setPresetKey] = useState('custom');
  const [tripName, setTripName] = useState(TRIP_PRESETS.custom.tripName);
  const [days, setDays] = useState(buildDaysFromPreset('custom'));
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [cityOptions, setCityOptions] = useState([]);

  useEffect(() => {
    fetch(CITIES_URL)
      .then((r) => r.json())
      .then((data) => setCityOptions(data.cities || []))
      .catch(() => {});
  }, []);

  const changedPreview = useMemo(() => getDayChanges(days), [days]);

  function applyPreset(key) {
    const preset = TRIP_PRESETS[key] || TRIP_PRESETS.custom;
    setPresetKey(key);
    setTripName(preset.tripName);
    setDays(buildDaysFromPreset(key));
    setResult(null);
    setError('');
  }

  function updateDay(id, field, value) {
    setDays((cur) => cur.map((d) => (d.id === id ? { ...d, [field]: value } : d)));
  }

  function addDay() {
    setDays((cur) => [...cur, createDay(cur.length + 1)]);
    setResult(null);
  }

  function removeDay(id) {
    setDays((cur) =>
      cur.filter((d) => d.id !== id).map((d, i) => ({ ...d, dayNumber: i + 1 }))
    );
    setResult(null);
  }

  const analyzeTrip = useCallback(async () => {
    setError('');
    setResult(null);
    setLoading(true);
    try {
      const res = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tripName,
          days: days.map(({ dayNumber, location, note }) => ({ dayNumber, location, note })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Trip analysis failed');
      setResult(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [tripName, days]);

  const transitionSummary = useMemo(() => summarizeTransitions(result?.transitions), [result]);

  useEffect(() => {
    if (days.length < 2) return;
    if (days.some((d) => !d.location.trim())) return;
    const t = setTimeout(analyzeTrip, 650);
    return () => clearTimeout(t);
  }, [analyzeTrip, days]);

  const cityField = (day) =>
    cityOptions.length > 0 ? (
      <select
        value={day.location}
        onChange={(e) => updateDay(day.id, 'location', e.target.value)}
        disabled={loading}
      >
        <option value="">Select city</option>
        {cityOptions.map((c) => (
          <option key={c} value={c}>{c}</option>
        ))}
      </select>
    ) : (
      <input
        type="text"
        value={day.location}
        onChange={(e) => updateDay(day.id, 'location', e.target.value)}
        placeholder="City name"
        disabled={loading}
      />
    );

  return (
    <div className="app">
      {/* ── Header ── */}
      <header className="app-header">
        <div className="header-logo">TR</div>
        <div>
          <p className="header-title">Trip Route Planner</p>
          <p className="header-sub">Day-by-day itinerary with auto route suggestions</p>
        </div>
      </header>

      <div className="app-body">
        {/* ── Sidebar ── */}
        <aside className="sidebar">
          {/* Preset + trip name */}
          <div className="sidebar-section">
            <p className="section-label">Trip Setup</p>
            <div className="field">
              <label>Template</label>
              <select
                className="preset-select"
                value={presetKey}
                onChange={(e) => applyPreset(e.target.value)}
                disabled={loading}
              >
                {Object.entries(TRIP_PRESETS).map(([k, p]) => (
                  <option key={k} value={k}>{p.label}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>Trip name</label>
              <input
                type="text"
                value={tripName}
                onChange={(e) => setTripName(e.target.value)}
                placeholder="Enter trip name"
                disabled={loading}
              />
            </div>
            <div className="stats-row">
              <div className="stat-box">
                <strong>{days.length}</strong>
                <span>Days</span>
              </div>
              <div className="stat-box">
                <strong>{changedPreview.length}</strong>
                <span>Changes</span>
              </div>
            </div>
          </div>

          {/* Day cards */}
          <div className="sidebar-section">
            <p className="section-label">Itinerary</p>
            <div className="day-list">
              {days.map((day) => (
                <div key={day.id} className="day-card">
                  <div className="day-topline">
                    <span className="day-badge">Day {day.dayNumber}</span>
                    {days.length > 1 && (
                      <button
                        className="btn-remove"
                        onClick={() => removeDay(day.id)}
                        disabled={loading}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <div className="day-fields">
                    <div className="field">
                      <label>City</label>
                      {cityField(day)}
                    </div>
                    <div className="field">
                      <label>Note</label>
                      <input
                        type="text"
                        value={day.note}
                        onChange={(e) => updateDay(day.id, 'note', e.target.value)}
                        placeholder="Optional"
                        disabled={loading}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <button className="btn-add-day" onClick={addDay} disabled={loading}>
              + Add Day
            </button>
          </div>

          {/* Analyze button */}
          <div className="sidebar-section">
            <button
              className="btn-analyze"
              onClick={analyzeTrip}
              disabled={loading || days.length < 2}
            >
              {loading ? 'Analyzing…' : 'Suggest Routes'}
            </button>
            <p className="helper-text">Routes auto-update when cities change.</p>
          </div>
        </aside>

        {/* ── Main content ── */}
        <main className="main-content">
          {error && (
            <div className="error-bar">
              <strong>Error:</strong> {error}
            </div>
          )}

          {loading && <Loader />}

          {!loading && !result && !error && (
            <div className="empty-state">
              <div className="empty-icon">🗺️</div>
              <h3>No results yet</h3>
              <p>Fill in your cities on the left and route suggestions will appear here.</p>
            </div>
          )}

          {result && !loading && (
            <>
              {/* Results header */}
              <div className="results-header">
                <div>
                  <h2 className="results-title">{result.tripName || tripName}</h2>
                  <p className="results-sub">Route analysis complete</p>
                </div>
                <div className="summary-chips">
                  <span className="chip chip-blue">{result.summary?.totalDays || days.length} days</span>
                  <span className="chip chip-green">{result.summary?.routeChanges || 0} transfers</span>
                  <span className="chip chip-yellow">{Math.round(result.summary?.totalDistance || 0)} km</span>
                </div>
              </div>

              {/* Timeline strip */}
              <div className="timeline-strip">
                {result.days?.map((day, i) => {
                  const next = result.days[i + 1];
                  const isChanged = next && day.location.toLowerCase() !== next.location.toLowerCase();
                  return (
                    <div key={`${day.dayNumber}-${day.location}`} className="tl-stop">
                      <div className="tl-city">
                        <div className="tl-dot">{day.dayNumber}</div>
                        <span className="tl-name">{day.location}</span>
                      </div>
                      {next && (
                        <div className={`tl-connector${isChanged ? ' changed' : ''}`} />
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Transition cards */}
              <div className="transition-grid">
                {result.transitions?.map((t) => {
                  const suggestion = t.changed
                    ? t.transferSuggestion
                    : { mode: 'No transfer', rationale: 'Same location on both days.' };

                  return (
                    <div key={`${t.fromDay}-${t.toDay}`} className="t-card">
                      <div className="t-card-header">
                        <div>
                          <p className="t-route-label">Day {t.fromDay} → Day {t.toDay}</p>
                          <h3 className="t-route-title">{t.fromLocation} → {t.toLocation}</h3>
                        </div>
                        <span className={t.changed ? 't-badge t-badge-changed' : 't-badge t-badge-same'}>
                          {t.changed ? 'Transfer needed' : 'Same city'}
                        </span>
                      </div>

                      {t.changed && (
                        <div className="t-card-body">
                          {t.route?.length > 0 && (
                            <div className="route-stops">
                              {t.route.map((stop, i) => (
                                <span key={`${stop}-${i}`}>
                                  <span className="route-stop">{stop}</span>
                                  {i < t.route.length - 1 && (
                                    <span className="route-arrow"> → </span>
                                  )}
                                </span>
                              ))}
                            </div>
                          )}

                          <div className="t-meta-row">
                            <div className="t-meta-box">
                              <span className="t-meta-label">Distance</span>
                              <span className="t-meta-value">{Math.round(t.totalDistance || 0)} km</span>
                            </div>
                            <div className="t-meta-box">
                              <span className="t-meta-label">Suggested mode</span>
                              <span className="t-meta-value">{suggestion.mode}</span>
                            </div>
                          </div>

                          <p className="t-rationale">{suggestion.rationale}</p>

                          {t.warning && <div className="t-warning">{t.warning}</div>}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {transitionSummary.routeChanges > 0 && (
                <div className="total-bar">
                  Total transfer distance: <strong>{Math.round(transitionSummary.totalDistance)} km</strong> across {transitionSummary.routeChanges} transfer{transitionSummary.routeChanges > 1 ? 's' : ''}
                </div>
              )}
            </>
          )}
        </main>
      </div>

      <footer className="app-footer">
        Powered by itinerary graph routing &amp; day-change detection
      </footer>
    </div>
  );
}
