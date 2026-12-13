import { ArrowUpDown, ChevronRight, Filter, X } from 'lucide-react';
import { useRef } from 'react';
import { CATEGORIES } from '../config/categories';
import type { BusinessCategoryId, SortOption } from '../types/business';

interface FilterBarProps {
  selectedCategory: BusinessCategoryId;
  fetchedCategoryScope: BusinessCategoryId;
  sortBy: SortOption;
  textFilter: string;
  totalCount: number;
  filteredCount: number;
  categoryCounts: Partial<Record<BusinessCategoryId, number>>;
  onCategoryChange: (categoryId: BusinessCategoryId) => void;
  onSortChange: (sortBy: SortOption) => void;
  onTextFilterChange: (text: string) => void;
}

export function FilterBar({
  selectedCategory,
  fetchedCategoryScope,
  sortBy,
  textFilter,
  totalCount,
  filteredCount,
  categoryCounts,
  onCategoryChange,
  onSortChange,
  onTextFilterChange,
}: FilterBarProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const handleScrollRight = () => {
    scrollContainerRef.current?.scrollBy({ left: 160, behavior: 'smooth' });
  };

  return (
    <div className="space-y-2.5 border-b border-zinc-200/80 bg-white px-3.5 py-3 dark:border-white/[0.07] dark:bg-[#101115]">
      {/* Category Chips — fade-masked horizontal strip */}
      <div className="relative flex items-center gap-1.5">
        <div
          ref={scrollContainerRef}
          className="no-scrollbar scroll-fade-right flex max-w-full flex-1 items-center gap-1.5 overflow-x-auto pr-5"
          role="tablist"
          aria-label="Business category filters"
        >
          {CATEGORIES.map((cat) => {
            const isActive = selectedCategory === cat.id;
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
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition focus:outline-none focus:ring-2 focus:ring-teal-500/30 ${
                  isActive
                    ? 'border-zinc-900 bg-zinc-900 text-white shadow-xs dark:border-white/90 dark:bg-white dark:text-zinc-950'
                    : 'border-zinc-200/80 bg-zinc-50/80 text-zinc-600 hover:border-zinc-300 hover:bg-zinc-100 hover:text-zinc-900 dark:border-white/[0.07] dark:bg-white/[0.03] dark:text-zinc-300 dark:hover:border-white/[0.15] dark:hover:bg-white/[0.07] dark:hover:text-white'
                }`}
              >
                <span
                  className="h-1.5 w-1.5 shrink-0 rounded-full"
                  style={{
                    backgroundColor: isActive ? 'currentColor' : cat.markerColor,
                    opacity: isActive ? 0.75 : 0.9,
                  }}
                  aria-hidden="true"
                />
                <span>{cat.shortLabel}</span>
                {showCount && (
                  <span
                    className={`rounded-md px-1.5 py-0.5 text-[10px] leading-none font-semibold tabular-nums ${
                      isActive
                        ? 'bg-white/20 text-white dark:bg-zinc-900/15 dark:text-zinc-950'
                        : 'bg-zinc-200/80 text-zinc-700 dark:bg-white/[0.08] dark:text-zinc-300'
                    }`}
                  >
                    {rawCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleScrollRight}
          aria-label="More categories"
          title="Scroll categories"
          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-zinc-200/80 bg-white text-zinc-500 transition hover:bg-zinc-100 hover:text-zinc-900 dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-zinc-400 dark:hover:bg-white/[0.09] dark:hover:text-white"
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Filter within results + Sort */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="relative min-w-[140px] flex-1">
          <Filter
            className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400 dark:text-zinc-500"
            aria-hidden="true"
          />
          <input
            type="text"
            value={textFilter}
            onChange={(e) => onTextFilterChange(e.target.value)}
            placeholder="Filter by name or street..."
            aria-label="Filter loaded results by name or address"
            className="h-8 w-full rounded-lg border border-zinc-200/80 bg-zinc-50/80 pl-8 pr-7 text-xs text-zinc-900 placeholder:text-zinc-400 transition focus:border-teal-500/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-teal-500/20 dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-zinc-100 dark:placeholder:text-zinc-500 dark:focus:border-teal-400/60 dark:focus:bg-[#15171d]"
          />
          {textFilter && (
            <button
              type="button"
              onClick={() => onTextFilterChange('')}
              aria-label="Clear result filter"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <span className="text-[11px] font-medium tabular-nums text-zinc-500 dark:text-zinc-400">
            {filteredCount} {filteredCount === 1 ? 'place' : 'places'}
          </span>

          <label className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-zinc-200/80 bg-zinc-50/80 px-2.5 text-xs text-zinc-700 transition hover:border-zinc-300 dark:border-white/[0.08] dark:bg-white/[0.03] dark:text-zinc-200 dark:hover:border-white/[0.15]">
            <ArrowUpDown
              className="h-3.5 w-3.5 text-zinc-400"
              aria-hidden="true"
            />
            <select
              value={sortBy}
              onChange={(e) => onSortChange(e.target.value as SortOption)}
              aria-label="Sort businesses"
              className="cursor-pointer bg-transparent text-xs font-medium focus:outline-none"
            >
              <option value="distance" className="bg-white dark:bg-[#14161c]">
                Nearest first
              </option>
              <option value="name" className="bg-white dark:bg-[#14161c]">
                Name (A–Z)
              </option>
              <option value="category" className="bg-white dark:bg-[#14161c]">
                Category
              </option>
            </select>
          </label>
        </div>
      </div>
    </div>
  );
}
