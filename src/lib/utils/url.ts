export const normalizeStreamUrl = (input: string, resolution?: number) => {
  let url = (input || '').trim();

  // Replace {resolution}
  if (typeof resolution === 'number') {
    url = url.replace(/\{resolution\}/, String(resolution));
  }

  // Protocol-relative URL
  if (/^\/\//.test(url)) {
    url = `${location.protocol}${url}`;
  }

  // If missing protocol (e.g., domain/path or domain//path), prefix with current protocol
  if (!/^https?:\/\/|^ws(s)?:\/\//i.test(url)) {
    url = `${location.protocol}//${url}`;
  }

  // Collapse duplicate slashes after host
  url = url.replace(/(https?:\/\/[^/]+)\/+/i, '$1/');

  return url;
};

