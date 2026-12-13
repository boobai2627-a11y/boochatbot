import { CATEGORIES } from '../config/categories';
import type { BusinessCategoryId, ParsedChatQuery } from '../types/business';

const GREETING_PATTERNS = [
  /^(hi|hello|hey|good morning|good afternoon|good evening|namaste|vanakkam)\b[!.?]*$/i,
];

const HELP_PATTERNS = [
  /\b(help|how does this work|what can you do|commands|examples)\b/i,
];

const NEAR_ME_PATTERNS = [
  /\bnear\s+me\b/i,
  /\bnear\s*by\b/i,
  /\bneary\s*by\b/i,
  /\bneer\s*by\b/i,
  /\baround\s+(?:me|here)\b/i,
  /\bclose\s+(?:to\s+me|by)\b/i,
  /\bcurrent\s+location\b/i,
  /\bmy\s+location\b/i,
  /\bhere\b/i,
  /\bpakkathula\b/i,
];

function clampRadiusMeters(meters: number): number {
  return Math.min(20000, Math.max(200, Math.round(meters)));
}

function extractRadiusMeters(input: string): {
  radiusMeters: number | null;
  cleaned: string;
} {
  const radiusRegex =
    /(?:\b(?:within|in|under|less than|around|up to|radius(?:\s+of)?)\s+)?(\d+(?:\.\d+)?)\s*(km|kilometers?|kilometres?|m|meters?|metres?)\b(?:\s+radius)?/i;
  const match = input.match(radiusRegex);
  if (!match) {
    return { radiusMeters: null, cleaned: input };
  }

  const value = Number(match[1]);
  const unit = match[2].toLowerCase();
  if (!Number.isFinite(value) || value <= 0) {
    return { radiusMeters: null, cleaned: input };
  }

  const meters = unit.startsWith('k') ? value * 1000 : value;
  const cleaned = input.replace(match[0], ' ').replace(/\s+/g, ' ').trim();

  return {
    radiusMeters: clampRadiusMeters(meters),
    cleaned,
  };
}

function detectCategory(input: string): {
  categoryId: BusinessCategoryId | null;
  matchedKeyword: string | null;
} {
  const lower = input.toLowerCase();

  const candidates: Array<{
    categoryId: BusinessCategoryId;
    keyword: string;
  }> = [];

  for (const cat of CATEGORIES) {
    if (cat.id === 'all') continue;
    for (const kw of cat.keywords) {
      candidates.push({ categoryId: cat.id, keyword: kw });
    }
  }

  // Prefer longer, more specific phrases first
  candidates.sort((a, b) => b.keyword.length - a.keyword.length);

  for (const candidate of candidates) {
    const escaped = candidate.keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`\\b${escaped}\\b`, 'i');
    if (regex.test(lower)) {
      return {
        categoryId: candidate.categoryId,
        matchedKeyword: candidate.keyword,
      };
    }
  }

  const allCat = CATEGORIES.find((c) => c.id === 'all');
  if (allCat) {
    for (const kw of allCat.keywords) {
      const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      if (new RegExp(`\\b${escaped}\\b`, 'i').test(lower)) {
        return { categoryId: 'all', matchedKeyword: kw };
      }
    }
  }

  return { categoryId: null, matchedKeyword: null };
}

function extractLocationQuery(input: string): {
  locationQuery: string | null;
  useCurrentLocation: boolean;
  strippedInput: string;
} {
  for (const pattern of NEAR_ME_PATTERNS) {
    if (pattern.test(input)) {
      const strippedInput = input.replace(pattern, ' ').replace(/\s+/g, ' ').trim();
      return { locationQuery: null, useCurrentLocation: true, strippedInput };
    }
  }

  const prepMatch = input.match(
    /\b(?:near|in|around|at|close to|beside|opposite|by)\s+([a-zA-Z0-9][a-zA-Z0-9\s,.'-]{1,60})$/i,
  );
  if (prepMatch) {
    const rawPlace = prepMatch[1]
      .replace(/[?!.]+$/, '')
      .replace(/\b(?:please|thanks|thank you|now|list|out)\b/gi, '')
      .trim();

    if (
      rawPlace &&
      !/^(me|here|nearby|neary by|my area|this area|current location)$/i.test(
        rawPlace,
      )
    ) {
      const strippedInput = input
        .replace(prepMatch[0], ' ')
        .replace(/\s+/g, ' ')
        .trim();
      return {
        locationQuery: rawPlace,
        useCurrentLocation: false,
        strippedInput,
      };
    }
  }

  const midPrepMatch = input.match(
    /\b(?:near|in|around|at)\s+([a-zA-Z0-9][a-zA-Z0-9\s,.'-]{1,50}?)(?:\s+(?:area|please|right now|today)|\?|$)/i,
  );
  if (midPrepMatch) {
    const rawPlace = midPrepMatch[1].trim();
    if (
      rawPlace &&
      !/^(me|here|nearby|neary by|my area|this area|current location)$/i.test(
        rawPlace,
      )
    ) {
      const strippedInput = input
        .replace(midPrepMatch[0], ' ')
        .replace(/\s+/g, ' ')
        .trim();
      return {
        locationQuery: rawPlace,
        useCurrentLocation: false,
        strippedInput,
      };
    }
  }

  return { locationQuery: null, useCurrentLocation: false, strippedInput: input };
}

function extractSearchKeyword(strippedInput: string): string | null {
  const cleaned = strippedInput
    .replace(
      /\b(find|show|get|give|list|out|me|the|all|a|an|is|there|are|any|where|can|i|locate|search|for|looking|please|tell|about|best|top|good|open|now)\b/gi,
      ' ',
    )
    .replace(/[?!.,]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.length >= 2 ? cleaned : null;
}

export function parseChatMessage(
  rawMessage: string,
  context: {
    hasActiveLocation: boolean;
    activeCategory: BusinessCategoryId;
    awaitingField: 'location' | 'category' | null;
  },
): ParsedChatQuery {
  const message = rawMessage.trim();

  if (!message) {
    return {
      intent: 'clarify',
      categoryId: null,
      searchKeyword: null,
      locationQuery: null,
      useCurrentLocation: false,
      radiusMeters: null,
      missingLocation: !context.hasActiveLocation,
      missingCategory: true,
      explanation: 'Empty message.',
    };
  }

  if (GREETING_PATTERNS.some((p) => p.test(message))) {
    return {
      intent: 'greeting',
      categoryId: null,
      searchKeyword: null,
      locationQuery: null,
      useCurrentLocation: false,
      radiusMeters: null,
      missingLocation: false,
      missingCategory: false,
      explanation: 'User greeted the assistant.',
    };
  }

  if (HELP_PATTERNS.some((p) => p.test(message))) {
    return {
      intent: 'help',
      categoryId: null,
      searchKeyword: null,
      locationQuery: null,
      useCurrentLocation: false,
      radiusMeters: null,
      missingLocation: false,
      missingCategory: false,
      explanation: 'User requested help.',
    };
  }

  const { radiusMeters, cleaned } = extractRadiusMeters(message);
  let { locationQuery, useCurrentLocation, strippedInput } =
    extractLocationQuery(cleaned);
  const { categoryId } = detectCategory(cleaned);
  const searchKeyword =
    !categoryId || categoryId === 'other'
      ? extractSearchKeyword(strippedInput)
      : null;

  // If user was explicitly asked for a missing location and typed just a place name
  if (
    context.awaitingField === 'location' &&
    !locationQuery &&
    !useCurrentLocation &&
    !categoryId &&
    cleaned.length >= 2
  ) {
    const trimmedPlace = cleaned.replace(/[?!.]+$/, '').trim();
    if (trimmedPlace && !/^(yes|no|ok|okay)$/i.test(trimmedPlace)) {
      locationQuery = trimmedPlace;
    }
  }

  // Handle pure radius update when a location already exists
  if (
    radiusMeters !== null &&
    !categoryId &&
    !searchKeyword &&
    !locationQuery &&
    !useCurrentLocation &&
    context.hasActiveLocation
  ) {
    return {
      intent: 'search',
      categoryId: context.activeCategory,
      searchKeyword: null,
      locationQuery: null,
      useCurrentLocation: false,
      radiusMeters,
      missingLocation: false,
      missingCategory: false,
      explanation: 'Radius refinement using active location and category.',
    };
  }

  // Resolved pending location prompt
  if (context.awaitingField === 'location' && (locationQuery || useCurrentLocation)) {
    return {
      intent: 'search',
      categoryId: null,
      searchKeyword: null,
      locationQuery,
      useCurrentLocation,
      radiusMeters,
      missingLocation: false,
      missingCategory: false,
      explanation: 'Resolved pending location prompt.',
    };
  }

  // Resolved pending category prompt
  if (context.awaitingField === 'category' && (categoryId || searchKeyword)) {
    return {
      intent: 'search',
      categoryId: categoryId ?? 'all',
      searchKeyword,
      locationQuery,
      useCurrentLocation,
      radiusMeters,
      missingLocation: false,
      missingCategory: false,
      explanation: 'Resolved pending category prompt.',
    };
  }

  // Location mentioned without category or keyword
  if (locationQuery && !categoryId && !searchKeyword && context.awaitingField !== 'location') {
    return {
      intent: 'clarify',
      categoryId: null,
      searchKeyword: null,
      locationQuery,
      useCurrentLocation: false,
      radiusMeters,
      missingLocation: false,
      missingCategory: true,
      explanation: 'Location detected, waiting for business category.',
    };
  }

  // Complete search (category or free-text keyword + location or "near me")
  const effectiveCategory = categoryId ?? (searchKeyword ? 'all' : null);
  if (
    effectiveCategory &&
    (useCurrentLocation || locationQuery || context.hasActiveLocation)
  ) {
    return {
      intent: 'search',
      categoryId: effectiveCategory,
      searchKeyword,
      locationQuery,
      useCurrentLocation,
      radiusMeters,
      missingLocation: false,
      missingCategory: false,
      explanation: 'Complete search query parsed.',
    };
  }

  if (effectiveCategory && !locationQuery && !useCurrentLocation && !context.hasActiveLocation) {
    return {
      intent: 'clarify',
      categoryId: effectiveCategory,
      searchKeyword,
      locationQuery: null,
      useCurrentLocation: false,
      radiusMeters,
      missingLocation: true,
      missingCategory: false,
      explanation: 'Category or keyword detected, location needed.',
    };
  }

  return {
    intent: 'clarify',
    categoryId: null,
    searchKeyword: null,
    locationQuery: null,
    useCurrentLocation: false,
    radiusMeters,
    missingLocation: !context.hasActiveLocation,
    missingCategory: true,
    explanation: 'Could not extract clear category or location.',
  };
}
