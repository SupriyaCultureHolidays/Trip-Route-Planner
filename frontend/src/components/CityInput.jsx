import { useState } from 'react';

const POPULAR_CITIES = [
  'Kochi', 'Alleppey', 'Thekkady', 'Munnar', 'Kovalam',
  'Trivandrum', 'Varkala', 'Wayanad', 'Kozhikode', 'Thrissur',
  'Goa', 'Mumbai', 'Delhi', 'Jaipur', 'Agra',
  'Bangalore', 'Mysore', 'Ooty', 'Coorg', 'Hampi',
];

export default function CityInput({ onSubmit, loading }) {
  const [input, setInput] = useState('');
  const [cities, setCities] = useState([]);
  const [suggestions, setSuggestions] = useState([]);

  function handleInputChange(e) {
    const val = e.target.value;
    setInput(val);
    if (val.trim().length > 0) {
      setSuggestions(
        POPULAR_CITIES.filter(
          (c) =>
            c.toLowerCase().includes(val.toLowerCase()) &&
            !cities.includes(c)
        ).slice(0, 6)
      );
    } else {
      setSuggestions([]);
    }
  }

  function addCity(city) {
    const trimmed = city.trim().replace(/\b\w/g, (c) => c.toUpperCase());
    if (!trimmed || cities.includes(trimmed)) return;
    setCities((prev) => [...prev, trimmed]);
    setInput('');
    setSuggestions([]);
  }

  function removeCity(city) {
    setCities((prev) => prev.filter((c) => c !== city));
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter' && input.trim()) {
      addCity(input);
    }
  }

  function handleSubmit() {
    if (cities.length < 2) return;
    onSubmit(cities);
  }

  return (
    <div className="city-input-card">
      <h2>Select Cities</h2>

      <div className="input-row">
        <div className="input-wrapper">
          <input
            type="text"
            placeholder="Type a city name..."
            value={input}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            disabled={loading}
          />
          {suggestions.length > 0 && (
            <ul className="suggestions">
              {suggestions.map((s) => (
                <li key={s} onClick={() => addCity(s)}>
                  📍 {s}
                </li>
              ))}
            </ul>
          )}
        </div>
        <button
          className="btn-add"
          onClick={() => addCity(input)}
          disabled={!input.trim() || loading}
        >
          Add
        </button>
      </div>

      {cities.length > 0 && (
        <div className="city-tags">
          {cities.map((city, i) => (
            <span key={city} className="city-tag">
              <span className="tag-num">{i + 1}</span>
              {city}
              <button onClick={() => removeCity(city)}>×</button>
            </span>
          ))}
        </div>
      )}

      <div className="popular-section">
        <p className="popular-label">Popular cities:</p>
        <div className="popular-chips">
          {POPULAR_CITIES.slice(0, 10).map((city) => (
            <button
              key={city}
              className={`chip ${cities.includes(city) ? 'chip-active' : ''}`}
              onClick={() => (cities.includes(city) ? removeCity(city) : addCity(city))}
              disabled={loading}
            >
              {city}
            </button>
          ))}
        </div>
      </div>

      <button
        className="btn-submit"
        onClick={handleSubmit}
        disabled={cities.length < 2 || loading}
      >
        {loading ? 'Calculating...' : `🗺️ Find Best Route (${cities.length} cities)`}
      </button>

      {cities.length === 1 && (
        <p className="hint">Add at least one more city to calculate a route.</p>
      )}
    </div>
  );
}
