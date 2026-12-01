export function analyticsMarkup(request, env, preview = false) {
  if (preview || !/^G-[A-Z0-9]+$/.test(env.GA4_MEASUREMENT_ID || '')) return '';
  try { if (new URL(request.url).origin !== new URL(env.SITE_ORIGIN).origin) return ''; }
  catch { return ''; }
  return `<link rel="stylesheet" href="/analytics.css"><script defer src="/analytics.js" data-measurement-id="${env.GA4_MEASUREMENT_ID}"></script>`;
}
