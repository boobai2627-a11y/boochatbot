import {
  MapPin,
  Moon,
  Radio,
  RotateCcw,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import { useEffect } from 'react';
import { RADIUS_OPTIONS } from '../config/env';
import type { AuthUser } from '../services/locationSharing';
import type { ThemeMode } from '../types/business';

interface SettingsModalProps {
  isOpen: boolean;
  theme: ThemeMode;
  radiusMeters: number;
  activeLocationLabel: string | null;
  authUser: AuthUser | null;
  onClose: () => void;
  onToggleTheme: () => void;
  onRadiusChange: (radiusMeters: number) => void;
  onOpenAccountModal: () => void;
  onResetSavedArea: () => void;
}

export function SettingsModal({
  isOpen,
  theme,
  radiusMeters,
  activeLocationLabel,
  authUser,
  onClose,
  onToggleTheme,
  onRadiusChange,
  onOpenAccountModal,
  onResetSavedArea,
}: SettingsModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-xs sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      onClick={onClose}
    >
      <div
        className="flex w-full max-w-md flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-teal-400/20 dark:bg-[#08151b]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200/80 px-5 py-4 dark:border-teal-400/15">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-teal-500/15 text-teal-600 dark:text-[#2dd4bf]">
              <Settings className="h-4 w-4" />
            </div>
            <h2
              id="settings-modal-title"
              className="text-base font-bold text-slate-900 dark:text-white"
            >
              Workspace Settings
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/[0.08] dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="space-y-4 p-5 text-sm">
          {/* Appearance */}
          <div className="flex items-center justify-between rounded-xl border border-slate-200/90 bg-slate-50/70 px-3.5 py-3 dark:border-teal-400/15 dark:bg-[#0b1d24]">
            <div>
              <div className="text-xs font-semibold text-slate-900 dark:text-white">
                Appearance Theme
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Currently using {theme === 'dark' ? 'Dark Glass' : 'Light'} mode
              </div>
            </div>
            <button
              type="button"
              onClick={onToggleTheme}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 transition hover:bg-slate-100 dark:border-teal-400/25 dark:bg-[#08151b] dark:text-teal-200 dark:hover:bg-white/[0.08]"
            >
              {theme === 'dark' ? (
                <>
                  <Sun className="h-3.5 w-3.5 text-amber-400" />
                  <span>Light</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5 text-slate-600" />
                  <span>Dark</span>
                </>
              )}
            </button>
          </div>

          {/* Search Radius */}
          <div className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-3.5 dark:border-teal-400/15 dark:bg-[#0b1d24]">
            <div className="text-xs font-semibold text-slate-900 dark:text-white">
              Default Search Radius
            </div>
            <div className="mt-2 grid grid-cols-3 gap-1.5">
              {RADIUS_OPTIONS.map((opt) => {
                const active = radiusMeters === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onRadiusChange(opt.value)}
                    className={`rounded-lg border py-1.5 text-xs font-semibold transition ${
                      active
                        ? 'border-teal-400/60 bg-gradient-to-r from-[#2dd4bf] to-[#06b6d4] text-slate-950'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100 dark:border-teal-400/15 dark:bg-[#08151b] dark:text-slate-300 dark:hover:bg-white/[0.06]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Saved Area */}
          <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-200/90 bg-slate-50/70 px-3.5 py-3 dark:border-teal-400/15 dark:bg-[#0b1d24]">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900 dark:text-white">
                <MapPin className="h-3.5 w-3.5 text-teal-500 dark:text-[#2dd4bf]" />
                <span>Active Search Area</span>
              </div>
              <div className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
                {activeLocationLabel ?? 'Not set yet'}
              </div>
            </div>
            {activeLocationLabel && (
              <button
                type="button"
                onClick={() => {
                  onResetSavedArea();
                  onClose();
                }}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-teal-400/20 dark:bg-[#08151b] dark:text-slate-200"
              >
                <RotateCcw className="h-3 w-3" />
                Clear
              </button>
            )}
          </div>

          {/* Account & Live Sharing */}
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenAccountModal();
            }}
            className="flex w-full items-center justify-between rounded-xl border border-teal-500/30 bg-teal-50/60 px-3.5 py-3 text-left transition hover:bg-teal-100/70 dark:border-teal-400/25 dark:bg-teal-400/10 dark:hover:bg-teal-400/15"
          >
            <div className="flex items-center gap-2.5">
              <Radio className="h-4 w-4 text-teal-600 dark:text-[#2dd4bf]" />
              <div>
                <div className="text-xs font-semibold text-slate-900 dark:text-white">
                  {authUser
                    ? `Signed in as ${authUser.name}`
                    : 'Firebase Account & Live Sharing'}
                </div>
                <div className="text-[11px] text-slate-600 dark:text-teal-200/75">
                  Manage sign-in, cloud sync &amp; friend sharing invites
                </div>
              </div>
            </div>
          </button>
        </div>

        {/* Footer */}
        <div className="flex justify-end border-t border-slate-200/80 px-5 py-3 dark:border-teal-400/15">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-gradient-to-r from-[#2dd4bf] to-[#06b6d4] px-4 py-1.5 text-xs font-bold text-slate-950"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
