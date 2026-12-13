import { ENV_CONFIG } from '../config/env';
import type {
  BusinessCategoryId,
  ParsedChatQuery,
  PlaceResult,
} from '../types/business';

const VALID_CATEGORIES = new Set<BusinessCategoryId>([
  'all',
  'restaurant',
  'cafe',
  'grocery',
  'mobile',
  'pharmacy',
  'mall',
  'hospital',
  'school',
  'college',
  'railway',
  'airport',
  'temple',
  'other',
]);

interface GeminiParsedJson {
  intent?: 'search' | 'clarify' | 'help' | 'greeting';
  categoryId?: string | null;
  searchKeyword?: string | null;
  locationQuery?: string | null;
  useCurrentLocation?: boolean;
  radiusMeters?: number | null;
  missingLocation?: boolean;
  missingCategory?: boolean;
}

interface GeminiResponse {
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
      }>;
    };
  }>;
}

function getGeminiEndpoint(): string {
  return `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    ENV_CONFIG.geminiModel,
  )}:generateContent?key=${encodeURIComponent(ENV_CONFIG.geminiApiKey)}`;
}

export function isGeminiEnabled(): boolean {
  return ENV_CONFIG.geminiApiKey.length > 0;
}

export async function parseQueryWithGemini(
  rawMessage: string,
  context: {
    hasActiveLocation: boolean;
    activeLocationLabel: string | null;
    activeCategory: BusinessCategoryId;
    awaitingField: 'location' | 'category' | null;
  },
): Promise<ParsedChatQuery> {
  const systemPrompt = `You are the NLU parser for NearMe AI, a local business finder using Google Maps & Google Places.
Extract structured search intent from the user message as strict JSON.
Valid categoryId values: "all", "restaurant", "cafe", "grocery", "mobile", "pharmacy", "mall", "hospital", "school", "college", "railway", "airport", "temple", "other", or null.
Category mapping examples:
- mobile shop, phone store, electronics, laptop repair -> "mobile"
- grocery, supermarket, kirana, vegetables, provisions -> "grocery"
- pharmacy, medicals, medicine, chemist -> "pharmacy"
- restaurant, hotel, food, dining, biryani, fast food -> "restaurant"
- cafe, coffee, tea, bakery, snacks -> "cafe"
- shopping mall, department store, plaza -> "mall"
- hospital, clinic, doctor, nursing home -> "hospital"
- school, primary school, high school -> "school"
- college, university, institute -> "college"
- railway station, train station, junction -> "railway"
- airport, international airport -> "airport"
- temple, kovil, shrine, mandir -> "temple"
- bank, atm, fuel, salon, bookstore -> "other"

Current UI context:
- hasActiveLocation: ${context.hasActiveLocation}
- activeLocationLabel: ${context.activeLocationLabel ?? 'none'}
- activeCategory: "${context.activeCategory}"
- awaitingField: ${context.awaitingField ? `"${context.awaitingField}"` : 'null'}

Rules:
1. If user says "near me", "nearby", "neary by", "here", "around me", "pakkathula", or "my location", set useCurrentLocation=true and locationQuery=null.
2. Convert radius to meters (e.g. "2 km" -> 2000, "500 m" -> 500). Clamp between 200 and 20000. If not mentioned, set null.
3. If user asks for a specific item, brand, or place type not uniquely covered by a category (e.g. "biryani", "Apollo pharmacy", "bus stand", "petrol bunk", "ATM"), also set searchKeyword to that concise search term (otherwise null).
4. If awaitingField is "location" and user gives a place or "near me", set intent="search", categoryId=null (so caller keeps pending category), missingLocation=false.
5. If awaitingField is "category" and user gives a category, set intent="search", locationQuery=null (so caller keeps pending location), missingCategory=false.
6. If user greets ("hi", "hello"), set intent="greeting". If user asks for help, set intent="help".
7. If intent is search and neither locationQuery, useCurrentLocation, nor hasActiveLocation is true, set intent="clarify" and missingLocation=true.

Return ONLY JSON matching:
{"intent":"search|clarify|help|greeting","categoryId":"...|null","searchKeyword":"...|null","locationQuery":"...|null","useCurrentLocation":false,"radiusMeters":null,"missingLocation":false,"missingCategory":false}`;

  const response = await fetch(getGeminiEndpoint(), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            {
              text: `${systemPrompt}\n\nUser message: "${rawMessage.replace(/"/g, '\\"')}"`,
            },
          ],
        },
      ],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature: 0.1,
        maxOutputTokens: 200,
      },
    }),
    signal: AbortSignal.timeout(7000),
  });

  if (!response.ok) {
    throw new Error(`Gemini parse failed with HTTP ${response.status}`);
  }

  const data = (await response.json()) as GeminiResponse;
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) {
    throw new Error('Empty Gemini response');
  }

  const parsed = JSON.parse(text) as GeminiParsedJson;
  const intent =
    parsed.intent === 'search' ||
    parsed.intent === 'clarify' ||
    parsed.intent === 'help' ||
    parsed.intent === 'greeting'
      ? parsed.intent
      : 'clarify';

  const categoryId =
    parsed.categoryId && VALID_CATEGORIES.has(parsed.categoryId as BusinessCategoryId)
      ? (parsed.categoryId as BusinessCategoryId)
      : null;

  const radiusMeters =
    typeof parsed.radiusMeters === 'number' &&
    Number.isFinite(parsed.radiusMeters) &&
    parsed.radiusMeters > 0
      ? Math.min(20000, Math.max(200, Math.round(parsed.radiusMeters)))
      : null;

  return {
    intent,
    categoryId,
    searchKeyword: parsed.searchKeyword?.trim() || null,
    locationQuery: parsed.locationQuery?.trim() || null,
    useCurrentLocation: Boolean(parsed.useCurrentLocation),
    radiusMeters,
    missingLocation: Boolean(parsed.missingLocation),
    missingCategory: Boolean(parsed.missingCategory),
    explanation: 'Parsed with Gemini AI',
  };
}

export async function summarizeResultsWithGemini(params: {
  userQuery: string;
  locationLabel: string;
  radiusLabel: string;
  categoryLabel: string;
  places: PlaceResult[];
}): Promise<string | null> {
  const { userQuery, locationLabel, radiusLabel, categoryLabel, places } = params;
  if (places.length === 0) return null;

  const topPlaces = places.slice(0, 5).map((p) => ({
    name: p.name,
    category: p.categoryLabel,
    distanceMeters: p.distanceMeters,
    address: p.address ?? 'Not available',
    openingHours: p.openingStatus.rawHours ?? 'Not available',
    rating: p.rating ?? 'Not available',
  }));

  const prompt = `You are NearMe AI. Write a concise 1-2 sentence reply summarizing real Google Places results.
STRICT RULES:
- Mention ONLY facts from the JSON list below.
- NEVER invent ratings, menus, prices, offers, or opening hours.
- Keep it under 45 words.

User query: "${userQuery.replace(/"/g, '\\"')}"
Location: ${locationLabel} (within ${radiusLabel}, category: ${categoryLabel})
Total found: ${places.length}
Top results JSON: ${JSON.stringify(topPlaces)}`;

  try {
    const response = await fetch(getGeminiEndpoint(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.2,
          maxOutputTokens: 120,
        },
      }),
      signal: AbortSignal.timeout(6000),
    });

    if (!response.ok) return null;
    const data = (await response.json()) as GeminiResponse;
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
    return text || null;
  } catch {
    return null;
  }
}
