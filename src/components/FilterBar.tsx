import {
  ArrowUpDown,
  ChevronDown,
  Coffee,
  Cross,
  Filter,
  GraduationCap,
  Landmark,
  LayoutGrid,
  List as ListIcon,
  Plane,
  Pill,
  School,
  ShoppingBag,
  Smartphone,
  Store,
  Train,
  Utensils,
  Wrench,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { CATEGORIES, getCategoryDef } from '../config/categories';
import type { BusinessCategoryId, SortOption } from '../types/business';

export type ResultsViewMode = 'list' | 'grid';

const PRIMARY_CATEGORY_IDS: BusinessCategoryId[] = [
  'all',
  'restaurant',
  'cafe',
  'grocery',
  'hospital',
];

function getCategoryIcon(id: BusinessCategoryId) {
  switch (id) {
    case 'all':
      return LayoutGrid;
    case 'restaurant':
      return Utensils;
    case 'cafe':
      return Coffee;
    case 'grocery':
      return Store;
    case 'mobile':
      return Smartphone;
    case 'pharmacy':
      return Pill;
    case 'mall':
      return ShoppingBag;
    case 'hospital':
      return Cross;
    case 'school':
      return School;
    case 'college':
      return GraduationCap;
    case 'railway':
      return Train;
    case 'airport':
      return Plane;
    case 'temple':
      return Landmark;
    default:
      return Wrench;
  }
}

interface CategoryStripProps {
  selectedCategory: BusinessCategoryId;
  fetchedCategoryScope: BusinessCategoryId;
  totalCount: number;
  categoryCounts: Partial<Record<BusinessCategoryId, number>>;
  onCategoryChange: (categoryId: BusinessCategoryId) => void;
}

export function CategoryStrip({
  selectedCategory,
  fetchedCategoryScope,
  totalCount,
  categoryCounts,
  onCategoryChange,
}: CategoryStripProps) {
  const [moreOpen, setMoreOpen] = useState(false);
  const moreRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const primaryCats = CATEGORIES.filter((c) =>
    PRIMARY_CATEGORY_IDS.includes(c.id),
  );
  const moreCats = CATEGORIES.filter(
    (c) => !PRIMARY_CATEGORY_IDS.includes(c.id),
  );
  const activeIsInMore = moreCats.some((c) => c.id === selectedCategory);
  const activeMoreDef = activeIsInMore
    ? getCategoryDef(selectedCategory)
    : null;

  return (
    <div className="relative z-20 flex flex-wrap items-center gap-2 px-4 py-2.5">
      <div
        className="flex flex-wrap items-center gap-2"
        role="tablist"
        aria-label="Business category filters"
      >
        {primaryCats.map((cat) => {
          const isActive = selectedCategory === cat.id;
          const Icon = getCategoryIcon(cat.id);
          const rawCount =
            cat.id === 'all' ? totalCount : (categoryCounts[cat.id] ?? 0);
          const showCount =
            totalCount > 0 &&
            (fetchedCategoryScope === 'all' ||
              fetchedCategoryScope === cat.id);

          return (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={isActive}
              onClick={() => onCategoryChange(cat.id)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition focus:outline-none focus:ring-2 focus:ring-[#32CD32]/45 ${
                isActive
                  ? 'border-[#32CD32] bg-[#32CD32] text-[#0B0B0C] shadow-[0_4px_20px_rgba(50,205,50,0.35)]'
                  : 'border-slate-200/90 bg-white/85 text-slate-700 hover:border-[#32CD32]/50 hover:bg-white dark:border-[#32CD32]/25 dark:bg-[#0B0B0C]/90 dark:text-slate-100 dark:hover:border-[#32CD32]/60 dark:hover:bg-[#141518]'
              }`}
            >
              <Icon
                className="h-3.5 w-3.5 shrink-0"
                style={{
                  color: isActive ? '#0B0B0C' : cat.markerColor,
                }}
                aria-hidden="true"
              />
              <span>{cat.shortLabel}</span>
              {showCount && (
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] leading-none font-bold tabular-nums ${
                    isActive
                      ? 'bg-[#0B0B0C]/15 text-[#0B0B0C]'
                      : 'bg-slate-100 text-slate-700 dark:bg-[#32CD32]/15 dark:text-[#32CD32]'
                  }`}
                >
                  {rawCount}
                </span>
              )}
            </button>
          );
        })}

        {/* More Categories Dropdown */}
        <div ref={moreRef} className="relative">
          <button
            type="button"
            onClick={() => setMoreOpen((o) => !o)}
            aria-expanded={moreOpen}
            aria-haspopup="menu"
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition focus:outline-none focus:ring-2 focus:ring-[#32CD32]/45 ${
              activeIsInMore
                ? 'border-[#32CD32] bg-[#32CD32] text-[#0B0B0C] shadow-[0_4px_20px_rgba(50,205,50,0.35)]'
                : 'border-slate-200/90 bg-white/85 text-slate-700 hover:border-[#32CD32]/50 dark:border-[#32CD32]/25 dark:bg-[#0B0B0C]/90 dark:text-slate-100 dark:hover:border-[#32CD32]/60 dark:hover:bg-[#141518]'
            }`}
          >
            <span>{activeMoreDef ? activeMoreDef.shortLabel : 'More'}</span>
            {activeMoreDef &&
              totalCount > 0 &&
              (fetchedCategoryScope === 'all' ||
                fetchedCategoryScope === activeMoreDef.id) && (
                <span className="rounded-full bg-[#0B0B0C]/15 px-1.5 py-0.5 text-[10px] font-bold tabular-nums text-[#0B0B0C]">
                  {categoryCounts[activeMoreDef.id] ?? 0}
                </span>
              )}
            <ChevronDown className="h-3.5 w-3.5 opacity-85" />
          </button>

          {moreOpen && (
            <div
              role="menu"
              aria-label="More place categories"
              className="absolute left-0 top-full z-50 mt-2 grid w-64 grid-cols-1 gap-1 rounded-2xl border border-slate-200 bg-white/95 p-2 shadow-2xl backdrop-blur-xl dark:border-[#32CD32]/25 dark:bg-[#0B0B0C]/95 sm:w-72 sm:grid-cols-2"
            >
              {moreCats.map((cat) => {
                const Icon = getCategoryIcon(cat.id);
                const isActive = selectedCategory === cat.id;
                const count = categoryCounts[cat.id] ?? 0;
                const showCount =
                  totalCount > 0 &&
                  (fetchedCategoryScope === 'all' ||
                    fetchedCategoryScope === cat.id);

                return (
                  <button
                    key={cat.id}
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      onCategoryChange(cat.id);
                      setMoreOpen(false);
                    }}
                    className={`flex items-center justify-between gap-1.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium transition ${
                      isActive
                        ? 'bg-[#32CD32] font-semibold text-[#0B0B0C]'
                        : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/[0.06]'
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <Icon
                        className="h-3.5 w-3.5 shrink-0"
                        style={{ color: isActive ? '#0B0B0C' : cat.markerColor }}
                      />
                      <span className="truncate">{cat.shortLabel}</span>
                    </span>
                    {showCount && (
                      <span
                        className={`shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                          isActive
                            ? 'bg-[#0B0B0C]/15 text-[#0B0B0C]'
                            : 'bg-slate-200/80 text-slate-700 dark:bg-white/10 dark:text-[#32CD32]'
                        }`}
                      >
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface FilterBarProps {
  sortBy: SortOption;
  textFilter: string;
  filteredCount: number;
  viewMode: ResultsViewMode;
  onSortChange: (sortBy: SortOption) => void;
  onTextFilterChange: (text: string) => void;
  onViewModeChange: (mode: ResultsViewMode) => void;
}

export function FilterBar({
  sortBy,
  textFilter,
  filteredCount,
  viewMode,
  onSortChange,
  onTextFilterChange,
  onViewModeChange,
}: FilterBarProps) {
  const [filterOpen, setFilterOpen] = useState(Boolean(textFilter));
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="space-y-2 border-b border-slate-200/80 px-3.5 py-2.5 dark:border-[#32CD32]/15">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              const next = !filterOpen;
              setFilterOpen(next);
              if (next) {
                setTimeout(() => inputRef.current?.focus(), 40);
              }
            }}
            aria-expanded={filterOpen || Boolean(textFilter)}
            className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold transition ${
              filterOpen || textFilter
                ? 'border-[#32CD32] bg-[#32CD32] text-[#0B0B0C]'
                : 'border-slate-200 bg-white font-medium text-slate-700 hover:bg-slate-50 dark:border-[#32CD32]/25 dark:bg-[#141518] dark:text-slate-200 dark:hover:border-[#32CD32]/50 dark:hover:bg-[#191b1f]'
            }`}
          >
            <Filter className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Filter</span>
            <ChevronDown className="h-3 w-3 opacity-80" />
          </button>

          <label className="inline-flex h-8 items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 transition hover:border-[#32CD32]/50 dark:border-[#32CD32]/25 dark:bg-[#141518] dark:text-slate-200">
            <ArrowUpDown
              className="h-3.5 w-3.5 text-slate-400 dark:text-[#32CD32]"
              aria-hidden="true"
            />
            <select
              value={sortBy}
              onChange={(e) => onSortChange(e.target.value as SortOption)}
              aria-label="Sort businesses"
              className="cursor-pointer bg-transparent text-xs font-medium focus:outline-none"
            >
              <option value="distance" className="bg-white dark:bg-[#0B0B0C]">
                Nearest First
              </option>
              <option value="name" className="bg-white dark:bg-[#0B0B0C]">
                Name (A–Z)
              </option>
              <option value="category" className="bg-white dark:bg-[#0B0B0C]">
                Category
              </option>
            </select>
          </label>
        </div>

        {/* Grid / List View Switcher + Count */}
        <div className="flex items-center gap-2">
          <span className="hidden text-[11px] font-medium tabular-nums text-slate-500 dark:text-zinc-400 sm:inline">
            {filteredCount} {filteredCount === 1 ? 'place' : 'places'}
          </span>

          <div
            className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100/80 p-0.5 dark:border-[#32CD32]/25 dark:bg-[#141518]"
            role="group"
            aria-label="Results view layout"
          >
            <button
              type="button"
              onClick={() => onViewModeChange('grid')}
              aria-label="Grid view"
              aria-pressed={viewMode === 'grid'}
              className={`inline-flex h-7 w-7 items-center justify-center rounded-md transition ${
                viewMode === 'grid'
                  ? 'bg-[#32CD32] text-[#0B0B0C] shadow-xs'
                  : 'text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange('list')}
              aria-label="List view"
              aria-pressed={viewMode === 'list'}
              className={`inline-flex h-7 w-7 items-center justify-center rounded-md transition ${
                viewMode === 'list'
                  ? 'bg-[#32CD32] text-[#0B0B0C] shadow-xs'
                  : 'text-slate-500 hover:text-slate-900 dark:text-zinc-400 dark:hover:text-white'
              }`}
            >
              <ListIcon className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Expandable Keyword Filter Input */}
      {(filterOpen || textFilter) && (
        <div className="relative">
          <input
            ref={inputRef}
            type="text"
            value={textFilter}
            onChange={(e) => onTextFilterChange(e.target.value)}
            placeholder="Filter loaded places by name, street, or tag..."
            aria-label="Filter loaded results by name or address"
            className="h-8 w-full rounded-xl border border-slate-200 bg-white pl-3 pr-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#32CD32] focus:outline-none dark:border-[#32CD32]/25 dark:bg-[#141518] dark:text-white dark:placeholder:text-zinc-400"
          />
          {textFilter && (
            <button
              type="button"
              onClick={() => onTextFilterChange('')}
              aria-label="Clear result filter"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
