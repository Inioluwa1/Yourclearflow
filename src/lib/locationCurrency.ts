import type { CurrencyCode } from '../types';

const COUNTRY_TO_CURRENCY: Record<string, CurrencyCode> = {
  US: 'USD',
  NG: 'NGN',
  GB: 'GBP',
  UK: 'GBP',
  CA: 'CAD',
  AU: 'AUD',
  GH: 'GHS',
  KE: 'KES',
  ZA: 'ZAR',
  IN: 'INR',
  JP: 'JPY',
  // Eurozone countries
  AT: 'EUR',
  BE: 'EUR',
  CY: 'EUR',
  DE: 'EUR',
  EE: 'EUR',
  ES: 'EUR',
  FI: 'EUR',
  FR: 'EUR',
  GR: 'EUR',
  HR: 'EUR',
  IE: 'EUR',
  IT: 'EUR',
  LT: 'EUR',
  LU: 'EUR',
  LV: 'EUR',
  MT: 'EUR',
  NL: 'EUR',
  PT: 'EUR',
  SI: 'EUR',
  SK: 'EUR',
};

const TIMEZONE_PREFIX_TO_CURRENCY: { match: string; currency: CurrencyCode }[] = [
  { match: 'Africa/Lagos', currency: 'NGN' },
  { match: 'Africa/Accra', currency: 'GHS' },
  { match: 'Africa/Nairobi', currency: 'KES' },
  { match: 'Africa/Johannesburg', currency: 'ZAR' },
  { match: 'Europe/London', currency: 'GBP' },
  { match: 'Europe/Dublin', currency: 'EUR' },
  { match: 'Europe/Paris', currency: 'EUR' },
  { match: 'Europe/Berlin', currency: 'EUR' },
  { match: 'Europe/Madrid', currency: 'EUR' },
  { match: 'Europe/Rome', currency: 'EUR' },
  { match: 'Europe/Amsterdam', currency: 'EUR' },
  { match: 'Europe/Brussels', currency: 'EUR' },
  { match: 'Europe/Vienna', currency: 'EUR' },
  { match: 'Europe/Lisbon', currency: 'EUR' },
  { match: 'Europe/Athens', currency: 'EUR' },
  { match: 'Europe/Helsinki', currency: 'EUR' },
  { match: 'Europe/Luxembourg', currency: 'EUR' },
  { match: 'Asia/Kolkata', currency: 'INR' },
  { match: 'Asia/Calcutta', currency: 'INR' },
  { match: 'Asia/Tokyo', currency: 'JPY' },
  { match: 'Australia/', currency: 'AUD' },
  { match: 'America/Toronto', currency: 'CAD' },
  { match: 'America/Vancouver', currency: 'CAD' },
  { match: 'America/Edmonton', currency: 'CAD' },
  { match: 'America/Winnipeg', currency: 'CAD' },
  { match: 'America/Halifax', currency: 'CAD' },
  { match: 'America/St_Johns', currency: 'CAD' },
  { match: 'America/Montreal', currency: 'CAD' },
];

export interface DetectedLocationCurrency {
  currency: CurrencyCode;
  source: 'ip' | 'timezone' | 'locale';
  label: string;
}

export function detectCurrencyFromDevice(): DetectedLocationCurrency {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    for (const entry of TIMEZONE_PREFIX_TO_CURRENCY) {
      if (tz === entry.match || (entry.match.endsWith('/') && tz.startsWith(entry.match))) {
        return { currency: entry.currency, source: 'timezone', label: tz };
      }
    }
  } catch {
    // Ignore Intl errors in restricted runtimes
  }

  try {
    const locale = navigator.language || '';
    const parts = locale.split('-');
    const region = parts.length > 1 ? parts[1].toUpperCase() : '';
    if (region && COUNTRY_TO_CURRENCY[region]) {
      return { currency: COUNTRY_TO_CURRENCY[region], source: 'locale', label: region };
    }
  } catch {
    // Ignore navigator errors
  }

  return { currency: 'USD', source: 'locale', label: 'US' };
}

async function fetchJsonWithTimeout(url: string, timeoutMs = 2500): Promise<Record<string, unknown> | null> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

/**
 * Determines the user's likely currency based on their network location
 * (without intrusive browser GPS permission popups), falling back to
 * device timezone and browser locale region.
 */
export async function detectCurrencyFromLocation(): Promise<DetectedLocationCurrency> {
  // Primary: ipapi.co (returns country_code + currency + country_name)
  const ipapi = await fetchJsonWithTimeout('https://ipapi.co/json/');
  if (ipapi) {
    const countryCode = typeof ipapi.country_code === 'string' ? ipapi.country_code.toUpperCase() : '';
    const countryName = typeof ipapi.country_name === 'string' ? ipapi.country_name : countryCode;
    if (countryCode && COUNTRY_TO_CURRENCY[countryCode]) {
      return {
        currency: COUNTRY_TO_CURRENCY[countryCode],
        source: 'ip',
        label: countryName || countryCode,
      };
    }
  }

  // Secondary: geojs.io (returns country + name)
  const geojs = await fetchJsonWithTimeout('https://get.geojs.io/v1/ip/country.json');
  if (geojs) {
    const countryCode = typeof geojs.country === 'string' ? geojs.country.toUpperCase() : '';
    const countryName = typeof geojs.name === 'string' ? geojs.name : countryCode;
    if (countryCode && COUNTRY_TO_CURRENCY[countryCode]) {
      return {
        currency: COUNTRY_TO_CURRENCY[countryCode],
        source: 'ip',
        label: countryName || countryCode,
      };
    }
  }

  // Instant reliable fallback from device timezone & locale
  return detectCurrencyFromDevice();
}
