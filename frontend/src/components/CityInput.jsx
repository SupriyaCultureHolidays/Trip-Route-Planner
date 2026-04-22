import { useEffect, useMemo, useRef, useState } from 'react';

const FALLBACK_CITIES = [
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

function createRow(id) {
  return {
    id,
    city: '',
    citySearch: '',
    cityOpen: false,
    optionId: '',
    duration: '',
    description: '',
    options: [],
    loading: false,
    error: '',
  };
}

function buildApiBase() {
  const raw = import.meta.env.VITE_API_URL || '';
  const cleaned = raw.trim().replace(/\/+$/, '');
  if (!cleaned) return '';
  return cleaned.replace(/\/api\/(?:best-route|intelligent-route)$/, '').replace(/\/api$/, '');
}

const API_BASE = buildApiBase();

function apiPath(path) {
  return `${API_BASE}${path}`;
}

function formatRowLabel(row) {
  if (!row?.city) return 'Pick a city first';
  if (!row?.duration) return row.city;
  return `${row.city} - ${row.duration}`;
}

export default function CityInput({ onSubmit, loading }) {
  const rootRef = useRef(null);
  const [rows, setRows] = useState([createRow(1)]);
  const [cityOptions, setCityOptions] = useState(FALLBACK_CITIES);
  const [citiesLoading, setCitiesLoading] = useState(true);
  const [citiesError, setCitiesError] = useState('');

  useEffect(() => {
    let active = true;

    async function loadCities() {
      try {
        setCitiesLoading(true);
        const res = await fetch(apiPath('/api/itinerary-cities'));
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to load cities');
        if (active && Array.isArray(data.cities) && data.cities.length > 0) {
          setCityOptions(data.cities);
          setCitiesError('');
        }
      } catch (err) {
        if (active) {
          setCitiesError(err.message);
          setCityOptions(FALLBACK_CITIES);
        }
      } finally {
        if (active) setCitiesLoading(false);
      }
    }

    loadCities();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    function handleOutsideClick(event) {
      if (rootRef.current && !rootRef.current.contains(event.target)) {
        setRows((cur) => cur.map((row) => ({ ...row, cityOpen: false })));
      }
    }

    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const selectedCityKeys = useMemo(
    () => rows.map((row) => row.city).filter(Boolean),
    [rows]
  );

  const canSubmit = rows.some((row) => row.city && row.optionId && row.description);

  function updateRow(id, patch) {
    setRows((cur) => cur.map((row) => (row.id === id ? { ...row, ...patch } : row)));
  }

  function openCityDropdown(id) {
    updateRow(id, { cityOpen: true });
  }

  function closeCityDropdown(id) {
    updateRow(id, { cityOpen: false });
  }

  function addRow(afterId) {
    setRows((cur) => {
      const nextId = Date.now() + Math.random();
      const idx = cur.findIndex((row) => row.id === afterId);
      const next = createRow(nextId);
      if (idx === -1) return [...cur, next];
      return [...cur.slice(0, idx + 1), next, ...cur.slice(idx + 1)];
    });
  }

  function removeRow(id) {
    setRows((cur) => (cur.length === 1 ? cur : cur.filter((row) => row.id !== id)));
  }

  async function loadDurationsForCity(id, city) {
    if (!city) {
      updateRow(id, {
        city: '',
        citySearch: '',
        cityOpen: false,
        optionId: '',
        duration: '',
        description: '',
        options: [],
        error: '',
      });
      return;
    }

    updateRow(id, {
      city,
      citySearch: city,
      cityOpen: false,
      optionId: '',
      duration: '',
      description: '',
      options: [],
      loading: true,
      error: '',
    });

    try {
      const res = await fetch(apiPath(`/api/itinerary-durations/${encodeURIComponent(city)}`));
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load durations');
      const options = Array.isArray(data.rows) ? data.rows : [];
      updateRow(id, {
        options,
        loading: false,
        error: '',
        optionId: options.length === 1 ? String(options[0].id) : '',
        duration: options.length === 1 ? options[0].duration : '',
        description: options.length === 1 ? options[0].description : '',
      });
    } catch (err) {
      updateRow(id, {
        loading: false,
        error: err.message,
      });
    }
  }

  function updateCitySearch(id, value) {
    updateRow(id, {
      citySearch: value,
      cityOpen: true,
      city: '',
      optionId: '',
      duration: '',
      description: '',
      options: [],
      error: '',
    });
  }

  function selectCity(id, city) {
    loadDurationsForCity(id, city);
  }

  function updateDuration(id, optionId) {
    const row = rows.find((item) => item.id === id);
    const selected = row?.options.find((option) => String(option.id) === String(optionId));
    updateRow(id, {
      optionId,
      duration: selected?.duration || '',
      description: selected?.description || '',
    });
  }

  function handleKeyDown(e, rowId) {
    if (e.key === 'Enter') {
      e.preventDefault();
      const row = rows.find((item) => item.id === rowId);
      if (!row) return;
      const matches = cityOptions.filter((city) => {
        const usedByOthers = rows
          .filter((item) => item.id !== row.id)
          .map((item) => item.city)
          .filter(Boolean);
        const matchesSearch = !row.citySearch || city.toLowerCase().includes(row.citySearch.toLowerCase());
        const notUsed = !usedByOthers.includes(city) || city === row.city;
        return matchesSearch && notUsed;
      });
      if (matches.length > 0) {
        selectCity(rowId, matches[0]);
      }
    }
  }

  function handleSubmit() {
    if (!canSubmit) return;

    const selectedRows = rows
      .filter((row) => row.city && row.optionId && row.description)
      .map((row) => {
        const selected = row.options.find((option) => String(option.id) === String(row.optionId));
        return {
          id: row.id,
          city: row.city,
          optionId: row.optionId,
          duration: row.duration,
          description: row.description,
          packageId: selected?.packageId || '',
          startDay: selected?.startDay || null,
          endDay: selected?.endDay || null,
        };
      });

    onSubmit({
      items: selectedRows,
      cities: selectedRows.map((row) => row.city),
      itineraryRows: selectedRows,
      itineraryText: selectedRows.map((row) => `${row.city} ${row.duration} ${row.description}`).join('\n'),
      descriptions: selectedRows.map((row) => row.description),
      maxDistanceKm: 300,
    });
  }

  return (
    <div className="city-input-card" ref={rootRef}>
      <div className="input-block">
        <div className="input-block-head">
          <h2>Choose itinerary rows</h2>
          <p>Select the city first, then choose one of the durations that exists in your SQL table.</p>
        </div>

        {citiesError && (
          <div className="inline-note">
            DB lookup unavailable, using fallback city list. {citiesError}
          </div>
        )}

        <div className="city-picker-list">
          {rows.map((row, index) => {
            const usedByOthers = rows
              .filter((item) => item.id !== row.id)
              .map((item) => item.city)
              .filter(Boolean);

            const filteredCities = cityOptions.filter((city) => {
              const matchesSearch = !row.citySearch || city.toLowerCase().includes(row.citySearch.toLowerCase());
              const notUsed = !usedByOthers.includes(city) || city === row.city;
              return matchesSearch && notUsed;
            });

            const selectedOption = row.options.find((option) => String(option.id) === String(row.optionId));

            return (
              <div key={row.id} className="city-picker-row itinerary-row">
                <div className="city-picker-field">
                  <label className="city-picker-label">
                    <span className="step-num">{index + 1}</span>
                    {index === 0 ? 'First city' : `City ${index + 1}`}
                  </label>
                  <div className="searchable-city-dropdown">
                    <input
                      className="city-search-input"
                      type="text"
                      value={row.citySearch}
                      onChange={(e) => updateCitySearch(row.id, e.target.value)}
                      onFocus={() => openCityDropdown(row.id)}
                      onKeyDown={(e) => handleKeyDown(e, row.id)}
                      placeholder={citiesLoading ? 'Loading cities...' : 'Search or select city...'}
                      disabled={loading || citiesLoading || row.loading}
                    />
                    <button
                      type="button"
                      className="city-dropdown-arrow"
                      tabIndex={-1}
                      disabled={loading || citiesLoading || row.loading}
                      onMouseDown={(e) => {
                        e.preventDefault();
                        updateRow(row.id, { cityOpen: !row.cityOpen });
                      }}
                    >
                      <svg width="12" height="8" viewBox="0 0 12 8" fill="none">
                        <path d={row.cityOpen ? 'M1 7l5-5 5 5' : 'M1 1l5 5 5-5'} stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
                      </svg>
                    </button>
                    {row.cityOpen && filteredCities.length > 0 && (
                      <div className="city-dropdown-list" role="listbox">
                        {filteredCities.map((city) => (
                          <button
                            key={city}
                            type="button"
                            className={`city-dropdown-option${city === row.city ? ' selected' : ''}`}
                            onMouseDown={(e) => {
                              e.preventDefault();
                              selectCity(row.id, city);
                            }}
                          >
                            {city}
                          </button>
                        ))}
                      </div>
                    )}
                    {row.cityOpen && !citiesLoading && filteredCities.length === 0 && (
                      <div className="city-dropdown-list empty">No matching cities</div>
                    )}
                  </div>
                </div>

                <div className="city-picker-field">
                  <label className="city-picker-label">
                    <span className="step-num">D</span>
                    Duration
                  </label>
                  <select
                    className="city-picker-select"
                    value={row.optionId}
                    onChange={(e) => updateDuration(row.id, e.target.value)}
                    disabled={loading || row.loading || !row.city || row.options.length === 0}
                  >
                    <option value="">
                      {row.loading
                        ? 'Loading durations...'
                        : row.city
                          ? 'Select a duration...'
                          : 'Pick city first'}
                    </option>
                    {row.options.map((option) => (
                      <option key={`${option.id}-${option.duration}`} value={option.id}>
                        {option.duration}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="city-picker-actions">
                  <button
                    type="button"
                    className="picker-btn picker-plus"
                    onClick={() => addRow(row.id)}
                    disabled={loading}
                    title="Add row after this"
                  >
                    +
                  </button>
                  <button
                    type="button"
                    className="picker-btn picker-remove"
                    onClick={() => removeRow(row.id)}
                    disabled={loading || rows.length === 1}
                    title="Remove"
                  >
                    x
                  </button>
                </div>

                {row.error && <div className="inline-note error">{row.error}</div>}

                {row.optionId && selectedOption && (
                  <div className="itinerary-summary">
                    <div className="itinerary-summary-head">
                      <strong>{formatRowLabel(row)}</strong>
                      <span>{selectedOption.description}</span>
                    </div>
                    <div className="itinerary-summary-body">
                      This row will be sent to the route engine together with the extracted locations from the description.
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        <div className="city-tags">
          {selectedCityKeys.map((city, i) => (
            <span key={`${city}-${i}`} className="city-tag">
              <span className="tag-num">{i + 1}</span>
              {city}
            </span>
          ))}
        </div>
      </div>

      <button
        className="btn-submit"
        onClick={handleSubmit}
        disabled={!canSubmit || loading}
      >
        {loading ? 'Calculating...' : `Find Route from DB Rows (${selectedCityKeys.length} cities)`}
      </button>

      {!canSubmit && (
        <p className="hint">Choose a city, then a duration, so we can read the matching description from the database.</p>
      )}
    </div>
  );
}
