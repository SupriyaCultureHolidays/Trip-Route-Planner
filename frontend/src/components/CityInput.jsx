import { useMemo, useState } from 'react';

const CITY_OPTIONS = [
  'Agra', 'Ahmedabad', 'Ajmer', 'Alleppey', 'Amritsar', 'Aurangabad',
  'Bangalore', 'Bhubaneswar', 'Chandigarh', 'Chennai', 'Coorg', 'Darjeeling',
  'Dehradun', 'Delhi', 'Dharamshala', 'Gangtok', 'Goa', 'Gulmarg', 'Hampi',
  'Haridwar', 'Hyderabad', 'Jaipur', 'Jaisalmer', 'Jodhpur', 'Kanyakumari',
  'Kannur', 'Kasaragod', 'Kochi', 'Kodaikanal', 'Kolkata', 'Kozhikode',
  'Kumarakom', 'Kashmir', 'Leh', 'Lucknow', 'Madurai', 'Manali', 'Mumbai',
  'Munnar', 'Mysore', 'Noida', 'Ooty', 'Pahalgam', 'Pondicherry', 'Pune',
  'Pushkar', 'Rameswaram', 'Rishikesh', 'Shimla', 'Srinagar', 'Thekkady',
  'Thrissur', 'Tirupati', 'Trivandrum', 'Udaipur', 'Varanasi', 'Varkala',
  'Visakhapatnam', 'Wayanad',
];

function createRow(id, city = '') {
  return { id, city };
}

export default function CityInput({ onSubmit, loading }) {
  const [rows, setRows] = useState([createRow(1)]);

  const selectedCities = useMemo(
    () => rows.map((r) => r.city).filter(Boolean),
    [rows]
  );

  const canSubmit = selectedCities.length >= 2;

  function updateRow(id, city) {
    setRows((cur) => cur.map((r) => (r.id === id ? { ...r, city } : r)));
  }

  function addRow(afterId) {
    setRows((cur) => {
      const nextId = Date.now() + Math.random();
      const idx = cur.findIndex((r) => r.id === afterId);
      const next = createRow(nextId);
      if (idx === -1) return [...cur, next];
      return [...cur.slice(0, idx + 1), next, ...cur.slice(idx + 1)];
    });
  }

  function removeRow(id) {
    setRows((cur) => (cur.length === 1 ? cur : cur.filter((r) => r.id !== id)));
  }

  return (
    <div className="city-input-card">
      <h2>Cities</h2>

      <div className="city-picker-list">
        {rows.map((row, index) => {
          const usedByOthers = rows
            .filter((r) => r.id !== row.id)
            .map((r) => r.city)
            .filter(Boolean);

          return (
            <div key={row.id} className="city-picker-row">
              <div className="city-picker-field">
                <label className="city-picker-label">
                  <span className="step-num">{index + 1}</span>
                  {index === 0 ? 'Start here' : index === rows.length - 1 && rows.length > 1 ? 'End city' : `Stop ${index + 1}`}
                </label>
                <select
                  className="city-picker-select"
                  value={row.city}
                  onChange={(e) => updateRow(row.id, e.target.value)}
                  disabled={loading}
                >
                  <option value="">Select a city…</option>
                  {CITY_OPTIONS.filter(
                    (city) => !usedByOthers.includes(city) || city === row.city
                  ).map((city) => (
                    <option key={city} value={city}>{city}</option>
                  ))}
                </select>
              </div>

              <div className="city-picker-actions">
                <button
                  type="button"
                  className="picker-btn picker-plus"
                  onClick={() => addRow(row.id)}
                  disabled={loading}
                  title="Add city after this"
                >
                  +
                </button>
                <button
                  type="button"
                  className="picker-btn picker-remove"
                  onClick={() => removeRow(row.id)}
                  disabled={loading || rows.length === 1 || index === 0}
                  title="Remove"
                >
                  ×
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {selectedCities.length > 0 && (
        <div className="city-tags">
          {selectedCities.map((city, i) => (
            <span key={`${city}-${i}`} className="city-tag">
              <span className="tag-num">{i + 1}</span>
              {city}
            </span>
          ))}
        </div>
      )}

      <button
        className="btn-submit"
        onClick={() => canSubmit && onSubmit(selectedCities)}
        disabled={!canSubmit || loading}
      >
        {loading ? '⏳ Calculating…' : `🗺️ Find Best Route (${selectedCities.length} cities)`}
      </button>

      {selectedCities.length === 1 && (
        <p className="hint">Add one more city to calculate a route.</p>
      )}
    </div>
  );
}
