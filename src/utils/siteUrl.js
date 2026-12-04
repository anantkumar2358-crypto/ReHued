export function normalizeSiteUrl(raw) {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  return trimmed.replace(/\/+$/, '');
}

export function getShareUrl(envSiteUrl = import.meta.env?.VITE_SITE_URL) {
  const configured = normalizeSiteUrl(envSiteUrl);
  if (configured) return configured;

  if (typeof window !== 'undefined' && window.location?.origin) {
    return normalizeSiteUrl(window.location.origin);
  }

  return '';
}
