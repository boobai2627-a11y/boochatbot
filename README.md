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

## Billing, Cost Control & API Key Security

- **Billing Required:** Google Maps Platform APIs require an active billing account in Google Cloud; charges may apply above free monthly usage caps.
- **Restrict Your Google Maps Key:** Restrict by HTTP referrer (`http://localhost:5173/*` and your deployed URL) and limit API access to **Maps JavaScript API**, **Geocoding API**, and **Places API (New)**.
- **Quotas & Budgets:** Set daily quotas and billing budget alerts in Google Cloud Console.
