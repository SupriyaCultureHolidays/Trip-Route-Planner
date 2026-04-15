export default function RouteResult({ result, inputCities }) {
  const { route, totalDistance, optimized, warning } = result;

  // Cities added by the algorithm (not in original input)
  const addedCities = route.filter((c) => !inputCities.includes(c));

  return (
    <div className="result-card">
      <div className="result-header">
        <h2>🗺️ Optimized Route</h2>
        <div className="result-badges">
          {optimized && <span className="badge badge-green">✓ Optimized</span>}
          <span className="badge badge-blue">📏 {totalDistance} km</span>
          <span className="badge badge-purple">🏙️ {route.length} stops</span>
        </div>
      </div>

      {warning && <div className="warning-box">⚠️ {warning}</div>}

      <div className="route-visual">
        {route.map((city, i) => {
          const isInput = inputCities.includes(city);
          const isFirst = i === 0;
          const isLast = i === route.length - 1;
          return (
            <div key={`${city}-${i}`} className="route-step">
              <div className={`route-dot ${isInput ? 'dot-primary' : 'dot-secondary'} ${isFirst ? 'dot-start' : ''} ${isLast ? 'dot-end' : ''}`}>
                {isFirst ? '🟢' : isLast ? '🔴' : isInput ? '📍' : '•'}
              </div>
              <div className="route-city">
                <span className={`city-name ${isInput ? 'city-input' : 'city-added'}`}>
                  {city}
                </span>
                {!isInput && <span className="city-badge">via</span>}
              </div>
              {i < route.length - 1 && (
                <div className="route-arrow">↓</div>
              )}
            </div>
          );
        })}
      </div>

      <div className="result-summary">
        <div className="summary-item">
          <span className="summary-label">Total Distance</span>
          <span className="summary-value">{totalDistance} km</span>
        </div>
        <div className="summary-item">
          <span className="summary-label">Your Cities</span>
          <span className="summary-value">{inputCities.length}</span>
        </div>
        <div className="summary-item">
          <span className="summary-label">Intermediate Stops</span>
          <span className="summary-value">{addedCities.length}</span>
        </div>
        <div className="summary-item">
          <span className="summary-label">Total Stops</span>
          <span className="summary-value">{route.length}</span>
        </div>
      </div>

      <div className="route-text">
        <strong>Route:</strong> {route.join(' → ')}
      </div>
    </div>
  );
}
