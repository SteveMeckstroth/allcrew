/** Production API. Override with EXPO_PUBLIC_API_URL for a local Worker. */
export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'https://api.allcrewapp.com').replace(/\/$/, '');
