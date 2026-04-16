/**
 * Haversine formula — calculates great-circle distance between two lat/lng points (km)
 */
function haversine(coord1, coord2) {
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(coord2.lat - coord1.lat);
  const dLon = toRad(coord2.lon - coord1.lon);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(coord1.lat)) * Math.cos(toRad(coord2.lat)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

/**
 * Approximate coordinates for Indian travel cities.
 * Used as fallback when real geocoding is unavailable.
 */
const CITY_COORDS = {
  Kochi: { lat: 9.9312, lon: 76.2673 },
  Cochin: { lat: 9.9312, lon: 76.2673 },
  Alleppey: { lat: 9.4981, lon: 76.3388 },
  Alappuzha: { lat: 9.4981, lon: 76.3388 },
  Thekkady: { lat: 9.6, lon: 77.17 },
  Munnar: { lat: 10.0889, lon: 77.0595 },
  Kovalam: { lat: 8.4004, lon: 76.9787 },
  Trivandrum: { lat: 8.5241, lon: 76.9366 },
  Thiruvananthapuram: { lat: 8.5241, lon: 76.9366 },
  Varkala: { lat: 8.7379, lon: 76.7163 },
  Thrissur: { lat: 10.5276, lon: 76.2144 },
  Kozhikode: { lat: 11.2588, lon: 75.7804 },
  Calicut: { lat: 11.2588, lon: 75.7804 },
  Wayanad: { lat: 11.6854, lon: 76.132 },
  Kannur: { lat: 11.8745, lon: 75.3704 },
  Kasaragod: { lat: 12.4996, lon: 74.9869 },
  Palakkad: { lat: 10.7867, lon: 76.6548 },
  Malappuram: { lat: 11.0732, lon: 76.0737 },
  Idukki: { lat: 9.9189, lon: 77.1025 },
  Pathanamthitta: { lat: 9.2648, lon: 76.787 },
  Kollam: { lat: 8.8932, lon: 76.6141 },
  Guruvayur: { lat: 10.5944, lon: 76.0412 },
  Kumarakom: { lat: 9.6168, lon: 76.4313 },
  Bekal: { lat: 12.3908, lon: 75.0353 },
  Athirappilly: { lat: 10.2833, lon: 76.5667 },
  Vagamon: { lat: 9.6862, lon: 76.9082 },
  Ponmudi: { lat: 8.7333, lon: 77.0833 },
  Poovar: { lat: 8.3167, lon: 77.0833 },
  Marari: { lat: 9.5833, lon: 76.3 },
  Cherai: { lat: 10.1333, lon: 76.1833 },
  Goa: { lat: 15.2993, lon: 74.124 },
  Mumbai: { lat: 19.076, lon: 72.8777 },
  Delhi: { lat: 28.6139, lon: 77.209 },
  Agra: { lat: 27.1767, lon: 78.0081 },
  Jaipur: { lat: 26.9124, lon: 75.7873 },
  Udaipur: { lat: 24.5854, lon: 73.7125 },
  Jodhpur: { lat: 26.2389, lon: 73.0243 },
  Jaisalmer: { lat: 26.9157, lon: 70.9083 },
  Pushkar: { lat: 26.4899, lon: 74.5511 },
  Ajmer: { lat: 26.4499, lon: 74.6399 },
  Bangalore: { lat: 12.9716, lon: 77.5946 },
  Bengaluru: { lat: 12.9716, lon: 77.5946 },
  Mysore: { lat: 12.2958, lon: 76.6394 },
  Mysuru: { lat: 12.2958, lon: 76.6394 },
  Ooty: { lat: 11.4102, lon: 76.695 },
  Coorg: { lat: 12.3375, lon: 75.8069 },
  Kodagu: { lat: 12.3375, lon: 75.8069 },
  Hampi: { lat: 15.335, lon: 76.46 },
  Chikmagalur: { lat: 13.3161, lon: 75.7720 },
  Chennai: { lat: 13.0827, lon: 80.2707 },
  Madurai: { lat: 9.9252, lon: 78.1198 },
  Pondicherry: { lat: 11.9416, lon: 79.8083 },
  Puducherry: { lat: 11.9416, lon: 79.8083 },
  Rameswaram: { lat: 9.2876, lon: 79.3129 },
  Kanyakumari: { lat: 8.0883, lon: 77.5385 },
  Thanjavur: { lat: 10.787, lon: 79.1378 },
  Mahabalipuram: { lat: 12.6269, lon: 80.1927 },
  Hyderabad: { lat: 17.385, lon: 78.4867 },
  Warangal: { lat: 17.9784, lon: 79.5941 },
  Tirupati: { lat: 13.6288, lon: 79.4192 },
  Vizag: { lat: 17.6868, lon: 83.2185 },
  Visakhapatnam: { lat: 17.6868, lon: 83.2185 },
  Kolkata: { lat: 22.5726, lon: 88.3639 },
  Darjeeling: { lat: 27.0361, lon: 88.2627 },
  Gangtok: { lat: 27.3389, lon: 88.6065 },
  Puri: { lat: 19.8135, lon: 85.8312 },
  Bhubaneswar: { lat: 20.2961, lon: 85.8245 },
  Varanasi: { lat: 25.3176, lon: 82.9739 },
  Lucknow: { lat: 26.8467, lon: 80.9462 },
  Allahabad: { lat: 25.4358, lon: 81.8463 },
  Prayagraj: { lat: 25.4358, lon: 81.8463 },
  Haridwar: { lat: 29.9457, lon: 78.1642 },
  Rishikesh: { lat: 30.0869, lon: 78.2676 },
  Dehradun: { lat: 30.3165, lon: 78.0322 },
  Mussoorie: { lat: 30.4598, lon: 78.0644 },
  Shimla: { lat: 31.1048, lon: 77.1734 },
  Manali: { lat: 32.2396, lon: 77.1887 },
  Dharamshala: { lat: 32.2196, lon: 76.3234 },
  Amritsar: { lat: 31.634, lon: 74.8723 },
  Chandigarh: { lat: 30.7333, lon: 76.7794 },
  Leh: { lat: 34.1526, lon: 77.5771 },
  Srinagar: { lat: 34.0837, lon: 74.7973 },
  Gulmarg: { lat: 34.0484, lon: 74.3805 },
  Pahalgam: { lat: 34.0161, lon: 75.3147 },
  Andaman: { lat: 11.7401, lon: 92.6586 },
  'Port Blair': { lat: 11.6234, lon: 92.7265 },
  Havelock: { lat: 12.0167, lon: 92.9833 },
  Ahmedabad: { lat: 23.0225, lon: 72.5714 },
  Aurangabad: { lat: 19.8762, lon: 75.3433 },
  Kodaikanal: { lat: 10.2381, lon: 77.4892 },
  Ajmer: { lat: 26.4499, lon: 74.6399 },
};

/**
 * Get coordinates for a city (case-insensitive lookup)
 */
function getCityCoords(cityName) {
  const normalized = cityName.trim();
  // Direct match
  if (CITY_COORDS[normalized]) return CITY_COORDS[normalized];
  // Case-insensitive match
  const key = Object.keys(CITY_COORDS).find(
    (k) => k.toLowerCase() === normalized.toLowerCase()
  );
  return key ? CITY_COORDS[key] : null;
}

/**
 * Get distance between two cities in km.
 * Falls back to a default penalty if coordinates are unknown.
 */
function getCityDistance(city1, city2) {
  const c1 = getCityCoords(city1);
  const c2 = getCityCoords(city2);
  if (c1 && c2) return Math.round(haversine(c1, c2));
  return 500; // default penalty for unknown cities
}

/**
 * Build an adjacency graph from ordered city sequences.
 * graph[cityA][cityB] = { distance, frequency }
 *
 * @param {Array<string[]>} routes - Array of ordered city arrays per package
 */
function buildGraph(routes) {
  // graph[from][to] = { distance, frequency }
  const graph = {};

  const addEdge = (from, to) => {
    if (from === to) return;
    if (!graph[from]) graph[from] = {};
    if (!graph[to]) graph[to] = {};

    const dist = getCityDistance(from, to);

    // Undirected: add both directions
    for (const [a, b] of [[from, to], [to, from]]) {
      if (!graph[a][b]) {
        graph[a][b] = { distance: dist, frequency: 0 };
      }
      graph[a][b].frequency += 1;
    }
  };

  for (const route of routes) {
    for (let i = 0; i < route.length - 1; i++) {
      addEdge(route[i], route[i + 1]);
    }
  }

  return graph;
}

module.exports = { buildGraph, getCityDistance, getCityCoords, haversine };
