import {
  AlertTriangle,
  Box,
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

const DEFAULT_CENTER = { lat: 11.1271, lng: 78.6569 }; // Tamil Nadu center
const TAMIL_NADU_BOUNDS: google.maps.LatLngBoundsLiteral = {
  south: 8.08,
  west: 76.23,
  north: 13.56,
  east: 80.35,
};

const DARK_NAVY_MAP_STYLES: google.maps.MapTypeStyle[] = [
  { elementType: 'geometry', stylers: [{ color: '#0B0B0C' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#0B0B0C' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#a1a1aa' }] },
  {
    featureType: 'administrative.locality',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#f4f4f5' }],
  },
  {
    featureType: 'poi',
    elementType: 'labels.text.fill',
    stylers: [{ color: '#9ca3af' }],
  },
  {
    featureType: 'poi.park',
    elementType: 'geometry',
    stylers: [{ color: '#0f1810' }],
  },
  {
    featureType: 'road',
    elementType: 'geometry',
    stylers: [{ color: '#141619' }],
  },
  {
    featureType: 'road',
    elementType: 'geometry.stroke',
    stylers: [{ color: '#070708' }],
  },
  {
    featureType: 'road.highway',
    elementType: 'geometry',
    stylers: [{ color: '#1d2126' }],
  },
  {
    featureType: 'water',
    elementType: 'geometry',
    stylers: [{ color: '#060708' }],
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

function getDesktopBoundsPadding(): number | google.maps.Padding {
  if (typeof window !== 'undefined' && window.innerWidth >= 768) {
    return { top: 82, right: 72, bottom: 56, left: 480 };
  }
  return 48;
}

interface CalloutController {
  setMap: (map: google.maps.Map | null) => void;
  updatePlaces: (
    candidates: PlaceResult[],
    selectedId: string | null,
    isDark: boolean,
  ) => void;
}

function createCalloutGroupOverlay(
  gmaps: typeof google.maps,
  mapEl: HTMLElement,
  onSelect: (place: PlaceResult) => void,
): CalloutController {
  class CalloutGroupOverlay extends gmaps.OverlayView {
    private container: HTMLDivElement | null = null;
    private candidates: PlaceResult[] = [];
    private selectedId: string | null = null;
    private isDark = true;
    private items: Array<{
      place: PlaceResult;
      latLng: google.maps.LatLng;
      el: HTMLButtonElement;
    }> = [];
    private mapWidth = mapEl.clientWidth || 800;
    private mapHeight = mapEl.clientHeight || 600;
    private resizeObserver: ResizeObserver | null = null;

    override onAdd(): void {
      const div = document.createElement('div');
      div.style.position = 'absolute';
      div.style.inset = '0';
      div.style.pointerEvents = 'none';
      this.container = div;
      this.getPanes()?.overlayMouseTarget.appendChild(div);
      if (typeof ResizeObserver !== 'undefined') {
        this.resizeObserver = new ResizeObserver((entries) => {
          const rect = entries[0]?.contentRect;
          if (rect) {
            this.mapWidth = rect.width || 800;
            this.mapHeight = rect.height || 600;
          }
        });
        this.resizeObserver.observe(mapEl);
      }
      this.rebuildNodes();
    }

    override onRemove(): void {
      this.resizeObserver?.disconnect();
      this.resizeObserver = null;
      this.items = [];
      if (this.container?.parentNode) {
        this.container.parentNode.removeChild(this.container);
      }
      this.container = null;
    }

    updatePlaces(
      candidates: PlaceResult[],
      selectedId: string | null,
      isDark: boolean,
    ): void {
      this.candidates = candidates;
      this.selectedId = selectedId;
      this.isDark = isDark;
      this.rebuildNodes();
      this.draw();
    }

    private rebuildNodes(): void {
      if (!this.container) return;
      this.container.innerHTML = '';
      this.items = [];

      for (const place of this.candidates) {
        const cat = getCategoryDef(place.categoryId);
        const isSel = place.id === this.selectedId;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.style.position = 'absolute';
        btn.style.left = '0';
        btn.style.top = '0';
        btn.style.pointerEvents = 'auto';
        btn.style.display = 'inline-flex';
        btn.style.visibility = 'hidden';
        btn.style.willChange = 'transform';
        btn.style.alignItems = 'center';
        btn.style.gap = '7px';
        btn.style.padding = '5px 10px 5px 6px';
        btn.style.borderRadius = '13px';
        btn.style.cursor = 'pointer';
        btn.style.background = this.isDark
          ? 'rgba(11, 11, 12, 0.95)'
          : 'rgba(255, 255, 255, 0.96)';
        btn.style.border = isSel
          ? '1.5px solid #32CD32'
          : this.isDark
            ? '1px solid rgba(50, 205, 50, 0.28)'
            : '1px solid rgba(15, 23, 42, 0.14)';
        btn.style.boxShadow = isSel
          ? '0 8px 24px rgba(50, 205, 50, 0.35)'
          : '0 8px 20px rgba(0, 0, 0, 0.45)';
        btn.style.color = this.isDark ? '#f8fafc' : '#0B0B0C';
        btn.style.fontFamily = 'inherit';
        btn.style.textAlign = 'left';

        const badgeDot = document.createElement('span');
        badgeDot.style.width = '24px';
        badgeDot.style.height = '24px';
        badgeDot.style.borderRadius = '8px';
        badgeDot.style.flexShrink = '0';
        badgeDot.style.display = 'flex';
        badgeDot.style.alignItems = 'center';
        badgeDot.style.justifyContent = 'center';
        badgeDot.style.background = cat.markerColor;
        badgeDot.style.color = '#ffffff';
        badgeDot.style.fontSize = '10px';
        badgeDot.style.fontWeight = '800';
        badgeDot.textContent = cat.shortLabel.slice(0, 1).toUpperCase();

        const textWrap = document.createElement('span');
        textWrap.style.display = 'flex';
        textWrap.style.flexDirection = 'column';
        textWrap.style.minWidth = '0';

        const titleEl = document.createElement('span');
        titleEl.style.fontSize = '11px';
        titleEl.style.fontWeight = '700';
        titleEl.style.lineHeight = '1.2';
        titleEl.style.maxWidth = '136px';
        titleEl.style.whiteSpace = 'nowrap';
        titleEl.style.overflow = 'hidden';
        titleEl.style.textOverflow = 'ellipsis';
        titleEl.textContent = place.name;

        const metaEl = document.createElement('span');
        metaEl.style.fontSize = '10px';
        metaEl.style.fontWeight = '700';
        metaEl.style.lineHeight = '1.2';
        metaEl.style.color = this.isDark ? '#32CD32' : '#15803d';
        metaEl.textContent = formatDistance(place.distanceMeters);

        textWrap.appendChild(titleEl);
        textWrap.appendChild(metaEl);
        btn.appendChild(badgeDot);
        btn.appendChild(textWrap);

        btn.addEventListener('click', (ev) => {
          ev.stopPropagation();
          onSelect(place);
        });

        this.container.appendChild(btn);
        this.items.push({
          place,
          latLng: new gmaps.LatLng(place.lat, place.lon),
          el: btn,
        });
      }
    }

    override draw(): void {
      const projection = this.getProjection();
      if (!projection) return;

      const isDesktop =
        typeof window !== 'undefined' && window.innerWidth >= 768;
      const minX = isDesktop ? 465 : 70;
      const maxX = this.mapWidth - 90;
      const minY = 66;
      const maxY = this.mapHeight - 36;
      const placed: Array<{ x: number; y: number }> = [];

      for (const { latLng, el } of this.items) {
        const divPt = projection.fromLatLngToDivPixel(latLng);
        const containerPt = projection.fromLatLngToContainerPixel(latLng);
        if (!divPt || !containerPt) {
          el.style.visibility = 'hidden';
          continue;
        }

        if (
          containerPt.x < minX ||
          containerPt.x > maxX ||
          containerPt.y < minY ||
          containerPt.y > maxY
        ) {
          el.style.visibility = 'hidden';
          continue;
        }

        const overlaps = placed.some(
          (p) =>
            Math.abs(p.x - containerPt.x) < 164 &&
            Math.abs(p.y - containerPt.y) < 58,
        );
        if (overlaps) {
          el.style.visibility = 'hidden';
          continue;
        }

        placed.push({ x: containerPt.x, y: containerPt.y });
        el.style.transform = `translate3d(${Math.round(divPt.x)}px, ${Math.round(divPt.y)}px, 0) translate(-50%, calc(-100% - 36px))`;
        el.style.visibility = 'visible';
      }
    }
  }

  return new CalloutGroupOverlay();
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
  const calloutOverlayRef = useRef<CalloutController | null>(null);
  const placesByIdRef = useRef<Map<string, PlaceResult>>(new Map());

  const onSelectPlaceRef = useRef(onSelectPlace);
  const onOpenDetailsRef = useRef(onOpenDetails);
  const themeRef = useRef(theme);

  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const [is3DMode, setIs3DMode] = useState(false);

  useEffect(() => {
    onSelectPlaceRef.current = onSelectPlace;
    onOpenDetailsRef.current = onOpenDetails;
  }, [onSelectPlace, onOpenDetails]);

  useEffect(() => {
    themeRef.current = theme;
  }, [theme]);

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
          zoom: 7,
          styles: theme === 'dark' ? DARK_NAVY_MAP_STYLES : null,
          gestureHandling: 'greedy',
          clickableIcons: false,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: false,
          zoomControl: false,
        });
        map.fitBounds(TAMIL_NADU_BOUNDS, getDesktopBoundsPadding());

        mapRef.current = map;
        infoWindowRef.current = new gmaps.InfoWindow();
        const calloutOverlay = createCalloutGroupOverlay(
          gmaps,
          container,
          (place) => onSelectPlaceRef.current(place),
        );
        calloutOverlay.setMap(map);
        calloutOverlayRef.current = calloutOverlay;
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
      calloutOverlayRef.current?.setMap(null);
      calloutOverlayRef.current = null;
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

    if (!centerLocation) {
      map.fitBounds(TAMIL_NADU_BOUNDS, getDesktopBoundsPadding());
      return;
    }

    const centerPos = { lat: centerLocation.lat, lng: centerLocation.lon };
    const isLiveUser = centerLocation.source === 'geolocation';

    const circle = new gmaps.Circle({
      map,
      center: centerPos,
      radius: radiusMeters,
      strokeColor: '#32CD32',
      strokeOpacity: 0.72,
      strokeWeight: 1.75,
      fillColor: '#32CD32',
      fillOpacity: 0.09,
    });

    centerHaloMarkerRef.current = new gmaps.Marker({
      map,
      position: centerPos,
      clickable: false,
      zIndex: 499,
      icon: {
        path: gmaps.SymbolPath.CIRCLE,
        scale: isLiveUser ? 22 : 20,
        fillColor: '#32CD32',
        fillOpacity: 0.22,
        strokeColor: '#32CD32',
        strokeOpacity: 0.7,
        strokeWeight: 1.5,
      },
    });

    const centerMarker = new gmaps.Marker({
      map,
      position: centerPos,
      title: isLiveUser
        ? `Your Live Location: ${centerLocation.label}`
        : `Search Center: ${centerLocation.label}`,
      zIndex: 500,
      icon: {
        path: gmaps.SymbolPath.CIRCLE,
        scale: isLiveUser ? 9.5 : 9,
        fillColor: '#32CD32',
        fillOpacity: 1,
        strokeColor: '#0B0B0C',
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
        map.fitBounds(bounds, getDesktopBoundsPadding());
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
          buildInfoWindowHtml(place, themeRef.current === 'dark'),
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
      map.fitBounds(bounds, getDesktopBoundsPadding());
    }
  }, [places, centerLocation, mapReady]);

  // Update floating non-overlapping glass callout badges on the map
  useEffect(() => {
    const overlay = calloutOverlayRef.current;
    if (!overlay || !mapReady) return;

    const candidates: PlaceResult[] = [];
    if (selectedPlace) {
      candidates.push(selectedPlace);
    }
    for (const p of places) {
      if (candidates.length >= 6) break;
      if (!selectedPlace || p.id !== selectedPlace.id) {
        candidates.push(p);
      }
    }
    overlay.updatePlaces(
      candidates,
      selectedPlace?.id ?? null,
      theme === 'dark',
    );
  }, [places, selectedPlace, mapReady, theme]);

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
    if (!map) return;
    if (!centerLocation) {
      map.fitBounds(TAMIL_NADU_BOUNDS, getDesktopBoundsPadding());
      return;
    }
    const radiusBounds = radiusCircleRef.current?.getBounds();
    if (radiusBounds) {
      map.fitBounds(radiusBounds, getDesktopBoundsPadding());
      return;
    }
    map.panTo({ lat: centerLocation.lat, lng: centerLocation.lon });
    map.setZoom(14);
    if (typeof window !== 'undefined' && window.innerWidth >= 768) {
      map.panBy(-210, 0);
    }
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
    <div className="relative h-full w-full overflow-hidden bg-slate-100 dark:bg-[#0B0B0C]">
      <div
        ref={mapContainerRef}
        className="h-full w-full"
        role="region"
        aria-label="Interactive Google Map showing searched location and nearby businesses"
      />

      {!mapReady && !mapError && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-slate-100/90 text-xs text-slate-600 dark:bg-[#0B0B0C]/90 dark:text-slate-300">
          <Loader2 className="mb-2 h-6 w-6 animate-spin text-emerald-600 dark:text-[#32CD32]" />
          <span>Loading Google Maps...</span>
        </div>
      )}

      {mapError && (
        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-slate-100 p-6 text-center dark:bg-[#0B0B0C]">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <h3 className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
            Google Map Unavailable
          </h3>
          <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            {mapError}
          </p>
          <p className="mt-2 max-w-sm text-[11px] text-slate-500 dark:text-zinc-400">
            Add <code className="rounded bg-black/20 px-1 py-0.5">VITE_GOOGLE_MAPS_API_KEY</code> to{' '}
            <code className="rounded bg-black/20 px-1 py-0.5">.env.local</code>, enable Maps JavaScript API &amp; Places API (New), allow this origin in HTTP referrers, and restart the dev server.
          </p>
        </div>
      )}

      {/* Active Location Pill (Tamil Nadu overview by default, or active searched town) */}
      <div className="pointer-events-none absolute left-3 top-3 z-20 flex items-center gap-2 md:left-auto md:right-16 md:top-3.5">
        <div className="pointer-events-auto inline-flex max-w-[230px] items-center gap-1.5 rounded-full border border-slate-200/90 bg-white/95 px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-lg dark:border-[#32CD32]/30 dark:bg-[#0B0B0C]/95 dark:text-slate-100 sm:max-w-xs">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-[#32CD32]" />
          <span className="truncate">
            {centerLocation ? centerLocation.label : 'Tamil Nadu, India'}
          </span>
        </div>
      </div>

      {/* Top-Right Compass Button (Crimson & White N Badge) */}
      {mapReady && (
        <button
          type="button"
          onClick={handleResetNorth}
          title="Reset compass orientation"
          aria-label="Reset compass north"
          className="absolute right-3.5 top-3.5 z-20 flex h-10 w-10 flex-col items-center justify-center rounded-full border border-slate-200/90 bg-white/95 shadow-lg transition hover:scale-105 focus:outline-none focus:ring-2 focus:ring-[#32CD32]/45 dark:border-[#32CD32]/30 dark:bg-[#0B0B0C]/95"
        >
          <span className="text-[9px] leading-none font-extrabold text-slate-800 dark:text-slate-100">
            N
          </span>
          <svg
            viewBox="0 0 16 18"
            className="mt-0.5 h-3.5 w-3.5"
            aria-hidden="true"
          >
            <polygon points="8,0 13,9 8,9" fill="#ef4444" />
            <polygon points="8,0 3,9 8,9" fill="#f87171" />
            <polygon points="8,18 13,9 8,9" fill="#cbd5e1" />
            <polygon points="8,18 3,9 8,9" fill="#94a3b8" />
          </svg>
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
            className={`flex h-9 w-9 items-center justify-center rounded-xl border text-[11px] font-bold shadow-lg transition focus:outline-none focus:ring-2 focus:ring-[#32CD32]/45 ${
              is3DMode
                ? 'border-[#32CD32] bg-[#32CD32] text-[#0B0B0C]'
                : 'border-slate-200/90 bg-white/95 text-slate-700 hover:bg-slate-50 dark:border-[#32CD32]/30 dark:bg-[#0B0B0C]/95 dark:text-[#32CD32] dark:hover:bg-[#141518]'
            }`}
          >
            3D
          </button>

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
      )}

      {/* Bottom-Right "View in 3D" Switch Pill */}
      {mapReady && (
        <button
          type="button"
          onClick={handleToggle3D}
          aria-pressed={is3DMode}
          className="absolute bottom-6 right-3.5 z-20 inline-flex items-center gap-2.5 rounded-full border border-slate-200/90 bg-white/95 px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-xl transition hover:border-[#32CD32]/60 focus:outline-none focus:ring-2 focus:ring-[#32CD32]/45 dark:border-[#32CD32]/30 dark:bg-[#0B0B0C]/95 dark:text-white"
        >
          <Box className="h-4 w-4 text-emerald-600 dark:text-[#32CD32]" />
          <span>View in 3D</span>
          <span
            className={`relative inline-flex h-5 w-9 items-center rounded-full transition ${
              is3DMode
                ? 'bg-[#32CD32]'
                : 'bg-slate-300 dark:bg-white/15'
            }`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 transform rounded-full shadow-xs transition ${
                is3DMode
                  ? 'translate-x-4 bg-[#0B0B0C]'
                  : 'translate-x-1 bg-white'
              }`}
            />
          </span>
        </button>
      )}
    </div>
  );
}
