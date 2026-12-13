import {
  Bookmark,
  Compass,
  Loader2,
  MapPin,
  Moon,
  Navigation,
  Radio,
  Search,
  Sun,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { RADIUS_OPTIONS } from '../config/env';
import { searchLocations } from '../services/googleGeocoding';
import type {
  LocationPoint,
  LocationSuggestion,
  ThemeMode,
} from '../types/business';

interface HeaderProps {
  activeLocation: LocationPoint | null;
  radiusMeters: number;
  isLocating: boolean;
  isSearchingPlaces: boolean;
  favoritesCount: number;
  recentCount: number;
  isSharingActive: boolean;
  theme: ThemeMode;
  onSelectSuggestion: (suggestion: LocationSuggestion) => void;
  onSubmitLocationText: (query: string) => void;
  onEmptyLocationSubmit: () => void;
  onRequestGeolocation: () => void;
  onRadiusChange: (radiusMeters: number) => void;
  onOpenSaved: () => void;
  onOpenShare: () => void;
  onToggleTheme: () => void;
}

export function Header({
  activeLocation,
  radiusMeters,
  isLocating,
  isSearchingPlaces,
  favoritesCount,
  recentCount,
  isSharingActive,
  theme,
  onSelectSuggestion,
  onSubmitLocationText,
  onEmptyLocationSubmit,
  onRequestGeolocation,
  onRadiusChange,
  onOpenSaved,
  onOpenShare,
  onToggleTheme,
}: HeaderProps) {
  const [editedQuery, setEditedQuery] = useState<string | null>(null);
  const [prevLocation, setPrevLocation] = useState<LocationPoint | null>(
    activeLocation,
  );
  const [suggestions, setSuggestions] = useState<LocationSuggestion[]>([]);
  const [isSuggesting, setIsSuggesting] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [highlightedIdx, setHighlightedIdx] = useState(-1);

  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const suggestAbortRef = useRef<AbortController | null>(null);

  if (prevLocation !== activeLocation) {
    setPrevLocation(activeLocation);
    setEditedQuery(null);
    setDropdownOpen(false);
  }

  const query = editedQuery ?? activeLocation?.label ?? '';

  // Close autocomplete on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      suggestAbortRef.current?.abort();
    };
  }, []);

  const cancelPendingAutocomplete = () => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    suggestAbortRef.current?.abort();
    suggestAbortRef.current = null;
  };

  const handleQueryChange = (nextValue: string) => {
    setEditedQuery(nextValue);
    cancelPendingAutocomplete();

    const trimmed = nextValue.trim();
    const isPartialDigits = /^\d{1,5}$/.test(trimmed);
    if (trimmed.length < 3 || isPartialDigits) {
      setSuggestions([]);
      setDropdownOpen(false);
      setIsSuggesting(false);
      return;
    }

    debounceTimerRef.current = setTimeout(async () => {
      const controller = new AbortController();
      suggestAbortRef.current = controller;
      setIsSuggesting(true);
      try {
        const items = await searchLocations(trimmed, 5, controller.signal);
        setSuggestions(items);
        setDropdownOpen(items.length > 0);
        setHighlightedIdx(-1);
      } catch {
        setSuggestions([]);
      } finally {
        setIsSuggesting(false);
      }
    }, 700);
  };

  const handleSelectItem = (picked: LocationSuggestion) => {
    cancelPendingAutocomplete();
    setEditedQuery(picked.label);
    setDropdownOpen(false);
    onSelectSuggestion(picked);
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (highlightedIdx >= 0 && suggestions[highlightedIdx]) {
      handleSelectItem(suggestions[highlightedIdx]);
      return;
    }

    const trimmed = query.trim();
    if (!trimmed) {
      inputRef.current?.focus();
      onEmptyLocationSubmit();
      return;
    }
    cancelPendingAutocomplete();
    setDropdownOpen(false);
    onSubmitLocationText(trimmed);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!dropdownOpen || suggestions.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightedIdx((prev) => (prev + 1) % suggestions.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightedIdx((prev) =>
        prev <= 0 ? suggestions.length - 1 : prev - 1,
      );
    } else if (e.key === 'Escape') {
      setDropdownOpen(false);
    }
  };

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200/80 bg-white/85 backdrop-blur-xl dark:border-white/[0.08] dark:bg-[#0b0c10]/85">
      <div className="mx-auto flex max-w-[1640px] flex-wrap items-center justify-between gap-3 px-3 py-2.5 sm:px-5">
        {/* Brand Mark */}
        <div className="flex shrink-0 items-center gap-2.5">
          <div className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-teal-500/30 bg-gradient-to-br from-teal-500 to-emerald-600 text-white shadow-sm shadow-teal-500/20">
            <Compass className="h-[18px] w-[18px]" aria-hidden="true" />
          </div>
          <div className="leading-tight">
            <div className="flex items-center gap-1.5">
              <h1 className="text-[15px] font-bold tracking-tight text-zinc-900 dark:text-white sm:text-base">
                NearMe
              </h1>
              <span className="rounded-md border border-teal-500/20 bg-teal-500/10 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-teal-700 dark:text-teal-300">
                Places
              </span>
            </div>
            <p className="hidden text-[11px] text-zinc-500 dark:text-zinc-400 sm:block">
              Real-time local discovery
            </p>
          </div>
        </div>

        {/* Unified SaaS Search Bar */}
        <div
          ref={containerRef}
          className="relative order-3 w-full min-w-0 sm:order-2 sm:w-auto sm:flex-1 sm:max-w-xl"
        >
          <form
            onSubmit={handleFormSubmit}
            className="flex items-center rounded-xl border border-zinc-200/90 bg-zinc-100/70 p-1 pl-3 shadow-2xs transition focus-within:border-teal-500/70 focus-within:bg-white focus-within:ring-2 focus-within:ring-teal-500/20 dark:border-white/[0.09] dark:bg-white/[0.04] dark:focus-within:border-teal-400/60 dark:focus-within:bg-[#13151b]"
          >
            <Search
              className="mr-2 h-4 w-4 shrink-0 text-zinc-400 dark:text-zinc-500"
              aria-hidden="true"
            />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => handleQueryChange(e.target.value)}
              onFocus={() => {
                if (suggestions.length > 0) setDropdownOpen(true);
              }}
              onKeyDown={handleKeyDown}
              placeholder="Search town, area, landmark, or 6-digit PIN..."
              aria-label="Search location by city, town, area, landmark, or 6-digit PIN code"
              aria-autocomplete="list"
              aria-expanded={dropdownOpen}
              className="min-w-0 flex-1 bg-transparent py-1 pr-2 text-[13px] font-medium text-zinc-900 placeholder:font-normal placeholder:text-zinc-400 focus:outline-none dark:text-zinc-100 dark:placeholder:text-zinc-500"
            />
            <div className="flex shrink-0 items-center gap-1">
              {(isSuggesting || isSearchingPlaces) && (
                <Loader2
                  className="mr-1 h-4 w-4 animate-spin text-teal-600 dark:text-teal-400"
                  aria-label="Loading"
                />
              )}
              {query && (
                <button
                  type="button"
                  onClick={() => {
                    cancelPendingAutocomplete();
                    setEditedQuery('');
                    setSuggestions([]);
                    setDropdownOpen(false);
                    inputRef.current?.focus();
                  }}
                  aria-label="Clear location search"
                  className="rounded-lg p-1 text-zinc-400 transition hover:bg-zinc-200/70 hover:text-zinc-700 dark:hover:bg-white/10 dark:hover:text-zinc-200"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="submit"
                disabled={isSearchingPlaces}
                className="shrink-0 rounded-lg bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-zinc-700 focus:outline-none focus:ring-2 focus:ring-teal-500/40 disabled:opacity-60 dark:bg-teal-500 dark:text-zinc-950 dark:hover:bg-teal-400"
              >
                Search
              </button>
            </div>
          </form>

          {/* Autocomplete Dropdown */}
          {dropdownOpen && suggestions.length > 0 && (
            <ul
              role="listbox"
              aria-label="Location suggestions"
              className="absolute left-0 right-0 z-50 mt-2 max-h-64 overflow-y-auto rounded-xl border border-zinc-200 bg-white/95 p-1.5 shadow-2xl backdrop-blur-xl dark:border-white/[0.1] dark:bg-[#14161c]/95"
            >
              {suggestions.map((item, idx) => (
                <li
                  key={item.placeId}
                  role="option"
                  aria-selected={idx === highlightedIdx}
                >
                  <button
                    type="button"
                    onClick={() => handleSelectItem(item)}
                    className={`flex w-full items-start gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition ${
                      idx === highlightedIdx
                        ? 'bg-teal-50 text-teal-950 dark:bg-teal-500/15 dark:text-teal-100'
                        : 'text-zinc-700 hover:bg-zinc-100 dark:text-zinc-200 dark:hover:bg-white/[0.06]'
                    }`}
                  >
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" />
                    <div className="min-w-0">
                      <div className="truncate font-medium">{item.label}</div>
                      <div className="truncate text-xs text-zinc-500 dark:text-zinc-400">
                        {item.displayName}
                      </div>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Right Controls */}
        <div className="order-2 flex shrink-0 items-center gap-1.5 sm:order-3">
          <button
            type="button"
            onClick={onRequestGeolocation}
            disabled={isLocating}
            aria-label="Use my current GPS location"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-200/90 bg-white px-2.5 text-xs font-medium text-zinc-700 shadow-2xs transition hover:border-zinc-300 hover:bg-zinc-50 focus:outline-none focus:ring-2 focus:ring-teal-500/30 disabled:opacity-60 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-zinc-200 dark:hover:border-white/[0.15] dark:hover:bg-white/[0.08] sm:px-3"
          >
            {isLocating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-teal-600 dark:text-teal-400" />
            ) : (
              <Navigation className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
            )}
            <span className="hidden lg:inline">Use My Location</span>
            <span className="lg:hidden">Near Me</span>
          </button>

          <label className="flex h-9 items-center gap-1.5 rounded-lg border border-zinc-200/90 bg-white px-2.5 text-xs font-medium text-zinc-500 shadow-2xs transition hover:border-zinc-300 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-zinc-400 dark:hover:border-white/[0.15]">
            <span className="hidden md:inline">Radius</span>
            <select
              value={radiusMeters}
              onChange={(e) => onRadiusChange(Number(e.target.value))}
              aria-label="Search radius"
              className="cursor-pointer bg-transparent text-xs font-semibold text-zinc-900 focus:outline-none dark:text-zinc-100"
            >
              {RADIUS_OPTIONS.map((opt) => (
                <option
                  key={opt.value}
                  value={opt.value}
                  className="bg-white text-zinc-900 dark:bg-[#14161c] dark:text-zinc-100"
                >
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          <span
            className="mx-0.5 hidden h-5 w-px bg-zinc-200 dark:bg-white/[0.08] sm:inline-block"
            aria-hidden="true"
          />

          <button
            type="button"
            onClick={onOpenShare}
            aria-label={
              isSharingActive
                ? 'Live location sharing is active — open Share Location'
                : 'Open Share Location'
            }
            className={`relative inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium shadow-2xs transition focus:outline-none focus:ring-2 focus:ring-teal-500/30 sm:px-3 ${
              isSharingActive
                ? 'border-emerald-300 bg-emerald-50 text-emerald-800 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-200'
                : 'border-zinc-200/90 bg-white text-zinc-700 hover:bg-zinc-50 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-zinc-200 dark:hover:border-white/[0.15] dark:hover:bg-white/[0.08]'
            }`}
          >
            <Radio
              className={`h-3.5 w-3.5 ${
                isSharingActive
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-zinc-500 dark:text-zinc-400'
              }`}
              aria-hidden="true"
            />
            <span className="hidden sm:inline">
              {isSharingActive ? 'Sharing' : 'Share'}
            </span>
            {isSharingActive && (
              <span
                className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500"
                aria-hidden="true"
              />
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSaved}
            aria-label={`Open saved places (${favoritesCount} favorites, ${recentCount} recent searches)`}
            className="relative inline-flex h-9 items-center gap-1.5 rounded-lg border border-zinc-200/90 bg-white px-2.5 text-xs font-medium text-zinc-700 shadow-2xs transition hover:bg-zinc-50 focus:outline-none focus:ring-2 focus:ring-teal-500/30 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-zinc-200 dark:hover:border-white/[0.15] dark:hover:bg-white/[0.08] sm:px-3"
          >
            <Bookmark className="h-3.5 w-3.5 text-amber-500" />
            <span className="hidden sm:inline">Saved</span>
            {favoritesCount > 0 && (
              <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-zinc-900 px-1 text-[10px] font-semibold tabular-nums text-white dark:bg-teal-500 dark:text-zinc-950">
                {favoritesCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-zinc-200/90 bg-white text-zinc-700 shadow-2xs transition hover:bg-zinc-50 focus:outline-none focus:ring-2 focus:ring-teal-500/30 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-zinc-200 dark:hover:border-white/[0.15] dark:hover:bg-white/[0.08]"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-amber-400" />
            ) : (
              <Moon className="h-4 w-4 text-zinc-600" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
