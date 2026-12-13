import { ENV_CONFIG } from '../config/env';

let loadPromise: Promise<typeof google.maps> | null = null;

declare global {
  interface Window {
    gm_authFailure?: () => void;
  }
}

export function loadGoogleMapsApi(): Promise<typeof google.maps> {
  if (typeof window !== 'undefined' && window.google?.maps?.Map) {
    return Promise.resolve(window.google.maps);
  }

  if (!ENV_CONFIG.googleMapsApiKey) {
    return Promise.reject(
      new Error(
        'Google Maps API key is missing. Add VITE_GOOGLE_MAPS_API_KEY to .env.local and restart the dev server.',
      ),
    );
  }

  if (loadPromise) {
    return loadPromise;
  }

  loadPromise = new Promise((resolve, reject) => {
    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[data-nearme-gmaps="true"]',
    );
    if (existingScript) {
      existingScript.addEventListener('load', () => {
        if (window.google?.maps) resolve(window.google.maps);
        else reject(new Error('Google Maps JavaScript API failed to initialize.'));
      });
      existingScript.addEventListener('error', () => {
        loadPromise = null;
        reject(new Error('Failed to load Google Maps JavaScript API script.'));
      });
      return;
    }

    window.gm_authFailure = () => {
      loadPromise = null;
      reject(
        new Error(
          'Google Maps authentication failed. Check that Maps JavaScript API is enabled and your key restrictions allow this origin.',
        ),
      );
    };

    const script = document.createElement('script');
    script.dataset.nearmeGmaps = 'true';
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(
      ENV_CONFIG.googleMapsApiKey,
    )}&v=weekly`;
    script.async = true;
    script.defer = true;

    script.onload = () => {
      if (window.google?.maps) {
        resolve(window.google.maps);
      } else {
        loadPromise = null;
        reject(new Error('Google Maps JavaScript API loaded without maps object.'));
      }
    };

    script.onerror = () => {
      loadPromise = null;
      reject(
        new Error(
          'Could not load Google Maps JavaScript API. Check your network connection or API key.',
        ),
      );
    };

    document.head.appendChild(script);
  });

  return loadPromise;
}
