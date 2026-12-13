# NearMe AI

**NearMe AI** is a responsive local business discovery web application powered by **Google Maps JavaScript API**, **Google Geocoding API**, **Google Places API (New)**, **Firebase Authentication**, and **Cloud Firestore**.

---

## Core Features

1. **Location Search, Indian PIN Codes & Geolocation**
   - Search by town, area, district, city, landmark, state, or **6-digit Indian PIN code** (e.g., `606202`, `641012`).
   - Rejects non-PIN administrative/RTO codes cleanly with an explanation instead of guessing coordinates.
   - Surfaces selectable location suggestions for ambiguous place names.
   - One-click **Use My Location** using browser geolocation and reverse geocoding.
   - Configurable search radius (`500 m`, `1 km`, `2 km`, `3 km`, `5 km`, `10 km`).

2. **Real Nearby Business Search & Details (Google Places API New)**
   - Supports **All Places**, **Restaurants**, **Cafes & Bakeries**, **Grocery Stores**, **Mobile & Electronics**, **Pharmacies**, **Shopping Malls**, **Hospitals**, **Schools**, **Colleges**, **Railway Stations**, **Airports**, **Temples**, and **Other Services**.
   - Displays business name, category, distance (`m` below 1 km, `km` for 1 km+), driving travel time (in hours and minutes when available), address, opening status/hours, rating, and verified Google Places photo gallery when provided.
   - Unavailable fields are honestly shown as `"Not available"`.

3. **Firebase Cloud Storage (Auth, Favorites, Recent Searches & Live Sharing)**
   - **Firebase Authentication:** Email/Password and Google Sign-In.
   - **Cloud Firestore Persistence:** Signed-in users automatically sync **User Profiles**, **Saved Places (Favorites)**, **Recent Searches**, and **Consent-Based Live Location Sharing** sessions in Cloud Firestore (with `localStorage` fallback for guests).
   - **Consent-Based Live Location Sharing:** Share links (`/invite/<shareId>`) require sign-in, explicit accept/decline, and browser location permission before coordinates are published. Clicking **Stop sharing** immediately clears stored coordinates in Firestore.

---

## Setup & Run Instructions

### Prerequisites
- **Node.js** 18+
- **Google Maps Platform API Key** (enable **Maps JavaScript API**, **Geocoding API**, and **Places API (New)**)
- **Firebase Project** (`chatbot-bac3c`) with:
  - **Authentication** enabled (**Email/Password** and **Google** providers)
  - **Cloud Firestore** database created
  - Security rules from `firestore.rules` deployed or pasted into **Firestore → Rules**

### Installation & Local Development

```powershell
Copy-Item .env.example .env.local
# Add VITE_GOOGLE_MAPS_API_KEY and VITE_FIREBASE_* values in .env.local
npm install
npm run dev
```

Open `http://localhost:5173/`.

### Deploy Firestore Rules (Optional CLI)

```powershell
npx firebase login
npx firebase deploy --only firestore:rules --project chatbot-bac3c
```

### Production Build & Lint

```powershell
npm run lint
npm run build
```

---

## Environment Variables (`.env.example`)

| Variable | Required | Purpose |
| --- | --- | --- |
| `VITE_GOOGLE_MAPS_API_KEY` | Yes | Google Maps JavaScript API, Geocoding API, and Places API (New) |
| `VITE_FIREBASE_API_KEY` | Yes | Firebase Web API key |
| `VITE_FIREBASE_AUTH_DOMAIN` | Yes | Firebase Auth domain |
| `VITE_FIREBASE_PROJECT_ID` | Yes | Firebase Project ID |
| `VITE_FIREBASE_STORAGE_BUCKET` | Yes | Firebase Storage bucket |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | Yes | Firebase Messaging sender ID |
| `VITE_FIREBASE_APP_ID` | Yes | Firebase App ID |
| `VITE_FIREBASE_MEASUREMENT_ID` | No | Firebase Analytics measurement ID |
| `VITE_DEFAULT_RADIUS_METERS` | No | Default search radius in meters (default `2000`) |
| `VITE_GEMINI_API_KEY` | No | Optional Gemini API key for enhanced natural-language parsing |
| `VITE_GEMINI_MODEL` | No | Gemini model name (default `gemini-3.5-flash-lite`) |

Never commit `.env.local` or `.env` to version control.

---

## `.env.local` Setup (Google Maps & Firebase)

Create `nearme-ai/.env.local` from `.env.example` (never commit `.env.local` or share keys in screenshots/chat):

```powershell
Copy-Item .env.example .env.local
```

Add your Google Maps Platform API key in `.env.local`:

```env
VITE_GOOGLE_MAPS_API_KEY=your_google_maps_api_key_here
```

Enable these APIs on your Google Cloud project:
- **Maps JavaScript API** (interactive map, markers, zoom/pan)
- **Places API (New)** (nearby business listings & details)
- **Geocoding API** (town, district, landmark, and 6-digit Indian PIN-code lookup)

After editing `.env.local`, restart `npm run dev` so Vite picks up the updated environment variables.

---

## Billing, Cost Control, Quotas & Accessibility

- **Billing Is Required (Not Always Free):** Google Maps Platform APIs require an active Google Cloud Billing account. Usage is not permanently free—charges may apply above applicable monthly free usage caps.
- **Keep API Usage Low:** NearMe AI requests only the specific Places `X-Goog-FieldMask` fields displayed in the UI (`id`, `displayName`, `formattedAddress`, `location`, `types`, `primaryType`, `primaryTypeDisplayName`, `rating`, `userRatingCount`, `currentOpeningHours`, `nationalPhoneNumber`, `websiteUri`, `googleMapsUri`, `photos`), caches identical geocoding/place queries locally, and avoids extra Place Details calls on card clicks.
- **Restrict Your Key:** In **Google Cloud Console → Credentials → API Key**, set **Application restrictions** to **Websites (HTTP referrers)** (`http://localhost:5173/*` and your production domain) and **API restrictions** exclusively to **Maps JavaScript API**, **Places API (New)**, and **Geocoding API**.
- **Set Quotas & Monitor Budgets:** In **Google Cloud Console → APIs & Services → Quotas & System Limits**, set daily per-API request caps, and configure monthly budget alerts under **Billing → Budgets & alerts**.
- **Accessibility:** Search inputs, category tabs, map controls (`+`, `-`, Compass `N`, `Re-center`, `View in 3D`), and the scrollable results list are keyboard accessible with descriptive `aria-label` attributes so every place can be explored without relying solely on map pointer interaction.
- **Data Limitations:** NearMe AI never fabricates places, ratings, opening hours, menus, prices, or offers; unavailable fields are labeled `"Not available"`.
