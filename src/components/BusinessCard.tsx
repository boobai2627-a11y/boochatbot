import { useState } from 'react';
import {
  Clock,
  ExternalLink,
  Heart,
  Info,
  MapPin,
  Star,
} from 'lucide-react';
import { getCategoryDef } from '../config/categories';
import { buildPlacePhotoUrl } from '../services/googlePlaces';
import type { PlaceResult } from '../types/business';
import { formatDistance } from '../utils/distance';

interface BusinessCardProps {
  place: PlaceResult;
  isSelected: boolean;
  isFavorite: boolean;
  onSelect: (place: PlaceResult) => void;
  onOpenDetails: (place: PlaceResult) => void;
  onToggleFavorite: (place: PlaceResult) => void;
}

export function BusinessCard({
  place,
  isSelected,
  isFavorite,
  onSelect,
  onOpenDetails,
  onToggleFavorite,
}: BusinessCardProps) {
  const category = getCategoryDef(place.categoryId);
  const rawThumbUrl = place.photos?.[0]
    ? buildPlacePhotoUrl(place.photos[0].name, 220)
    : null;
  const [imgFailed, setImgFailed] = useState(false);
  const thumbUrl = imgFailed ? null : rawThumbUrl;

  const statusTextClass =
    place.openingStatus.state === 'open'
      ? 'text-emerald-700 dark:text-emerald-400'
      : place.openingStatus.state === 'closed'
        ? 'text-rose-600 dark:text-rose-400'
        : 'text-zinc-500 dark:text-zinc-400';

  return (
    <article
      id={`place-card-${place.id}`}
      onClick={() => onSelect(place)}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(place);
        }
      }}
      aria-selected={isSelected}
      className={`group cursor-pointer rounded-xl border p-3.5 transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-teal-500/40 ${
        isSelected
          ? 'border-teal-500/80 bg-teal-50/40 shadow-sm ring-1 ring-teal-500/30 dark:border-teal-400/70 dark:bg-teal-500/[0.06]'
          : 'border-zinc-200/90 bg-white shadow-2xs hover:-translate-y-px hover:border-zinc-300 hover:shadow-md dark:border-white/[0.07] dark:bg-[#14161c] dark:hover:border-white/[0.15] dark:hover:bg-[#181a22]'
      }`}
    >
      {/* Top Split: Info + Optional Real Place Photo Thumbnail */}
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-1.5 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: category.markerColor }}
                aria-hidden="true"
              />
              <span className="truncate">{category.shortLabel}</span>
              <span aria-hidden="true">•</span>
              <span
                className="shrink-0 rounded-md bg-zinc-100 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-zinc-700 dark:bg-white/[0.07] dark:text-zinc-200"
                title="Straight-line distance from search location"
                aria-label={`Distance: ${formatDistance(place.distanceMeters)}`}
              >
                {formatDistance(place.distanceMeters)}
              </span>
            </div>

            {!thumbUrl && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleFavorite(place);
                }}
                aria-label={
                  isFavorite
                    ? `Remove ${place.name} from favorites`
                    : `Save ${place.name} to favorites`
                }
                aria-pressed={isFavorite}
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition focus:outline-none focus:ring-2 focus:ring-rose-500/30 ${
                  isFavorite
                    ? 'border-rose-200 bg-rose-50 text-rose-600 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-400'
                    : 'border-zinc-200/80 bg-zinc-50/70 text-zinc-400 hover:border-rose-300 hover:text-rose-500 dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-zinc-500 dark:hover:border-rose-500/40 dark:hover:text-rose-400'
                }`}
              >
                <Heart className={`h-3.5 w-3.5 ${isFavorite ? 'fill-current' : ''}`} />
              </button>
            )}
          </div>

          <h3 className="mt-1.5 truncate text-[15px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            {place.name}
          </h3>

          {/* Address */}
          <div className="mt-1.5 flex items-start gap-1.5 text-xs text-zinc-600 dark:text-zinc-400">
            <MapPin
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-zinc-400 dark:text-zinc-500"
              aria-hidden="true"
            />
            <span className="line-clamp-2 break-words leading-snug">
              {place.address ?? 'Address not available'}
            </span>
          </div>

          {/* Inline Rating + Opening Status */}
          <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
            <span className="inline-flex items-center gap-1 font-medium text-zinc-700 dark:text-zinc-200">
              <Star
                className="h-3.5 w-3.5 shrink-0 fill-amber-400 text-amber-400"
                aria-hidden="true"
              />
              {place.rating ? (
                <span className="tabular-nums">
                  {place.rating}
                  {place.ratingCount ? (
                    <span className="text-zinc-400 dark:text-zinc-500">
                      {' '}
                      ({place.ratingCount})
                    </span>
                  ) : null}
                </span>
              ) : (
                <span className="text-zinc-400 dark:text-zinc-500">
                  No rating
                </span>
              )}
            </span>

            <span
              className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium ${
                place.openingStatus.state === 'open'
                  ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                  : place.openingStatus.state === 'closed'
                    ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300'
                    : statusTextClass
              }`}
              title={
                place.openingStatus.rawHours ??
                'Opening hours not provided by Google Places'
              }
            >
              <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span className="truncate max-w-[165px]">
                {place.openingStatus.rawHours
                  ? `${place.openingStatus.label} (${place.openingStatus.rawHours})`
                  : place.openingStatus.label !== 'Not available'
                    ? place.openingStatus.label
                    : 'Hours N/A'}
              </span>
            </span>
          </div>
        </div>

        {/* Genuine Place Thumbnail + Overlay Favorite Heart */}
        {thumbUrl && (
          <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-zinc-200/80 bg-zinc-100 dark:border-white/[0.08] dark:bg-zinc-900">
            <img
              src={thumbUrl}
              alt={place.name}
              loading="lazy"
              onError={() => setImgFailed(true)}
              className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
            />
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleFavorite(place);
              }}
              aria-label={
                isFavorite
                  ? `Remove ${place.name} from favorites`
                  : `Save ${place.name} to favorites`
              }
              aria-pressed={isFavorite}
              className={`absolute right-1.5 top-1.5 flex h-6 w-6 items-center justify-center rounded-md backdrop-blur-md transition focus:outline-none focus:ring-2 focus:ring-rose-500/40 ${
                isFavorite
                  ? 'bg-rose-500/90 text-white'
                  : 'bg-zinc-950/60 text-white/90 hover:bg-zinc-950/80'
              }`}
            >
              <Heart className={`h-3 w-3 ${isFavorite ? 'fill-current' : ''}`} />
            </button>
          </div>
        )}
      </div>

      {/* Action Buttons — Calm SaaS Tinted Actions */}
      <div className="mt-3 flex items-center gap-2 border-t border-zinc-100 pt-2.5 dark:border-white/[0.06]">
        <a
          href={place.googleMapsUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          aria-label={`Get Google Maps directions to ${place.name}`}
          className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition focus:outline-none focus:ring-2 focus:ring-teal-500/40 ${
            isSelected
              ? 'bg-zinc-900 text-white hover:bg-zinc-700 dark:bg-teal-500 dark:text-zinc-950 dark:hover:bg-teal-400'
              : 'bg-teal-50 text-teal-800 hover:bg-teal-600 hover:text-white dark:bg-teal-500/12 dark:text-teal-300 dark:hover:bg-teal-500 dark:hover:text-zinc-950'
          }`}
        >
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Directions</span>
        </a>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenDetails(place);
          }}
          aria-label={`View details for ${place.name}`}
          className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-zinc-200/90 bg-zinc-50/70 px-3 py-1.5 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-100 focus:outline-none focus:ring-2 focus:ring-teal-500/30 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-zinc-200 dark:hover:bg-white/[0.09]"
        >
          <Info className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Details</span>
        </button>
      </div>
    </article>
  );
}
