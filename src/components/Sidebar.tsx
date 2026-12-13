import {
  ArrowRight,
  ChevronRight,
  Heart,
  History,
  MapPin,
  MessageSquareText,
  Navigation,
  Settings,
  User,
} from 'lucide-react';
import type { AuthUser } from '../services/locationSharing';

export type SidebarNavSection = 'find' | 'chat' | 'saved' | 'history' | 'settings';

interface SidebarProps {
  activeSection: SidebarNavSection;
  favoritesCount: number;
  authUser: AuthUser | null;
  onSelectSection: (section: SidebarNavSection) => void;
  onDiscoverNow: () => void;
  onOpenAccount: () => void;
}

export function Sidebar({
  activeSection,
  favoritesCount,
  authUser,
  onSelectSection,
  onDiscoverNow,
  onOpenAccount,
}: SidebarProps) {
  const navItems: Array<{
    id: SidebarNavSection;
    label: string;
    icon: typeof Navigation;
    badge?: string;
    count?: number;
  }> = [
    { id: 'find', label: 'Find Near Me', icon: Navigation },
    { id: 'chat', label: 'Ask NearMe', icon: MessageSquareText, badge: 'AI' },
    {
      id: 'saved',
      label: 'Saved Places',
      icon: Heart,
      count: favoritesCount > 0 ? favoritesCount : undefined,
    },
    { id: 'history', label: 'History', icon: History },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const userInitial = authUser?.name?.trim()?.[0]?.toUpperCase() || null;

  return (
    <aside
      aria-label="Primary navigation"
      className="flex h-full w-[236px] shrink-0 flex-col justify-between border-r border-slate-200/80 bg-white/85 px-3.5 py-4 backdrop-blur-xl dark:border-teal-400/15 dark:bg-[#071318]/90"
    >
      {/* Top: Brand + Nav */}
      <div className="space-y-6">
        {/* Brand */}
        <div className="flex items-center gap-3 px-1">
          <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#2dd4bf] via-[#14b8a6] to-[#0284c7] text-slate-950 shadow-[0_0_22px_rgba(45,212,191,0.45)]">
            <MapPin className="h-5 w-5 fill-slate-950/15 stroke-[2.4]" />
          </div>
          <div className="min-w-0 leading-tight">
            <h1 className="truncate text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              NearMe
            </h1>
            <p className="truncate text-[10.5px] font-medium text-slate-500 dark:text-teal-200/65">
              Discover. Explore. Experience.
            </p>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="space-y-1.5" aria-label="Workspace sections">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`group flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-[13px] font-medium transition-all focus:outline-none focus:ring-2 focus:ring-teal-400/40 ${
                  isActive
                    ? 'border border-teal-500/40 bg-gradient-to-r from-teal-500/20 via-cyan-500/10 to-transparent text-teal-950 shadow-[0_0_22px_rgba(20,184,166,0.2)] dark:border-teal-400/45 dark:from-teal-400/25 dark:via-cyan-400/10 dark:to-transparent dark:text-white'
                    : 'border border-transparent text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-300/85 dark:hover:border-teal-400/15 dark:hover:bg-white/[0.04] dark:hover:text-white'
                }`}
              >
                <span className="flex min-w-0 items-center gap-3">
                  <Icon
                    className={`h-4 w-4 shrink-0 transition ${
                      isActive
                        ? 'text-teal-600 dark:text-[#2dd4bf]'
                        : 'text-slate-400 group-hover:text-slate-700 dark:text-slate-400 dark:group-hover:text-teal-300'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{item.label}</span>
                </span>

                {item.badge && (
                  <span className="rounded-md border border-teal-500/30 bg-teal-500/15 px-1.5 py-0.5 text-[10px] font-bold tracking-wider text-teal-700 dark:border-teal-400/40 dark:bg-teal-400/20 dark:text-[#5eead4]">
                    {item.badge}
                  </span>
                )}
                {item.count !== undefined && (
                  <span className="rounded-full bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-slate-700 dark:bg-teal-400/15 dark:text-teal-200">
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Bottom: Explore Promo Card + Account Profile */}
      <div className="space-y-3 pt-4">
        <div className="relative overflow-hidden rounded-2xl border border-teal-500/20 bg-gradient-to-b from-teal-50 to-white p-3.5 text-center shadow-sm dark:border-teal-400/20 dark:bg-gradient-to-b dark:from-[#0c262d]/80 dark:to-[#07161b]/95">
          {/* Vector Landmark Silhouette */}
          <div className="mx-auto mb-2.5 flex h-16 w-24 items-center justify-center rounded-xl bg-gradient-to-b from-teal-400/15 to-transparent">
            <svg
              viewBox="0 0 96 64"
              className="h-14 w-20 text-teal-600 dark:text-[#2dd4bf]"
              fill="none"
              aria-hidden="true"
            >
              <ellipse
                cx="48"
                cy="54"
                rx="34"
                ry="6"
                fill="currentColor"
                fillOpacity="0.16"
              />
              <path
                d="M28 50V32h40v18M34 32v-8h28v8M42 24v-6h12v6M48 10l5 8H43l5-8Z"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M36 50v-9a4 4 0 0 1 8 0v9M52 50v-9a4 4 0 0 1 8 0v9"
                stroke="currentColor"
                strokeWidth="1.8"
              />
              <circle cx="20" cy="24" r="1.8" fill="currentColor" fillOpacity="0.6" />
              <circle cx="76" cy="20" r="1.5" fill="currentColor" fillOpacity="0.5" />
            </svg>
          </div>

          <p className="text-xs font-semibold leading-snug text-slate-800 dark:text-slate-100">
            Explore Your City
            <br />
            Like Never Before
          </p>

          <button
            type="button"
            onClick={onDiscoverNow}
            className="mt-3 inline-flex w-full items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-[#2dd4bf] to-[#06b6d4] px-3 py-2 text-xs font-bold text-slate-950 shadow-[0_0_18px_rgba(45,212,191,0.35)] transition hover:brightness-110 focus:outline-none focus:ring-2 focus:ring-teal-400"
          >
            <span>Discover Now</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* User Profile / Account Card */}
        <button
          type="button"
          onClick={onOpenAccount}
          className="flex w-full items-center justify-between gap-2.5 rounded-xl border border-slate-200/90 bg-slate-50/90 px-3 py-2.5 text-left transition hover:border-teal-500/40 hover:bg-white focus:outline-none focus:ring-2 focus:ring-teal-400/40 dark:border-teal-400/15 dark:bg-[#0a1c22]/85 dark:hover:border-teal-400/40 dark:hover:bg-[#0e262e]"
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-teal-400/30 bg-gradient-to-br from-teal-500/20 to-cyan-500/20 text-xs font-bold text-teal-700 dark:text-[#5eead4]">
              {userInitial ?? <User className="h-4 w-4" />}
            </div>
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                {authUser ? authUser.name : 'Sign In'}
              </div>
              <div className="truncate text-[10.5px] text-slate-500 dark:text-teal-200/70">
                {authUser ? 'Synced Account' : 'Guest • Sync places'}
              </div>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 dark:text-teal-300/70" />
        </button>
      </div>
    </aside>
  );
}
