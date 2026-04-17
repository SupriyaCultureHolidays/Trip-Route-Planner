export default function PackageRouteResult({ result }) {
  const {
    tripName = '',
    days = [],
    transitions = [],
    bestRoute = {},
    summary = {},
    packageDays = [],
  } = result || {};

  const changedTransitions = transitions.filter((t) => t.changed);

  return (
    <div className="result-card" style={{ animation: 'fadeUp 0.4s ease-out' }}>
      {/* Header */}
      <div className="result-card-header">
        <div>
          <h2>Package Route Analysis</h2>
          <p>{tripName} — {summary.totalDays} days, {summary.routeChanges} location change{summary.routeChanges !== 1 ? 's' : ''}</p>
        </div>
        <div className="result-badges">
          <span className="badge badge-blue">🛣️ {Math.round(summary.totalDistance || 0)} km</span>
          <span className="badge badge-yellow">📅 {summary.totalDays} days</span>
          <span className="badge badge-green">🔀 {summary.routeChanges} moves</span>
        </div>
      </div>

      {/* Overall best route across all unique locations */}
      {bestRoute.route?.length > 1 && (
        <div className="route-timeline">
          <div className="timeline-label">Overall Best Route Order</div>
          <div className="timeline-track">
            {bestRoute.route.map((loc, i) => (
              <div key={`${loc}-${i}`} className="tl-stop">
                <div className="tl-city">
                  <div className={`tl-dot ${i === 0 ? 'start' : i === bestRoute.route.length - 1 ? 'end' : 'mid'}`}>
                    {i === 0 ? '▶' : i === bestRoute.route.length - 1 ? '⚑' : i + 1}
                  </div>
                  <span className="tl-name">{loc}</span>
                </div>
                {i < bestRoute.route.length - 1 && <div className="tl-connector" />}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Day-wise itinerary with location change highlights */}
      <div style={{ padding: '20px 24px', borderBottom: '1px solid var(--border)' }}>
        <div className="timeline-label">Day-wise Breakdown</div>
        <div className="pkg-itinerary">
          {packageDays.map((day, idx) => {
            const isDeparture = day.location?.toLowerCase().includes('departure');
            // Check if this day has a transition from previous
            const prevDay = packageDays[idx - 1];
            const hasChange = prevDay &&
              !isDeparture &&
              !prevDay.location?.toLowerCase().includes('departure') &&
              prevDay.location?.toLowerCase() !== day.location?.toLowerCase();

            return (
              <div key={day.id}>
                {hasChange && (
                  <div className="pkg-transition-arrow">
                    <span className="badge badge-yellow" style={{ fontSize: '0.7rem' }}>
                      🔀 Location change: {prevDay.location} → {day.location}
                    </span>
                  </div>
                )}
                <div className={`pkg-day-row ${isDeparture ? 'departure' : ''} ${hasChange ? 'changed' : ''}`}>
                  <div className="pkg-day-badge">{day.day}</div>
                  <div className="pkg-day-body">
                    <div className="pkg-day-location">{day.location}</div>
                    {day.description && <div className="pkg-day-desc">{day.description}</div>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Transition details — only for location changes */}
      {changedTransitions.length > 0 && (
        <div style={{ padding: '20px 24px' }}>
          <div className="timeline-label">Route Transitions</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {changedTransitions.map((t, i) => (
              <div key={i} className="transition-card">
                <div className="transition-header">
                  <span className="badge badge-blue">Day {t.fromDay} → Day {t.toDay}</span>
                  <span style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                    {t.fromLocation} → {t.toLocation}
                  </span>
                  <span className="badge badge-green">{Math.round(t.totalDistance)} km</span>
                </div>
                <div className="transition-body">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    {t.route.map((loc, j) => (
                      <span key={j} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span className="route-stop-chip good">{loc}</span>
                        {j < t.route.length - 1 && <span className="route-arrow">→</span>}
                      </span>
                    ))}
                  </div>
                  {t.transferSuggestion && (
                    <div className="transfer-suggestion">
                      <span style={{ color: 'var(--accent-warm)', fontWeight: 700 }}>
                        🚌 {t.transferSuggestion.mode}
                      </span>
                      <span style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>
                        — {t.transferSuggestion.rationale}
                      </span>
                    </div>
                  )}
                  {t.warning && (
                    <div className="warning-box" style={{ margin: '8px 0 0' }}>⚠️ {t.warning}</div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {changedTransitions.length === 0 && (
        <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.88rem' }}>
          ✅ No location changes in this package — all days stay at the same place.
        </div>
      )}
    </div>
  );
}
