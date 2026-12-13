import {
  AlertTriangle,
  Box,
  Compass,
  Crosshair,
  Loader2,
  MapPin,
  Minus,
  Plus,
} from 'lucide-react';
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
  { elementType: 'geometry', stylers: [{ color: '#071419' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#071419' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#94b8c4' }] },
  {
    featureType: 'administrative.locality',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#e0f2fe' }],
  },
  {
    featureType: 'poi',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#8bb8c5' }],
  },
  {
    featureType: 'poi.park',
    elementType: 'geometry',
    stylers: [{ color: '#0a2220' }],
  },
  {
    featureType: 'road',
    elementType: 'geometry',
    stylers: [{ color: '#0d232b' }],
  },
  {
    featureType: 'road',
    elementType: 'geometry.stroke',
    stylers: [{ color: '#050e12' }],
  },
  {
    featureType: 'road.highway',
    elementType: 'geometry',
    stylers: [{ color: '#133642' }],
  },
  {
    featureType: 'water',
    elementType: 'geometry',
    stylers: [{ color: '#040b0e' }],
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
  const [is3DMode, setIs3DMode] = useState(false);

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
          fullscreenControl: false,
          zoomControl: false,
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
    map.setZoom(14);
  };

  const handleZoomIn = () => {
    const map = mapRef.current;
    if (!map) return;
    map.setZoom((map.getZoom() ?? 13) + 1);
  };

  const handleZoomOut = () => {
    const map = mapRef.current;
    if (!map) return;
    map.setZoom(Math.max(2, (map.getZoom() ?? 13) - 1));
  };

  const handleResetNorth = () => {
    const map = mapRef.current;
    if (!map) return;
    map.setHeading(0);
    if (is3DMode) {
      map.setTilt(45);
    }
  };

  const handleToggle3D = () => {
    const map = mapRef.current;
    const next = !is3DMode;
    setIs3DMode(next);
    if (!map) return;
    if (next) {
      map.setTilt(45);
      map.setHeading(20);
      if ((map.getZoom() ?? 12) < 16) {
        map.setZoom(16);
      }
    } else {
      map.setTilt(0);
      map.setHeading(0);
    }
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-slate-100 dark:bg-[#050c10]">
      <div
        ref={mapContainerRef}
        className="h-full w-full"
        role="region"
        aria-label="Interactive Google Map showing searched location and nearby businesses"
      />

      {!mapReady && !mapError && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-slate-100/90 text-xs text-slate-600 dark:bg-[#050c10]/90 dark:text-slate-300">
          <Loader2 className="mb-2 h-6 w-6 animate-spin text-teal-600 dark:text-[#2dd4bf]" />
          <span>Loading Google Maps...</span>
        </div>
      )}

      {mapError && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-slate-100 p-6 text-center dark:bg-[#050c10]">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h3 className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
            Google Map Unavailable
          </h3>
          <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            {mapError}
          </p>
        </div>
      )}

      {/* Top-Left Active Location Pill */}
      {centerLocation && (
        <div className="pointer-events-none absolute left-3 top-3 z-20 flex items-center gap-2">
          <div className="pointer-events-auto inline-flex max-w-[240px] items-center gap-1.5 rounded-full border border-slate-200/90 bg-white/95 px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-lg backdrop-blur-md dark:border-teal-400/25 dark:bg-[#08171e]/90 dark:text-slate-100 sm:max-w-xs">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-teal-600 dark:text-[#2dd4bf]" />
            <span className="truncate">{centerLocation.label}</span>
          </div>
        </div>
      )}

      {/* Top-Right Compass Button */}
      {mapReady && (
        <button
          type="button"
          onClick={handleResetNorth}
          title="Reset compass orientation"
          aria-label="Reset compass north"
          className="absolute right-3.5 top-3.5 z-20 flex h-10 w-10 items-center justify-center rounded-full border border-slate-200/90 bg-white/95 text-rose-500 shadow-lg backdrop-blur-md transition hover:scale-105 focus:outline-none focus:ring-2 focus:ring-teal-400/40 dark:border-teal-400/25 dark:bg-[#08171e]/90"
        >
          <Compass className="h-5 w-5" />
        </button>
      )}

      {/* Right-Edge Vertical Map Controls (3D, +, -, Re-center) */}
      {mapReady && (
        <div className="absolute bottom-20 right-3.5 z-20 flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={handleToggle3D}
            aria-pressed={is3DMode}
            aria-label="Toggle 3D tilt view"
            className={`flex h-9 w-9 items-center justify-center rounded-xl border text-[11px] font-bold shadow-lg backdrop-blur-md transition focus:outline-none focus:ring-2 focus:ring-teal-400/40 ${
              is3DMode
                ? 'border-teal-400 bg-gradient-to-br from-[#2dd4bf] to-[#06b6d4] text-slate-950'
                : 'border-slate-200/90 bg-white/95 text-slate-700 hover:bg-slate-50 dark:border-teal-400/25 dark:bg-[#08171e]/90 dark:text-teal-200 dark:hover:bg-[#0d242d]'
            }`}
          >
            3D
          </button>

          <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200/90 bg-white/95 shadow-lg backdrop-blur-md dark:border-teal-400/25 dark:bg-[#08171e]/90">
            <button
              type="button"
              onClick={handleZoomIn}
              aria-label="Zoom in"
              className="flex h-9 w-9 items-center justify-center border-b border-slate-200/80 text-slate-700 transition hover:bg-slate-100 dark:border-teal-400/15 dark:text-slate-100 dark:hover:bg-white/[0.08]"
            >
              <Plus className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleZoomOut}
              aria-label="Zoom out"
              className="flex h-9 w-9 items-center justify-center text-slate-700 transition hover:bg-slate-100 dark:text-slate-100 dark:hover:bg-white/[0.08]"
            >
              <Minus className="h-4 w-4" />
            </button>
          </div>

          {centerLocation && (
            <button
              type="button"
              onClick={handleRecenter}
              title="Re-center map on search location"
              aria-label="Re-center map on search location"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200/90 bg-white/95 text-slate-700 shadow-lg backdrop-blur-md transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-teal-400/40 dark:border-teal-400/25 dark:bg-[#08171e]/90 dark:text-[#2dd4bf] dark:hover:bg-[#0d242d]"
            >
              <Crosshair className="h-4 w-4" />
            </button>
          )}
        </div>
      )}

      {/* Bottom-Right "View in 3D" Switch Pill */}
      {mapReady && (
        <button
          type="button"
          onClick={handleToggle3D}
          aria-pressed={is3DMode}
          className="absolute bottom-6 right-3.5 z-20 inline-flex items-center gap-2.5 rounded-full border border-slate-200/90 bg-white/95 px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-xl backdrop-blur-xl transition hover:border-teal-400/50 focus:outline-none focus:ring-2 focus:ring-teal-400/40 dark:border-teal-400/25 dark:bg-[#08171e]/90 dark:text-white"
        >
          <Box className="h-4 w-4 text-teal-600 dark:text-[#2dd4bf]" />
          <span>View in 3D</span>
          <span
            className={`relative inline-flex h-5 w-9 items-center rounded-full transition ${
              is3DMode
                ? 'bg-gradient-to-r from-[#2dd4bf] to-[#06b6d4]'
                : 'bg-slate-300 dark:bg-white/15'
            }`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition ${
                is3DMode ? 'translate-x-4' : 'translate-x-1'
              }`}
            />
          </span>
        </button>
      )}
    </div>
  );
}
