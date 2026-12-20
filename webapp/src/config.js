// Address of our API (Cloudflare Worker). Empty = AI off, the app uses offline keyword rules.
// Set it in a file named .env in the project folder:  VITE_API_URL=https://extaeasy-api.<you>.workers.dev
export const API_URL = (import.meta.env && import.meta.env.VITE_API_URL) || '';

// Where a partner gets the app (TestFlight public link now, App Store link later). Empty = text without a link.
export const APP_LINK = (import.meta.env && import.meta.env.VITE_APP_LINK) || '';

// Product analytics (PostHog). Empty key = events only go to the on-device log. EU host keeps data in the EU.
const env = (import.meta.env || {});
export const POSTHOG_KEY = env.VITE_POSTHOG_KEY || '';
export const POSTHOG_HOST = env.VITE_POSTHOG_HOST || 'https://eu.i.posthog.com';
export const APP_VERSION = '0.2.0';
