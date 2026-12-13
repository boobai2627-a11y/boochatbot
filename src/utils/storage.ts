import type {
  LocationPoint,
  PlaceResult,
  RecentSearch,
  ThemeMode,
} from '../types/business';

const FAVORITES_KEY = 'nearme_ai_favorites_v1';
const RECENT_SEARCHES_KEY = 'nearme_ai_recent_searches_v1';
const THEME_KEY = 'nearme_ai_theme_v1';
const LAST_LOCATION_KEY = 'nearme_ai_last_location_v1';
const MAX_RECENT_SEARCHES = 10;

export function loadFavorites(): PlaceResult[] {
  try {
    const raw = localStorage.getItem(FAVORITES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PlaceResult[]) : [];
  } catch {
    return [];
  }
}

export function saveFavorites(favorites: PlaceResult[]): void {
  try {
    localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadRecentSearches(): RecentSearch[] {
  try {
    const raw = localStorage.getItem(RECENT_SEARCHES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as RecentSearch[]) : [];
  } catch {
    return [];
  }
}

export function saveRecentSearches(searches: RecentSearch[]): void {
  try {
    localStorage.setItem(
      RECENT_SEARCHES_KEY,
      JSON.stringify(searches.slice(0, MAX_RECENT_SEARCHES)),
    );
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function addRecentSearchEntry(
  existing: RecentSearch[],
  entry: RecentSearch,
): RecentSearch[] {
  const deduped = existing.filter(
    (item) =>
      !(
        item.location.label.toLowerCase() === entry.location.label.toLowerCase() &&
        item.categoryId === entry.categoryId &&
        item.radiusMeters === entry.radiusMeters
      ),
  );
  const updated = [entry, ...deduped].slice(0, MAX_RECENT_SEARCHES);
  saveRecentSearches(updated);
  return updated;
}

export function loadThemePreference(): ThemeMode {
  try {
    const stored = localStorage.getItem(THEME_KEY);
    if (stored === 'dark' || stored === 'light') {
      return stored;
    }
  } catch {
    // Fallback to dark navy default
  }
  return 'dark';
}

export function saveThemePreference(theme: ThemeMode): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Ignore storage errors
  }
}

export function loadLastLocation(): LocationPoint | null {
  try {
    const raw = localStorage.getItem(LAST_LOCATION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LocationPoint;
    if (
      typeof parsed?.lat === 'number' &&
      typeof parsed?.lon === 'number' &&
      typeof parsed?.label === 'string' &&
      (!parsed.accuracyMeters || parsed.accuracyMeters <= 5000)
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveLastLocation(point: LocationPoint): void {
  if (point.accuracyMeters && point.accuracyMeters > 5000) {
    return;
  }
  try {
    localStorage.setItem(LAST_LOCATION_KEY, JSON.stringify(point));
  } catch {
    // Ignore storage errors
  }
}

export function clearLastLocation(): void {
  try {
    localStorage.removeItem(LAST_LOCATION_KEY);
  } catch {
    // Ignore storage errors
  }
}
