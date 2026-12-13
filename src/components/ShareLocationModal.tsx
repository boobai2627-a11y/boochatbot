import {
  AlertTriangle,
  Check,
  Clock,
  Copy,
  Flame,
  Lock,
  LogIn,
  LogOut,
  Phone,
  Radio,
  ShieldCheck,
  Square,
  UserCheck,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
  getFirebaseConfigError,
  isFirebaseConfigured,
} from '../config/firebase';
import {
  DURATION_OPTIONS,
  extractInviteTokenFromInput,
  formatRelativeTime,
  isValidInvitePhone,
  type AuthUser,
  type InviteValidationResult,
  type LiveShareState,
  type RemoteShareSession,
  type SharingDurationOption,
} from '../services/locationSharing';

interface ShareLocationModalProps {
  isOpen: boolean;
  shareState: LiveShareState;
  authUser: AuthUser | null;
  authBusy: boolean;
  authError: string | null;
  remoteShare: RemoteShareSession | null;
  remoteShareBusy: boolean;
  remoteShareError: string | null;
  pendingInviteToken: string;
  inviteDetails: InviteValidationResult | null;
  inviteValidationError: string | null;
  onClose: () => void;
  onLoginEmail: (email: string, password: string) => void;
  onRegisterEmail: (
    name: string,
    phone: string,
    email: string,
    password: string,
  ) => void;
  onLoginGoogle: () => void;
  onLogout: () => void;
  onCreateInvite: (friendPhone: string, duration: SharingDurationOption) => void;
  onValidateInvite: (inviteToken: string) => void;
  onAcceptInvite: (inviteToken: string) => void;
  onDeclineInvite: (inviteToken: string) => void;
  onStopRemoteShare: () => void;
  onClearRemoteShare: () => void;
  onStartLocalPreviewShare: (duration: SharingDurationOption) => void;
  onStopLocalPreview: () => void;
}

export function ShareLocationModal({
  isOpen,
  shareState,
  authUser,
  authBusy,
  authError,
  remoteShare,
  remoteShareBusy,
  remoteShareError,
  pendingInviteToken,
  inviteDetails,
  inviteValidationError,
  onClose,
  onLoginEmail,
  onRegisterEmail,
  onLoginGoogle,
  onLogout,
  onCreateInvite,
  onValidateInvite,
  onAcceptInvite,
  onDeclineInvite,
  onStopRemoteShare,
  onClearRemoteShare,
  onStartLocalPreviewShare,
  onStopLocalPreview,
}: ShareLocationModalProps) {
  const [modeTab, setModeTab] = useState<'cross_device' | 'local_preview'>(
    'cross_device',
  );
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [nameInput, setNameInput] = useState('');
  const [phoneInput, setPhoneInput] = useState('');
  const [emailInput, setEmailInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');

  const [friendPhone, setFriendPhone] = useState('');
  const [duration, setDuration] = useState<SharingDurationOption>('15m');
  const [inviteCodeInput, setInviteCodeInput] = useState(pendingInviteToken);
  const [prevPendingToken, setPrevPendingToken] = useState(pendingInviteToken);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [tick, setTick] = useState(() => Date.now());

  const firebaseReady = isFirebaseConfigured();

  if (prevPendingToken !== pendingInviteToken) {
    setPrevPendingToken(pendingInviteToken);
    if (pendingInviteToken) {
      setInviteCodeInput(pendingInviteToken);
    }
  }

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (
      !isOpen ||
      (!shareState.isActive && remoteShare?.status !== 'accepted_active')
    ) {
      return;
    }
    const interval = setInterval(() => setTick(Date.now()), 5000);
    return () => clearInterval(interval);
  }, [isOpen, shareState.isActive, remoteShare?.status]);

  if (!isOpen) return null;

  const phoneValid = !friendPhone.trim() || isValidInvitePhone(friendPhone);

  const formatRemaining = (expiresAt: number | null, active: boolean) => {
    if (!active) return 'Inactive';
    if (!expiresAt) return 'Until stopped';
    const remMs = Math.max(0, expiresAt - tick);
    const remMin = Math.ceil(remMs / 60000);
    if (remMin >= 60) {
      const hrs = Math.floor(remMin / 60);
      const mins = remMin % 60;
      return mins > 0 ? `${hrs} hr ${mins} min left` : `${hrs} hr left`;
    }
    return `${remMin} min left`;
  };

  const handleAuthSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (authMode === 'login') {
      onLoginEmail(emailInput, passwordInput);
    } else {
      onRegisterEmail(nameInput, phoneInput, emailInput, passwordInput);
    }
  };

  const handleCopyInvite = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3 backdrop-blur-xs sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="share-modal-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-[#111115]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-zinc-200/80 px-5 py-4 dark:border-zinc-800">
          <div className="flex items-center gap-2.5">
            <div
              className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                shareState.isActive || remoteShare?.status === 'accepted_active'
                  ? 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/70 dark:text-emerald-400'
                  : 'bg-teal-50 text-teal-600 dark:bg-teal-950/70 dark:text-teal-400'
              }`}
            >
              <Radio className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2
                  id="share-modal-title"
                  className="text-base font-bold tracking-tight text-zinc-900 dark:text-white sm:text-lg"
                >
                  Share Location &amp; Account
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                  <Flame className="h-3 w-3" />
                  Firebase
                </span>
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Powered by Firebase Auth &amp; Cloud Firestore
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close share location modal"
            className="rounded-lg p-1.5 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-600 focus:outline-none focus:ring-2 focus:ring-teal-500/40 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 gap-1.5 border-b border-zinc-200/80 bg-zinc-50/70 p-2.5 dark:border-zinc-800 dark:bg-[#0e0e11]">
          <button
            type="button"
            onClick={() => setModeTab('cross_device')}
            className={`rounded-xl py-2 text-xs font-semibold transition focus:outline-none focus:ring-2 focus:ring-teal-500/30 ${
              modeTab === 'cross_device'
                ? 'bg-zinc-900 text-white shadow-2xs dark:bg-teal-600'
                : 'text-zinc-600 hover:bg-zinc-200/60 dark:text-zinc-300 dark:hover:bg-zinc-800'
            }`}
          >
            Firebase Friend Sharing
          </button>
          <button
            type="button"
            onClick={() => setModeTab('local_preview')}
            className={`rounded-xl py-2 text-xs font-semibold transition focus:outline-none focus:ring-2 focus:ring-teal-500/30 ${
              modeTab === 'local_preview'
                ? 'bg-zinc-900 text-white shadow-2xs dark:bg-teal-600'
                : 'text-zinc-600 hover:bg-zinc-200/60 dark:text-zinc-300 dark:hover:bg-zinc-800'
            }`}
          >
            Local-Only Preview
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4 text-sm">
          {modeTab === 'cross_device' ? (
            !firebaseReady ? (
              <div
                role="status"
                className="space-y-2 rounded-xl border border-amber-200 bg-amber-50/90 p-4 text-xs text-amber-950 dark:border-amber-900/70 dark:bg-amber-950/40 dark:text-amber-100"
              >
                <div className="flex items-center gap-2 font-semibold">
                  <Lock className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                  <span>Firebase Not Configured</span>
                </div>
                <p className="leading-relaxed">
                  {getFirebaseConfigError() ||
                    'Add your VITE_FIREBASE_* keys to nearme-ai/.env.local and restart the dev server.'}
                </p>
              </div>
            ) : !authUser ? (
              /* Firebase Sign In / Register */
              <div className="space-y-3.5">
                <div className="rounded-xl border border-teal-200/80 bg-teal-50/60 p-3 text-xs text-teal-950 dark:border-teal-900/70 dark:bg-teal-950/30 dark:text-teal-200">
                  Sign in with Firebase to sync your <strong>Saved Places</strong>,{' '}
                  <strong>Recent Searches</strong>, and{' '}
                  <strong>Live Location Shares</strong> to Cloud Firestore.
                </div>

                {authError && (
                  <div
                    role="alert"
                    className="rounded-xl border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-800 dark:border-rose-900/70 dark:bg-rose-950/50 dark:text-rose-200"
                  >
                    {authError}
                  </div>
                )}

                <button
                  type="button"
                  disabled={authBusy}
                  onClick={onLoginGoogle}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-zinc-200 bg-white py-2.5 text-xs font-semibold text-zinc-800 shadow-2xs transition hover:bg-zinc-50 disabled:opacity-60 dark:border-zinc-700 dark:bg-[#17171c] dark:text-white dark:hover:bg-zinc-800"
                >
                  <LogIn className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                  <span>Continue with Google</span>
                </button>

                <div className="relative flex items-center py-1">
                  <div className="flex-grow border-t border-zinc-200 dark:border-zinc-800" />
                  <span className="mx-3 shrink-0 text-[11px] text-zinc-400">
                    or with email
                  </span>
                  <div className="flex-grow border-t border-zinc-200 dark:border-zinc-800" />
                </div>

                <form onSubmit={handleAuthSubmit} className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-semibold text-zinc-900 dark:text-white">
                      {authMode === 'login'
                        ? 'Sign in with Email'
                        : 'Create Firebase Account'}
                    </h3>
                    <button
                      type="button"
                      onClick={() =>
                        setAuthMode((m) => (m === 'login' ? 'register' : 'login'))
                      }
                      className="text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400"
                    >
                      {authMode === 'login'
                        ? 'Create account'
                        : 'Already have an account?'}
                    </button>
                  </div>

                  {authMode === 'register' && (
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="auth-name"
                          className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                        >
                          Your name
                        </label>
                        <input
                          id="auth-name"
                          type="text"
                          required
                          value={nameInput}
                          onChange={(e) => setNameInput(e.target.value)}
                          placeholder="e.g. Boopathi"
                          className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-teal-500 focus:bg-white focus:outline-none dark:border-teal-400/25 dark:bg-[#091a21] dark:text-white dark:placeholder:text-slate-400 dark:focus:border-teal-400 dark:focus:bg-[#0d222b]"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="auth-phone"
                          className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                        >
                          Phone (optional)
                        </label>
                        <input
                          id="auth-phone"
                          type="tel"
                          value={phoneInput}
                          onChange={(e) => setPhoneInput(e.target.value)}
                          placeholder="+91 98765 43210"
                          className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-teal-500 focus:bg-white focus:outline-none dark:border-teal-400/25 dark:bg-[#091a21] dark:text-white dark:placeholder:text-slate-400 dark:focus:border-teal-400 dark:focus:bg-[#0d222b]"
                        />
                      </div>
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="auth-email"
                      className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                    >
                      Email address
                    </label>
                    <input
                      id="auth-email"
                      type="email"
                      required
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-teal-500 focus:bg-white focus:outline-none dark:border-teal-400/25 dark:bg-[#091a21] dark:text-white dark:placeholder:text-slate-400 dark:focus:border-teal-400 dark:focus:bg-[#0d222b]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="auth-password"
                      className="mb-1 block text-xs font-medium text-zinc-700 dark:text-zinc-300"
                    >
                      Password (min 6 characters)
                    </label>
                    <input
                      id="auth-password"
                      type="password"
                      required
                      minLength={6}
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      placeholder="••••••••"
                      className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-teal-500 focus:bg-white focus:outline-none dark:border-teal-400/25 dark:bg-[#091a21] dark:text-white dark:placeholder:text-slate-400 dark:focus:border-teal-400 dark:focus:bg-[#0d222b]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={authBusy}
                    className="w-full rounded-xl bg-zinc-900 py-2.5 text-xs font-semibold text-white transition hover:bg-zinc-700 disabled:opacity-60 dark:bg-teal-600 dark:hover:bg-teal-500"
                  >
                    {authBusy
                      ? 'Please wait...'
                      : authMode === 'login'
                        ? 'Sign In'
                        : 'Create Account & Sign In'}
                  </button>
                </form>
              </div>
            ) : (
              /* Authenticated Firestore Live Sharing */
              <div className="space-y-4">
                <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs dark:border-slate-800 dark:bg-[#111a2e]">
                  <div className="flex min-w-0 items-center gap-2">
                    <UserCheck className="h-4 w-4 shrink-0 text-emerald-500" />
                    <span className="truncate font-semibold text-slate-900 dark:text-white">
                      {authUser.name}
                    </span>
                    {authUser.email && (
                      <span className="truncate text-slate-500 dark:text-slate-400">
                        ({authUser.email})
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={onLogout}
                    className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-rose-600 hover:underline dark:text-rose-400"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign out
                  </button>
                </div>

                {remoteShareError && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-900/70 dark:bg-rose-950/50 dark:text-rose-200"
                  >
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                    <span>{remoteShareError}</span>
                  </div>
                )}

                {remoteShare ? (
                  <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-[#111a2e]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                        Firestore Live Session
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          remoteShare.status === 'accepted_active'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300'
                            : remoteShare.status === 'pending_acceptance'
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/80 dark:text-amber-300'
                              : remoteShare.status === 'declined'
                                ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300'
                                : 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {remoteShare.status === 'accepted_active'
                          ? 'Accepted & Live'
                          : remoteShare.status === 'pending_acceptance'
                            ? 'Waiting for Friend to Accept'
                            : remoteShare.status === 'declined'
                              ? 'Declined by Friend'
                              : remoteShare.status === 'expired'
                                ? 'Expired'
                                : 'Stopped'}
                      </span>
                    </div>

                    <dl className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-3">
                      <div>
                        <dt className="text-slate-500 dark:text-slate-400">
                          Participants
                        </dt>
                        <dd className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                          {remoteShare.ownerName}
                          {remoteShare.acceptedInviteeName
                            ? ` ↔ ${remoteShare.acceptedInviteeName}`
                            : ''}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500 dark:text-slate-400">
                          Duration
                        </dt>
                        <dd className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                          {formatRemaining(
                            remoteShare.expiresAt,
                            remoteShare.status === 'accepted_active',
                          )}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-slate-500 dark:text-slate-400">
                          Last update
                        </dt>
                        <dd className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                          {formatRelativeTime(remoteShare.lastUpdatedAt)}
                        </dd>
                      </div>
                    </dl>

                    {remoteShare.inviteUrl &&
                      remoteShare.status === 'pending_acceptance' && (
                        <div className="space-y-2 border-t border-slate-200/80 pt-2.5 text-xs dark:border-slate-800">
                          <p className="text-[11px] text-slate-600 dark:text-slate-300">
                            Share this invite link with your friend (stored in Cloud
                            Firestore). Automatic SMS requires a server-side SMS
                            provider such as Twilio via Firebase Cloud Functions.
                          </p>

                          {remoteShare.isLocalOnlyLink && (
                            <p className="text-[11px] text-amber-700 dark:text-amber-300">
                              <strong>Local testing link only:</strong> This link
                              uses <code>localhost</code> and will only work on this
                              computer until deployed publicly.
                            </p>
                          )}

                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              readOnly
                              value={remoteShare.inviteUrl}
                              aria-label="Invitation link"
                              className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] text-slate-700 dark:border-slate-700 dark:bg-[#0b1222] dark:text-slate-200"
                            />
                            <button
                              type="button"
                              onClick={() => handleCopyInvite(remoteShare.inviteUrl!)}
                              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-[#0b1222] dark:text-slate-200"
                            >
                              {copiedUrl ? (
                                <Check className="h-3.5 w-3.5 text-emerald-500" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                              <span>{copiedUrl ? 'Copied' : 'Copy'}</span>
                            </button>
                          </div>
                        </div>
                      )}

                    {remoteShare.status === 'accepted_active' &&
                      remoteShare.coords && (
                        <p className="border-t border-slate-200/80 pt-2 text-[11px] text-emerald-700 dark:border-slate-800 dark:text-emerald-300">
                          Live location on map:{' '}
                          <code>
                            {remoteShare.coords.lat.toFixed(5)},{' '}
                            {remoteShare.coords.lon.toFixed(5)}
                          </code>
                        </p>
                      )}

                    {remoteShare.status === 'pending_acceptance' ||
                    remoteShare.status === 'accepted_active' ? (
                      <button
                        type="button"
                        onClick={onStopRemoteShare}
                        disabled={remoteShareBusy}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-rose-500 disabled:opacity-60"
                      >
                        <Square className="h-3.5 w-3.5 fill-current" />
                        <span>Stop sharing &amp; delete coordinates</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={onClearRemoteShare}
                        className="w-full rounded-xl border border-slate-200 bg-white py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-[#0b1222] dark:text-slate-200"
                      >
                        Start a new invitation
                      </button>
                    )}
                  </div>
                ) : (
                  <>
                    {/* Review & Accept/Decline Invite Box */}
                    <div className="space-y-2.5 rounded-xl border border-teal-200/80 bg-teal-50/50 p-3 dark:border-teal-900/70 dark:bg-teal-950/30">
                      <label
                        htmlFor="accept-invite-input"
                        className="block text-xs font-semibold text-teal-950 dark:text-teal-200"
                      >
                        Review an invitation link or code
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          id="accept-invite-input"
                          type="text"
                          value={inviteCodeInput}
                          onChange={(e) => setInviteCodeInput(e.target.value)}
                          placeholder="Paste /invite/... link or code"
                          className="min-w-0 flex-1 rounded-xl border border-teal-200 bg-white px-3 py-2 text-xs text-zinc-900 placeholder:text-zinc-400 focus:border-teal-500 focus:outline-none dark:border-teal-400/25 dark:bg-[#091a21] dark:text-white dark:placeholder:text-slate-400 dark:focus:border-teal-400 dark:focus:bg-[#0d222b]"
                        />
                        <button
                          type="button"
                          disabled={!inviteCodeInput.trim() || remoteShareBusy}
                          onClick={() =>
                            onValidateInvite(
                              extractInviteTokenFromInput(inviteCodeInput),
                            )
                          }
                          className="shrink-0 rounded-xl border border-teal-300 bg-white px-3 py-2 text-xs font-semibold text-teal-700 hover:bg-teal-50 disabled:opacity-50 dark:border-teal-700 dark:bg-[#111115] dark:text-teal-300"
                        >
                          Review
                        </button>
                      </div>

                      {inviteValidationError && (
                        <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                          {inviteValidationError}
                        </p>
                      )}

                      {inviteDetails && (
                        <div className="space-y-2 rounded-xl border border-teal-200 bg-white p-3 text-xs dark:border-teal-800/80 dark:bg-[#111115]">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-zinc-900 dark:text-white">
                              Invite from {inviteDetails.ownerName}
                            </span>
                            <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-medium capitalize text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                              {inviteDetails.status.replace(/_/g, ' ')}
                            </span>
                          </div>

                          {inviteDetails.status === 'pending_acceptance' &&
                          !inviteDetails.isCreator ? (
                            <>
                              <p className="text-[11px] text-zinc-600 dark:text-zinc-300">
                                Accepting asks for your browser location permission
                                and shares your live position with{' '}
                                <strong>{inviteDetails.ownerName}</strong> (duration:{' '}
                                <strong>
                                  {DURATION_OPTIONS.find(
                                    (d) => d.id === inviteDetails.duration,
                                  )?.label || inviteDetails.duration}
                                </strong>
                                ).
                              </p>
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={remoteShareBusy}
                                  onClick={() =>
                                    onAcceptInvite(
                                      extractInviteTokenFromInput(inviteCodeInput),
                                    )
                                  }
                                  className="flex-1 rounded-xl bg-zinc-900 py-2 text-xs font-semibold text-white hover:bg-zinc-700 disabled:opacity-50 dark:bg-teal-600 dark:hover:bg-teal-500"
                                >
                                  Accept &amp; Grant Location
                                </button>
                                <button
                                  type="button"
                                  disabled={remoteShareBusy}
                                  onClick={() =>
                                    onDeclineInvite(
                                      extractInviteTokenFromInput(inviteCodeInput),
                                    )
                                  }
                                  className="rounded-xl border border-zinc-200 px-3 py-2 text-xs font-semibold text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
                                >
                                  Decline
                                </button>
                              </div>
                            </>
                          ) : (
                            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                              {inviteDetails.isCreator
                                ? 'You created this invite. Send it to your friend to accept.'
                                : `This invitation is ${inviteDetails.status.replace(/_/g, ' ')} and cannot be accepted.`}
                            </p>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Create New Invitation */}
                    <div className="space-y-3">
                      <div className="space-y-1.5">
                        <label
                          htmlFor="share-friend-phone"
                          className="block text-xs font-semibold text-zinc-700 dark:text-zinc-200"
                        >
                          Friend&apos;s phone number (for invite record)
                        </label>
                        <div className="relative">
                          <Phone
                            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-400"
                            aria-hidden="true"
                          />
                          <input
                            id="share-friend-phone"
                            type="tel"
                            value={friendPhone}
                            onChange={(e) => setFriendPhone(e.target.value)}
                            placeholder="+91 98765 43210"
                            className="w-full rounded-xl border border-zinc-200 bg-zinc-50 py-2 pl-9 pr-3 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-teal-500 focus:bg-white focus:outline-none dark:border-teal-400/25 dark:bg-[#091a21] dark:text-white dark:placeholder:text-slate-400 dark:focus:border-teal-400 dark:focus:bg-[#0d222b]"
                          />
                        </div>
                        {!phoneValid && (
                          <p className="text-xs text-rose-600 dark:text-rose-400">
                            Enter a valid 10–15 digit phone number.
                          </p>
                        )}
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                          Never used to look up or track anyone&apos;s location.
                        </p>
                      </div>

                      <div className="space-y-1.5">
                        <span className="flex items-center gap-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200">
                          <Clock className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
                          <span>Sharing time limit</span>
                        </span>
                        <div
                          className="grid grid-cols-1 gap-2 sm:grid-cols-3"
                          role="radiogroup"
                          aria-label="Sharing time limit"
                        >
                          {DURATION_OPTIONS.map((opt) => {
                            const selected = duration === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                role="radio"
                                aria-checked={selected}
                                onClick={() => setDuration(opt.id)}
                                className={`rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                                  selected
                                    ? 'border-zinc-900 bg-zinc-900 text-white dark:border-teal-500 dark:bg-teal-600'
                                    : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700/80 dark:bg-[#17171c] dark:text-zinc-200'
                                }`}
                              >
                                {opt.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={
                          !friendPhone.trim() || !phoneValid || remoteShareBusy
                        }
                        onClick={() => onCreateInvite(friendPhone, duration)}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-zinc-900 px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-zinc-700 disabled:opacity-50 dark:bg-teal-600 dark:hover:bg-teal-500"
                      >
                        <Radio className="h-4 w-4" />
                        <span>
                          {remoteShareBusy
                            ? 'Saving to Firestore...'
                            : 'Create Consent Invitation'}
                        </span>
                      </button>
                    </div>
                  </>
                )}
              </div>
            )
          ) : (
            /* Local-Only Preview Tab */
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-[#111a2e] dark:text-slate-300">
                <strong>Local-Only Preview:</strong> Tests browser geolocation
                permission and the expiration timer on this device only. Nothing is
                sent to Firebase or visible to anyone else.
              </div>

              {shareState.errorMessage && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-900/70 dark:bg-rose-950/50 dark:text-rose-200"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                  <span>{shareState.errorMessage}</span>
                </div>
              )}

              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-[#111a2e]">
                <dl className="grid grid-cols-1 gap-2.5 text-xs sm:grid-cols-3">
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Mode</dt>
                    <dd className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                      {shareState.isActive ? 'Local Preview Active' : 'Inactive'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">Duration</dt>
                    <dd className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                      {formatRemaining(shareState.expiresAt, shareState.isActive)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500 dark:text-slate-400">
                      Last update
                    </dt>
                    <dd className="mt-0.5 font-semibold text-slate-900 dark:text-white">
                      {formatRelativeTime(shareState.lastUpdatedAt)}
                    </dd>
                  </div>
                </dl>

                {shareState.isActive && shareState.currentCoords && (
                  <p className="mt-2.5 border-t border-slate-200/80 pt-2 text-[11px] text-slate-600 dark:border-slate-800 dark:text-slate-300">
                    Device coordinates:{' '}
                    <code>
                      {shareState.currentCoords.lat.toFixed(5)},{' '}
                      {shareState.currentCoords.lon.toFixed(5)}
                    </code>
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                  Preview duration
                </span>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {DURATION_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={shareState.isActive}
                      onClick={() => setDuration(opt.id)}
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold transition disabled:opacity-60 ${
                        duration === opt.id
                          ? 'border-zinc-900 bg-zinc-900 text-white dark:border-teal-500 dark:bg-teal-600'
                          : 'border-zinc-200 bg-zinc-50 text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700/80 dark:bg-[#17171c] dark:text-zinc-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {shareState.isActive ? (
                <button
                  type="button"
                  onClick={onStopLocalPreview}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-rose-500"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                  <span>Stop local preview</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onStartLocalPreviewShare(duration)}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-zinc-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-zinc-700 dark:bg-teal-600 dark:hover:bg-teal-500"
                >
                  <Radio className="h-4 w-4" />
                  <span>Share my location (Local-Only Preview)</span>
                </button>
              )}
            </div>
          )}

          {/* Consent & Privacy Guarantees */}
          <div className="rounded-xl border border-slate-200/90 bg-slate-50/70 p-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-[#111a2e]/70 dark:text-slate-300">
            <div className="flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100">
              <ShieldCheck className="h-4 w-4 text-emerald-500" />
              <span>Privacy &amp; Consent Rules</span>
            </div>
            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[11px] leading-relaxed">
              <li>
                Users must sign in with Firebase Auth before creating or accepting an
                invitation.
              </li>
              <li>
                Friend locations appear only after they accept and grant browser
                location permission.
              </li>
              <li>
                Stopping sharing immediately revokes access and clears coordinates in
                Cloud Firestore.
              </li>
            </ul>
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end border-t border-slate-200/80 px-5 py-3 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
