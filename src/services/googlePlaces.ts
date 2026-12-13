import { getCategoryDef } from '../config/categories';
import type {
  BusinessCategoryId,
  OpeningStatus,
  PlacePhoto,
  PlaceResult,
} from '../types/business';
import {
  calculateDistanceMeters,
  formatTravelDuration,
} from '../utils/distance';
import { ServiceRequestError } from './googleGeocoding';

interface OverpassElement {
  type: 'node' | 'way' | 'relation';
  id: number;
  lat?: number;
  lon?: number;
  center?: {
    lat: number;
    lon: number;
  };
  tags?: Record<string, string>;
}

interface OverpassResponse {
  elements?: OverpassElement[];
  remark?: string;
  error?: string;
}

export interface DrivingTravelInfo {
  durationText: string;
  roadDistanceText: string | null;
}

const OVERPASS_ENDPOINTS = [
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

const resultsCache = new Map<string, { timestamp: number; places: PlaceResult[] }>();
const travelCache = new Map<string, DrivingTravelInfo | null>();
const CACHE_TTL_MS = 120_000;

export function buildPlacePhotoUrl(
  photoName: string,
  maxWidthPx = 800,
): string | null {
  if (!photoName) return null;
  if (photoName.startsWith('http://') || photoName.startsWith('https://')) {
    return photoName;
  }
  if (photoName.startsWith('File:')) {
    return `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(
      photoName.replace(/^File:/, ''),
    )}?width=${maxWidthPx}`;
  }
  return null;
}

export async function fetchPlacePhotosById(
  _placeId: string,
  _signal?: AbortSignal,
): Promise<PlacePhoto[]> {
  // OpenStreetMap tags are already extracted in fetchNearbyPlaces (no hidden paid call).
  return [];
}

function escapeOverpassRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\"]/g, '\\$&');
}

function buildOverpassQuery(
  lat: number,
  lon: number,
  radiusMeters: number,
  categoryId: BusinessCategoryId,
  keyword: string,
): string {
  const r = Math.min(25000, Math.max(100, Math.round(radiusMeters)));
  const around = `(around:${r},${lat},${lon})`;
  const trimmedKeyword = keyword.trim();

  if (trimmedKeyword) {
    const safeRegex = escapeOverpassRegex(trimmedKeyword);
    return `[out:json][timeout:12];(nwr["name"~"${safeRegex}",i]${around};nwr["shop"~"${safeRegex}",i]${around};nwr["amenity"~"${safeRegex}",i]${around};);out center tags 40;`;
  }

  let statements: string[] = [];
  switch (categoryId) {
    case 'restaurant':
      statements = [
        `nwr["amenity"~"^(restaurant|fast_food|food_court|dhaba)$"]${around};`,
      ];
      break;
    case 'cafe':
      statements = [
        `nwr["amenity"~"^(cafe|ice_cream|juice_bar)$"]${around};`,
        `nwr["shop"~"^(bakery|coffee|pastry|tea|confectionery)$"]${around};`,
      ];
      break;
    case 'grocery':
      statements = [
        `nwr["shop"~"^(supermarket|convenience|greengrocer|grocery|general|department_store)$"]${around};`,
      ];
      break;
    case 'mobile':
      statements = [
        `nwr["shop"~"^(mobile_phone|electronics|computer|radiotechnics|telecommunication)$"]${around};`,
      ];
      break;
    case 'pharmacy':
      statements = [
        `nwr["amenity"~"^(pharmacy|chemist)$"]${around};`,
        `nwr["shop"~"^(chemist|medical_supply)$"]${around};`,
      ];
      break;
    case 'mall':
      statements = [
        `nwr["shop"~"^(mall|department_store|shopping_centre)$"]${around};`,
      ];
      break;
    case 'hospital':
      statements = [
        `nwr["amenity"~"^(hospital|clinic|doctors|dentist|nursing_home)$"]${around};`,
        `nwr["healthcare"]${around};`,
      ];
      break;
    case 'school':
      statements = [`nwr["amenity"~"^(school|kindergarten)$"]${around};`];
      break;
    case 'college':
      statements = [`nwr["amenity"~"^(college|university)$"]${around};`];
      break;
    case 'railway':
      statements = [
        `nwr["railway"~"^(station|halt)$"]${around};`,
        `nwr["public_transport"="station"]["train"="yes"]${around};`,
      ];
      break;
    case 'airport':
      statements = [`nwr["aeroway"~"^(aerodrome|terminal)$"]${around};`];
      break;
    case 'temple':
      statements = [`nwr["amenity"="place_of_worship"]${around};`];
      break;
    case 'other':
      statements = [
        `nwr["amenity"~"^(bank|atm|fuel|post_office)$"]${around};`,
        `nwr["shop"~"^(clothes|books|hardware|hairdresser|beauty|jewelry|optician|stationery|shoes)$"]${around};`,
      ];
      break;
    case 'all':
    default:
      statements = [
        `nwr["amenity"~"^(restaurant|cafe|fast_food|pharmacy|hospital|clinic|school|college|university|place_of_worship|bank|fuel)$"]${around};`,
        `nwr["shop"~"^(supermarket|convenience|grocery|mobile_phone|electronics|mall|department_store|bakery|clothes|books|hardware)$"]${around};`,
        `nwr["railway"~"^(station|halt)$"]${around};`,
        `nwr["aeroway"="aerodrome"]${around};`,
      ];
      break;
  }

  return `[out:json][timeout:12];(${statements.join('')});out center tags 60;`;
}

function mapOsmTagsToCategory(
  tags: Record<string, string>,
  requestedCategory: BusinessCategoryId,
): Exclude<BusinessCategoryId, 'all'> {
  const amenity = (tags.amenity || '').toLowerCase();
  const shop = (tags.shop || '').toLowerCase();
  const railway = (tags.railway || '').toLowerCase();
  const aeroway = (tags.aeroway || '').toLowerCase();
  const healthcare = (tags.healthcare || '').toLowerCase();

  if (aeroway === 'aerodrome' || aeroway === 'terminal') return 'airport';
  if (railway === 'station' || railway === 'halt') return 'railway';
  if (amenity === 'place_of_worship') return 'temple';
  if (
    amenity === 'hospital' ||
    amenity === 'clinic' ||
    amenity === 'doctors' ||
    amenity === 'nursing_home' ||
    Boolean(healthcare)
  ) {
    return 'hospital';
  }
  if (amenity === 'college' || amenity === 'university') return 'college';
  if (amenity === 'school' || amenity === 'kindergarten') return 'school';
  if (amenity === 'pharmacy' || shop === 'chemist' || shop === 'medical_supply') {
    return 'pharmacy';
  }
  if (
    shop === 'mobile_phone' ||
    shop === 'electronics' ||
    shop === 'computer' ||
    shop === 'telecommunication'
  ) {
    return 'mobile';
  }
  if (shop === 'mall' || shop === 'shopping_centre') return 'mall';
  if (
    shop === 'supermarket' ||
    shop === 'convenience' ||
    shop === 'greengrocer' ||
    shop === 'grocery' ||
    shop === 'general' ||
    shop === 'department_store'
  ) {
    return 'grocery';
  }
  if (
    amenity === 'cafe' ||
    amenity === 'ice_cream' ||
    amenity === 'juice_bar' ||
    shop === 'bakery' ||
    shop === 'coffee' ||
    shop === 'pastry' ||
    shop === 'tea' ||
    shop === 'confectionery'
  ) {
    return 'cafe';
  }
  if (
    amenity === 'restaurant' ||
    amenity === 'fast_food' ||
    amenity === 'food_court' ||
    amenity === 'dhaba'
  ) {
    return 'restaurant';
  }

  return requestedCategory === 'all' ? 'other' : requestedCategory;
}

function buildOsmAddress(tags: Record<string, string>): string | null {
  const full = tags['addr:full'];
  if (full) return full;

  const streetParts = [
    tags['addr:housenumber'],
    tags['addr:street'] || tags['addr:road'] || tags['addr:place'],
  ].filter(Boolean);

  const areaParts = [
    tags['addr:suburb'] || tags['addr:neighbourhood'],
    tags['addr:city'] || tags['addr:town'] || tags['addr:village'],
    tags['addr:district'] || tags['addr:state'],
    tags['addr:postcode'],
  ].filter(Boolean);

  const combined = [streetParts.join(' '), ...areaParts].filter(Boolean);
  return combined.length > 0 ? combined.join(', ') : null;
}

function buildOsmOpeningStatus(tags: Record<string, string>): OpeningStatus {
  const raw = tags.opening_hours?.trim();
  if (!raw) {
    return {
      state: 'unknown',
      label: 'Not available',
      rawHours: null,
      weekdayHours: [],
    };
  }

  if (/^24\/7$/i.test(raw)) {
    return {
      state: 'open',
      label: 'Open 24/7',
      rawHours: '24/7',
      weekdayHours: ['Open 24 hours daily'],
    };
  }

  return {
    state: 'unknown',
    label: 'Hours listed',
    rawHours: raw,
    weekdayHours: [raw],
  };
}

function extractOsmPhotos(tags: Record<string, string>): PlacePhoto[] {
  const photos: PlacePhoto[] = [];
  const imageUrl = tags.image?.trim();
  if (
    imageUrl &&
    (imageUrl.startsWith('https://') || imageUrl.startsWith('http://'))
  ) {
    photos.push({
      name: imageUrl,
      attribution: 'OpenStreetMap contributor',
    });
  }
  const commons = tags.wikimedia_commons?.trim();
  if (commons && commons.startsWith('File:')) {
    photos.push({
      name: commons,
      attribution: 'Wikimedia Commons',
    });
  }
  return photos;
}

function parseOptionalBooleanTag(value: string | undefined): string | null {
  if (!value) return null;
  if (value === 'yes' || value === 'designated') return 'Yes';
  if (value === 'no') return 'No';
  return value;
}

function buildDirectionsUrl(lat: number, lon: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(
    `${lat},${lon}`,
  )}`;
}

export async function fetchNearbyPlaces(params: {
  lat: number;
  lon: number;
  radiusMeters: number;
  categoryId: BusinessCategoryId;
  keyword?: string | null;
  signal?: AbortSignal;
}): Promise<PlaceResult[]> {
  const { lat, lon, radiusMeters, categoryId, keyword, signal } = params;
  const trimmedKeyword = keyword?.trim() || '';
  const clampedRadius = Math.min(25000, Math.max(100, Math.round(radiusMeters)));
  const cacheKey = `${lat.toFixed(4)}:${lon.toFixed(4)}:${clampedRadius}:${categoryId}:${trimmedKeyword.toLowerCase()}`;

  const cached = resultsCache.get(cacheKey);
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return cached.places;
  }

  const query = buildOverpassQuery(
    lat,
    lon,
    clampedRadius,
    categoryId,
    trimmedKeyword,
  );
  const body = `data=${encodeURIComponent(query)}`;

  let lastError: ServiceRequestError | null = null;
  let elements: OverpassElement[] | null = null;

  for (const endpoint of OVERPASS_ENDPOINTS) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 11000);
    const onExternalAbort = () => controller.abort();
    if (signal) {
      if (signal.aborted) {
        clearTimeout(timeoutId);
        throw new DOMException('Aborted', 'AbortError');
      }
      signal.addEventListener('abort', onExternalAbort, { once: true });
    }

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          Accept: 'application/json',
        },
        body,
        signal: controller.signal,
      });

      if (response.status === 429) {
        lastError = new ServiceRequestError(
          'OpenStreetMap Overpass service is busy right now. Please wait a moment and retry.',
          'RATE_LIMIT',
        );
        continue;
      }

      if (!response.ok) {
        lastError = new ServiceRequestError(
          `OpenStreetMap Overpass returned HTTP ${response.status}.`,
          'SERVER',
        );
        continue;
      }

      const data = (await response.json()) as OverpassResponse;
      if (data.error) {
        lastError = new ServiceRequestError(data.error, 'RATE_LIMIT');
        continue;
      }
      if (data.remark && /timed out|memory/i.test(data.remark)) {
        lastError = new ServiceRequestError(
          'Overpass query timed out on server. Try a smaller radius.',
          'TIMEOUT',
        );
        continue;
      }

      elements = data.elements ?? [];
      break;
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        if (signal?.aborted) throw err;
        lastError = new ServiceRequestError(
          'OpenStreetMap places lookup timed out. Please retry or try a smaller radius.',
          'TIMEOUT',
        );
      } else {
        lastError = new ServiceRequestError(
          'Unable to reach OpenStreetMap Overpass API. Check your connection and retry.',
          'NETWORK',
        );
      }
    } finally {
      clearTimeout(timeoutId);
      signal?.removeEventListener('abort', onExternalAbort);
    }
  }

  if (elements === null) {
    throw (
      lastError ??
      new ServiceRequestError(
        'OpenStreetMap Overpass service could not return listings. Please retry.',
        'SERVER',
      )
    );
  }

  const seenIds = new Set<string>();
  const places: PlaceResult[] = [];

  for (const el of elements) {
    const tags = el.tags ?? {};
    const name = (tags.name || tags['name:en'] || tags.brand || '').trim();
    const elLat = el.lat ?? el.center?.lat;
    const elLon = el.lon ?? el.center?.lon;
    if (!name || elLat === undefined || elLon === undefined) continue;

    const uid = `osm-${el.type}-${el.id}`;
    if (seenIds.has(uid)) continue;
    seenIds.add(uid);

    const mappedCat = mapOsmTagsToCategory(tags, categoryId);
    const catDef = getCategoryDef(mappedCat);
    const rawTag = (
      tags.amenity ||
      tags.shop ||
      tags.healthcare ||
      tags.railway ||
      tags.aeroway ||
      catDef.shortLabel
    ).replace(/_/g, ' ');

    places.push({
      id: uid,
      name,
      isUnnamed: false,
      categoryId: mappedCat,
      categoryLabel: catDef.label,
      rawCategoryTag: rawTag,
      lat: elLat,
      lon: elLon,
      distanceMeters: calculateDistanceMeters(lat, lon, elLat, elLon),
      address: buildOsmAddress(tags),
      openingStatus: buildOsmOpeningStatus(tags),
      rating: null,
      ratingCount: null,
      phone: tags.phone || tags['contact:phone'] || tags['contact:mobile'] || null,
      website: tags.website || tags['contact:website'] || null,
      photos: extractOsmPhotos(tags),
      established: tags.start_date || null,
      cuisine: tags.cuisine ? tags.cuisine.replace(/;/g, ', ') : null,
      brand: tags.brand || null,
      wheelchair: parseOptionalBooleanTag(tags.wheelchair),
      takeaway: parseOptionalBooleanTag(tags.takeaway),
      delivery: parseOptionalBooleanTag(tags.delivery),
      sourceUrl: `https://www.openstreetmap.org/${el.type}/${el.id}`,
      googleMapsUrl: buildDirectionsUrl(elLat, elLon),
    });
  }

  places.sort((a, b) => a.distanceMeters - b.distanceMeters);
  resultsCache.set(cacheKey, { timestamp: Date.now(), places });
  return places;
}

/**
 * Fetches optional driving travel time via the keyless public OSRM router.
 * Returns null gracefully if unavailable.
 */
export async function fetchDrivingTravelTime(
  originLat: number,
  originLon: number,
  destLat: number,
  destLon: number,
): Promise<DrivingTravelInfo | null> {
  const key = `${originLat.toFixed(4)},${originLon.toFixed(4)}->${destLat.toFixed(4)},${destLon.toFixed(4)}`;
  if (travelCache.has(key)) {
    return travelCache.get(key) ?? null;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${originLon},${originLat};${destLon},${destLat}?overview=false`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) {
      travelCache.set(key, null);
      return null;
    }
    const data = (await res.json()) as {
      code?: string;
      routes?: Array<{ duration?: number; distance?: number }>;
    };
    const route = data.routes?.[0];
    if (data.code !== 'Ok' || !route?.duration) {
      travelCache.set(key, null);
      return null;
    }

    const info: DrivingTravelInfo = {
      durationText: formatTravelDuration(route.duration),
      roadDistanceText: route.distance
        ? route.distance < 1000
          ? `${Math.round(route.distance)} m`
          : `${Number((route.distance / 1000).toFixed(1))} km`
        : null,
    };
    travelCache.set(key, info);
    return info;
  } catch {
    travelCache.set(key, null);
    return null;
  } finally {
    clearTimeout(timer);
  }
}
