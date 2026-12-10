const COORDINATE_PATTERNS = [/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/, /@(-?\d+\.\d+),(-?\d+\.\d+)/];
const GOOGLE_MAPS_HOST_PATTERNS = [/^maps\.app\.goo\.gl$/, /^goo\.gl$/, /^(?:www\.|maps\.)?google\.[a-z]{2,3}(?:\.[a-z]{2})?$/];
const MAX_REDIRECTS = 5;
const ONE_DAY_SECONDS = 86_400;

export interface Coordinates {
  lat: number;
  lng: number;
}

export function isGoogleMapsUrl(url: URL): boolean {
  return url.protocol === 'https:' && GOOGLE_MAPS_HOST_PATTERNS.some((pattern) => pattern.test(url.hostname));
}

export function coordinatesInUrl(url: string): Coordinates | null {
  const decodedUrl = decodeURIComponent(url);
  for (const pattern of COORDINATE_PATTERNS) {
    const match = decodedUrl.match(pattern);
    if (match) {
      return { lat: Number(match[1]), lng: Number(match[2]) };
    }
  }
  return null;
}

function parseUrl(value: string, base?: URL): URL | null {
  try {
    return new URL(value, base);
  } catch {
    return null;
  }
}

async function followGoogleMapsRedirects(start: URL): Promise<URL | null> {
  let current = start;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    if (!isGoogleMapsUrl(current)) {
      return null;
    }
    const response = await fetch(current, { redirect: 'manual', next: { revalidate: ONE_DAY_SECONDS } });
    const location = response.headers.get('location');
    if (!location) {
      return current;
    }
    const next = parseUrl(location, current);
    if (!next) {
      return null;
    }
    current = next;
  }
  return null;
}

export async function resolveMapCoordinates(mapUrl: string): Promise<Coordinates | null> {
  const directCoordinates = coordinatesInUrl(mapUrl);
  if (directCoordinates) {
    return directCoordinates;
  }
  const start = parseUrl(mapUrl);
  if (!start) {
    return null;
  }
  try {
    const resolvedUrl = await followGoogleMapsRedirects(start);
    return resolvedUrl ? coordinatesInUrl(resolvedUrl.toString()) : null;
  } catch {
    return null;
  }
}
