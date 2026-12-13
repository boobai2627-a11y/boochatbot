export type SharingDurationOption = '15m' | '1h' | 'until_stopped';

export type InviteStatus =
  | 'idle'
  | 'pending_acceptance'
  | 'accepted_active'
  | 'expired'
  | 'stopped';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone: string;
}

export interface SharedCoords {
  lat: number;
  lon: number;
  accuracyMeters: number | null;
}

export interface RemoteShareSession {
  id: string;
  inviteToken?: string;
  inviteUrl?: string;
  isLocalOnlyLink?: boolean;
  status:
    | 'pending_acceptance'
    | 'accepted_active'
    | 'declined'
    | 'expired'
    | 'stopped';
  duration: SharingDurationOption;
  ownerName: string;
  acceptedInviteeName: string | null;
  expiresAt: number | null;
  lastUpdatedAt: number | null;
  coords: SharedCoords | null;
}

export interface InviteValidationResult {
  shareId: string;
  ownerName: string;
  duration: SharingDurationOption;
  status:
    | 'pending_acceptance'
    | 'accepted_active'
    | 'declined'
    | 'expired'
    | 'stopped'
    | 'already_used';
  expiresAt: number | null;
  isCreator: boolean;
}

export interface LiveShareState {
  isActive: boolean;
  isLocalPreviewOnly: boolean;
  inviteStatus: InviteStatus;
  friendPhone: string;
  duration: SharingDurationOption;
  startedAt: number | null;
  expiresAt: number | null;
  lastUpdatedAt: number | null;
  currentCoords: SharedCoords | null;
  errorMessage: string | null;
}

export const DURATION_OPTIONS: Array<{
  id: SharingDurationOption;
  label: string;
  ms: number | null;
}> = [
  { id: '15m', label: '15 minutes', ms: 15 * 60 * 1000 },
  { id: '1h', label: '1 hour', ms: 60 * 60 * 1000 },
  { id: 'until_stopped', label: 'Until I stop sharing', ms: null },
];

export function extractInviteTokenFromLocation(): string {
  try {
    const pathMatch = window.location.pathname.match(/^\/invite\/([^/]+)\/?$/);
    if (pathMatch?.[1]) {
      return decodeURIComponent(pathMatch[1]);
    }
    return new URLSearchParams(window.location.search).get('invite') || '';
  } catch {
    return '';
  }
}

export function extractInviteTokenFromInput(raw: string): string {
  const trimmed = raw.trim();
  const pathMatch = trimmed.match(/\/invite\/([^/?#]+)/);
  if (pathMatch?.[1]) {
    return decodeURIComponent(pathMatch[1]);
  }
  const queryMatch = trimmed.match(/[?&]invite=([^&#]+)/);
  if (queryMatch?.[1]) {
    return decodeURIComponent(queryMatch[1]);
  }
  return trimmed;
}

export function isValidInvitePhone(raw: string): boolean {
  const cleaned = raw.replace(/[\s()-]/g, '');
  return /^(\+?\d{10,15})$/.test(cleaned);
}

export function formatRelativeTime(timestamp: number | null): string {
  if (!timestamp) return 'Not available';
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 5) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} min ago`;
  return new Date(timestamp).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });
}
