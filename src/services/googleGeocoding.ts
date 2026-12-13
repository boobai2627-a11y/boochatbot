import type { LocationPoint, LocationSuggestion } from '../types/business';

export class ServiceRequestError extends Error {
  readonly code:
    | 'MISSING_KEY'
    | 'AUTH'
    | 'RATE_LIMIT'
    | 'TIMEOUT'
    | 'NETWORK'
    | 'NOT_FOUND'
    | 'INVALID_INPUT'
    | 'SERVER';

  constructor(
    message: string,
    code:
      | 'MISSING_KEY'
      | 'AUTH'
      | 'RATE_LIMIT'
      | 'TIMEOUT'
      | 'NETWORK'
      | 'NOT_FOUND'
      | 'INVALID_INPUT'
      | 'SERVER',
  ) {
    super(message);
    this.name = 'ServiceRequestError';
    this.code = code;
  }
}

interface NominatimAddress {
  suburb?: string;
  neighbourhood?: string;
  quarter?: string;
  village?: string;
  town?: string;
  city?: string;
  city_district?: string;
  state_district?: string;
  county?: string;
  state?: string;
  postcode?: string;
  country?: string;
}

interface NominatimItem {
  place_id: number | string;
  lat: string;
  lon: string;
  display_name: string;
  type?: string;
  class?: string;
  address?: NominatimAddress;
}

interface PhotonFeature {
  geometry?: {
    coordinates?: [number, number];
  };
  properties?: {
    osm_id?: number;
    name?: string;
    city?: string;
    town?: string;
    village?: string;
    district?: string;
    county?: string;
    state?: string;
    postcode?: string;
    country?: string;
    osm_value?: string;
  };
}

const INDIAN_PIN_REGEX = /^[1-9]\d{5}$/;
const NON_PIN_NUMERIC_REGEX = /^\d{1,5}$|^\d{7,}$/;
const ADMIN_CODE_REGEX = /^[A-Za-z]{1,4}[-\s]?\d{1,4}$/;

const geocodeCache = new Map<string, LocationSuggestion[]>();
const reverseCache = new Map<string, LocationPoint>();

function buildNominatimLabel(
  item: NominatimItem,
  isPinQuery: boolean,
): string {
  const addr = item.address;
  if (addr) {
    const area =
      addr.neighbourhood ||
      addr.suburb ||
      addr.quarter ||
      addr.village ||
      addr.town ||
      addr.city;
    const locality = addr.town || addr.city || addr.village;
    const district = addr.state_district || addr.county || addr.city_district;
    const state = addr.state;
    const parts: string[] = [];

    if (area) parts.push(area);
    if (locality && locality !== area) parts.push(locality);
    if (district && district !== area && district !== locality && parts.length < 2) {
      parts.push(district);
    }
    if (state && parts.length < 2) parts.push(state);
    if (isPinQuery && addr.postcode && !parts.includes(addr.postcode)) {
      parts.push(addr.postcode);
    }
    if (parts.length > 0) {
      return parts.join(', ');
    }
  }

  return (
    item.display_name.split(',').slice(0, 2).join(',').trim() ||
    item.display_name
  );
}

export function validateLocationQuery(rawQuery: string): {
  trimmed: string;
  isIndianPin: boolean;
} {
  const trimmed = rawQuery.trim();
  if (!trimmed) {
    throw new ServiceRequestError(
      'Please enter a town, city, area, landmark, or 6-digit Indian PIN code.',
      'INVALID_INPUT',
    );
  }

  if (INDIAN_PIN_REGEX.test(trimmed)) {
    return { trimmed, isIndianPin: true };
  }

  if (NON_PIN_NUMERIC_REGEX.test(trimmed) || ADMIN_CODE_REGEX.test(trimmed)) {
    throw new ServiceRequestError(
      `"${trimmed}" looks like an administrative or district code rather than a 6-digit Indian PIN code. We cannot guess coordinates from non-PIN codes—please enter a city, town, district name, or a valid 6-digit PIN code.`,
      'INVALID_INPUT',
    );
  }

  return { trimmed, isIndianPin: false };
}

async function fetchJsonWithTimeout<T>(
  url: string,
  timeoutMs: number,
  signal?: AbortSignal,
): Promise<{ ok: boolean; status: number; data: T | null }> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  const onExternalAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) {
      clearTimeout(timeoutId);
      throw new DOMException('Aborted', 'AbortError');
    }
    signal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    const response = await fetch(url, {
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!response.ok) {
      return { ok: false, status: response.status, data: null };
    }
    const data = (await response.json()) as T;
    return { ok: true, status: response.status, data };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      if (signal?.aborted) throw err;
      throw new ServiceRequestError(
        'Location lookup timed out. Check your connection and try again.',
        'TIMEOUT',
      );
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
    signal?.removeEventListener('abort', onExternalAbort);
  }
}

async function searchPhotonFallback(
  query: string,
  limit: number,
  signal?: AbortSignal,
): Promise<LocationSuggestion[]> {
  const params = new URLSearchParams({
    q: query,
    limit: String(limit),
    lang: 'en',
  });
  const res = await fetchJsonWithTimeout<{ features?: PhotonFeature[] }>(
    `https://photon.komoot.io/api/?${params.toString()}`,
    8000,
    signal,
  );
  if (!res.ok || !res.data?.features) return [];

  return res.data.features
    .filter((f) => Array.isArray(f.geometry?.coordinates))
    .map((f, idx) => {
      const [lon, lat] = f.geometry!.coordinates!;
      const p = f.properties ?? {};
      const primary = p.name || p.town || p.city || p.village || query;
      const secondary =
        p.district || p.city || p.county || p.state || p.country || '';
      const label =
        secondary && secondary !== primary ? `${primary}, ${secondary}` : primary;
      const displayParts = [
        p.name,
        p.city || p.town || p.village,
        p.district || p.county,
        p.state,
        p.postcode,
        p.country,
      ].filter((v, i, arr): v is string => Boolean(v) && arr.indexOf(v) === i);

      return {
        placeId: `photon-${p.osm_id ?? idx}-${lat.toFixed(4)}`,
        lat,
        lon,
        label,
        displayName: displayParts.join(', ') || label,
        type: p.osm_value || 'place',
      };
    });
}

export async function searchLocations(
  query: string,
  limit = 5,
  signal?: AbortSignal,
): Promise<LocationSuggestion[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];
  if (NON_PIN_NUMERIC_REGEX.test(trimmed) || ADMIN_CODE_REGEX.test(trimmed)) {
    return [];
  }

  const isPin = INDIAN_PIN_REGEX.test(trimmed);
  const cacheKey = `${trimmed.toLowerCase()}::${limit}`;
  const cached = geocodeCache.get(cacheKey);
  if (cached) return cached;

  const params = new URLSearchParams({
    format: 'jsonv2',
    addressdetails: '1',
    limit: String(limit),
    'accept-language': 'en',
  });

  if (isPin) {
    params.set('postalcode', trimmed);
    params.set('countrycodes', 'in');
  } else {
    params.set('q', trimmed);
  }

  let suggestions: LocationSuggestion[] = [];

  try {
    const nomRes = await fetchJsonWithTimeout<NominatimItem[]>(
      `https://nominatim.openstreetmap.org/search?${params.toString()}`,
      8000,
      signal,
    );

    if (nomRes.ok && Array.isArray(nomRes.data) && nomRes.data.length > 0) {
      suggestions = nomRes.data.slice(0, limit).map((item) => ({
        placeId: String(item.place_id),
        lat: Number(item.lat),
        lon: Number(item.lon),
        label: buildNominatimLabel(item, isPin),
        displayName: item.display_name,
        type: item.type || item.class || 'place',
      }));
    } else if (nomRes.status === 429) {
      suggestions = await searchPhotonFallback(
        isPin ? `${trimmed}, India` : trimmed,
        limit,
        signal,
      );
    } else if (isPin) {
      // Fallback PIN query with country name in free text if structured postalcode returned empty
      suggestions = await searchPhotonFallback(`${trimmed}, India`, limit, signal);
    }
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw err;
    }
    try {
      suggestions = await searchPhotonFallback(
        isPin ? `${trimmed}, India` : trimmed,
        limit,
        signal,
      );
    } catch {
      if (err instanceof ServiceRequestError) throw err;
      throw new ServiceRequestError(
        'Unable to reach OpenStreetMap location search. Check your internet connection.',
        'NETWORK',
      );
    }
  }

  if (suggestions.length > 0) {
    geocodeCache.set(cacheKey, suggestions);
  }
  return suggestions;
}

export async function geocodeLocation(
  query: string,
  signal?: AbortSignal,
): Promise<{
  point: LocationPoint;
  alternatives: LocationSuggestion[];
  isAmbiguous: boolean;
}> {
  const { trimmed, isIndianPin } = validateLocationQuery(query);
  const suggestions = await searchLocations(trimmed, 5, signal);

  if (suggestions.length === 0) {
    throw new ServiceRequestError(
      isIndianPin
        ? `Could not resolve Indian PIN code "${trimmed}". Verify the 6-digit PIN and try again.`
        : `Could not find "${trimmed}". Try adding a district, state, or 6-digit PIN code.`,
      'NOT_FOUND',
    );
  }

  const top = suggestions[0];
  const distinctLabels = new Set(suggestions.map((s) => s.label.toLowerCase()));
  const isAmbiguous = !isIndianPin && distinctLabels.size > 1;

  return {
    point: {
      lat: top.lat,
      lon: top.lon,
      label: top.label,
      displayName: top.displayName,
      source: 'search',
      resolvedPinInfo: isIndianPin
        ? `PIN ${trimmed} resolved to ${top.displayName}`
        : undefined,
    },
    alternatives: suggestions.slice(1),
    isAmbiguous,
  };
}

export async function reverseGeocode(
  lat: number,
  lon: number,
  signal?: AbortSignal,
): Promise<LocationPoint> {
  const cacheKey = `${lat.toFixed(4)},${lon.toFixed(4)}`;
  const cached = reverseCache.get(cacheKey);
  if (cached) return cached;

  try {
    const params = new URLSearchParams({
      format: 'jsonv2',
      lat: String(lat),
      lon: String(lon),
      addressdetails: '1',
      'accept-language': 'en',
    });

    const res = await fetchJsonWithTimeout<NominatimItem>(
      `https://nominatim.openstreetmap.org/reverse?${params.toString()}`,
      8000,
      signal,
    );

    if (res.ok && res.data?.display_name) {
      const point: LocationPoint = {
        lat,
        lon,
        label: buildNominatimLabel(res.data, false),
        displayName: res.data.display_name,
        source: 'geolocation',
      };
      reverseCache.set(cacheKey, point);
      return point;
    }
  } catch {
    // Fall back cleanly to coordinates below
  }

  return {
    lat,
    lon,
    label: 'Current Location',
    displayName: `${lat.toFixed(4)}, ${lon.toFixed(4)}`,
    source: 'geolocation',
  };
}
