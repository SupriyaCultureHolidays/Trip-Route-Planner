const STOP_WORDS = new Set([
  'the', 'and', 'with', 'from', 'into', 'into', 'via', 'near', 'around', 'about',
  'optional', 'visit', 'visiting', 'tour', 'day', 'days', 'cruise', 'trip',
  'drive', 'transfer', 'hotel', 'stay', 'arrival', 'departure', 'include',
  'includes', 'including', 'explore', 'exploration', 'activities', 'activity',
  'lunch', 'dinner', 'breakfast', 'local', 'guided', 'full', 'half', 'sightseeing',
  'city', 'town', 'island', 'beach', 'river', 'falls', 'sanctuary', 'temple',
  'museum', 'park', 'lake', 'fort', 'hill', 'hills', 'cruise', 'route'
]);

const TRAVEL_HINTS = [
  { pattern: /\bchocolate hills?\b/i, place: 'Chocolate Hills', mappedCity: 'Bohol', confidence: 0.98 },
  { pattern: /\btarsier(s| sanctuary)?\b/i, place: 'Tarsier Sanctuary', mappedCity: 'Bohol', confidence: 0.96 },
  { pattern: /\bloboc river( cruise)?\b/i, place: 'Loboc River', mappedCity: 'Bohol', confidence: 0.95 },
  { pattern: /\bbohol island\b/i, place: 'Bohol Island', mappedCity: 'Bohol', confidence: 0.99 },
  { pattern: /\bpanglao\b/i, place: 'Panglao', mappedCity: 'Bohol', confidence: 0.92 },
  { pattern: /\bcebu city\b/i, place: 'Cebu City', mappedCity: 'Cebu', confidence: 0.95 },
  { pattern: /\bmoalboal\b/i, place: 'Moalboal', mappedCity: 'Cebu', confidence: 0.94 },
  { pattern: /\boslob\b/i, place: 'Oslob', mappedCity: 'Cebu', confidence: 0.94 },
  { pattern: /\bkawasan falls?\b/i, place: 'Kawasan Falls', mappedCity: 'Cebu', confidence: 0.97 },
  { pattern: /\bmagellan'?s cross\b/i, place: "Magellan's Cross", mappedCity: 'Cebu City', confidence: 0.96 },
  { pattern: /\bboracay\b/i, place: 'Boracay', mappedCity: 'Boracay', confidence: 0.98 },
  { pattern: /\bwhite beach\b/i, place: 'White Beach', mappedCity: 'Boracay', confidence: 0.9 },
  { pattern: /\bpalawan\b/i, place: 'Palawan', mappedCity: 'Puerto Princesa', confidence: 0.9 },
  { pattern: /\bell nido\b/i, place: 'El Nido', mappedCity: 'Palawan', confidence: 0.93 },
  { pattern: /\bpuerto princesa\b/i, place: 'Puerto Princesa', mappedCity: 'Puerto Princesa', confidence: 0.98 },
  { pattern: /\bchennai\b/i, place: 'Chennai', mappedCity: 'Chennai', confidence: 0.99 },
  { pattern: /\bgoa\b/i, place: 'Goa', mappedCity: 'Goa', confidence: 0.99 },
  { pattern: /\bjaipur\b/i, place: 'Jaipur', mappedCity: 'Jaipur', confidence: 0.99 },
  { pattern: /\budaipur\b/i, place: 'Udaipur', mappedCity: 'Udaipur', confidence: 0.99 },
  { pattern: /\bmysore\b/i, place: 'Mysore', mappedCity: 'Mysore', confidence: 0.98 },
  { pattern: /\bmunnar\b/i, place: 'Munnar', mappedCity: 'Munnar', confidence: 0.98 },
  { pattern: /\bkodaikanal\b/i, place: 'Kodaikanal', mappedCity: 'Kodaikanal', confidence: 0.98 },
  { pattern: /\booty\b/i, place: 'Ooty', mappedCity: 'Ooty', confidence: 0.98 },
  { pattern: /\bdelhi\b/i, place: 'Delhi', mappedCity: 'Delhi', confidence: 0.99 },
  { pattern: /\bmumbai\b/i, place: 'Mumbai', mappedCity: 'Mumbai', confidence: 0.99 },
  { pattern: /\bhyderabad\b/i, place: 'Hyderabad', mappedCity: 'Hyderabad', confidence: 0.99 },
];

const GENERIC_POI_RE = /\b(?:falls?|beach|river|lake|peak|hill|hills|fort|temple|sanctuary|island|market|museum|park|cruise|cave|garden|viewpoint|village|city|church|mosque|palace)\b/i;

function compactSpaces(value) {
  return String(value || '').replace(/\s+/g, ' ').trim();
}

function titleCase(value) {
  return compactSpaces(value)
    .split(' ')
    .map((word) => {
      if (!word) return word;
      return word[0].toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(' ');
}

function normalizeFragment(fragment) {
  return compactSpaces(fragment)
    .replace(/^[\-\u2022:]+/, '')
    .replace(/^(optional|visit|visiting|explore|exploration|tour|sightseeing|day\s*\d+)\s+/i, '')
    .replace(/\b(cruise|tour|trip|drive|stop|touring|sightseeing|waterfront|dinner|lunch|breakfast|coastal|short)\b$/i, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function addUnique(result, seen, entry) {
  const key = entry.place.toLowerCase();
  if (seen.has(key)) return;
  seen.add(key);
  result.push(entry);
}

function extractPlaceMentionsFromText(text) {
  const source = compactSpaces(text);
  if (!source) return [];

  const result = [];
  const seen = new Set();

  for (const hint of TRAVEL_HINTS) {
    if (hint.pattern.test(source)) {
      addUnique(result, seen, {
        place: hint.place,
        mappedCity: hint.mappedCity || '',
        confidence: hint.confidence,
        source: 'knowledge-base',
        rawText: source,
      });
    }
  }

  const fragments = source
    .split(/(?:,|;|\/|\||\n| and | or | then | after | before )/i)
    .map(normalizeFragment)
    .filter(Boolean);

  for (const fragment of fragments) {
    const lower = fragment.toLowerCase();
    if (fragment.length < 3) continue;
    if (STOP_WORDS.has(lower)) continue;
    if (!GENERIC_POI_RE.test(fragment) && !/[A-Z][a-z]/.test(fragment)) continue;

    const tokens = lower.split(' ').filter(Boolean);
    if (tokens.length > 7) continue;
    if (tokens.every((token) => STOP_WORDS.has(token))) continue;

    addUnique(result, seen, {
      place: titleCase(fragment),
      mappedCity: '',
      confidence: 0.52,
      source: 'heuristic',
      rawText: source,
    });
  }

  return result;
}

function extractPlaceMentionsFromSources(sources = []) {
  const result = [];
  const seen = new Set();

  for (const source of sources) {
    for (const entry of extractPlaceMentionsFromText(source)) {
      addUnique(result, seen, entry);
    }
  }

  return result;
}

function collectTextSources(payload = {}) {
  const sources = [];

  if (typeof payload.itineraryText === 'string') {
    sources.push(payload.itineraryText);
  }

  if (Array.isArray(payload.items)) {
    for (const item of payload.items) {
      if (!item || typeof item !== 'object') continue;
      const bits = [
        item.description,
        item.Description,
        item.note,
        item.Note,
        item.duration,
        item.Duration,
        item.city,
        item.City,
      ].filter((value) => typeof value === 'string' && value.trim().length > 0);
      if (bits.length > 0) {
        sources.push(bits.join(' '));
      }
    }
  }

  if (Array.isArray(payload.descriptions)) {
    for (const item of payload.descriptions) {
      if (typeof item === 'string') {
        sources.push(item);
        continue;
      }

      if (item && typeof item === 'object') {
        const bits = [
          item.description,
          item.Description,
          item.note,
          item.Note,
          item.text,
          item.Text,
        ].filter((value) => typeof value === 'string' && value.trim().length > 0);
        sources.push(bits.join(' '));
      }
    }
  }

  if (Array.isArray(payload.days)) {
    for (const day of payload.days) {
      if (!day || typeof day !== 'object') continue;
      const bits = [
        day.description,
        day.Description,
        day.note,
        day.Note,
        day.duration,
        day.Duration,
        day.location,
        day.city,
      ].filter((value) => typeof value === 'string' && value.trim().length > 0);
      if (bits.length > 0) sources.push(bits.join(' '));
    }
  }

  return sources.filter((source) => typeof source === 'string' && source.trim().length > 0);
}

module.exports = {
  collectTextSources,
  extractPlaceMentionsFromSources,
  extractPlaceMentionsFromText,
  normalizeFragment,
  titleCase,
};
