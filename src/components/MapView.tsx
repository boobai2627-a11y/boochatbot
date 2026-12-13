import { AlertTriangle, Crosshair, Loader2, MapPin } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { getCategoryDef } from '../config/categories';
import { loadGoogleMapsApi } from '../services/googleMapsLoader';
import type { LocationPoint, PlaceResult, ThemeMode } from '../types/business';
import { formatDistance } from '../utils/distance';

interface MapViewProps {
  centerLocation: LocationPoint | null;
  radiusMeters: number;
  places: PlaceResult[];
  selectedPlace: PlaceResult | null;
  liveFriendLocation?: {
    label: string;
    lat: number;
    lon: number;
    lastUpdatedAt: number | null;
  } | null;
  theme: ThemeMode;
  onSelectPlace: (place: PlaceResult) => void;
  onOpenDetails: (place: PlaceResult) => void;
}

const DEFAULT_CENTER = { lat: 11.7384, lng: 78.9639 }; // Tamil Nadu / Kallakurichi region fallback

const DARK_NAVY_MAP_STYLES: google.maps.MapTypeStyle[] = [
  { elementType: 'geometry', stylers: [{ color: '#141418' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#141418' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#a1a1aa' }] },
  {
    featureType: 'administrative.locality',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#f4f4f5' }],
  },
  {
    featureType: 'poi',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#a1a1aa' }],
  },
  {
    featureType: 'poi.park',
    elementType: 'geometry',
    stylers: [{ color: '#142622' }],
  },
  {
    featureType: 'road',
    elementType: 'geometry',
    stylers: [{ color: '#222228' }],
  },
  {
    featureType: 'road',
    elementType: 'geometry.stroke',
    stylers: [{ color: '#111115' }],
  },
  {
    featureType: 'road.highway',
    elementType: 'geometry',
    stylers: [{ color: '#32323a' }],
  },
  {
    featureType: 'water',
    elementType: 'geometry',
    stylers: [{ color: '#09090d' }],
  },
];

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function createPinSymbol(color: string, isSelected: boolean): google.maps.Symbol {
  return {
    path: 'M 0,0 C -2,-20 -10,-22 -10,-30 A 10,10 0 1,1 10,-30 C 10,-22 2,-20 0,0 z',
    fillColor: color,
    fillOpacity: 1,
    strokeColor: isSelected ? '#fef08a' : '#ffffff',
    strokeWeight: isSelected ? 2.5 : 1.75,
    scale: isSelected ? 1.15 : 0.9,
  };
}

function buildInfoWindowHtml(place: PlaceResult, isDark: boolean): string {
  const category = getCategoryDef(place.categoryId);
  const hoursText = place.openingStatus.rawHours
    ? `${escapeHtml(place.openingStatus.label)} (${escapeHtml(place.openingStatus.rawHours)})`
    : place.openingStatus.label !== 'Not available'
      ? escapeHtml(place.openingStatus.label)
      : 'Hours: Not available';
  const ratingText = place.rating
    ? `Rating: ★ ${escapeHtml(place.rating)}${
        place.ratingCount ? ` (${place.ratingCount})` : ''
      }`
    : 'Rating: Not available';

  const detailsBtnStyle = isDark
    ? 'flex:1;background:rgba(255,255,255,0.08);color:#f4f4f5;border:1px solid rgba(255,255,255,0.12);padding:6px 8px;border-radius:8px;font-size:11px;font-weight:600;cursor:pointer;'
    : 'flex:1;background:#f4f4f5;color:#18181b;border:1px solid #e4e4e7;padding:6px 8px;border-radius:8px;font-size:11px;font-weight:600;cursor:pointer;';

  return `
    <div style="min-width:210px;max-width:260px;font-family:inherit;">
      <div style="font-size:11px;font-weight:600;color:${category.markerColor};margin-bottom:3px;">
        ${escapeHtml(category.label)} • ${escapeHtml(formatDistance(place.distanceMeters))}
      </div>
      <div style="font-size:13px;font-weight:700;margin-bottom:4px;">
        ${escapeHtml(place.name)}
      </div>
      <div style="font-size:11px;opacity:0.82;margin-bottom:3px;">
        ${escapeHtml(place.address ?? 'Address not available')}
      </div>
      <div style="font-size:11px;opacity:0.78;margin-bottom:2px;">
        ${hoursText}
      </div>
      <div style="font-size:11px;opacity:0.78;margin-bottom:8px;">
        ${ratingText}
      </div>
      <div style="display:flex;gap:6px;">
        <a href="${escapeHtml(place.googleMapsUrl)}" target="_blank" rel="noopener noreferrer"
           style="flex:1;text-align:center;background:#0d9488;color:#fff;padding:6px 8px;border-radius:8px;font-size:11px;font-weight:600;text-decoration:none;">
          Directions
        </a>
        <button type="button" data-place-details-id="${escapeHtml(place.id)}"
           style="${detailsBtnStyle}">
          Details
        </button>
      </div>
    </div>
  `;
}

export function MapView({
  centerLocation,
  radiusMeters,
  places,
  selectedPlace,
  liveFriendLocation,
  theme,
  onSelectPlace,
  onOpenDetails,
}: MapViewProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const gmapsRef = useRef<typeof google.maps | null>(null);
  const infoWindowRef = useRef<google.maps.InfoWindow | null>(null);
  const centerMarkerRef = useRef<google.maps.Marker | null>(null);
  const centerHaloMarkerRef = useRef<google.maps.Marker | null>(null);
  const radiusCircleRef = useRef<google.maps.Circle | null>(null);
  const markersByIdRef = useRef<
    Map<string, { marker: google.maps.Marker; color: string }>
  >(new Map());
  const extraMarkerRef = useRef<google.maps.Marker | null>(null);
  const friendMarkerRef = useRef<google.maps.Marker | null>(null);
  const placesByIdRef = useRef<Map<string, PlaceResult>>(new Map());

  const onSelectPlaceRef = useRef(onSelectPlace);
  const onOpenDetailsRef = useRef(onOpenDetails);

  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);

  useEffect(() => {
    onSelectPlaceRef.current = onSelectPlace;
    onOpenDetailsRef.current = onOpenDetails;
  }, [onSelectPlace, onOpenDetails]);

  // Initialize Google Map
  useEffect(() => {
    let cancelled = false;
    const container = mapContainerRef.current;
    const markersMap = markersByIdRef.current;
    if (!container) return;

    loadGoogleMapsApi()
      .then((gmaps) => {
        if (cancelled || !mapContainerRef.current) return;
        gmapsRef.current = gmaps;

        const map = new gmaps.Map(mapContainerRef.current, {
          center: DEFAULT_CENTER,
          zoom: 12,
          styles: theme === 'dark' ? DARK_NAVY_MAP_STYLES : null,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: true,
        });

        mapRef.current = map;
        infoWindowRef.current = new gmaps.InfoWindow();
        setMapReady(true);
        setMapError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setMapError(
          err instanceof Error
            ? err.message
            : 'Unable to load Google Maps JavaScript API.',
        );
      });

    const handlePopupClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const btn = target?.closest<HTMLButtonElement>('[data-place-details-id]');
      if (!btn) return;
      const id = btn.getAttribute('data-place-details-id');
      if (!id) return;
      const place = placesByIdRef.current.get(id);
      if (place) {
        onOpenDetailsRef.current(place);
      }
    };
    container.addEventListener('click', handlePopupClick);

    return () => {
      cancelled = true;
      container.removeEventListener('click', handlePopupClick);
      infoWindowRef.current?.close();
      centerMarkerRef.current?.setMap(null);
      centerHaloMarkerRef.current?.setMap(null);
      radiusCircleRef.current?.setMap(null);
      for (const [, entry] of markersMap) {
        entry.marker.setMap(null);
      }
      extraMarkerRef.current?.setMap(null);
      friendMarkerRef.current?.setMap(null);
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update map theme dynamically
  useEffect(() => {
    if (!mapRef.current) return;
    mapRef.current.setOptions({
      styles: theme === 'dark' ? DARK_NAVY_MAP_STYLES : null,
    });
  }, [theme, mapReady]);

  // Update search center & radius circle
  useEffect(() => {
    const map = mapRef.current;
    const gmaps = gmapsRef.current;
    if (!map || !gmaps || !mapReady) return;

    centerMarkerRef.current?.setMap(null);
    centerHaloMarkerRef.current?.setMap(null);
    radiusCircleRef.current?.setMap(null);
    centerMarkerRef.current = null;
    centerHaloMarkerRef.current = null;
    radiusCircleRef.current = null;

    if (!centerLocation) return;

    const centerPos = { lat: centerLocation.lat, lng: centerLocation.lon };
    const isLiveUser = centerLocation.source === 'geolocation';

    const circle = new gmaps.Circle({
      map,
      center: centerPos,
      radius: radiusMeters,
      strokeColor: isLiveUser ? '#0284c7' : '#0d9488',
      strokeOpacity: 0.65,
      strokeWeight: 1.5,
      fillColor: isLiveUser ? '#38bdf8' : '#14b8a6',
      fillOpacity: 0.08,
    });

    if (isLiveUser) {
      centerHaloMarkerRef.current = new gmaps.Marker({
        map,
        position: centerPos,
        clickable: false,
        zIndex: 499,
        icon: {
          path: gmaps.SymbolPath.CIRCLE,
          scale: 18,
          fillColor: '#38bdf8',
          fillOpacity: 0.22,
          strokeWeight: 0,
        },
      });
    }

    const centerMarker = new gmaps.Marker({
      map,
      position: centerPos,
      title: isLiveUser
        ? `Your Live Location: ${centerLocation.label}`
        : `Search Center: ${centerLocation.label}`,
      zIndex: 500,
      icon: {
        path: gmaps.SymbolPath.CIRCLE,
        scale: isLiveUser ? 9 : 8,
        fillColor: isLiveUser ? '#0284c7' : '#0d9488',
        fillOpacity: 1,
        strokeColor: '#ffffff',
        strokeWeight: 2.5,
      },
    });

    centerMarker.addListener('click', () => {
      infoWindowRef.current?.setContent(
        `<div style="min-width:160px;">
          <div style="font-weight:700;font-size:13px;margin-bottom:2px;">${
            isLiveUser ? 'Your Live Location' : 'Search Center'
          }</div>
          <div style="font-size:12px;opacity:0.85;">${escapeHtml(centerLocation.label)}</div>
        </div>`,
      );
      infoWindowRef.current?.open({ map, anchor: centerMarker });
    });

    centerMarkerRef.current = centerMarker;
    radiusCircleRef.current = circle;

    if (places.length === 0) {
      const bounds = circle.getBounds();
      if (bounds) {
        map.fitBounds(bounds);
      } else {
        map.setCenter(centerPos);
        map.setZoom(13);
      }
    }
  }, [centerLocation, radiusMeters, places.length, mapReady]);

  // Render business markers when places or centerLocation change
  useEffect(() => {
    const map = mapRef.current;
    const gmaps = gmapsRef.current;
    if (!map || !gmaps || !mapReady) return;

    infoWindowRef.current?.close();
    for (const [, entry] of markersByIdRef.current) {
      entry.marker.setMap(null);
    }
    markersByIdRef.current.clear();
    placesByIdRef.current.clear();
    extraMarkerRef.current?.setMap(null);
    extraMarkerRef.current = null;

    const bounds = new gmaps.LatLngBounds();
    let hasBounds = false;

    if (centerLocation) {
      bounds.extend({ lat: centerLocation.lat, lng: centerLocation.lon });
      hasBounds = true;
    }

    for (const place of places) {
      placesByIdRef.current.set(place.id, place);
      const category = getCategoryDef(place.categoryId);
      const pos = { lat: place.lat, lng: place.lon };

      const marker = new gmaps.Marker({
        map,
        position: pos,
        title: place.name,
        icon: createPinSymbol(category.markerColor, false),
        zIndex: 100,
      });

      marker.addListener('click', () => {
        infoWindowRef.current?.setContent(
          buildInfoWindowHtml(place, theme === 'dark'),
        );
        infoWindowRef.current?.open({ map, anchor: marker });
        onSelectPlaceRef.current(place);
      });

      markersByIdRef.current.set(place.id, {
        marker,
        color: category.markerColor,
      });
      bounds.extend(pos);
      hasBounds = true;
    }

    if (hasBounds && places.length > 0) {
      map.fitBounds(bounds, 48);
    }
  }, [places, centerLocation, mapReady, theme]);

  // Synchronize selected place -> highlight marker, pan & open InfoWindow
  useEffect(() => {
    const map = mapRef.current;
    const gmaps = gmapsRef.current;
    if (!map || !gmaps || !mapReady) return;

    if (extraMarkerRef.current) {
      extraMarkerRef.current.setMap(null);
      extraMarkerRef.current = null;
    }

    for (const [, entry] of markersByIdRef.current) {
      entry.marker.setIcon(createPinSymbol(entry.color, false));
      entry.marker.setZIndex(100);
    }

    if (!selectedPlace) return;

    placesByIdRef.current.set(selectedPlace.id, selectedPlace);
    const pos = { lat: selectedPlace.lat, lng: selectedPlace.lon };
    map.panTo(pos);
    if ((map.getZoom() ?? 12) < 15) {
      map.setZoom(15);
    }

    const existing = markersByIdRef.current.get(selectedPlace.id);
    if (existing) {
      existing.marker.setIcon(createPinSymbol(existing.color, true));
      existing.marker.setZIndex(900);
      infoWindowRef.current?.setContent(
        buildInfoWindowHtml(selectedPlace, theme === 'dark'),
      );
      infoWindowRef.current?.open({ map, anchor: existing.marker });
    } else {
      const category = getCategoryDef(selectedPlace.categoryId);
      const tempMarker = new gmaps.Marker({
        map,
        position: pos,
        title: selectedPlace.name,
        icon: createPinSymbol(category.markerColor, true),
        zIndex: 900,
      });
      extraMarkerRef.current = tempMarker;
      infoWindowRef.current?.setContent(
        buildInfoWindowHtml(selectedPlace, theme === 'dark'),
      );
      infoWindowRef.current?.open({ map, anchor: tempMarker });
    }
  }, [selectedPlace, mapReady, theme]);

  // Render live accepted friend location marker (cleared immediately when stopped/expired)
  useEffect(() => {
    const map = mapRef.current;
    const gmaps = gmapsRef.current;
    if (!map || !gmaps || !mapReady) return;

    friendMarkerRef.current?.setMap(null);
    friendMarkerRef.current = null;

    if (!liveFriendLocation) return;

    const pos = { lat: liveFriendLocation.lat, lng: liveFriendLocation.lon };
    const marker = new gmaps.Marker({
      map,
      position: pos,
      title: `Live shared location: ${liveFriendLocation.label}`,
      zIndex: 950,
      icon: {
        path: gmaps.SymbolPath.CIRCLE,
        scale: 10,
        fillColor: '#10b981',
        fillOpacity: 1,
        strokeColor: '#ffffff',
        strokeWeight: 3,
      },
    });

    const updatedStr = liveFriendLocation.lastUpdatedAt
      ? new Date(liveFriendLocation.lastUpdatedAt).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      : 'Just now';

    marker.addListener('click', () => {
      infoWindowRef.current?.setContent(
        `<div style="min-width:170px;">
          <div style="font-size:11px;font-weight:700;color:#10b981;margin-bottom:2px;">LIVE SHARED LOCATION</div>
          <div style="font-size:13px;font-weight:700;margin-bottom:2px;">${escapeHtml(liveFriendLocation.label)}</div>
          <div style="font-size:11px;opacity:0.8;">Last updated: ${escapeHtml(updatedStr)}</div>
        </div>`,
      );
      infoWindowRef.current?.open({ map, anchor: marker });
    });

    friendMarkerRef.current = marker;
    map.panTo(pos);
  }, [liveFriendLocation, mapReady]);

  const handleRecenter = () => {
    const map = mapRef.current;
    if (!map || !centerLocation) return;
    map.panTo({ lat: centerLocation.lat, lng: centerLocation.lon });
    map.setZoom(13);
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-zinc-100 dark:bg-[#09090b]">
      <div
        ref={mapContainerRef}
        className="h-full w-full"
        role="region"
        aria-label="Interactive Google Map showing searched location and nearby businesses"
      />

      {!mapReady && !mapError && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-zinc-100/90 text-xs text-zinc-600 dark:bg-[#09090b]/90 dark:text-zinc-300">
          <Loader2 className="mb-2 h-6 w-6 animate-spin text-teal-600 dark:text-teal-400" />
          <span>Loading Google Maps...</span>
        </div>
      )}

      {mapError && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-zinc-100 p-6 text-center dark:bg-[#09090b]">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h3 className="mt-3 text-sm font-semibold text-zinc-900 dark:text-white">
            Google Map Unavailable
          </h3>
          <p className="mt-1 max-w-sm text-xs leading-relaxed text-zinc-600 dark:text-zinc-300">
            {mapError}
          </p>
        </div>
      )}

      {/* Active Location Pill & Re-center Button (only when a location is active so the map stays clean) */}
      {centerLocation && (
        <div className="pointer-events-none absolute left-3 right-14 top-3 z-20 flex items-start justify-between gap-2">
          <div className="pointer-events-auto inline-flex max-w-[75%] items-center gap-1.5 rounded-full border border-zinc-200/90 bg-white/95 px-3 py-1.5 text-xs font-medium text-zinc-800 shadow-md backdrop-blur-md dark:border-zinc-700/80 dark:bg-[#141418]/90 dark:text-zinc-100">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-teal-600 dark:text-teal-400" />
            <span className="truncate">{centerLocation.label}</span>
          </div>

          {mapReady && (
            <button
              type="button"
              onClick={handleRecenter}
              aria-label="Re-center map on search location"
              className="pointer-events-auto inline-flex items-center gap-1.5 rounded-full border border-zinc-200/90 bg-white/95 px-3 py-1.5 text-xs font-medium text-zinc-700 shadow-md backdrop-blur-md transition hover:bg-zinc-50 focus:outline-none focus:ring-2 focus:ring-teal-500/40 dark:border-zinc-700/80 dark:bg-[#141418]/90 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              <Crosshair className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
              <span className="hidden sm:inline">Re-center</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
