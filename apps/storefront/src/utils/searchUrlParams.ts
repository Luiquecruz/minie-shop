export const MAX_SEARCH_QUERY_LENGTH = 200;

/**
 * Parses and normalizes `?q=` from URLSearchParams (trim + length cap).
 */
export function parseSearchUrlQuery(searchParams: URLSearchParams): string {
  const raw = searchParams.get('q');
  if (!raw) {
    return '';
  }
  return raw.trim().slice(0, MAX_SEARCH_QUERY_LENGTH);
}

/**
 * Serializes a search query into canonical URLSearchParams for `/search`.
 */
export function serializeSearchUrlQuery(query: string): URLSearchParams {
  const params = new URLSearchParams();
  const normalized = query.trim().slice(0, MAX_SEARCH_QUERY_LENGTH);
  if (normalized.length > 0) {
    params.set('q', normalized);
  }
  return params;
}
