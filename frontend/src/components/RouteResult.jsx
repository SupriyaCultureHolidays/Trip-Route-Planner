function splitAnswer(text = '') {
  return text.split(/\n+/).map((line) => line.trim()).filter(Boolean);
}

function formatConfidence(value) {
  if (!Number.isFinite(value)) return '';
  return `${Math.round(value * 100)}%`;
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
    pipeline = null,
  } = result || {};

  const routeNotes = splitAnswer(humanAnswer);
  const savings = Math.round(avoidDistance - totalDistance);
  const extracted = pipeline?.extractedPlaces || [];
  const included = pipeline?.includedPlaces || [];
  const skipped = pipeline?.skippedPlaces || [];
  const selectedRows = Array.isArray(inputPlaces) ? inputPlaces : [];

  return (
    <div className="result-card">
      <div className="result-card-header">
        <div>
          <h2>Hybrid Route</h2>
          <p>Selected itinerary rows, extracted POIs, and route optimization in one pass</p>
        </div>
        <div className="result-badges">
          {bestStart && <span className="badge badge-green">Start: {bestStart}</span>}
          <span className="badge badge-blue">{Math.round(totalDistance)} km</span>
          <span className="badge badge-yellow">{route.length} stops</span>
        </div>
      </div>

      {warning && <div className="warning-box">Warning: {warning}</div>}

      <div className="insight-grid">
        <div className="insight-card">
          <div className="insight-title">Selected rows</div>
          <div className="chip-row">
            {selectedRows.map((row, i) => {
              const label = typeof row === 'string'
                ? row
                : [row.city, row.duration].filter(Boolean).join(' · ');

              return (
                <span key={`${label}-${i}`} className="mini-chip">
                  {label}
                </span>
              );
            })}
          </div>
        </div>

        <div className="insight-card">
          <div className="insight-title">Descriptions</div>
          <div className="chip-row">
            {selectedRows.map((row, i) => {
              const label = typeof row === 'string'
                ? row
                : row.description || 'No description';

              return (
                <span key={`desc-${i}`} className="mini-chip">
                  {label}
                </span>
              );
            })}
          </div>
        </div>

        <div className="insight-card">
          <div className="insight-title">Extracted places</div>
          <div className="chip-row">
            {extracted.length > 0
              ? extracted.map((item) => (
                  <span key={item.place} className={`mini-chip ${item.included ? 'good' : 'bad'}`}>
                    {item.place}
                  </span>
                ))
              : <span className="muted-line">No place mentions found.</span>}
          </div>
        </div>
      </div>

      {extracted.length > 0 && (
        <div className="extraction-table">
          <div className="timeline-label">Extraction breakdown</div>
          {extracted.map((item) => (
            <div key={`${item.place}-${item.rawText}`} className={`extraction-row ${item.included ? 'included' : 'skipped'}`}>
              <div className="extraction-main">
                <strong>{item.place}</strong>
                <span>{item.resolvedCity || 'Unmapped'}</span>
              </div>
              <div className="extraction-meta">
                <span>{item.source}</span>
                <span>{formatConfidence(item.confidence)}</span>
                {Number.isFinite(item.distanceKm) && <span>{Math.round(item.distanceKm)} km</span>}
              </div>
              <div className="extraction-reason">{item.reason}</div>
            </div>
          ))}
        </div>
      )}

      {route.length > 0 && (
        <div className="route-timeline">
          <div className="timeline-label">Route Overview</div>
          <div className="timeline-track">
            {route.map((city, i) => (
              <div key={`${city}-${i}`} className="tl-stop">
                <div className="tl-city">
                  <div className={`tl-dot ${i === 0 ? 'start' : i === route.length - 1 ? 'end' : 'mid'}`}>
                    {i === 0 ? 'S' : i === route.length - 1 ? 'E' : i + 1}
                  </div>
                  <span className="tl-name">{city}</span>
                </div>
                {i < route.length - 1 && <div className="tl-connector" />}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="route-comparison">
        <div className="comparison-card">
          <div className="comparison-label good">Best Route</div>
          <div className="comparison-route">
            {route.map((city, i) => (
              <span key={`g-${city}-${i}`} className="route-node-wrap">
                <span className="route-stop-chip good">{city}</span>
                {i < route.length - 1 && <span className="route-arrow">-&gt;</span>}
              </span>
            ))}
          </div>
          <div className="comparison-distance good">{Math.round(totalDistance)} km total</div>
        </div>

        <div className="comparison-card">
          <div className="comparison-label bad">Avoid Route</div>
          <div className="comparison-route">
            {avoidRoute.map((city, i) => (
              <span key={`b-${city}-${i}`} className="route-node-wrap">
                <span className="route-stop-chip bad">{city}</span>
                {i < avoidRoute.length - 1 && <span className="route-arrow">-&gt;</span>}
              </span>
            ))}
          </div>
          <div className="comparison-distance bad">{Math.round(avoidDistance)} km total</div>
        </div>
      </div>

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
            {savings > 0 ? `-${savings}` : savings}
          </div>
          <div className="stat-label">km saved</div>
        </div>
        <div className="stat-item">
          <div className="stat-value">{matrixSource || 'N/A'}</div>
          <div className="stat-label">Source</div>
        </div>
      </div>

      {routeNotes.length > 0 && (
        <div className="human-answer-section">
          <div className="section-label">Route Notes</div>
          <div className="human-answer-text">
            {routeNotes.map((line, i) => <p key={i}>{line}</p>)}
          </div>
        </div>
      )}

      {(summary?.reason || geometry?.durationMinutes || pipeline?.maxDistanceKm) && (
        <div className="result-footnote">
          {summary?.reason && <span>Why: {summary.reason}</span>}
          {geometry?.durationMinutes && (
            <span>Est. drive: {Math.round(geometry.durationMinutes)} min</span>
          )}
          {pipeline?.maxDistanceKm && <span>Filter radius: {Math.round(pipeline.maxDistanceKm)} km</span>}
        </div>
      )}

      {(included.length > 0 || skipped.length > 0) && (
        <div className="pipeline-footer">
          <div>
            <strong>Included</strong>
            <p>{included.map((item) => item.place).join(', ') || 'None'}</p>
          </div>
          <div>
            <strong>Skipped</strong>
            <p>{skipped.map((item) => item.place).join(', ') || 'None'}</p>
          </div>
        </div>
      )}
    </div>
  );
}
