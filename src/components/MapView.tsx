import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Crosshair, MapPin, Minus, Plus } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { getCategoryDef } from '../config/categories';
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

const DEFAULT_CENTER: [number, number] = [11.1271, 78.6569]; // Tamil Nadu center
const TAMIL_NADU_BOUNDS: L.LatLngBoundsExpression = [
  [8.08, 76.23],
  [13.56, 80.35],
];

const OSM_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_TILE_ATTR =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function createPinIcon(color: string, isSelected: boolean): L.DivIcon {
  const size = isSelected ? 34 : 26;
  const stroke = isSelected ? '#32CD32' : '#ffffff';
  const strokeWidth = isSelected ? 2.6 : 1.8;
  const ring = isSelected
    ? `<circle cx="16" cy="14" r="13" fill="rgba(50,205,50,0.22)" />`
    : '';

  return L.divIcon({
    className: 'nearme-leaflet-pin',
    iconSize: [size, size],
    iconAnchor: [size / 2, size - 2],
    popupAnchor: [0, -(size - 4)],
    html: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 34" width="${size}" height="${size}" style="display:block;filter:drop-shadow(0 3px 6px rgba(0,0,0,0.45));">
      ${ring}
      <path d="M16 2C9.9 2 5 6.9 5 13c0 8.1 11 19 11 19s11-10.9 11-19c0-6.1-4.9-11-11-11z" fill="${color}" stroke="${stroke}" stroke-width="${strokeWidth}"/>
      <circle cx="16" cy="13" r="4.2" fill="#0B0B0C" fill-opacity="0.85"/>
    </svg>`,
  });
}

function createCenterIcon(isLiveUser: boolean): L.DivIcon {
  const fill = isLiveUser ? '#06b6d4' : '#32CD32';
  const aura = isLiveUser ? 'rgba(6,182,212,0.24)' : 'rgba(50,205,50,0.24)';
  return L.divIcon({
    className: 'nearme-leaflet-center',
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    popupAnchor: [0, -14],
    html: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 34 34" width="34" height="34" style="display:block;">
      <circle cx="17" cy="17" r="15" fill="${aura}" stroke="${fill}" stroke-width="1.5" stroke-opacity="0.7"/>
      <circle cx="17" cy="17" r="7" fill="${fill}" stroke="#0B0B0C" stroke-width="2.5"/>
    </svg>`,
  });
}

function buildPopupHtml(place: PlaceResult, isDark: boolean): string {
  const category = getCategoryDef(place.categoryId);
  const hoursText = place.openingStatus.rawHours
    ? escapeHtml(place.openingStatus.rawHours)
    : place.openingStatus.label !== 'Not available'
      ? escapeHtml(place.openingStatus.label)
      : 'Hours: Not available';

  const detailsBtnStyle = isDark
    ? 'flex:1;background:#141518;color:#f4f4f5;border:1px solid rgba(50,205,50,0.35);padding:6px 8px;border-radius:8px;font-size:11px;font-weight:600;cursor:pointer;'
    : 'flex:1;background:#f4f4f5;color:#18181b;border:1px solid #e4e4e7;padding:6px 8px;border-radius:8px;font-size:11px;font-weight:600;cursor:pointer;';

  return `
    <div style="min-width:210px;max-width:255px;font-family:inherit;">
      <div style="font-size:11px;font-weight:700;color:${category.markerColor};margin-bottom:3px;">
        ${escapeHtml(category.label)} &bull; ${escapeHtml(formatDistance(place.distanceMeters))}
      </div>
      <div style="font-size:13px;font-weight:700;margin-bottom:4px;">
        ${escapeHtml(place.name)}
      </div>
      <div style="font-size:11px;opacity:0.82;margin-bottom:4px;">
        ${escapeHtml(place.address ?? 'Address not available')}
      </div>
      <div style="font-size:11px;opacity:0.78;margin-bottom:8px;">
        ${hoursText}
      </div>
      <div style="display:flex;gap:6px;">
        <a href="${escapeHtml(place.googleMapsUrl)}" target="_blank" rel="noopener noreferrer"
           style="flex:1;text-align:center;background:#32CD32;color:#0B0B0C;padding:6px 8px;border-radius:8px;font-size:11px;font-weight:700;text-decoration:none;">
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

function getBoundsPadding(): L.FitBoundsOptions {
  if (typeof window !== 'undefined' && window.innerWidth >= 768) {
    return {
      paddingTopLeft: [470, 76],
      paddingBottomRight: [56, 52],
      maxZoom: 16,
      animate: false,
    };
  }
  return {
    padding: [40, 40],
    maxZoom: 16,
    animate: false,
  };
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
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const centerMarkerRef = useRef<L.Marker | null>(null);
  const radiusCircleRef = useRef<L.Circle | null>(null);
  const markersLayerRef = useRef<L.LayerGroup | null>(null);
  const markersByIdRef = useRef<
    Map<string, { marker: L.Marker; color: string }>
  >(new Map());
  const extraMarkerRef = useRef<L.Marker | null>(null);
  const friendMarkerRef = useRef<L.Marker | null>(null);
  const placesByIdRef = useRef<Map<string, PlaceResult>>(new Map());

  const onSelectPlaceRef = useRef(onSelectPlace);
  const onOpenDetailsRef = useRef(onOpenDetails);
  const themeRef = useRef(theme);
  const [mapReady, setMapReady] = useState(false);

  useEffect(() => {
    onSelectPlaceRef.current = onSelectPlace;
    onOpenDetailsRef.current = onOpenDetails;
  }, [onSelectPlace, onOpenDetails]);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

  // Initialize Leaflet map once
  useEffect(() => {
    const container = mapContainerRef.current;
    const markersMap = markersByIdRef.current;
    if (!container) return;

    const map = L.map(container, {
      center: DEFAULT_CENTER,
      zoom: 7,
      zoomControl: false,
      preferCanvas: true,
      zoomSnap: 0.5,
      wheelPxPerZoomLevel: 60,
      inertia: true,
    });

    const initialPadding =
      typeof window !== 'undefined' && window.innerWidth >= 768
        ? {
            paddingTopLeft: [460, 72] as [number, number],
            paddingBottomRight: [40, 40] as [number, number],
            animate: false,
          }
        : { padding: [24, 24] as [number, number], animate: false };
    map.fitBounds(TAMIL_NADU_BOUNDS, initialPadding);

    const tileLayer = L.tileLayer(OSM_TILE_URL, {
      maxZoom: 19,
      attribution: OSM_TILE_ATTR,
    }).addTo(map);

    const markersLayer = L.layerGroup().addTo(map);

    mapRef.current = map;
    tileLayerRef.current = tileLayer;
    markersLayerRef.current = markersLayer;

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

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            map.invalidateSize({ animate: false });
          })
        : null;
    resizeObserver?.observe(container);

    setMapReady(true);

    return () => {
      container.removeEventListener('click', handlePopupClick);
      resizeObserver?.disconnect();
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      markersLayerRef.current = null;
      centerMarkerRef.current = null;
      radiusCircleRef.current = null;
      extraMarkerRef.current = null;
      friendMarkerRef.current = null;
      markersMap.clear();
      setMapReady(false);
    };
  }, []);

    // Dark/Light map styling is handled instantaneously via CSS `.dark .leaflet-tile-pane`
    // without swapping or re-downloading OpenStreetMap tiles.

  // Update search center & radius circle
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    centerMarkerRef.current?.remove();
    radiusCircleRef.current?.remove();
    centerMarkerRef.current = null;
    radiusCircleRef.current = null;

    if (!centerLocation) {
      const overviewPadding =
        typeof window !== 'undefined' && window.innerWidth >= 768
          ? {
              paddingTopLeft: [460, 72] as [number, number],
              paddingBottomRight: [40, 40] as [number, number],
              animate: false,
            }
          : { padding: [24, 24] as [number, number], animate: false };
      map.fitBounds(TAMIL_NADU_BOUNDS, overviewPadding);
      return;
    }

    const pos: [number, number] = [centerLocation.lat, centerLocation.lon];
    const isLiveUser = centerLocation.source === 'geolocation';

    const circle = L.circle(pos, {
      radius: radiusMeters,
      color: '#32CD32',
      weight: 1.5,
      opacity: 0.72,
      fillColor: '#32CD32',
      fillOpacity: 0.08,
      interactive: false,
    }).addTo(map);

    const centerMarker = L.marker(pos, {
      icon: createCenterIcon(isLiveUser),
      zIndexOffset: 500,
    }).addTo(map);

    centerMarker.bindPopup(
      `<div style="min-width:160px;">
        <div style="font-weight:700;font-size:13px;margin-bottom:2px;">${
          isLiveUser ? 'Your Live Location' : 'Search Center'
        }</div>
        <div style="font-size:12px;opacity:0.85;">${escapeHtml(centerLocation.label)}</div>
      </div>`,
    );

    centerMarkerRef.current = centerMarker;
    radiusCircleRef.current = circle;

    if (places.length === 0) {
      map.fitBounds(circle.getBounds(), getBoundsPadding());
    }
  }, [centerLocation, radiusMeters, places.length, mapReady]);

  // Render business markers when places or centerLocation change
  useEffect(() => {
    const map = mapRef.current;
    const layer = markersLayerRef.current;
    if (!map || !layer || !mapReady) return;

    layer.clearLayers();
    markersByIdRef.current.clear();
    placesByIdRef.current.clear();
    extraMarkerRef.current?.remove();
    extraMarkerRef.current = null;

    const bounds = L.latLngBounds([]);
    let hasBounds = false;

    if (centerLocation) {
      bounds.extend([centerLocation.lat, centerLocation.lon]);
      hasBounds = true;
    }

    for (const place of places) {
      placesByIdRef.current.set(place.id, place);
      const category = getCategoryDef(place.categoryId);
      const pos: [number, number] = [place.lat, place.lon];

      const marker = L.marker(pos, {
        icon: createPinIcon(category.markerColor, false),
        zIndexOffset: 100,
      });

      marker.bindPopup(() =>
        buildPopupHtml(place, themeRef.current === 'dark'),
      );
      marker.on('click', () => {
        onSelectPlaceRef.current(place);
      });

      marker.addTo(layer);
      markersByIdRef.current.set(place.id, {
        marker,
        color: category.markerColor,
      });
      bounds.extend(pos);
      hasBounds = true;
    }

    if (hasBounds && places.length > 0) {
      map.fitBounds(bounds, getBoundsPadding());
    }
  }, [places, centerLocation, mapReady]);

  // Synchronize selected place -> highlight marker, pan & open popup
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    if (extraMarkerRef.current) {
      extraMarkerRef.current.remove();
      extraMarkerRef.current = null;
    }

    for (const [, entry] of markersByIdRef.current) {
      entry.marker.setIcon(createPinIcon(entry.color, false));
      entry.marker.setZIndexOffset(100);
    }

    if (!selectedPlace) return;

    placesByIdRef.current.set(selectedPlace.id, selectedPlace);
    const pos: [number, number] = [selectedPlace.lat, selectedPlace.lon];

    const isDesktop =
      typeof window !== 'undefined' && window.innerWidth >= 768;
    const targetZoom = Math.max(map.getZoom(), 15);
    if (isDesktop) {
      const point = map.project(pos, targetZoom);
      const offsetCenter = map.unproject(
        L.point(point.x - 210, point.y),
        targetZoom,
      );
      map.setView(offsetCenter, targetZoom, { animate: true, duration: 0.25 });
    } else {
      map.setView(pos, targetZoom, { animate: true, duration: 0.25 });
    }

    const existing = markersByIdRef.current.get(selectedPlace.id);
    if (existing) {
      existing.marker.setIcon(createPinIcon(existing.color, true));
      existing.marker.setZIndexOffset(900);
      existing.marker
        .setPopupContent(buildPopupHtml(selectedPlace, themeRef.current === 'dark'))
        .openPopup();
    } else {
      const category = getCategoryDef(selectedPlace.categoryId);
      const tempMarker = L.marker(pos, {
        icon: createPinIcon(category.markerColor, true),
        zIndexOffset: 900,
      }).addTo(map);
      tempMarker
        .bindPopup(buildPopupHtml(selectedPlace, themeRef.current === 'dark'))
        .openPopup();
      extraMarkerRef.current = tempMarker;
    }
  }, [selectedPlace, mapReady]);

  // Render live accepted friend location marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;

    friendMarkerRef.current?.remove();
    friendMarkerRef.current = null;

    if (!liveFriendLocation) return;

    const pos: [number, number] = [
      liveFriendLocation.lat,
      liveFriendLocation.lon,
    ];
    const updatedStr = liveFriendLocation.lastUpdatedAt
      ? new Date(liveFriendLocation.lastUpdatedAt).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      : 'Just now';

    const marker = L.marker(pos, {
      icon: createCenterIcon(true),
      zIndexOffset: 950,
    }).addTo(map);

    marker.bindPopup(
      `<div style="min-width:170px;">
        <div style="font-size:11px;font-weight:700;color:#32CD32;margin-bottom:2px;">LIVE SHARED LOCATION</div>
        <div style="font-size:13px;font-weight:700;margin-bottom:2px;">${escapeHtml(liveFriendLocation.label)}</div>
        <div style="font-size:11px;opacity:0.8;">Last updated: ${escapeHtml(updatedStr)}</div>
      </div>`,
    );

    friendMarkerRef.current = marker;
    map.panTo(pos, { animate: true });
  }, [liveFriendLocation, mapReady]);

  const handleRecenter = () => {
    const map = mapRef.current;
    if (!map) return;
    if (!centerLocation) {
      const overviewPadding =
        typeof window !== 'undefined' && window.innerWidth >= 768
          ? {
              paddingTopLeft: [460, 72] as [number, number],
              paddingBottomRight: [40, 40] as [number, number],
              animate: true,
            }
          : { padding: [24, 24] as [number, number], animate: true };
      map.fitBounds(TAMIL_NADU_BOUNDS, overviewPadding);
      return;
    }
    if (radiusCircleRef.current) {
      map.fitBounds(radiusCircleRef.current.getBounds(), getBoundsPadding());
      return;
    }
    map.setView([centerLocation.lat, centerLocation.lon], 14);
  };

  const handleZoomIn = () => {
    mapRef.current?.zoomIn();
  };

  const handleZoomOut = () => {
    mapRef.current?.zoomOut();
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-slate-100 dark:bg-[#0B0B0C]">
      <div
        ref={mapContainerRef}
        className="h-full w-full"
        role="region"
        aria-label="Interactive OpenStreetMap showing searched location and nearby businesses"
      />

      {/* Active Location Pill (shows Tamil Nadu overview by default, or active town) */}
      <div className="pointer-events-none absolute left-3 top-3 z-[400] flex items-center gap-2 md:left-auto md:right-16 md:top-3.5">
        <div className="pointer-events-auto inline-flex max-w-[230px] items-center gap-1.5 rounded-full border border-slate-200/90 bg-white/95 px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-lg dark:border-[#32CD32]/30 dark:bg-[#0B0B0C]/95 dark:text-slate-100 sm:max-w-xs">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-[#32CD32]" />
          <span className="truncate">
            {centerLocation ? centerLocation.label : 'Tamil Nadu, India'}
          </span>
        </div>
      </div>

      {/* Top-Right Compass N Indicator (Re-centers North/View) */}
      <button
        type="button"
        onClick={handleRecenter}
        title="North / Reset map view"
        aria-label="Reset map view north"
        className="absolute right-3.5 top-3.5 z-[400] flex h-10 w-10 flex-col items-center justify-center rounded-full border border-slate-200/90 bg-white/95 shadow-lg transition hover:scale-105 focus:outline-none focus:ring-2 focus:ring-[#32CD32]/45 dark:border-[#32CD32]/30 dark:bg-[#0B0B0C]/95"
      >
        <span className="text-[9px] leading-none font-extrabold text-slate-800 dark:text-slate-100">
          N
        </span>
        <svg viewBox="0 0 16 18" className="mt-0.5 h-3.5 w-3.5" aria-hidden="true">
          <polygon points="8,0 13,9 8,9" fill="#ef4444" />
          <polygon points="8,0 3,9 8,9" fill="#f87171" />
          <polygon points="8,18 13,9 8,9" fill="#cbd5e1" />
          <polygon points="8,18 3,9 8,9" fill="#94a3b8" />
        </svg>
      </button>

      {/* Right-Edge Vertical Map Controls (+, -, Re-center) */}
      <div className="absolute bottom-8 right-3.5 z-[400] flex flex-col items-center gap-2">
        <div className="flex flex-col overflow-hidden rounded-xl border border-slate-200/90 bg-white/95 shadow-lg dark:border-[#32CD32]/30 dark:bg-[#0B0B0C]/95">
          <button
            type="button"
            onClick={handleZoomIn}
            aria-label="Zoom in"
            className="flex h-9 w-9 items-center justify-center border-b border-slate-200/80 text-slate-700 transition hover:bg-slate-100 dark:border-[#32CD32]/20 dark:text-slate-100 dark:hover:bg-white/[0.08]"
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
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200/90 bg-white/95 text-slate-700 shadow-lg transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-[#32CD32]/45 dark:border-[#32CD32]/30 dark:bg-[#0B0B0C]/95 dark:text-[#32CD32] dark:hover:bg-[#141518]"
          >
            <Crosshair className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
