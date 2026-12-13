import { ENV_CONFIG } from '../config/env';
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

interface GoogleAddressComponent {
  long_name: string;
  short_name: string;
  types: string[];
}

interface GoogleGeocodeResult {
  place_id: string;
  formatted_address: string;
  address_components: GoogleAddressComponent[];
  geometry: {
    location: {
      lat: number;
      lng: number;
    };
  };
  types: string[];
}

interface GoogleGeocodeResponse {
  status: string;
  error_message?: string;
  results: GoogleGeocodeResult[];
}

const INDIAN_PIN_REGEX = /^[1-9]\d{5}$/;
const NON_PIN_NUMERIC_REGEX = /^\d{1,5}$|^\d{7,}$/;
const ADMIN_CODE_REGEX = /^[A-Za-z]{1,4}[-\s]?\d{1,4}$/;

const geocodeCache = new Map<string, LocationSuggestion[]>();
const reverseCache = new Map<string, LocationPoint>();
let geocodingUnavailable = false;

function ensureApiKey(): string {
  if (!ENV_CONFIG.googleMapsApiKey) {
    throw new ServiceRequestError(
      'Google Maps API key is not configured. Add VITE_GOOGLE_MAPS_API_KEY to .env.local and restart the dev server.',
      'MISSING_KEY',
    );
  }
  return ENV_CONFIG.googleMapsApiKey;
}

function getComponent(
  components: GoogleAddressComponent[],
  type: string,
): string | null {
  return components.find((c) => c.types.includes(type))?.long_name ?? null;
}

function buildLocationLabel(result: GoogleGeocodeResult, isPinQuery: boolean): string {
  const comps = result.address_components ?? [];
  const sublocality =
    getComponent(comps, 'sublocality_level_1') ||
    getComponent(comps, 'sublocality');
  const locality = getComponent(comps, 'locality');
  const district = getComponent(comps, 'administrative_area_level_2');
  const state = getComponent(comps, 'administrative_area_level_1');
  const postal = getComponent(comps, 'postal_code');

  const parts: string[] = [];
  if (sublocality && sublocality !== locality) parts.push(sublocality);
  if (locality) parts.push(locality);
  if (district && district !== locality) parts.push(district);
  if (state && parts.length < 2) parts.push(state);
  if (isPinQuery && postal) parts.push(postal);

  if (parts.length > 0) {
    return parts.join(', ');
  }

  return result.formatted_address.split(',').slice(0, 2).join(',').trim() || result.formatted_address;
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

async function fetchGeocodeJson(
  params: URLSearchParams,
  signal?: AbortSignal,
): Promise<GoogleGeocodeResponse> {
  const key = ensureApiKey();
  params.set('key', key);

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 10000);

  const onExternalAbort = () => controller.abort();
  if (signal) {
    if (signal.aborted) {
      clearTimeout(timeoutId);
      throw new DOMException('Aborted', 'AbortError');
    }
    signal.addEventListener('abort', onExternalAbort, { once: true });
  }

  try {
    const url = `https://maps.googleapis.com/maps/api/geocode/json?${params.toString()}`;
    const response = await fetch(url, { signal: controller.signal });

    if (!response.ok) {
      throw new ServiceRequestError(
        `Google Geocoding API returned HTTP ${response.status}.`,
        'SERVER',
      );
    }

    const data = (await response.json()) as GoogleGeocodeResponse;

    if (data.status === 'REQUEST_DENIED') {
      throw new ServiceRequestError(
        data.error_message ||
          'Google Geocoding API request was denied. Ensure Geocoding API is enabled for your key.',
        'AUTH',
      );
    }
    if (data.status === 'OVER_QUERY_LIMIT' || data.status === 'OVER_DAILY_LIMIT') {
      throw new ServiceRequestError(
        'Google Geocoding quota or rate limit reached. Please wait and try again.',
        'RATE_LIMIT',
      );
    }
    if (data.status !== 'OK' && data.status !== 'ZERO_RESULTS') {
      throw new ServiceRequestError(
        data.error_message || `Geocoding failed (${data.status}).`,
        'SERVER',
      );
    }

    return data;
  } catch (err) {
    if (err instanceof ServiceRequestError) throw err;
    if (err instanceof DOMException && err.name === 'AbortError') {
      if (signal?.aborted) throw err;
      throw new ServiceRequestError(
        'Location lookup timed out. Check your connection and try again.',
        'TIMEOUT',
      );
    }
    throw new ServiceRequestError(
      'Unable to reach Google Geocoding API. Check your internet connection.',
      'NETWORK',
    );
  } finally {
    clearTimeout(timeoutId);
    signal?.removeEventListener('abort', onExternalAbort);
  }
}

interface PlacesTextSearchResponse {
  places?: Array<{
    id: string;
    displayName?: { text?: string };
    formattedAddress?: string;
    location?: { latitude: number; longitude: number };
    types?: string[];
  }>;
  error?: { message?: string };
}

async function searchPlacesTextFallback(
  query: string,
  isPin: boolean,
  limit: number,
  signal?: AbortSignal,
): Promise<LocationSuggestion[]> {
  const key = ensureApiKey();
  const textQuery = isPin ? `${query}, India` : query;

  const response = await fetch('https://places.googleapis.com/v1/places:searchText', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': key,
      'X-Goog-FieldMask':
        'places.id,places.displayName,places.formattedAddress,places.location,places.types',
    },
    body: JSON.stringify({
      textQuery,
      regionCode: 'IN',
      maxResultCount: Math.min(5, Math.max(1, limit)),
    }),
    signal,
  });

  const data = (await response.json()) as PlacesTextSearchResponse;
  if (!response.ok || data.error) {
    throw new ServiceRequestError(
      data.error?.message || `Places Text Search failed with HTTP ${response.status}.`,
      response.status === 401 || response.status === 403 ? 'AUTH' : 'SERVER',
    );
  }

  return (data.places ?? [])
    .filter((p) => p.location)
    .map((p) => {
      const addr = p.formattedAddress || p.displayName?.text || query;
      const addrParts = addr.split(',').map((s) => s.trim()).filter(Boolean);
      const label =
        p.displayName?.text && !isPin
          ? addrParts.length > 1
            ? `${p.displayName.text}, ${addrParts[1]}`
            : p.displayName.text
          : addrParts.slice(0, 2).join(', ') || addr;

      return {
        placeId: p.id,
        lat: p.location!.latitude,
        lon: p.location!.longitude,
        label,
        displayName: addr,
        type: p.types?.[0] || 'place',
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

  const params = new URLSearchParams();
  if (isPin) {
    params.set('components', `postal_code:${trimmed}|country:IN`);
  } else {
    params.set('address', trimmed);
    params.set('region', 'in');
  }

  let suggestions: LocationSuggestion[] = [];
  if (geocodingUnavailable) {
    suggestions = await searchPlacesTextFallback(trimmed, isPin, limit, signal);
  } else {
    try {
      const data = await fetchGeocodeJson(params, signal);
      suggestions = (data.results ?? []).slice(0, limit).map((item) => ({
        placeId: item.place_id,
        lat: item.geometry.location.lat,
        lon: item.geometry.location.lng,
        label: buildLocationLabel(item, isPin),
        displayName: item.formatted_address,
        type: item.types[0] || 'place',
      }));
    } catch (err) {
      // If Geocoding API is denied (e.g., billing/enablement), remember and use Places API (New) Text Search
      if (err instanceof ServiceRequestError && err.code === 'AUTH') {
        geocodingUnavailable = true;
        suggestions = await searchPlacesTextFallback(trimmed, isPin, limit, signal);
      } else {
        throw err;
      }
    }
  }

  geocodeCache.set(cacheKey, suggestions);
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

interface PlacesReverseResponse {
  places?: Array<{
    formattedAddress?: string;
    addressComponents?: Array<{
      longText?: string;
      shortText?: string;
      types?: string[];
    }>;
  }>;
}

async function reverseGeocodeViaPlaces(
  lat: number,
  lon: number,
  signal?: AbortSignal,
): Promise<LocationPoint | null> {
  const key = ensureApiKey();
  const response = await fetch('https://places.googleapis.com/v1/places:searchNearby', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': key,
      'X-Goog-FieldMask': 'places.formattedAddress,places.addressComponents',
    },
    body: JSON.stringify({
      maxResultCount: 1,
      rankPreference: 'DISTANCE',
      locationRestriction: {
        circle: {
          center: { latitude: lat, longitude: lon },
          radius: 3000,
        },
      },
    }),
    signal,
  });

  if (!response.ok) return null;
  const data = (await response.json()) as PlacesReverseResponse;
  const place = data.places?.[0];
  if (!place) return null;

  const comps = place.addressComponents ?? [];
  const getComp = (type: string) =>
    comps.find((c) => c.types?.includes(type))?.longText ?? null;

  const sublocality =
    getComp('sublocality_level_1') || getComp('sublocality');
  const locality = getComp('locality');
  const district = getComp('administrative_area_level_2');
  const state = getComp('administrative_area_level_1');

  const parts: string[] = [];
  if (sublocality && sublocality !== locality) parts.push(sublocality);
  if (locality) parts.push(locality);
  if (district && district !== locality && parts.length < 2) parts.push(district);
  if (state && parts.length < 2) parts.push(state);

  const label =
    parts.join(', ') ||
    place.formattedAddress?.split(',').slice(-3, -1).join(',').trim() ||
    'Current Location';

  return {
    lat,
    lon,
    label,
    displayName: place.formattedAddress || label,
    source: 'geolocation',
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

  if (!geocodingUnavailable) {
    try {
      const params = new URLSearchParams({
        latlng: `${lat},${lon}`,
      });
      const data = await fetchGeocodeJson(params, signal);
      const top = data.results?.[0];
      if (top) {
        const point: LocationPoint = {
          lat,
          lon,
          label: buildLocationLabel(top, false),
          displayName: top.formatted_address,
          source: 'geolocation',
        };
        reverseCache.set(cacheKey, point);
        return point;
      }
    } catch (err) {
      if (err instanceof ServiceRequestError && err.code === 'AUTH') {
        geocodingUnavailable = true;
      }
      // Geocoding API unavailable/denied — try Places API (New) locality lookup below
    }
  }

  try {
    const placesPoint = await reverseGeocodeViaPlaces(lat, lon, signal);
    if (placesPoint) {
      reverseCache.set(cacheKey, placesPoint);
      return placesPoint;
    }
  } catch {
    // Graceful coordinate fallback if Places reverse lookup fails
  }

  return {
    lat,
    lon,
    label: 'Current Location',
    displayName: `${lat.toFixed(4)}, ${lon.toFixed(4)}`,
    source: 'geolocation',
  };
}
