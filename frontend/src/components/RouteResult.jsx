function splitAnswer(text = '') {
  return text.split(/\n+/).map((l) => l.trim()).filter(Boolean);
}

export default function RouteResult({ result, inputPlaces }) {
  const {
    route = [],
    avoidRoute = [],
    totalDistance = 0,
    avoidDistance = 0,
    bestStart = '',
    humanAnswer = '',
    summary = null,
    matrixSource = '',
    geometry = null,
    warning = '',
  } = result || {};

  const routeNotes = splitAnswer(humanAnswer);
  const savings = Math.round(avoidDistance - totalDistance);

  return (
    <div className="result-card">
      {/* Header */}
      <div className="result-card-header">
        <div>
          <h2>Optimized Route</h2>
          <p>Best path calculated across {inputPlaces.length} selected cities</p>
        </div>
        <div className="result-badges">
          {bestStart && <span className="badge badge-green">📍 Start: {bestStart}</span>}
          <span className="badge badge-blue">🛣️ {Math.round(totalDistance)} km</span>
          <span className="badge badge-yellow">🏙️ {route.length} stops</span>
        </div>
      </div>

      {/* Warning */}
      {warning && <div className="warning-box">⚠️ {warning}</div>}

      {/* Timeline */}
      {route.length > 0 && (
        <div className="route-timeline">
          <div className="timeline-label">Route Overview</div>
          <div className="timeline-track">
            {route.map((city, i) => (
              <div key={`${city}-${i}`} className="tl-stop">
                <div className="tl-city">
                  <div className={`tl-dot ${i === 0 ? 'start' : i === route.length - 1 ? 'end' : 'mid'}`}>
                    {i === 0 ? '▶' : i === route.length - 1 ? '⚑' : i + 1}
                  </div>
                  <span className="tl-name">{city}</span>
                </div>
                {i < route.length - 1 && <div className="tl-connector" />}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Comparison */}
      <div className="route-comparison">
        <div className="comparison-card">
          <div className="comparison-label good">✅ Best Route</div>
          <div className="comparison-route">
            {route.map((city, i) => (
              <span key={`g-${city}-${i}`} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span className="route-stop-chip good">{city}</span>
                {i < route.length - 1 && <span className="route-arrow">→</span>}
              </span>
            ))}
          </div>
          <div className="comparison-distance good">{Math.round(totalDistance)} km total</div>
        </div>

        <div className="comparison-card">
          <div className="comparison-label bad">❌ Avoid This Route</div>
          <div className="comparison-route">
            {avoidRoute.map((city, i) => (
              <span key={`b-${city}-${i}`} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span className="route-stop-chip bad">{city}</span>
                {i < avoidRoute.length - 1 && <span className="route-arrow">→</span>}
              </span>
            ))}
          </div>
          <div className="comparison-distance bad">{Math.round(avoidDistance)} km total</div>
        </div>
      </div>

      {/* Stats */}
      <div className="result-stats">
        <div className="stat-item">
          <div className="stat-value">{Math.round(totalDistance)}</div>
          <div className="stat-label">Best km</div>
        </div>
        <div className="stat-item">
          <div className="stat-value">{Math.round(avoidDistance)}</div>
          <div className="stat-label">Avoid km</div>
        </div>
        <div className="stat-item">
          <div className="stat-value" style={{ color: savings > 0 ? 'var(--accent-green)' : 'var(--text-primary)' }}>
            {savings > 0 ? `−${savings}` : savings}
          </div>
          <div className="stat-label">km saved</div>
        </div>
        <div className="stat-item">
          <div className="stat-value">{matrixSource || '—'}</div>
          <div className="stat-label">Source</div>
        </div>
      </div>

      {/* Human Answer */}
      {routeNotes.length > 0 && (
        <div className="human-answer-section">
          <div className="section-label">Route Notes</div>
          <div className="human-answer-text">
            {routeNotes.map((line, i) => <p key={i}>{line}</p>)}
          </div>
        </div>
      )}

      {/* Footnote */}
      {(summary?.reason || geometry?.durationMinutes) && (
        <div className="result-footnote">
          {summary?.reason && <span>💡 {summary.reason}</span>}
          {geometry?.durationMinutes && (
            <span>🕐 Est. drive: {Math.round(geometry.durationMinutes)} min</span>
          )}
        </div>
      )}
    </div>
  );
}
