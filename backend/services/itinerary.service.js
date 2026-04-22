const NodeCache = require('node-cache');
const { getPool, sql } = require('../config/db');

const cache = new NodeCache({ stdTTL: 600 });

function normalizeText(value) {
  return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : '';
}

function normalizeCity(value) {
  const text = normalizeText(value);
  if (!text) return '';
  return text
    .split(' ')
    .map((word) => {
      if (!word) return word;
      return word[0].toUpperCase() + word.slice(1).toLowerCase();
    })
    .join(' ');
}

function parseStartDay(duration) {
  const text = normalizeText(duration);
  if (!text) return 999;
  const match = text.match(/Day\s*(\d+)/i);
  return match ? Number(match[1]) : 999;
}

function parseEndDay(duration) {
  const text = normalizeText(duration);
  if (!text) return 999;
  const match = text.match(/Day\s*(\d+)\s*-\s*Day\s*(\d+)/i);
  if (match) return Number(match[2]);
  return parseStartDay(text);
}

function formatItineraryRow(row) {
  return {
    id: row.Id,
    packageId: row.PackageId,
    city: normalizeCity(row.City),
    duration: normalizeText(row.Duration),
    description: normalizeText(row.Description),
    isActive: Number(row.IsActive) === 1,
    createdBy: normalizeText(row.CreatedBy),
    createdDate: row.CreatedDate || null,
    updatedBy: normalizeText(row.UpdatedBy),
    updatedDate: row.UpdatedDate || null,
    startDay: parseStartDay(row.Duration),
    endDay: parseEndDay(row.Duration),
  };
}

async function getItineraryCities() {
  const cached = cache.get('cities');
  if (cached) return cached;

  const pool = await getPool();
  const result = await pool.request().query(`
    SELECT DISTINCT LTRIM(RTRIM(City)) AS City
    FROM tbl_Itn_CitiesAndDuration
    WHERE IsActive = 1
      AND City IS NOT NULL
      AND LTRIM(RTRIM(City)) <> ''
    ORDER BY LTRIM(RTRIM(City))
  `);

  const cities = result.recordset
    .map((row) => normalizeCity(row.City))
    .filter(Boolean);

  cache.set('cities', cities);
  return cities;
}

async function getItineraryDurations(city) {
  const normalizedCity = normalizeText(city);
  if (!normalizedCity) return [];

  const cacheKey = `durations:${normalizedCity.toLowerCase()}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  const pool = await getPool();
  const request = pool.request();
  request.input('city', sql.VarChar(250), normalizedCity);

  const result = await request.query(`
    SELECT Id, PackageId, City, Duration, Description, IsActive, CreatedBy, CreatedDate, UpdatedBy, UpdatedDate
    FROM tbl_Itn_CitiesAndDuration
    WHERE IsActive = 1
      AND LOWER(LTRIM(RTRIM(City))) = LOWER(LTRIM(RTRIM(@city)))
    ORDER BY PackageId, Id
  `);

  const rows = result.recordset.map(formatItineraryRow);
  cache.set(cacheKey, rows);
  return rows;
}

function invalidateCache() {
  cache.flushAll();
}

module.exports = {
  getItineraryCities,
  getItineraryDurations,
  invalidateCache,
};
